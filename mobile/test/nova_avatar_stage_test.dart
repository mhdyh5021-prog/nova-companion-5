// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nova_companion_mobile/ui/widgets/nova_avatar_stage.dart';

void main() {
  testWidgets('spatial avatar renders at the requested size', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: Center(
            child: NovaAvatarStage(size: 108, reducedMotion: true),
          ),
        ),
      ),
    );

    expect(find.byType(NovaAvatarStage), findsOneWidget);
    expect(find.byWidgetPredicate((widget) =>
        widget is SizedBox && widget.width == 108 && widget.height == 108),
      findsOneWidget);
    await tester.pumpAndSettle();
  });

  testWidgets('spatial avatar accepts thinking and happy states', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: NovaAvatarStage(size: 96, reducedMotion: true, mood: 'thinking'),
        ),
      ),
    );
    await tester.pump();
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: NovaAvatarStage(size: 96, reducedMotion: true, mood: 'happy'),
        ),
      ),
    );
    await tester.pump();
    expect(tester.takeException(), isNull);
  });
}
