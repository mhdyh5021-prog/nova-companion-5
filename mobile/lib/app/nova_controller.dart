import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../ai/ai_gateway.dart';
import '../ai/provider_catalog.dart';
import '../data/encrypted_chat_store.dart';
import '../models/ai_provider.dart';
import '../models/chat_message.dart';
import '../services/preferences_store.dart';
import '../services/secure_store.dart';

class NovaController extends ChangeNotifier {
  // Public named parameters intentionally keep their existing API names.
  // ignore: prefer_initializing_formals
  NovaController({
    required SecureStore secureStore,
    required PreferencesStore preferencesStore,
    required EncryptedChatStore chatStore,
    required AiGateway gateway,
  })  : _secureStore = secureStore,
        _preferencesStore = preferencesStore,
        _chatStore = chatStore,
        _gateway = gateway;

  final SecureStore _secureStore;
  final PreferencesStore _preferencesStore;
  final EncryptedChatStore _chatStore;
  final AiGateway _gateway;

  MobilePreferences preferences = const MobilePreferences();
  List<ChatMessage> messages = [];
  List<ConversationSummary> conversations = [];
  String? currentConversationId;
  String memory = '';
  bool initialized = false;
  bool busy = false;
  String? errorMessage;
  String connectionLabel = 'آمادهٔ تنظیم اتصال';
  bool currentProviderConfigured = false;
  bool usingLocalFallback = false;
  CancelToken? _activeRequest;
  bool _disposed = false;
  Completer<void>? _sendCompletion;

  void _notifySafely() {
    if (!_disposed) notifyListeners();
  }

  Future<void> initialize() async {
    try {
      await _chatStore.initialize();
      preferences = await _preferencesStore.load();
      memory = await _secureStore.readMemory();
      conversations = await _chatStore.listConversations();
      if (conversations.isEmpty) {
        currentConversationId = await _chatStore.createConversation();
        conversations = await _chatStore.listConversations();
      } else {
        currentConversationId = conversations.first.id;
      }
      await _loadCurrentMessages();
      await _refreshConnectionState();
      initialized = true;
    } catch (error) {
      errorMessage = error.toString();
      initialized = false;
    }
    _notifySafely();
  }

  Future<void> _loadCurrentMessages() async {
    final id = currentConversationId;
    messages = id == null ? [] : await _chatStore.messagesFor(id);
  }

  Future<void> _refreshConnectionState() async {
    if (preferences.provider.needsApiKey) {
      currentProviderConfigured = await _secureStore.hasApiKey(preferences.provider);
      connectionLabel = currentProviderConfigured ? 'کلید ذخیره شده' : 'نیازمند تنظیم API';
    } else {
      currentProviderConfigured = preferences.ollamaBaseUrl.isNotEmpty && preferences.model.isNotEmpty;
      connectionLabel = currentProviderConfigured ? 'مدل محلی تنظیم شده' : 'نیازمند نشانی امن Ollama';
    }
  }

  Future<List<String>> fetchModels({
    required AiProvider provider,
    String? apiKey,
    String? ollamaBaseUrl,
    String? ollamaToken,
  }) {
    return _gateway.fetchModels(
      provider: provider,
      apiKey: apiKey,
      ollamaBaseUrl: ollamaBaseUrl ?? preferences.ollamaBaseUrl,
      ollamaToken: ollamaToken,
    );
  }

