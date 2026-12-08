import 'package:dio/dio.dart';

import '../models/ai_provider.dart';
import '../services/secure_store.dart';
import 'provider_catalog.dart';

class AiGatewayException implements Exception {
  const AiGatewayException(this.message, {this.isCancelled = false, this.isNetworkFailure = false});
  final String message;
  final bool isCancelled;
  final bool isNetworkFailure;

  @override
  String toString() => message;
}

class AiGateway {
  factory AiGateway({required SecureStore secureStore}) => AiGateway._(secureStore);

  AiGateway._(this._secureStore) : _dio = Dio(BaseOptions(
          connectTimeout: const Duration(seconds: 15),
          sendTimeout: const Duration(seconds: 25),
          receiveTimeout: const Duration(seconds: 75),
          responseType: ResponseType.json,
          followRedirects: false,
          validateStatus: (status) => status != null && status >= 200 && status < 300,
        ));

  final SecureStore _secureStore;
  final Dio _dio;
  static const int _maxUserChars = 12000;
  static const int _maxResponseBytes = 2 * 1024 * 1024;

  Future<List<String>> fetchModels({
    required AiProvider provider,
    String? apiKey,
    String ollamaBaseUrl = '',
    String? ollamaToken,
  }) async {
    final key = provider == AiProvider.ollama
        ? (ollamaToken ?? await _secureStore.readOllamaToken() ?? '')
        : (apiKey ?? await _secureStore.readApiKey(provider) ?? '');
    late final Response<dynamic> response;
    try {
      switch (provider) {
        case AiProvider.openAi:
          _requireKey(key);
          response = await _dio.get(
            'https://api.openai.com/v1/models',
            options: Options(headers: {'Authorization': 'Bearer $key'}),
          );
          break;
        case AiProvider.openRouter:
          _requireKey(key);
          response = await _dio.get(
            'https://openrouter.ai/api/v1/models',
            options: Options(headers: {
              'Authorization': 'Bearer $key',
              'X-Title': 'Nova Companion Mobile 5.0',
            }),
          );
          break;
        case AiProvider.gemini:
          _requireKey(key);
          response = await _dio.get(
            'https://generativelanguage.googleapis.com/v1beta/models',
            options: Options(headers: {'x-goog-api-key': key}),
          );
          break;
        case AiProvider.groq:
          _requireKey(key);
          response = await _dio.get(
            'https://api.groq.com/openai/v1/models',
            options: Options(headers: {'Authorization': 'Bearer $key'}),
          );
          break;
        case AiProvider.ollama:
          final base = validateOllamaBaseUrl(ollamaBaseUrl);
          response = await _dio.get(
            '$base/api/tags',
            options: Options(
              receiveTimeout: const Duration(seconds: 12),
              headers: key.isEmpty ? const <String, String>{} : {'Authorization': 'Bearer $key'},
            ),
          );
          break;
      }
      _validateResponseSize(response.data);
      return parseProviderModels(provider, response.data);
    } on FormatException catch (error) {
      throw AiGatewayException(error.message);
    } on DioException catch (error) {
      throw _mapDioError(error, secret: key);
    }
  }

  Future<String> sendMessage({
    required AiProvider provider,
    required String model,
    required List<Map<String, String>> messages,
    required String memory,
    required String ollamaBaseUrl,
    CancelToken? cancelToken,
  }) async {
    if (!isValidModelName(model)) throw const AiGatewayException('نام مدل معتبر نیست.');
    final normalized = _normalizeMessages(messages);
    if (normalized.isEmpty) throw const AiGatewayException('پیام قابل‌ارسالی در تاریخچه پیدا نشد.');
    final key = provider == AiProvider.ollama
        ? (await _secureStore.readOllamaToken() ?? '')
        : (await _secureStore.readApiKey(provider) ?? '');

    try {
      return await _sendToProvider(
        provider: provider,
        key: key,
        model: model,
        messages: normalized,
        memory: memory,
        ollamaBaseUrl: ollamaBaseUrl,
        cancelToken: cancelToken,
      );
    } on AiGatewayException {
      rethrow;
    } on DioException catch (error) {
      throw _mapDioError(error, secret: key);
    }
  }

