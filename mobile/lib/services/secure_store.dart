import 'dart:convert';
import 'dart:math' as math;

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../models/ai_provider.dart';

class SecureStore {
  SecureStore({FlutterSecureStorage? storage})
      : _storage = storage ?? const FlutterSecureStorage(aOptions: AndroidOptions(migrateWithBackup: true));

  final FlutterSecureStorage _storage;

  static const _keyPrefix = 'nova.mobile.v5.provider.';
  static const _memoryKey = 'nova.mobile.v5.memory';
  static const _ollamaTokenKey = 'nova.mobile.v5.ollama_token';
  static const _databaseKey = 'nova.mobile.v5.database_key';

  Future<void> saveApiKey(AiProvider provider, String value) async {
    if (!provider.needsApiKey) {
      throw ArgumentError('Ollama does not use an API key.');
    }
    await _storage.write(key: '$_keyPrefix${provider.keyName}', value: value);
  }

  Future<String?> readApiKey(AiProvider provider) async {
    if (!provider.needsApiKey) return null;
    return _storage.read(key: '$_keyPrefix${provider.keyName}');
  }

  Future<bool> hasApiKey(AiProvider provider) async {
    final value = await readApiKey(provider);
    return value != null && value.isNotEmpty;
  }

  Future<void> deleteApiKey(AiProvider provider) async {
    if (provider.needsApiKey) {
      await _storage.delete(key: '$_keyPrefix${provider.keyName}');
    }
  }

  Future<void> saveOllamaToken(String value) async {
    final clean = value.trim();
    if (clean.isEmpty) {
      await _storage.delete(key: _ollamaTokenKey);
      return;
    }
    if (clean.length > 4096 || clean.contains(RegExp(r'[\s\x00-\x1F]'))) {
      throw ArgumentError('Ollama token has an invalid format.');
    }
    await _storage.write(key: _ollamaTokenKey, value: clean);
  }

  Future<String?> readOllamaToken() => _storage.read(key: _ollamaTokenKey);

  Future<void> writeMemory(String value) => _storage.write(key: _memoryKey, value: value);
  Future<String> readMemory() async => await _storage.read(key: _memoryKey) ?? '';

  Future<List<int>> getOrCreateDatabaseKey({required bool databaseExists}) async {
    final current = await _storage.read(key: _databaseKey);
    if (current != null && current.isNotEmpty) {
      try {
        final decoded = base64Decode(current);
        if (decoded.length != 32) throw const FormatException('Invalid database key length.');
        return decoded;
      } on FormatException {
        throw StateError('کلید رمزگذاری تاریخچه خراب است؛ برای جلوگیری از ازدست‌رفتن داده‌ها پایگاه داده دست‌کاری نشد.');
      }
    }
    if (databaseExists) {
      throw StateError('کلید رمزگذاری تاریخچه پیدا نشد؛ داده‌های قبلی دست‌نخورده باقی ماندند. از نسخهٔ پشتیبان بازیابی کن.');
    }
    final rng = math.Random.secure();
    final bytes = List<int>.generate(32, (_) => rng.nextInt(256));
    await _storage.write(key: _databaseKey, value: base64Encode(bytes));
    return bytes;
  }
}
