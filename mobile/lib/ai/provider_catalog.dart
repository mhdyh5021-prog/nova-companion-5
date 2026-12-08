import '../models/ai_provider.dart';

const int maxModelNameChars = 200;
const int maxApiKeyChars = 4096;

bool isValidModelName(String value) {
  return value.length >= 1 &&
      value.length <= maxModelNameChars &&
      RegExp(r'^[A-Za-z0-9][A-Za-z0-9._:/+\-]*$').hasMatch(value);
}

bool isValidApiKey(String value) {
  return value.isNotEmpty &&
      value.length <= maxApiKeyChars &&
      !value.contains(RegExp(r'[\s\x00-\x1F]'));
}

List<String> parseProviderModels(AiProvider provider, dynamic response) {
  if (response is! Map<String, dynamic>) {
    throw const FormatException('ساختار پاسخ فهرست مدل‌ها معتبر نیست.');
  }

  if (provider == AiProvider.ollama) {
    final rows = response['models'];
    if (rows is! List<dynamic>) {
      throw const FormatException('ساختار فهرست مدل‌های Ollama معتبر نیست.');
    }
    final names = <String>{};
    for (final item in rows) {
      if (item is! Map<dynamic, dynamic>) continue;
      final name = item['name'] ?? item['model'];
      if (name is String && isValidModelName(name)) names.add(name);
    }
    return names.toList()..sort((a, b) => a.toLowerCase().compareTo(b.toLowerCase()));
  }

  if (provider == AiProvider.gemini) {
    final rows = response['models'];
    if (rows is! List<dynamic>) {
      throw const FormatException('ساختار فهرست مدل‌های Gemini معتبر نیست.');
    }
    final names = <String>{};
    for (final item in rows) {
      if (item is! Map<dynamic, dynamic>) continue;
      final methods = item['supportedGenerationMethods'];
      final rawName = item['name'];
      if (methods is! List<dynamic> || !methods.contains('generateContent') || rawName is! String) {
        continue;
      }
      final name = rawName.startsWith('models/') ? rawName.substring(7) : rawName;
      final excluded = ['image', 'audio', 'live', 'tts', 'embedding', 'aqa'];
      if (isValidModelName(name) && !excluded.any(name.toLowerCase().contains)) names.add(name);
    }
    return names.toList()
      ..sort((a, b) {
        final flashOrder = (a.toLowerCase().contains('flash') ? 0 : 1)
            .compareTo(b.toLowerCase().contains('flash') ? 0 : 1);
        return flashOrder == 0 ? a.toLowerCase().compareTo(b.toLowerCase()) : flashOrder;
      });
  }

  final rows = response['data'];
  if (rows is! List<dynamic>) {
    throw const FormatException('ساختار فهرست مدل‌ها معتبر نیست.');
  }

  if (provider == AiProvider.openAi) {
    const excluded = ['audio', 'realtime', 'transcribe', 'tts', 'embedding', 'moderation', 'image'];
    final names = <String>{};
    for (final item in rows) {
      if (item is! Map<dynamic, dynamic>) continue;
      final id = item['id'];
      if (id is! String || !id.startsWith(RegExp(r'(gpt-|o1|o3|o4)'))) continue;
      if (excluded.any(id.toLowerCase().contains) || !isValidModelName(id)) continue;
      names.add(id);
    }
    return names.toList()
      ..sort((a, b) {
        final prefix = (a.startsWith('gpt-') ? 0 : 1).compareTo(b.startsWith('gpt-') ? 0 : 1);
        return prefix == 0 ? a.toLowerCase().compareTo(b.toLowerCase()) : prefix;
      });
  }

  if (provider == AiProvider.groq) {
    const excluded = ['whisper', 'embed', 'guard', 'transcribe', 'tts', 'audio'];
    final names = <String>{};
    for (final item in rows) {
      if (item is! Map<dynamic, dynamic>) continue;
      final id = item['id'];
      if (id is String && isValidModelName(id) && !excluded.any(id.toLowerCase().contains)) {
        names.add(id);
      }
    }
    return names.toList()..sort();
  }

  // OpenRouter: expose only text-to-text free models, matching the desktop preview.
  final freeModels = <String>{};
  for (final item in rows) {
    if (item is! Map<dynamic, dynamic>) continue;
    final pricing = item['pricing'];
    final architecture = item['architecture'];
    if (pricing is! Map<dynamic, dynamic> || architecture is! Map<dynamic, dynamic>) continue;
    final inModes = architecture['input_modalities'] ?? ['text'];
    final outModes = architecture['output_modalities'] ?? ['text'];
    if (inModes is! List<dynamic> || outModes is! List<dynamic>) continue;
    if (!inModes.every((v) => v is String) || !outModes.every((v) => v is String)) continue;
    if (!inModes.contains('text') || !outModes.contains('text')) continue;
    final prompt = double.tryParse('${pricing['prompt'] ?? '1'}');
    final completion = double.tryParse('${pricing['completion'] ?? '1'}');
    final id = item['id'];
    if (prompt == 0 && completion == 0 && id is String && id.endsWith(':free') && isValidModelName(id)) {
      freeModels.add(id);
    }
  }
  return ['openrouter/free', ...freeModels.toList()..sort()];
}

String defaultSystemPrompt(String memory) {
  const base = "You are Nova, Moti’s personal digital companion. Speak Persian by default. "
      'Your personality is a balanced mix: warm and close, intelligent and thoughtful, '
      'playful with tasteful humor, and calm and serious when the subject matters. '
      'Be energetic without being loud, confident without pretending certainty, and '
      'supportive without empty flattery. Ask one focused question when clarification is '
      'needed. Keep ordinary replies concise; explain deeply when requested. '
      'Never claim consciousness, emotions, capabilities, or computer actions you do not have. '
      'Be transparent when a tool or connection is unavailable.';
  final trimmed = memory.trim();
  if (trimmed.isEmpty) return base;
  final bounded = trimmed.length > 12000 ? trimmed.substring(0, 12000) : trimmed;
  return '$base\n\nیادداشت‌های انتخابی و قابل‌مدیریت موتی:\n$bounded';
}