  Future<String> sendLocalFallback({
    required String model,
    required List<Map<String, String>> messages,
    required String memory,
    required String ollamaBaseUrl,
    CancelToken? cancelToken,
  }) async {
    try {
      return await _sendToProvider(
      provider: AiProvider.ollama,
      key: await _secureStore.readOllamaToken() ?? '',
      model: model,
      messages: _normalizeMessages(messages),
      memory: memory,
      ollamaBaseUrl: ollamaBaseUrl,
      cancelToken: cancelToken,
      );
    } on DioException catch (error) {
      throw _mapDioError(error, secret: await _secureStore.readOllamaToken() ?? '');
    }
  }

  Future<String> _sendToProvider({
    required AiProvider provider,
    required String key,
    required String model,
    required List<Map<String, String>> messages,
    required String memory,
    required String ollamaBaseUrl,
    CancelToken? cancelToken,
  }) async {
    final instructions = defaultSystemPrompt(memory);
    late final Response<dynamic> response;

    switch (provider) {
      case AiProvider.openAi:
        _requireKey(key);
        response = await _dio.post(
          'https://api.openai.com/v1/responses',
          cancelToken: cancelToken,
          options: Options(headers: {
            'Authorization': 'Bearer $key',
            'Content-Type': 'application/json',
          }),
          data: {
            'model': model,
            'instructions': instructions,
            'input': messages,
            'max_output_tokens': 1500,
            'store': false,
          },
        );
        _validateResponseSize(response.data);
        return _parseOpenAiResponse(response.data);

      case AiProvider.gemini:
        _requireKey(key);
        final contents = messages.map((item) => {
          'role': item['role'] == 'assistant' ? 'model' : 'user',
          'parts': [{'text': item['content']}],
        }).toList();
        while (contents.isNotEmpty && contents.first['role'] == 'model') {
          contents.removeAt(0);
        }
        if (contents.isEmpty) throw const AiGatewayException('برای Gemini یک پیام کاربر لازم است.');
        response = await _dio.post(
          'https://generativelanguage.googleapis.com/v1beta/models/${Uri.encodeComponent(model)}:generateContent',
          cancelToken: cancelToken,
          options: Options(headers: {'x-goog-api-key': key, 'Content-Type': 'application/json'}),
          data: {
            'systemInstruction': {'parts': [{'text': instructions}]},
            'contents': contents,
            'generationConfig': {'temperature': 0.7, 'maxOutputTokens': 1500},
          },
        );
        _validateResponseSize(response.data);
        return _parseGeminiResponse(response.data);

      case AiProvider.groq:
      case AiProvider.openRouter:
        _requireKey(key);
        final url = provider == AiProvider.groq
            ? 'https://api.groq.com/openai/v1/chat/completions'
            : 'https://openrouter.ai/api/v1/chat/completions';
        response = await _dio.post(
          url,
          cancelToken: cancelToken,
          options: Options(headers: {
            'Authorization': 'Bearer $key',
            'Content-Type': 'application/json',
            if (provider == AiProvider.openRouter) 'X-Title': 'Nova Companion Mobile 5.0',
          }),
          data: {
            'model': model,
            'messages': [
              {'role': 'system', 'content': instructions},
              ...messages,
            ],
            'temperature': 0.7,
            'max_tokens': 1500,
          },
        );
        _validateResponseSize(response.data);
        return _parseChatCompletionsResponse(response.data);

      case AiProvider.ollama:
        final base = validateOllamaBaseUrl(ollamaBaseUrl);
        response = await _dio.post(
          '$base/api/chat',
          cancelToken: cancelToken,
          options: Options(headers: {
            'Content-Type': 'application/json',
            if (key.isNotEmpty) 'Authorization': 'Bearer $key',
          }),
          data: {
            'model': model,
            'messages': [
              {'role': 'system', 'content': instructions},
              ...messages,
            ],
            'stream': false,
            'keep_alive': '5m',
            'options': {'num_ctx': 8192, 'num_predict': 1500, 'temperature': 0.7},
          },
        );
        _validateResponseSize(response.data);
        final data = _asMap(response.data);
        final message = data['message'];
        final answer = message is Map<dynamic, dynamic> ? message['content'] : null;
        if (answer is! String || answer.trim().isEmpty) {
          throw const AiGatewayException('Ollama پاسخ متنی معتبر برنگرداند.');
        }
        return answer.trim();
    }
  }

