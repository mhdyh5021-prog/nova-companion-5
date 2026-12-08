import 'package:cryptography_flutter/cryptography_flutter.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'ai/ai_gateway.dart';
import 'app/nova_controller.dart';
import 'data/encrypted_chat_store.dart';
import 'services/preferences_store.dart';
import 'services/secure_store.dart';
import 'ui/screens/home_screen.dart';
import 'ui/theme.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  FlutterCryptography.enable();
  final secureStore = SecureStore();
  final preferencesStore = PreferencesStore();
  final controller = NovaController(
    secureStore: secureStore,
    preferencesStore: preferencesStore,
    chatStore: EncryptedChatStore(secureStore: secureStore),
    gateway: AiGateway(secureStore: secureStore),
  );
  runApp(NovaMobileApp(controller: controller));
}

class NovaMobileApp extends StatelessWidget {
  const NovaMobileApp({super.key, required this.controller});
  final NovaController controller;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Nova Companion',
      debugShowCheckedModeBanner: false,
      theme: NovaTheme.dark,
      locale: const Locale('fa', 'IR'),
      supportedLocales: const [Locale('fa', 'IR'), Locale('en', 'US')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      home: HomeScreen(controller: controller),
    );
  }
}
