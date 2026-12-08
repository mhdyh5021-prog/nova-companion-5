import 'dart:convert';
import 'dart:io';

import 'package:cryptography/cryptography.dart';
import 'package:path/path.dart' as p;
import 'package:sqflite/sqflite.dart';
import 'package:uuid/uuid.dart';

import '../models/chat_message.dart';
import '../services/secure_store.dart';

class EncryptedChatStore {
  factory EncryptedChatStore({required SecureStore secureStore}) => EncryptedChatStore._(secureStore);

  EncryptedChatStore._(this._secureStore);

  final SecureStore _secureStore;
  final _uuid = const Uuid();
  final AesGcm _cipher = AesGcm.with256bits();
  Database? _database;
  SecretKey? _key;

  Future<void> initialize() async {
    if (_database != null) return;
    final dbDir = await getDatabasesPath();
    final dbPath = p.join(dbDir, 'nova_mobile_v5.db');
    final exists = await File(dbPath).exists();
    final keyBytes = await _secureStore.getOrCreateDatabaseKey(databaseExists: exists);
    _key = SecretKey(keyBytes);
    _database = await openDatabase(
      dbPath,
      version: 1,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE conversations (
            id TEXT PRIMARY KEY,
            title_cipher TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
          )
        ''');
        await db.execute('''
          CREATE TABLE messages (
            id TEXT PRIMARY KEY,
            conversation_id TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('user','assistant')),
            body_cipher TEXT NOT NULL,
            created_at TEXT NOT NULL,
            FOREIGN KEY(conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
          )
        ''');
        await db.execute('CREATE INDEX idx_messages_conversation ON messages(conversation_id, created_at)');
      },
      onConfigure: (db) async => db.execute('PRAGMA foreign_keys = ON'),
    );
  }

  Database get _db {
    final value = _database;
    if (value == null) throw StateError('EncryptedChatStore is not initialized.');
    return value;
  }

  Future<String> _encrypt(String plain, String aad) async {
    final key = _key;
    if (key == null) throw StateError('Database encryption key is unavailable.');
    final box = await _cipher.encrypt(
      utf8.encode(plain),
      secretKey: key,
      nonce: _cipher.newNonce(),
      aad: utf8.encode(aad),
    );
    return base64Encode(<int>[...box.nonce, ...box.cipherText, ...box.mac.bytes]);
  }

  Future<String> _decrypt(String encoded, String aad) async {
    final key = _key;
    if (key == null) throw StateError('Database encryption key is unavailable.');
    if (encoded.length > 64 * 1024) {
      throw const FormatException('Encrypted record exceeds the local safety limit.');
    }
    final packed = base64Decode(encoded);
    if (packed.length < 28) throw const FormatException('Encrypted record is truncated.');
    final nonce = packed.sublist(0, 12);
    final mac = packed.sublist(packed.length - 16);
    final cipherText = packed.sublist(12, packed.length - 16);
    final box = SecretBox(cipherText, nonce: nonce, mac: Mac(mac));
    final clear = await _cipher.decrypt(box, secretKey: key, aad: utf8.encode(aad));
    return utf8.decode(clear);
  }

  Future<String> createConversation({String title = 'گفتگوی جدید'}) async {
    final id = _uuid.v4();
    final now = DateTime.now().toUtc().toIso8601String();
    await _db.insert('conversations', {
      'id': id,
      'title_cipher': await _encrypt(title, 'conversation:$id:title'),
      'created_at': now,
      'updated_at': now,
    });
    return id;
  }

  Future<List<ConversationSummary>> listConversations() async {
    final rows = await _db.query('conversations', orderBy: 'updated_at DESC', limit: 100);
    final output = <ConversationSummary>[];
    for (final row in rows) {
      final id = row['id']! as String;
      final title = await _decrypt(row['title_cipher']! as String, 'conversation:$id:title');
      output.add(ConversationSummary(
        id: id,
        title: title,
        updatedAt: DateTime.parse(row['updated_at']! as String).toLocal(),
      ));
    }
    return output;
  }

  Future<void> setConversationTitle(String id, String title) async {
    final cleanTitle = title.trim();
    final bounded = cleanTitle.isEmpty
        ? 'گفتگوی جدید'
        : cleanTitle.substring(0, cleanTitle.length.clamp(0, 80).toInt());
    await _db.update(
      'conversations',
      {'title_cipher': await _encrypt(bounded, 'conversation:$id:title'), 'updated_at': DateTime.now().toUtc().toIso8601String()},
      where: 'id = ?',
      whereArgs: [id],
    );
  }

  Future<void> addMessage(String conversationId, String role, String content) async {
    if (role != 'user' && role != 'assistant') throw ArgumentError('Invalid chat role.');
    if (content.trim().isEmpty) return;
    if (content.length > 24000) throw ArgumentError('Message exceeds local storage limit.');
    final id = _uuid.v4();
    final now = DateTime.now().toUtc().toIso8601String();
    await _db.transaction((txn) async {
      await txn.insert('messages', {
        'id': id,
        'conversation_id': conversationId,
        'role': role,
        'body_cipher': await _encrypt(content, 'message:$id:body'),
        'created_at': now,
      });
      await txn.update('conversations', {'updated_at': now}, where: 'id = ?', whereArgs: [conversationId]);
    });
  }

  Future<List<ChatMessage>> messagesFor(String conversationId) async {
    final rows = await _db.query(
      'messages',
      where: 'conversation_id = ?',
      whereArgs: [conversationId],
      orderBy: 'created_at ASC',
      limit: 500,
    );
    final messages = <ChatMessage>[];
    for (final row in rows) {
      final id = row['id']! as String;
      messages.add(ChatMessage(
        id: id,
        conversationId: conversationId,
        role: row['role']! as String,
        content: await _decrypt(row['body_cipher']! as String, 'message:$id:body'),
        createdAt: DateTime.parse(row['created_at']! as String).toLocal(),
      ));
    }
    return messages;
  }

  Future<void> deleteConversation(String id) async {
    await _db.transaction((txn) async {
      await txn.delete('messages', where: 'conversation_id = ?', whereArgs: [id]);
      await txn.delete('conversations', where: 'id = ?', whereArgs: [id]);
    });
  }

  Future<void> close() async {
    await _database?.close();
    _database = null;
    _key = null;
  }
}
