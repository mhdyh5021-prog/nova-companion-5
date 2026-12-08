import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../theme.dart';

/// A lightweight, procedural spatial avatar for the mobile companion UI.
/// It uses layered vector geometry and lighting so it remains dependency-free.
class NovaAvatarStage extends StatefulWidget {
  const NovaAvatarStage({
    super.key,
    this.size = 112,
    this.reducedMotion = false,
    this.mood = 'idle',
  });

  final double size;
  final bool reducedMotion;
  final String mood;

  @override
  State<NovaAvatarStage> createState() => _NovaAvatarStageState();
}

class _NovaAvatarStageState extends State<NovaAvatarStage>
    with SingleTickerProviderStateMixin {
  late final AnimationController _motion;

  @override
  void initState() {
    super.initState();
    _motion = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 10),
    );
    if (!widget.reducedMotion) _motion.repeat();
  }

  @override
  void didUpdateWidget(covariant NovaAvatarStage oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.reducedMotion && _motion.isAnimating) {
      _motion.stop();
    } else if (!widget.reducedMotion && !_motion.isAnimating) {
      _motion.repeat();
    }
  }

  @override
  void dispose() {
    _motion.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return SizedBox.square(
      dimension: widget.size,
      child: AnimatedBuilder(
        animation: _motion,
        builder: (context, _) => CustomPaint(
          painter: _SpatialAvatarPainter(
            progress: widget.reducedMotion ? .18 : _motion.value,
            mood: widget.mood,
          ),
        ),
      ),
    );
  }
}

class _SpatialAvatarPainter extends CustomPainter {
  const _SpatialAvatarPainter({required this.progress, required this.mood});

  final double progress;
  final String mood;

  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final c = Offset(w / 2, h * .48);
    final scale = math.min(w, h) / 112;
    canvas.save();
    canvas.translate((w - 112 * scale) / 2, (h - 112 * scale) / 2);
    canvas.scale(scale);

    // Atmospheric halo and distant particles.
    canvas.drawCircle(
      const Offset(56, 54),
      52,
      Paint()
        ..shader = RadialGradient(colors: [
          NovaTheme.purple.withValues(alpha: .28),
          NovaTheme.violet.withValues(alpha: .12),
          Colors.transparent,
        ]).createShader(const Rect.fromCircle(center: Offset(56, 54), radius: 52)),
    );
    for (var i = 0; i < 12; i++) {
      final a = progress * math.pi * 2 + i * math.pi / 6;
      final p = Offset(56 + math.cos(a) * (43 + (i % 3) * 3),
          54 + math.sin(a) * (35 + (i % 2) * 4));
      canvas.drawCircle(p, i.isEven ? 1.4 : .8,
          Paint()..color = (i.isEven ? NovaTheme.green : NovaTheme.purple).withValues(alpha: .8));
    }

    // Rear orbital rings create perspective around the character.
    _orbit(canvas, const Offset(56, 58), 43, 15, -.28, NovaTheme.purple, .65, 1.2);
    _orbit(canvas, const Offset(56, 58), 48, 13, .22, NovaTheme.green, .8, 1.35);