  static List<Map<String, String>> _normalizeMessages(List<Map<String, String>> messages) {
    final bounded = messages.length > 20 ? messages.sublist(messages.length - 20) : messages;
    final newestFirst = <Map<String, String>>[];
    var total = 0;
    // Walk backwards so the token/character budget never drops the newest turns.
    for (final message in bounded.reversed) {
      final role = message['role'];
      var content = message['content']?.trim() ?? '';
      if ((role != 'user' && role != 'assistant') || content.isEmpty) continue;
      if (content.length > _maxUserChars) content = '${content.substring(0, _maxUserChars)}\n[متن کوتاه شد]';
      if (total + content.length > 48000) break;
      newestFirst.add({'role': role!, 'content': content});
      total += content.length;
    }
    return newestFirst.reversed.toList(growable: false);
  }

  static void _requireKey(String key) {
    if (!isValidApiKey(key)) throw const AiGatewayException('کلید API معتبر نیست یا هنوز ذخیره نشده است.');
  }

  static Map<String, dynamic> _asMap(dynamic value) {
    if (value is Map<String, dynamic>) return value;
    if (value is Map<dynamic, dynamic>) return value.map((key, item) => MapEntry('$key', item));
    throw const AiGatewayException('ساختار پاسخ سرویس معتبر نیست.');
  }

  static String _parseOpenAiResponse(dynamic raw) {
    final data = _asMap(raw);
    final output = data['output'];
    final parts = <String>[];
    if (output is List<dynamic>) {
      for (final item in output) {
        if (item is! Map<dynamic, dynamic> || item['type'] != 'message') continue;
        final content = item['content'];
        if (content is! List<dynamic>) continue;
        for (final part in content) {
          if (part is Map<dynamic, dynamic> && part['type'] == 'output_text' && part['text'] is String) {
            parts.add(part['text'] as String);
          }
        }
      }
    }
    final answer = parts.join('\n').trim();
    if (answer.isNotEmpty) return answer;
    final fallback = data['output_text'];
    if (fallback is String && fallback.trim().isNotEmpty) return fallback.trim();
    throw const AiGatewayException('پاسخی از OpenAI دریافت نشد.');
  }

  static String _parseGeminiResponse(dynamic raw) {
    final data = _asMap(raw);
    final candidates = data['candidates'];
    if (candidates is! List<dynamic> || candidates.isEmpty || candidates.first is! Map<dynamic, dynamic>) {
      throw const AiGatewayException('Gemini پاسخ متنی برنگرداند؛ وضعیت مدل یا سهمیه را بررسی کن.');
    }
    final content = (candidates.first as Map<dynamic, dynamic>)['content'];
    final parts = content is Map<dynamic, dynamic> ? content['parts'] : null;
    if (parts is! List<dynamic>) throw const AiGatewayException('ساختار پاسخ Gemini معتبر نیست.');
    final answer = parts.whereType<Map<dynamic, dynamic>>().map((part) => part['text'])
        .whereType<String>().join().trim();
    if (answer.isEmpty) throw const AiGatewayException('Gemini پاسخ متنی برنگرداند.');
    return answer;
  }

  static String _parseChatCompletionsResponse(dynamic raw) {
    final data = _asMap(raw);
    final choices = data['choices'];
    if (choices is! List<dynamic> || choices.isEmpty || choices.first is! Map<dynamic, dynamic>) {
      throw const AiGatewayException('پاسخ سرویس در قالب قابل‌خواندن نبود.');
    }
    final message = (choices.first as Map<dynamic, dynamic>)['message'];
    final content = message is Map<dynamic, dynamic> ? message['content'] : null;
    if (content is String && content.trim().isNotEmpty) return content.trim();
    if (content is List<dynamic>) {
      final text = content.whereType<Map<dynamic, dynamic>>().map((part) => part['text'])
          .whereType<String>().join('\n').trim();
      if (text.isNotEmpty) return text;
    }
    throw const AiGatewayException('پاسخ خالی یا با قالب پشتیبانی‌نشده از سرویس دریافت شد.');
  }

