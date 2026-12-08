// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../../models/chat_message.dart';
import '../theme.dart';

class MessageBubble extends StatelessWidget {
  const MessageBubble({super.key, required this.message});
  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    final user = message.isUser;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7, horizontal: 14),
      child: Row(
        mainAxisAlignment: user ? MainAxisAlignment.start : MainAxisAlignment.end,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (!user) ...[
            Container(
              width: 34,
              height: 34,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: NovaTheme.purple.withValues(alpha: 0.18),
                border: Border.all(color: NovaTheme.purple.withValues(alpha: 0.5)),
              ),
              child: const Icon(Icons.auto_awesome, size: 17, color: NovaTheme.green),
            ),
            const SizedBox(width: 8),
          ],
          Flexible(
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 15, vertical: 12),
              decoration: BoxDecoration(
                color: user ? const Color(0xFF2C1D43) : const Color(0xFF151023),
                borderRadius: BorderRadius.only(
                  topRight: const Radius.circular(19),
                  topLeft: const Radius.circular(19),
                  bottomRight: Radius.circular(user ? 5 : 19),
                  bottomLeft: Radius.circular(user ? 19 : 5),
                ),
                border: Border.all(color: user ? NovaTheme.purple.withValues(alpha: 0.35) : const Color(0xFF342444)),
              ),
              child: SelectableText(
                message.content,
                textDirection: _textDirection(message.content),
                style: const TextStyle(color: NovaTheme.text, height: 1.65, fontSize: 14.5),
              ),
            ),
          ),
          if (user) const SizedBox(width: 42),
        ],
      ),
    );
  }

  TextDirection _textDirection(String value) {
    final persian = RegExp(r'[\u0600-\u06FF]').hasMatch(value);
    return persian ? TextDirection.rtl : TextDirection.ltr;
  }
}