  Future<void> saveConnection({
    required AiProvider provider,
    required String model,
    required String apiKey,
    required String ollamaBaseUrl,
    required String ollamaToken,
    required String ollamaModel,
    required bool localFallback,
    required bool reducedMotion,
    required bool shareMemoryWithCloud,
  }) async {
    if (!isValidModelName(model)) throw const AiGatewayException('نام مدل را به‌درستی وارد کن.');
    if (!isValidModelName(ollamaModel) && ollamaModel.trim().isNotEmpty) {
      throw const AiGatewayException('نام مدل Ollama معتبر نیست.');
    }

    String? newKey;
    if (provider.needsApiKey) {
      if (apiKey.trim().isNotEmpty) {
        if (!isValidApiKey(apiKey.trim())) throw const AiGatewayException('ساختار کلید API معتبر نیست.');
        newKey = apiKey.trim();
      } else if (!await _secureStore.hasApiKey(provider)) {
        throw const AiGatewayException('برای این سرویس باید کلید API وارد کنی.');
      }
    } else {
      AiGateway.validateOllamaBaseUrl(ollamaBaseUrl);
      if (model.trim().isEmpty) throw const AiGatewayException('مدل Ollama را وارد کن.');
    }
    if (localFallback && provider != AiProvider.ollama) {
      AiGateway.validateOllamaBaseUrl(ollamaBaseUrl);
      if (!isValidModelName(ollamaModel)) {
        throw const AiGatewayException('برای جایگزینی محلی، URL امن و نام مدل معتبر Ollama لازم است.');
      }
    }
    if (ollamaToken.trim().isNotEmpty && !isValidApiKey(ollamaToken.trim())) {
      throw const AiGatewayException('توکن احراز هویت Ollama معتبر نیست.');
    }

    final models = await _gateway.fetchModels(
      provider: provider,
      apiKey: newKey,
      ollamaBaseUrl: ollamaBaseUrl,
      ollamaToken: ollamaToken.trim().isEmpty ? null : ollamaToken.trim(),
    );
    if (localFallback && provider != AiProvider.ollama) {
      final localModels = await _gateway.fetchModels(
        provider: AiProvider.ollama,
        ollamaBaseUrl: ollamaBaseUrl,
        ollamaToken: ollamaToken.trim().isEmpty ? null : ollamaToken.trim(),
      );
      if (!localModels.contains(ollamaModel.trim())) {
        throw const AiGatewayException('مدل جایگزین در Ollama پیدا نشد؛ فهرست مدل‌های محلی را دوباره دریافت کن.');
      }
    }
    if (models.isEmpty) throw const AiGatewayException('هیچ مدل قابل‌استفاده‌ای از سرویس دریافت نشد.');
    if (!models.contains(model) && !(provider == AiProvider.openRouter && model == 'openrouter/free')) {
      throw const AiGatewayException('مدل انتخاب‌شده در فهرست سرویس پیدا نشد؛ ابتدا مدل معتبری انتخاب کن.');
    }

    if (provider.needsApiKey && newKey != null) {
      await _secureStore.saveApiKey(provider, newKey);
    }
    if (ollamaToken.trim().isNotEmpty) {
      await _secureStore.saveOllamaToken(ollamaToken.trim());
    }
    preferences = preferences.copyWith(
      provider: provider,
      model: model,
      ollamaBaseUrl: ollamaBaseUrl.trim(),
      ollamaModel: ollamaModel.trim(),
      localFallback: provider != AiProvider.ollama && localFallback,
      reducedMotion: reducedMotion,
      shareMemoryWithCloud: shareMemoryWithCloud,
    );
    await _preferencesStore.save(preferences);
    await _refreshConnectionState();
    errorMessage = null;
    _notifySafely();
  }

  Future<void> saveMemory(String value) async {
    final clean = value.trim();
    if (clean.length > 12000) throw const AiGatewayException('حافظه حداکثر می‌تواند ۱۲٬۰۰۰ نویسه باشد.');
    await _secureStore.writeMemory(clean);
    memory = clean;
    _notifySafely();
  }

  Future<void> newConversation() async {
    if (busy) cancelCurrentRequest();
    currentConversationId = await _chatStore.createConversation();
    messages = [];
    conversations = await _chatStore.listConversations();
    errorMessage = null;
    _notifySafely();
  }

  Future<void> selectConversation(String id) async {
    if (busy) cancelCurrentRequest();
    currentConversationId = id;
    await _loadCurrentMessages();
    errorMessage = null;
    _notifySafely();
  }

  Future<void> deleteConversation(String id) async {
    await _chatStore.deleteConversation(id);
    conversations = await _chatStore.listConversations();
    if (currentConversationId == id) {
      if (conversations.isEmpty) {
        currentConversationId = await _chatStore.createConversation();
        conversations = await _chatStore.listConversations();
      }
      currentConversationId = conversations.first.id;
      await _loadCurrentMessages();
    }
    _notifySafely();
  }

