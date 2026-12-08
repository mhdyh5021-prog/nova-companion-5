enum AiProvider { openAi, openRouter, gemini, groq, ollama }

extension AiProviderX on AiProvider {
  String get label => switch (this) {
        AiProvider.openAi => 'OpenAI',
        AiProvider.openRouter => 'OpenRouter',
        AiProvider.gemini => 'Google Gemini',
        AiProvider.groq => 'Groq',
        AiProvider.ollama => 'Ollama محلی',
      };

  String get keyName => switch (this) {
        AiProvider.openAi => 'OpenAI',
        AiProvider.openRouter => 'OpenRouter',
        AiProvider.gemini => 'Gemini',
        AiProvider.groq => 'Groq',
        AiProvider.ollama => 'Ollama',
      };

  bool get needsApiKey => this != AiProvider.ollama;

  String get defaultModel => switch (this) {
        AiProvider.openAi => '',
        AiProvider.openRouter => 'openrouter/free',
        AiProvider.gemini => '',
        AiProvider.groq => '',
        AiProvider.ollama => '',
      };

  static AiProvider fromKey(String? value) => AiProvider.values.firstWhere(
        (provider) => provider.keyName == value,
        orElse: () => AiProvider.openRouter,
      );
}
