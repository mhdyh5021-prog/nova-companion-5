import 'package:shared_preferences/shared_preferences.dart';

import '../models/ai_provider.dart';

class MobilePreferences {
  const MobilePreferences({
    this.provider = AiProvider.openRouter,
    this.model = 'openrouter/free',
    this.ollamaBaseUrl = '',
    this.ollamaModel = '',
    this.localFallback = false,
    this.reducedMotion = false,
    this.shareMemoryWithCloud = false,
  });

  final AiProvider provider;
  final String model;
  final String ollamaBaseUrl;
  final String ollamaModel;
  final bool localFallback;
  final bool reducedMotion;
  final bool shareMemoryWithCloud;

  MobilePreferences copyWith({
    AiProvider? provider,
    String? model,
    String? ollamaBaseUrl,
    String? ollamaModel,
    bool? localFallback,
    bool? reducedMotion,
    bool? shareMemoryWithCloud,
  }) => MobilePreferences(
        provider: provider ?? this.provider,
        model: model ?? this.model,
        ollamaBaseUrl: ollamaBaseUrl ?? this.ollamaBaseUrl,
        ollamaModel: ollamaModel ?? this.ollamaModel,
        localFallback: localFallback ?? this.localFallback,
        reducedMotion: reducedMotion ?? this.reducedMotion,
        shareMemoryWithCloud: shareMemoryWithCloud ?? this.shareMemoryWithCloud,
      );
}

class PreferencesStore {
  static const _provider = 'nova.mobile.v5.provider';
  static const _model = 'nova.mobile.v5.model';
  static const _ollamaUrl = 'nova.mobile.v5.ollama_url';
  static const _ollamaModel = 'nova.mobile.v5.ollama_model';
  static const _fallback = 'nova.mobile.v5.local_fallback';
  static const _reduced = 'nova.mobile.v5.reduced_motion';
  static const _shareMemoryWithCloud = 'nova.mobile.v5.share_memory_with_cloud';

  Future<MobilePreferences> load() async {
    final prefs = SharedPreferencesAsync();
    final provider = await prefs.getString(_provider);
    final model = await prefs.getString(_model);
    final ollamaUrl = await prefs.getString(_ollamaUrl);
    final ollamaModel = await prefs.getString(_ollamaModel);
    final localFallback = await prefs.getBool(_fallback);
    final reducedMotion = await prefs.getBool(_reduced);
    final shareMemoryWithCloud = await prefs.getBool(_shareMemoryWithCloud);
    return MobilePreferences(
      provider: AiProviderX.fromKey(provider),
      model: model ?? 'openrouter/free',
      ollamaBaseUrl: ollamaUrl ?? '',
      ollamaModel: ollamaModel ?? '',
      localFallback: localFallback ?? false,
      reducedMotion: reducedMotion ?? false,
      shareMemoryWithCloud: shareMemoryWithCloud ?? false,
    );
  }

  Future<void> save(MobilePreferences value) async {
    final prefs = SharedPreferencesAsync();
    await prefs.setString(_provider, value.provider.keyName);
    await prefs.setString(_model, value.model);
    await prefs.setString(_ollamaUrl, value.ollamaBaseUrl);
    await prefs.setString(_ollamaModel, value.ollamaModel);
    await prefs.setBool(_fallback, value.localFallback);
    await prefs.setBool(_reduced, value.reducedMotion);
    await prefs.setBool(_shareMemoryWithCloud, value.shareMemoryWithCloud);
  }
}

/// Cloud providers receive saved personal memory only after explicit opt-in.
bool shouldIncludeMemoryInRequest(AiProvider provider, bool shareMemoryWithCloud) =>
    provider == AiProvider.ollama || shareMemoryWithCloud;