  Future<void> sendMessage(String rawText) async {
    final text = rawText.trim();
    if (text.isEmpty || busy) return;
    if (text.length > 12000) {
      errorMessage = 'پیام بیش از ۱۲٬۰۰۰ نویسه است.';
      _notifySafely();
      return;
    }
    if (!currentProviderConfigured) {
      errorMessage = preferences.provider.needsApiKey
          ? 'ابتدا کلید API سرویس را در تنظیمات ثبت کن.'
          : 'ابتدا نشانی HTTPS امن و مدل Ollama را تنظیم کن.';
      _notifySafely();
      return;
    }

    final conversationId = currentConversationId ?? await _chatStore.createConversation();
    currentConversationId = conversationId;
    final wasEmpty = messages.isEmpty;
    await _chatStore.addMessage(conversationId, 'user', text);
    messages = await _chatStore.messagesFor(conversationId);
    if (wasEmpty) await _chatStore.setConversationTitle(conversationId, text);
    conversations = await _chatStore.listConversations();

    busy = true;
    usingLocalFallback = false;
    errorMessage = null;
    connectionLabel = 'در حال دریافت پاسخ…';
    final token = CancelToken();
    final sendCompletion = Completer<void>();
    _sendCompletion = sendCompletion;
    _activeRequest = token;
    _notifySafely();

    final requestMemory = shouldIncludeMemoryInRequest(
      preferences.provider,
      preferences.shareMemoryWithCloud,
    ) ? memory : '';
    final context = messages.map((message) => <String, String>{
      'role': message.role,
      'content': message.content,
    }).toList();

    try {
      final answer = await _gateway.sendMessage(
        provider: preferences.provider,
        model: preferences.model,
        messages: context,
        memory: requestMemory,
        ollamaBaseUrl: preferences.ollamaBaseUrl,
        cancelToken: token,
      );
      await _chatStore.addMessage(conversationId, 'assistant', answer);
      connectionLabel = '${preferences.provider.label} پاسخ داد';
    } on AiGatewayException catch (error) {
      final canFallback = !error.isCancelled &&
          error.isNetworkFailure &&
          preferences.localFallback &&
          preferences.provider != AiProvider.ollama &&
          preferences.ollamaBaseUrl.isNotEmpty &&
          isValidModelName(preferences.ollamaModel);
      if (canFallback) {
        try {
          final answer = await _gateway.sendLocalFallback(
            model: preferences.ollamaModel,
            messages: context,
            memory: memory,
            ollamaBaseUrl: preferences.ollamaBaseUrl,
            cancelToken: token,
          );
          await _chatStore.addMessage(conversationId, 'assistant', answer);
          usingLocalFallback = true;
          connectionLabel = 'Ollama محلی پاسخ داد';
        } on Object catch (fallbackError) {
          errorMessage = 'اتصال اصلی و جایگزین محلی ناموفق بود: $fallbackError';
        }
      } else if (error.isCancelled) {
        connectionLabel = 'درخواست متوقف شد';
      } else {
        errorMessage = error.message;
        connectionLabel = 'خطا در ارتباط';
      }
    } on Object catch (error) {
      errorMessage = 'خطای کنترل‌نشده: ${error.runtimeType}';
      connectionLabel = 'خطا در برنامه';
    } finally {
      _activeRequest = null;
      busy = false;
      try {
        await _loadCurrentMessages();
        conversations = await _chatStore.listConversations();
      } catch (error) {
        errorMessage ??= 'بازیابی وضعیت گفت‌وگو پس از درخواست ناموفق بود: ${error.runtimeType}';
      }
      _notifySafely();
      if (!sendCompletion.isCompleted) sendCompletion.complete();
      if (identical(_sendCompletion, sendCompletion)) _sendCompletion = null;
    }
  }

  void cancelCurrentRequest() {
    _activeRequest?.cancel('user_cancelled');
  }

  @override
  void dispose() {
    if (_disposed) return;
    _disposed = true;
    _activeRequest?.cancel('controller_disposed');
    final pendingSend = _sendCompletion?.future;
    if (pendingSend == null) {
      unawaited(_chatStore.close());
    } else {
      unawaited(() async {
        await pendingSend;
        await _chatStore.close();
      }());
    }
    super.dispose();
  }
}
