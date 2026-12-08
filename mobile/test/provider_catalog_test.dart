import 'package:flutter_test/flutter_test.dart';
import 'package:nova_companion_mobile/ai/ai_gateway.dart';
import 'package:nova_companion_mobile/ai/provider_catalog.dart';
import 'package:nova_companion_mobile/models/ai_provider.dart';
import 'package:nova_companion_mobile/services/preferences_store.dart';

void main() {
  group('input validation', () {
    test('accepts valid provider model identifiers', () {
      expect(isValidModelName('gpt-4.1'), isTrue);
      expect(isValidModelName('qwen3.5:2b'), isTrue);
      expect(isValidModelName('openrouter/free'), isTrue);
    });

    test('rejects malformed or oversized model identifiers', () {
      expect(isValidModelName(''), isFalse);
      expect(isValidModelName('../secret'), isFalse);
      expect(isValidModelName('model name with spaces'), isFalse);
      expect(isValidModelName(List<String>.filled(201, 'x').join()), isFalse);
    });

    test('rejects blank, whitespace-bearing and oversized API keys', () {
      expect(isValidApiKey(''), isFalse);
      expect(isValidApiKey('token with spaces'), isFalse);
      expect(isValidApiKey(List<String>.filled(4097, 'x').join()), isFalse);
      expect(isValidApiKey('sk-test-123'), isTrue);
    });
  });

  group('provider model parsing', () {
    test('filters audio-only and embedding OpenAI models', () {
      final models = parseProviderModels(AiProvider.openAi, {
        'data': [
          {'id': 'gpt-4.1'},
          {'id': 'gpt-4o-mini-audio'},
          {'id': 'text-embedding-3-small'},
          {'id': 'o3-mini'},
        ],
      });
      expect(models, containsAll(['gpt-4.1', 'o3-mini']));
      expect(models, isNot(contains('gpt-4o-mini-audio')));
      expect(models, isNot(contains('text-embedding-3-small')));
    });

    test('filters Gemini models to generateContent-capable text models', () {
      final models = parseProviderModels(AiProvider.gemini, {
        'models': [
          {'name': 'models/gemini-2.5-flash', 'supportedGenerationMethods': ['generateContent']},
          {'name': 'models/gemini-2.5-flash-tts', 'supportedGenerationMethods': ['generateContent']},
          {'name': 'models/gemini-embedding', 'supportedGenerationMethods': ['embedContent']},
        ],
      });
      expect(models, ['gemini-2.5-flash']);
    });

    test('extracts Ollama model names', () {
      final models = parseProviderModels(AiProvider.ollama, {
        'models': [
          {'name': 'qwen3.5:2b'},
          {'model': 'llama3.2:3b'},
          {'name': 'invalid model'},
        ],
      });
      expect(models, containsAll(['qwen3.5:2b', 'llama3.2:3b']));
      expect(models.length, 2);
    });

    test('always includes the OpenRouter free router and validates free models', () {
      final models = parseProviderModels(AiProvider.openRouter, {
        'data': [
          {
            'id': 'vendor/model:free',
            'pricing': {'prompt': '0', 'completion': '0'},
            'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']},
          },
          {
            'id': 'vendor/paid',
            'pricing': {'prompt': '0.1', 'completion': '0.2'},
            'architecture': {'input_modalities': ['text'], 'output_modalities': ['text']},
          },
        ],
      });
      expect(models, contains('openrouter/free'));
      expect(models, contains('vendor/model:free'));
      expect(models, isNot(contains('vendor/paid')));
    });

    test('rejects malformed provider catalog response', () {
      expect(
        () => parseProviderModels(AiProvider.ollama, {'models': 'not-a-list'}),
        throwsFormatException,
      );
    });
  });

  group('memory privacy defaults', () {
    test('never shares saved memory with cloud providers by default', () {
      for (final provider in [AiProvider.openAi, AiProvider.openRouter, AiProvider.gemini, AiProvider.groq]) {
        expect(shouldIncludeMemoryInRequest(provider, false), isFalse);
      }
    });

    test('shares cloud memory only after explicit opt-in', () {
      for (final provider in [AiProvider.openAi, AiProvider.openRouter, AiProvider.gemini, AiProvider.groq]) {
        expect(shouldIncludeMemoryInRequest(provider, true), isTrue);
      }
    });

    test('local Ollama can use memory without a cloud opt-in', () {
      expect(shouldIncludeMemoryInRequest(AiProvider.ollama, false), isTrue);
    });
  });

  group('Ollama endpoint security', () {
    test('accepts a simple HTTPS origin', () {
      expect(
        AiGateway.validateOllamaBaseUrl('https://ollama.example.com/'),
        'https://ollama.example.com',
      );
    });

    test('rejects cleartext HTTP, credentials and paths', () {
      expect(() => AiGateway.validateOllamaBaseUrl('http://10.0.0.2:11434'), throwsA(isA<AiGatewayException>()));
      expect(() => AiGateway.validateOllamaBaseUrl('https://user:pass@ollama.example.com'), throwsA(isA<AiGatewayException>()));
      expect(() => AiGateway.validateOllamaBaseUrl('https://ollama.example.com/private'), throwsA(isA<AiGatewayException>()));
    });
  });
}
