import 'dart:math' as math;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme.dart';

class NovaOrb extends StatefulWidget {
  const NovaOrb({super.key, this.size = 72, this.reducedMotion = false, this.mood = 'idle'});
  final double size;
  final bool reducedMotion;
  final String mood;

  @override
  State<NovaOrb> createState() => _NovaOrbState();
}

class _NovaOrbState extends State<NovaOrb> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(vsync: this, duration: const Duration(seconds: 12));
    if (!widget.reducedMotion) _controller.repeat();
  }

  @override
  void didUpdateWidget(covariant NovaOrb oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.reducedMotion && _controller.isAnimating) {
      _controller.stop();
    } else if (!widget.reducedMotion && !_controller.isAnimating) {
      _controller.repeat();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) => CustomPaint(
        size: Size.square(widget.size),
        painter: _OrbPainter(
          progress: widget.reducedMotion ? 0.18 : _controller.value,
          mood: widget.mood,
        ),
      ),
    );
  }
}

class _OrbPainter extends CustomPainter {
  const _OrbPainter({required this.progress, required this.mood});
  final double progress;
  final String mood;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.shortestSide * 0.29;
    final pulse = 1 + (mood == 'thinking' ? 0.04 : 0.015) * math.sin(progress * math.pi * 2);
    final glow = Paint()
      ..shader = RadialGradient(colors: [NovaTheme.purple.withValues(alpha: 0.24), NovaTheme.violet.withValues(alpha: 0.02), Colors.transparent])
          .createShader(Rect.fromCircle(center: center, radius: radius * 2.25));
    canvas.drawCircle(center, radius * 2.25, glow);

    // Soft contact shadow gives the sphere a floating, volumetric silhouette.
    canvas.drawCircle(
      center.translate(radius * .12, radius * .2),
      radius * 1.08,
      Paint()
        ..color = const Color(0xFF02020A).withValues(alpha: .58)
        ..maskFilter = MaskFilter.blur(BlurStyle.normal, radius * .22),
    );
    final sphere = Paint()
      ..shader = const RadialGradient(
        center: Alignment(-0.42, -0.48),
        radius: 0.96,
        colors: [
          Color(0xFFFFFFFF),
          Color(0xFFE5C8FF),
          Color(0xFFAA70F2),
          Color(0xFF57318A),
          Color(0xFF171126),
        ],
        stops: [0, 0.12, 0.34, 0.72, 1],
      ).createShader(Rect.fromCircle(center: center, radius: radius * pulse));
    canvas.drawCircle(center, radius * pulse, sphere);

    // Specular highlight and a subtle illuminated rim.
    canvas.drawOval(
      Rect.fromCenter(
        center: center.translate(-radius * .28, -radius * .43),
        width: radius * .52,
        height: radius * .2,
      ),
      Paint()
        ..shader = LinearGradient(
          colors: [Colors.white.withValues(alpha: .7), Colors.white.withValues(alpha: 0)],
        ).createShader(Rect.fromCenter(
          center: center.translate(-radius * .28, -radius * .43),
          width: radius * .52,
          height: radius * .2,
        )),
    );
    canvas.drawCircle(
      center,
      radius * pulse,
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = size.shortestSide * .012
        ..color = NovaTheme.purple.withValues(alpha: .5),
    );

    final orbitPaint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.shortestSide * 0.018
      ..color = NovaTheme.green.withValues(alpha: 0.8);
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(progress * math.pi * 2);
    canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: radius * 3.2, height: radius * 1.12), orbitPaint);
    canvas.restore();

    final secondOrbit = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = size.shortestSide * 0.012
      ..color = NovaTheme.purple.withValues(alpha: 0.75);
    canvas.save();
    canvas.translate(center.dx, center.dy);
    canvas.rotate(-progress * math.pi * 1.1 + 0.65);
    canvas.drawOval(Rect.fromCenter(center: Offset.zero, width: radius * 3.5, height: radius * 0.85), secondOrbit);
    canvas.restore();

    final dotAngle = progress * math.pi * 2;
    final dotCenter = center + Offset(math.cos(dotAngle) * radius * 1.58, math.sin(dotAngle) * radius * 0.55);
    canvas.drawCircle(dotCenter, size.shortestSide * 0.045, Paint()..color = NovaTheme.green);
  }

  @override
  bool shouldRepaint(covariant _OrbPainter oldDelegate) =>
      oldDelegate.progress != progress || oldDelegate.mood != mood;
}