    // Shoulder silhouette and chest armor.
    final shoulders = Path()
      ..moveTo(13, 105)
      ..quadraticBezierTo(16, 82, 37, 78)
      ..lineTo(75, 78)
      ..quadraticBezierTo(98, 83, 100, 105)
      ..close();
    canvas.drawPath(
      shoulders,
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFF6B42A4), Color(0xFF17152D), Color(0xFF071A28)],
        ).createShader(const Rect.fromLTWH(12, 76, 90, 31)),
    );
    canvas.drawPath(
      shoulders,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1
        ..color = NovaTheme.purple.withValues(alpha: .85),
    );
    final chest = Path()
      ..moveTo(39, 83)
      ..quadraticBezierTo(56, 91, 73, 83)
      ..lineTo(81, 105)
      ..lineTo(31, 105)
      ..close();
    canvas.drawPath(chest, Paint()..color = const Color(0xFF111326));
    canvas.drawLine(const Offset(39, 91), const Offset(73, 91),
        Paint()..color = NovaTheme.green.withValues(alpha: .8)..strokeWidth = 1.4);

    // Neck and illuminated collar.
    canvas.drawRRect(
      RRect.fromRectAndRadius(const Rect.fromLTWH(46, 68, 20, 20), const Radius.circular(7)),
      Paint()..shader = const LinearGradient(colors: [Color(0xFF8B68B6), Color(0xFF20203A)]).createShader(const Rect.fromLTWH(46, 68, 20, 20)),
    );
    _orbit(canvas, const Offset(56, 84), 21, 5, 0, NovaTheme.green, .75, 1);

    // Head: dark outer shell, face plate, and side depth.
    canvas.drawOval(const Rect.fromLTWH(30, 9, 52, 67),
        Paint()..color = const Color(0xFF090D1D));
    canvas.drawOval(
      const Rect.fromLTWH(32, 10, 48, 64),
      Paint()
        ..shader = const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFB38DEB), Color(0xFF5E4B8C), Color(0xFF17233D)],
        ).createShader(const Rect.fromLTWH(32, 10, 48, 64)),
    );
    canvas.drawOval(const Rect.fromLTWH(37, 17, 39, 53),
        Paint()..color = const Color(0xFF17233D));
    canvas.drawOval(
      const Rect.fromLTWH(39, 19, 35, 48),
      Paint()
        ..shader = const RadialGradient(
          center: Alignment(-.45, -.55),
          colors: [Color(0xFFE8D9FF), Color(0xFF9B83C8), Color(0xFF35405E)],
        ).createShader(const Rect.fromLTWH(39, 19, 35, 48)),
    );

    // Hair/crown plate and luminous temple modules.
    final crown = Path()
      ..moveTo(31, 37)
      ..quadraticBezierTo(26, 9, 53, 7)
      ..quadraticBezierTo(83, 4, 82, 38)
      ..quadraticBezierTo(72, 22, 58, 23)
      ..quadraticBezierTo(43, 20, 31, 37)
      ..close();
    canvas.drawPath(crown, Paint()..color = const Color(0xFF090B1A));
    canvas.drawPath(crown, Paint()..style = PaintingStyle.stroke..strokeWidth = 1.2..color = NovaTheme.purple);
    for (final x in [30.0, 82.0]) {
      canvas.drawRRect(
        RRect.fromRectAndRadius(Rect.fromCenter(center: Offset(x, 43), width: 7, height: 19), const Radius.circular(4)),
        Paint()..color = const Color(0xFF182B42),
      );
      canvas.drawCircle(Offset(x, 43), 2.1, Paint()..color = NovaTheme.green);
    }

    // Eyes and expression.
    final eyeY = mood == 'thinking' ? 43.0 : 40.0;
    for (final x in [47.0, 65.0]) {
      canvas.drawOval(Rect.fromCenter(center: Offset(x, eyeY), width: 8, height: 4.5),
          Paint()..color = const Color(0xFF10172C));
      canvas.drawCircle(Offset(x, eyeY), 1.8,
          Paint()..color = const Color(0xFFBDFBFF)..maskFilter = const MaskFilter.blur(BlurStyle.normal, 2));
      canvas.drawCircle(Offset(x, eyeY), 1.1, Paint()..color = NovaTheme.green);
    }
    canvas.drawLine(const Offset(43, 34), const Offset(51, 33),
        Paint()..color = const Color(0xFF4B376C)..strokeWidth = 2.1..strokeCap = StrokeCap.round);
    canvas.drawLine(const Offset(61, 33), const Offset(69, 34),
        Paint()..color = const Color(0xFF4B376C)..strokeWidth = 2.1..strokeCap = StrokeCap.round);
    final mouth = Path()
      ..moveTo(49, 56)
      ..quadraticBezierTo(56, mood == 'happy' ? 63 : 59, 63, 56);
    canvas.drawPath(mouth, Paint()..style = PaintingStyle.stroke..strokeWidth = 1.5..strokeCap = StrokeCap.round..color = NovaTheme.green.withValues(alpha: .9));

    // Foreground orbit and small energy node.
    _orbit(canvas, const Offset(56, 58), 47, 12, .22 + progress * .12,
        NovaTheme.green, .95, 1.5);
    final nodeAngle = progress * math.pi * 2;
    final node = Offset(56 + math.cos(nodeAngle) * 47,
        58 + math.sin(nodeAngle) * 12);
    canvas.drawCircle(node, 2.4, Paint()..color = NovaTheme.green);
    canvas.drawCircle(node, 4.8,
        Paint()..color = NovaTheme.green.withValues(alpha: .18));

    // A small luminous Nova mark on the chest.
    final mark = Path()
      ..moveTo(51, 98)
      ..lineTo(56, 90)
      ..lineTo(61, 98);
    canvas.drawPath(mark, Paint()..style = PaintingStyle.stroke..strokeWidth = 1.7..strokeJoin = StrokeJoin.round..color = NovaTheme.purple);
    canvas.restore();
  }

  void _orbit(Canvas canvas, Offset center, double rx, double ry, double angle,
      Color color, double opacity, double stroke) {
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(angle);
    canvas.drawOval(
      Rect.fromCenter(center: Offset.zero, width: rx * 2, height: ry * 2),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = stroke
        ..color = color.withValues(alpha: opacity),
    );
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _SpatialAvatarPainter oldDelegate) =>
      oldDelegate.progress != progress || oldDelegate.mood != mood;
}