  static void _validateResponseSize(dynamic data) {
    final length = data is String
        ? data.length
        : (data is List<int> ? data.length : data.toString().length);
    if (length > _maxResponseBytes) throw const AiGatewayException('پاسخ سرویس بیش از حد مجاز بزرگ است.');
  }

  static AiGatewayException _mapDioError(DioException error, {String secret = ''}) {
    if (CancelToken.isCancel(error)) {
      return const AiGatewayException('درخواست متوقف شد.', isCancelled: true);
    }
    final status = error.response?.statusCode;
    if (status != null) {
      if (status == 401) return const AiGatewayException('کلید API پذیرفته نشد؛ کلید و Provider را بررسی کن.');
      if (status == 403) return const AiGatewayException('دسترسی این کلید به سرویس یا مدل مجاز نیست.');
      if (status == 404) return const AiGatewayException('مسیر سرویس یا مدل پیدا نشد.');
      if (status == 413) return const AiGatewayException('اندازهٔ درخواست بیش از حد مجاز است.');
      if (status == 429) return const AiGatewayException('محدودیت درخواست یا سهمیهٔ Provider فعال شده است.');
      final data = error.response?.data;
      if (data is Map<dynamic, dynamic>) {
        final errorObject = data['error'];
        final raw = errorObject is Map<dynamic, dynamic> ? errorObject['message'] : errorObject;
        if (raw is String && raw.isNotEmpty) {
          final safe = secret.isEmpty ? raw : raw.replaceAll(secret, '[کلید پنهان شد]');
          return AiGatewayException('سرویس HTTP $status: ${safe.substring(0, safe.length.clamp(0, 400).toInt())}');
        }
      }
      return AiGatewayException('سرویس با خطای HTTP $status پاسخ داد.');
    }
    return switch (error.type) {
      DioExceptionType.connectionTimeout => const AiGatewayException('مهلت اتصال تمام شد؛ اینترنت یا سرویس را بررسی کن.', isNetworkFailure: true),
      DioExceptionType.sendTimeout => const AiGatewayException('ارسال درخواست بیش از حد طول کشید.', isNetworkFailure: true),
      DioExceptionType.receiveTimeout => const AiGatewayException('دریافت پاسخ بیش از حد طول کشید.', isNetworkFailure: true),
      DioExceptionType.connectionError => const AiGatewayException('اتصال برقرار نشد؛ اینترنت یا نشانی سرویس را بررسی کن.', isNetworkFailure: true),
      DioExceptionType.badCertificate => const AiGatewayException('گواهی TLS معتبر نیست؛ اتصال ناامن رد شد.'),
      _ => const AiGatewayException('ارتباط با سرویس ناموفق بود. جزئیات محرمانه حذف شدند.', isNetworkFailure: true),
    };
  }

  static String validateOllamaBaseUrl(String raw) {
    final value = raw.trim().replaceFirst(RegExp(r'/+$'), '');
    final uri = Uri.tryParse(value);
    if (uri == null || !uri.hasScheme || uri.host.isEmpty || uri.userInfo.isNotEmpty ||
        uri.query.isNotEmpty || uri.fragment.isNotEmpty || (uri.path.isNotEmpty && uri.path != '/')) {
      throw const AiGatewayException('نشانی Ollama معتبر نیست. فقط یک Base URL ساده وارد کن.');
    }
    if (uri.scheme.toLowerCase() != 'https' || uri.host.isEmpty || uri.port < 1 || uri.port > 65535) {
      // Mobile builds intentionally reject cleartext HTTP, including unauthenticated LAN Ollama.
      throw const AiGatewayException('برای اتصال موبایل به Ollama فقط HTTPS مجاز است. از تونل امن یا reverse proxy دارای TLS استفاده کن.');
    }
    return value;
  }
}
