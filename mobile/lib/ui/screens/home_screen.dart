import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../../app/nova_controller.dart';
import '../../models/ai_provider.dart';
import '../theme.dart';
import '../widgets/message_bubble.dart';
import '../widgets/nova_orb.dart';
import '../widgets/nova_avatar_stage.dart';
import 'settings_sheet.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key, required this.controller});
  final NovaController controller;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  final TextEditingController _composer = TextEditingController();
  final ScrollController _scroll = ScrollController();
  int _lastMessageCount = 0;

  @override
  void initState() {
    super.initState();
    widget.controller.addListener(_onControllerChanged);
    unawaited(widget.controller.initialize());
  }

  void _onControllerChanged() {
    if (!mounted) return;
    if (widget.controller.messages.length != _lastMessageCount) {
      _lastMessageCount = widget.controller.messages.length;
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (_scroll.hasClients) {
          unawaited(_scroll.animateTo(
            _scroll.position.maxScrollExtent,
            duration: const Duration(milliseconds: 250),
            curve: Curves.easeOutCubic,
          ));
        }
      });
    }
    setState(() {});
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onControllerChanged);
    _composer.dispose();
    _scroll.dispose();
    widget.controller.dispose();
    super.dispose();
  }

  Future<void> _send() async {
    final text = _composer.text;
    if (text.trim().isEmpty || widget.controller.busy) return;
    _composer.clear();
    await widget.controller.sendMessage(text);
  }

  Future<void> _openSettings() async {
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: NovaTheme.panel,
      builder: (_) => SettingsSheet(controller: widget.controller),
    );
  }

  Future<void> _openMemoryEditor() async {
    final editor = TextEditingController(text: widget.controller.memory);
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      useSafeArea: true,
      backgroundColor: NovaTheme.panel,
      builder: (context) => Padding(
        padding: EdgeInsets.only(
          left: 20,
          right: 20,
          top: 22,
          bottom: MediaQuery.of(context).viewInsets.bottom + 20,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('حافظهٔ نُوا', style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            const Text('فقط یادداشت‌هایی را ذخیره کن که خودت انتخاب کرده‌ای. ارسال این متن به سرویس‌های ابری به‌صورت پیش‌فرض خاموش است و از تنظیمات می‌توانی آن را جداگانه فعال کنی.', style: TextStyle(color: NovaTheme.muted, height: 1.6)),
            const SizedBox(height: 14),
            TextField(
              controller: editor,
              minLines: 5,
              maxLines: 10,
              maxLength: 12000,
              textDirection: TextDirection.rtl,
              decoration: const InputDecoration(hintText: 'ترجیحات و نکته‌هایی که نُوا باید به خاطر بسپارد…'),
            ),
            const SizedBox(height: 12),
            FilledButton.icon(
              onPressed: () async {
                try {
                  await widget.controller.saveMemory(editor.text);
                  if (context.mounted) Navigator.pop(context);
                  if (mounted) _showSnack('حافظه ذخیره شد.');
                } catch (error) {
                  if (mounted) _showSnack(error.toString());
                }
              },
              icon: const Icon(Icons.save_outlined),
              label: const Text('ذخیرهٔ حافظه'),
            ),
          ],
        ),
      ),
    );
    editor.dispose();
  }

  void _showSnack(String text) {
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text, textDirection: TextDirection.rtl)));
  }

  @override
  Widget build(BuildContext context) {
    final controller = widget.controller;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: AnimatedBuilder(
        animation: controller,
        builder: (context, _) {
          if (!controller.initialized) {
            return Scaffold(
              body: Center(
                child: Padding(
                  padding: const EdgeInsets.all(28),
                  child: controller.errorMessage == null
                      ? const Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [NovaOrb(size: 112), SizedBox(height: 18), CircularProgressIndicator()],
                        )
                      : Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            const Icon(Icons.lock_outline, size: 42, color: NovaTheme.purple),
                            const SizedBox(height: 12),
                            const Text('بازیابی امن داده‌ها ناموفق بود', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
                            const SizedBox(height: 8),
                            Text(controller.errorMessage!, textAlign: TextAlign.center, style: const TextStyle(color: NovaTheme.muted)),
                            const SizedBox(height: 14),
                            FilledButton(onPressed: controller.initialize, child: const Text('تلاش دوباره')),
                          ],
                        ),
                ),
              ),
            );
          }
          return Scaffold(
            drawer: _buildDrawer(controller),
            appBar: AppBar(
              titleSpacing: 0,
              title: const Row(
                children: [
                  Text('NOVA', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 2.0)),
                  SizedBox(width: 6),
                  Text('COMPANION', style: TextStyle(fontSize: 10, letterSpacing: 1.2, color: NovaTheme.muted)),
                ],
              ),
              actions: [
                IconButton(tooltip: 'حافظه', onPressed: _openMemoryEditor, icon: const Icon(Icons.psychology_alt_outlined)),
                IconButton(tooltip: 'تنظیمات', onPressed: _openSettings, icon: const Icon(Icons.tune_rounded)),
                const SizedBox(width: 4),
              ],
            ),
            body: SafeArea(
              top: false,
              child: Column(
                children: [
                  _buildIdentityPanel(controller),
                  if (controller.errorMessage != null) _buildErrorBanner(controller.errorMessage!),
                  Expanded(child: _buildMessages(controller)),
                  _buildComposer(controller),
                ],
              ),
            ),
            floatingActionButton: FloatingActionButton.small(
              heroTag: 'new_chat_fab',
              backgroundColor: NovaTheme.panelRaised,
              foregroundColor: NovaTheme.green,
              onPressed: controller.busy ? null : controller.newConversation,
              child: const Icon(Icons.add_comment_outlined),
            ),
          );
        },
      ),
    );
  }

  Widget _buildIdentityPanel(NovaController controller) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 2, 16, 12),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(24),
          gradient: const LinearGradient(colors: [Color(0xFF21132F), Color(0xFF11101D)], begin: Alignment.topRight, end: Alignment.bottomLeft),
          border: Border.all(color: NovaTheme.purple.withValues(alpha: 0.28)),
        ),
        child: Row(
          children: [
            NovaAvatarStage(size: 108, reducedMotion: controller.preferences.reducedMotion, mood: controller.busy ? 'thinking' : 'idle'),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text('سلام موتی.', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 3),
                  const Text('من نُوا هستم؛ آماده‌ام.', style: TextStyle(color: NovaTheme.muted, fontSize: 12)),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 6,
                    runSpacing: 5,
                    children: [
                      _statusPill(controller.connectionLabel, controller.errorMessage == null ? NovaTheme.green : Colors.orangeAccent),
                      _statusPill(controller.preferences.provider.label, NovaTheme.purple),
                    ],
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _statusPill(String label, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
      decoration: BoxDecoration(color: color.withValues(alpha: 0.1), borderRadius: BorderRadius.circular(30), border: Border.all(color: color.withValues(alpha: 0.35))),
      child: Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: TextStyle(color: color, fontSize: 10, fontWeight: FontWeight.w700)),
    );
  }

  Widget _buildMessages(NovaController controller) {
    if (controller.messages.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 36),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.auto_awesome, size: 38, color: NovaTheme.purple.withValues(alpha: 0.75)),
              const SizedBox(height: 14),
              const Text('از کجا شروع کنیم؟', style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
              const SizedBox(height: 7),
              const Text('ایده‌پردازی، برنامه‌نویسی، موسیقی یا فقط یک گفت‌وگوی ساده.', textAlign: TextAlign.center, style: TextStyle(color: NovaTheme.muted, height: 1.7)),
              const SizedBox(height: 18),
              Wrap(
                alignment: WrapAlignment.center,
                spacing: 8,
                runSpacing: 8,
                children: [
                  _promptChip('برای موسیقی ایده بده'),
                  _promptChip('یک کار را برنامه‌ریزی کنیم'),
                  _promptChip('کد من را بررسی کن'),
                ],
              ),
            ],
          ),
        ),
      );
    }
    return ListView.builder(
      controller: _scroll,
      padding: const EdgeInsets.only(top: 8, bottom: 20),
      itemCount: controller.messages.length + (controller.busy ? 1 : 0),
      itemBuilder: (context, index) {
        if (index == controller.messages.length) {
          return const Padding(
            padding: EdgeInsets.all(18),
            child: Align(alignment: Alignment.centerRight, child: Row(mainAxisSize: MainAxisSize.min, children: [NovaOrb(size: 28, reducedMotion: true), SizedBox(width: 8), Text('نُوا در حال فکر کردن…', style: TextStyle(color: NovaTheme.muted, fontSize: 12))])),
          );
        }
        return MessageBubble(message: controller.messages[index]);
      },
    );
  }

  Widget _promptChip(String value) {
    return ActionChip(
      label: Text(value, style: const TextStyle(fontSize: 11)),
      backgroundColor: NovaTheme.panel,
      side: const BorderSide(color: Color(0xFF443258)),
      onPressed: () {
        _composer.text = value;
        _composer.selection = TextSelection.collapsed(offset: value.length);
      },
    );
  }

  Widget _buildErrorBanner(String message) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 8),
      padding: const EdgeInsets.all(11),
      decoration: BoxDecoration(color: const Color(0xFF3A1C2B), borderRadius: BorderRadius.circular(14), border: Border.all(color: Colors.redAccent.withValues(alpha: 0.25))),
      child: Text(message, style: const TextStyle(color: Color(0xFFFFC4D0), fontSize: 12), textDirection: TextDirection.rtl),
    );
  }

  Widget _buildComposer(NovaController controller) {
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 10, 12, 10),
      decoration: const BoxDecoration(color: NovaTheme.background, border: Border(top: BorderSide(color: Color(0xFF30223F)))),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.end,
        children: [
          Expanded(
            child: TextField(
              controller: _composer,
              minLines: 1,
              maxLines: 5,
              maxLength: 12000,
              buildCounter: (_, {required currentLength, required isFocused, maxLength}) => null,
              textDirection: TextDirection.rtl,
              textInputAction: TextInputAction.newline,
              decoration: const InputDecoration(hintText: 'برای نُوا بنویس…', contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 13)),
              onSubmitted: (_) => _send(),
            ),
          ),
          const SizedBox(width: 8),
          SizedBox(
            height: 50,
            width: 50,
            child: FilledButton(
              style: FilledButton.styleFrom(backgroundColor: controller.busy ? const Color(0xFF452C64) : NovaTheme.purple, padding: EdgeInsets.zero, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(17))),
              onPressed: controller.busy ? controller.cancelCurrentRequest : _send,
              child: Icon(controller.busy ? Icons.stop_rounded : Icons.arrow_upward_rounded, color: Colors.white),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildDrawer(NovaController controller) {
    return Drawer(
      backgroundColor: NovaTheme.panel,
      child: SafeArea(
        child: Column(
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(18, 24, 18, 18),
              child: Row(children: [NovaOrb(size: 54, reducedMotion: true), SizedBox(width: 12), Column(crossAxisAlignment: CrossAxisAlignment.start, children: [Text('NOVA COMPANION', style: TextStyle(fontWeight: FontWeight.w900, letterSpacing: 1.3)), SizedBox(height: 3), Text('نسخهٔ موبایل ۵.۰', style: TextStyle(color: NovaTheme.muted, fontSize: 11))])]),
            ),
            ListTile(leading: const Icon(Icons.add_comment_outlined, color: NovaTheme.green), title: const Text('گفت‌وگوی جدید'), onTap: () async { Navigator.pop(context); await controller.newConversation(); }),
            ListTile(leading: const Icon(Icons.tune_rounded), title: const Text('تنظیمات و مدل‌ها'), onTap: () { Navigator.pop(context); _openSettings(); }),
            ListTile(leading: const Icon(Icons.psychology_alt_outlined), title: const Text('حافظهٔ نُوا'), onTap: () { Navigator.pop(context); _openMemoryEditor(); }),
            const Divider(height: 24),
            const Padding(padding: EdgeInsets.symmetric(horizontal: 18, vertical: 6), child: Align(alignment: Alignment.centerRight, child: Text('گفت‌وگوهای اخیر', style: TextStyle(color: NovaTheme.muted, fontSize: 12, fontWeight: FontWeight.w700)))),
            Expanded(
              child: ListView.builder(
                itemCount: controller.conversations.length,
                itemBuilder: (context, index) {
                  final conversation = controller.conversations[index];
                  final selected = conversation.id == controller.currentConversationId;
                  return ListTile(
                    dense: true,
                    selected: selected,
                    selectedTileColor: NovaTheme.purple.withValues(alpha: 0.1),
                    leading: const Icon(Icons.chat_bubble_outline, size: 18),
                    title: Text(conversation.title, maxLines: 1, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12)),
                    onTap: () async { Navigator.pop(context); await controller.selectConversation(conversation.id); },
                    trailing: IconButton(
                      tooltip: 'حذف گفت‌وگو',
                      icon: const Icon(Icons.delete_outline, size: 18, color: NovaTheme.muted),
                      onPressed: controller.busy ? null : () async {
                        final ok = await showDialog<bool>(
                          context: context,
                          builder: (dialogContext) => AlertDialog(
                            title: const Text('حذف گفت‌وگو؟'),
                            content: const Text('این گفت‌وگو از حافظهٔ محلی برنامه پاک می‌شود.'),
                            actions: [TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('انصراف')), FilledButton(onPressed: () => Navigator.pop(dialogContext, true), child: const Text('حذف'))],
                          ),
                        );
                        if (ok == true) await controller.deleteConversation(conversation.id);
                      },
                    ),
                  );
                },
              ),
            ),
          ],
        ),
      ),
    );
  }
}
