// ignore: deprecated_member_use
import 'package:flutter/material.dart';

class NovaTheme {
  static const background = Color(0xFF090611);
  static const panel = Color(0xFF151023);
  static const panelRaised = Color(0xFF211733);
  static const purple = Color(0xFFAA65F5);
  static const violet = Color(0xFF7135D7);
  static const green = Color(0xFF49E6AA);
  static const muted = Color(0xFFAA9ABF);
  static const text = Color(0xFFF4EDFF);

  static final dark = ThemeData(
    useMaterial3: true,
    brightness: Brightness.dark,
    scaffoldBackgroundColor: background,
    colorScheme: ColorScheme.fromSeed(
      seedColor: purple,
      brightness: Brightness.dark,
      primary: purple,
      secondary: green,
      surface: panel,
      error: const Color(0xFFFF687F),
    ),
    appBarTheme: const AppBarTheme(
      backgroundColor: background,
      foregroundColor: text,
      centerTitle: false,
      elevation: 0,
    ),
    cardTheme: CardThemeData(
      color: panel,
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(22),
        side: const BorderSide(color: Color(0xFF38284F)),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: const Color(0xFF100B1A),
      hintStyle: const TextStyle(color: muted),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: Color(0xFF38284F)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: Color(0xFF38284F)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(18),
        borderSide: const BorderSide(color: purple, width: 1.4),
      ),
    ),
    snackBarTheme: SnackBarThemeData(
      backgroundColor: panelRaised,
      contentTextStyle: const TextStyle(color: text),
      behavior: SnackBarBehavior.floating,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    dialogTheme: DialogThemeData(
      backgroundColor: panel,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
    ),
    dividerColor: const Color(0xFF342444),
    textTheme: const TextTheme(
      headlineSmall: TextStyle(color: text, fontWeight: FontWeight.w800),
      titleLarge: TextStyle(color: text, fontWeight: FontWeight.w800),
      titleMedium: TextStyle(color: text, fontWeight: FontWeight.w700),
      bodyLarge: TextStyle(color: text, height: 1.65),
      bodyMedium: TextStyle(color: text, height: 1.55),
      bodySmall: TextStyle(color: muted),
    ),
  );
}
