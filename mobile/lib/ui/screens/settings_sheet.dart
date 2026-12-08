// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../../ai/ai_gateway.dart';
import '../../app/nova_controller.dart';
import '../../models/ai_provider.dart';
import '../theme.dart';

class SettingsSheet extends StatefulWidget {
  const SettingsSheet({super.key, required this.controller});
  final NovaController controller;

  @override
  State<SettingsSheet> createState() => _SettingsSheetState();
}

class _SettingsSheetState extends State<SettingsSheet> {
  late AiProvider _provider;
  late final TextEditingController _model;
  late final TextEditingController _apiKey;
  late final TextEditingController _ollamaUrl;
  late final TextEditingController _ollamaToken;
  late final TextEditingController _ollamaModel;
  late bool _fallback;
  late bool _reducedMotion;
  late bool _shareMemoryWithCloud;
  List<String> _models = [];
  List<String> _ollamaModels = [];
  bool _loadingModels = false;
  bool _saving = false;
  String? _status;
  bool _statusIsError = false;
  bool _showApiKey = false;
  bool _showOllamaToken = false;
  bool _ollamaExpanded = false;

  @override
  void initState() {
    super.initState();
    final value = widget.controller.preferences;
    _provider = value.provider;
    _model = TextEditingController(text: value.model);
    _apiKey = TextEditingController();
    _ollamaUrl = TextEditingController(text: value.ollamaBaseUrl);
    _ollamaToken = TextEditingController();
    _ollamaModel = TextEditingController(text: value.ollamaModel);
    _fallback = value.localFallback;
    _reducedMotion = value.reducedMotion;
    _shareMemoryWithCloud = value.shareMemoryWithCloud;
  }

  @override
  void dispose() {
    _model.dispose();
    _apiKey.dispose();
    _ollamaUrl.dispose();
    _ollamaToken.dispose();
    _ollamaModel.dispose();
    super.dispose();
  }

  Future<void> _fetchModels() async {
    setState(() {
      _loadingModels = true;
      _status = 'در حال بررسی اتصال و دریافت مدل‌ها…';
      _statusIsError = false;
    });
    try {
      final models = await widget.controller.fetchModels(
        provider: _provider,
        apiKey: _apiKey.text.trim().isEmpty ? null : _apiKey.text.trim(),
        ollamaBaseUrl: _ollamaUrl.text.trim(),
        ollamaToken: _ollamaToken.text.trim().isEmpty ? null : _ollamaToken.text.trim(),
      );
      if (!mounted) return;
      setState(() {
        _models = models;
        _status = '${models.length} مدل پیدا شد. یک مدل انتخاب کن.';
        _statusIsError = false;
        if (_model.text.trim().isEmpty && models.isNotEmpty) _model.text = models.first;
      });
    } on Object catch (error) {
      if (!mounted) return;
      setState(() {
        _status = error is AiGatewayException ? error.message : 'اتصال ناموفق بود: ${error.runtimeType}';
        _statusIsError = true;
      });
    } finally {
      if (mounted) setState(() => _loadingModels = false);
    }
  }

  Future<void> _save() async {
    setState(() {
      _saving = true;
      _status = 'در حال اعتبارسنجی و ذخیرهٔ امن تنظیمات…';
      _statusIsError = false;
    });
    try {
      await widget.controller.saveConnection(
        provider: _provider,
        model: _model.text.trim(),
        apiKey: _apiKey.text.trim(),
        ollamaBaseUrl: _ollamaUrl.text.trim(),
        ollamaToken: _ollamaToken.text.trim(),
        ollamaModel: _ollamaModel.text.trim(),
        localFallback: _fallback,
        reducedMotion: _reducedMotion,
        shareMemoryWithCloud: _shareMemoryWithCloud,
      );
      if (!mounted) return;
      Navigator.of(context).pop();
    } on Object catch (error) {
      if (!mounted) return;
      setState(() {
        _status = error is AiGatewayException ? error.message : error.toString();
        _statusIsError = true;
      });
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _ollamaUrlField() => TextField(
        controller: _ollamaUrl,
        keyboardType: TextInputType.url,
        autocorrect: false,
        textDirection: TextDirection.ltr,
        decoration: const InputDecoration(
          labelText: 'نشانی HTTPS سرور Ollama',
          hintText: 'https://ollama.example.com',
          helperText: 'HTTP ناامن پذیرفته نمی‌شود. برای رایانهٔ شخصی از تونل یا Reverse Proxy با TLS معتبر استفاده کن.',
        ),
      );

  Widget _ollamaTokenField() => TextField(
        controller: _ollamaToken,
        obscureText: !_showOllamaToken,
        autocorrect: false,
        enableSuggestions: false,
        textDirection: TextDirection.ltr,
        decoration: InputDecoration(
          labelText: 'توکن Bearer سرور (اختیاری)',
          hintText: 'در فضای امن اندروید ذخیره می‌شود',
          suffixIcon: IconButton(
            onPressed: () => setState(() => _showOllamaToken = !_showOllamaToken),
            icon: Icon(_showOllamaToken ? Icons.visibility_off : Icons.visibility),
          ),
        ),
      );

  Future<void> _fetchOllamaModels() async {
    setState(() {
      _loadingModels = true;
      _status = 'در حال بررسی سرور امن Ollama…';
      _statusIsError = false;
    });
    try {
      final models = await widget.controller.fetchModels(
        provider: AiProvider.ollama,
        ollamaBaseUrl: _ollamaUrl.text.trim(),
        ollamaToken: _ollamaToken.text.trim().isEmpty ? null : _ollamaToken.text.trim(),
      );
      if (!mounted) return;
      setState(() {
        _ollamaModels = models;
        _status = '${models.length} مدل محلی پیدا شد.';
        _statusIsError = false;
        if (_ollamaModel.text.trim().isEmpty && models.isNotEmpty) {
          _ollamaModel.text = models.first;
        }
      });
    } on Object catch (error) {
      if (!mounted) return;
      setState(() {
        _status = error is AiGatewayException ? error.message : 'اتصال ناموفق بود: ${error.runtimeType}';
        _statusIsError = true;
      });
    } finally {
      if (mounted) setState(() => _loadingModels = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: FractionallySizedBox(
        heightFactor: 0.94,
        child: Padding(
          padding: EdgeInsets.fromLTRB(20, 18, 20, bottomInset + 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  const Expanded(child: Text('تنظیمات نُوا', style: TextStyle(fontSize: 21, fontWeight: FontWeight.w900))),
                  IconButton(onPressed: () => Navigator.pop(context), icon: const Icon(Icons.close)),
                ],
              ),
              const Text('اتصال هوش مصنوعی', style: TextStyle(color: NovaTheme.green, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              Expanded(
                child: ListView(
                  padding: EdgeInsets.zero,
                  children: [
                    DropdownButtonFormField<AiProvider>(
                      initialValue: _provider,
                      decoration: const InputDecoration(labelText: 'سرویس هوش مصنوعی'),
                      items: AiProvider.values.map((provider) => DropdownMenuItem(value: provider, child: Text(provider.label))).toList(),
                      onChanged: _saving ? null : (value) {
                        if (value == null) return;
                        setState(() {
                          _provider = value;
                          _model.text = value.defaultModel;
                          _models = [];
                          _ollamaExpanded = value == AiProvider.ollama;
                          _status = null;
                        });
                      },
                    ),
                    const SizedBox(height: 14),
                    if (_provider.needsApiKey) ...[
                      TextField(
                        controller: _apiKey,
                        obscureText: !_showApiKey,
                        autocorrect: false,
                        enableSuggestions: false,
                        textDirection: TextDirection.ltr,
                        decoration: InputDecoration(
                          labelText: 'API Key',
                          hintText: 'کلید فقط در حافظهٔ امن اندروید ذخیره می‌شود',
                          suffixIcon: IconButton(
                            onPressed: () => setState(() => _showApiKey = !_showApiKey),
                            icon: Icon(_showApiKey ? Icons.visibility_off : Icons.visibility),
                          ),
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        widget.controller.currentProviderConfigured && widget.controller.preferences.provider == _provider && _apiKey.text.isEmpty
                            ? 'برای این سرویس کلید ذخیره‌شده وجود دارد؛ برای جایگزینی، کلید جدید وارد کن.'
                            : 'کلید از طریق Android Keystore-backed secure storage محافظت می‌شود.',
                        style: const TextStyle(color: NovaTheme.muted, fontSize: 11),
                      ),
                    ] else ...[
                      _ollamaUrlField(),
                      const SizedBox(height: 10),
                      _ollamaTokenField(),
                    ],
                    TextField(
                      controller: _model,
                      textDirection: TextDirection.ltr,
                      decoration: const InputDecoration(labelText: 'مدل فعال', hintText: 'نام دقیق مدل'),
                    ),
                    const SizedBox(height: 10),
                    OutlinedButton.icon(
                      onPressed: _loadingModels || _saving ? null : _fetchModels,
                      icon: _loadingModels
                          ? const SizedBox(width: 17, height: 17, child: CircularProgressIndicator(strokeWidth: 2))
                          : const Icon(Icons.sync_rounded),
                      label: const Text('بررسی اتصال و دریافت فهرست مدل‌ها'),
                    ),
                    if (_models.isNotEmpty) ...[
                      const SizedBox(height: 8),
                      const Text('مدل‌های قابل انتخاب', style: TextStyle(color: NovaTheme.muted, fontSize: 12, fontWeight: FontWeight.w700)),
                      const SizedBox(height: 6),
                      Wrap(
                        spacing: 7,
                        runSpacing: 7,
                        children: _models.take(36).map((model) => ChoiceChip(
                          label: Text(model, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 10)),
                          selected: _model.text == model,
                          onSelected: (_) => setState(() => _model.text = model),
                          selectedColor: NovaTheme.purple.withValues(alpha: 0.28),
                          side: const BorderSide(color: Color(0xFF45325C)),
                        )).toList(),
                      ),
                    ],
                    if (_provider != AiProvider.ollama) ...[
                      const SizedBox(height: 12),
                      ExpansionTile(
                        initiallyExpanded: _ollamaExpanded,
                        onExpansionChanged: (value) => setState(() => _ollamaExpanded = value),
                        tilePadding: EdgeInsets.zero,
                        collapsedIconColor: NovaTheme.muted,
                        iconColor: NovaTheme.green,
                        title: const Text('اتصال محلی Ollama برای جایگزینی', style: TextStyle(color: NovaTheme.green, fontWeight: FontWeight.w800)),
                        subtitle: const Text('اختیاری؛ فقط با HTTPS و تأیید فعال‌سازی', style: TextStyle(color: NovaTheme.muted, fontSize: 11)),
                        children: [
                          _ollamaUrlField(),
                          const SizedBox(height: 10),
                          _ollamaTokenField(),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _ollamaModel,
                            textDirection: TextDirection.ltr,
                            decoration: const InputDecoration(labelText: 'مدل محلی جایگزین', hintText: 'مثلاً qwen3.5:2b'),
                          ),
                          const SizedBox(height: 8),
                          OutlinedButton.icon(
                            onPressed: _loadingModels || _saving ? null : _fetchOllamaModels,
                            icon: const Icon(Icons.cloud_sync_outlined),
                            label: Text(_ollamaModels.isEmpty ? 'بررسی Ollama و دریافت مدل‌های محلی' : 'به‌روزرسانی مدل‌های Ollama (${_ollamaModels.length})'),
                          ),
                          if (_ollamaModels.isNotEmpty)
                            Wrap(
                              spacing: 7,
                              runSpacing: 7,
                              children: _ollamaModels.take(36).map((model) => ChoiceChip(
                                label: Text(model, textDirection: TextDirection.ltr, style: const TextStyle(fontSize: 10)),
                                selected: _ollamaModel.text == model,
                                onSelected: (_) => setState(() => _ollamaModel.text = model),
                                selectedColor: NovaTheme.purple.withValues(alpha: 0.28),
                              )).toList(),
                            ),
                          SwitchListTile(
                            contentPadding: EdgeInsets.zero,
                            title: const Text('جایگزینی محلی هنگام قطع شبکه'),
                            subtitle: const Text('فقط برای خطاهای شبکه؛ با فعال‌سازی تو، متن همان درخواست به Ollama محلی فرستاده می‌شود.', style: TextStyle(color: NovaTheme.muted, fontSize: 11)),
                            value: _fallback,
                            onChanged: (value) => setState(() => _fallback = value),
                            activeThumbColor: NovaTheme.green,
                          ),
                        ],
                      ),
                    ],
                    const Divider(height: 28),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('ارسال حافظه به سرویس ابری'),
                      subtitle: const Text('خاموش به‌صورت پیش‌فرض. با روشن‌کردن، متن حافظهٔ انتخابی همراه پیام به OpenAI، OpenRouter، Gemini یا Groq فرستاده می‌شود؛ در Ollama محلی، حافظه می‌تواند محلی استفاده شود.', style: TextStyle(color: NovaTheme.muted, fontSize: 11)),
                      value: _shareMemoryWithCloud,
                      onChanged: (value) => setState(() => _shareMemoryWithCloud = value),
                      activeThumbColor: NovaTheme.green,
                    ),
                    const Divider(height: 28),
                    SwitchListTile(
                      contentPadding: EdgeInsets.zero,
                      title: const Text('کاهش حرکت و انیمیشن'),
                      subtitle: const Text('برای دسترسی‌پذیری و مصرف کمتر باتری.', style: TextStyle(color: NovaTheme.muted, fontSize: 11)),
                      value: _reducedMotion,
                      onChanged: (value) => setState(() => _reducedMotion = value),
                      activeThumbColor: NovaTheme.green,
                    ),
                    if (_status != null) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: (_statusIsError ? Colors.redAccent : NovaTheme.green).withValues(alpha: 0.09),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: (_statusIsError ? Colors.redAccent : NovaTheme.green).withValues(alpha: 0.3)),
                        ),
                        child: Text(_status!, style: TextStyle(color: _statusIsError ? const Color(0xFFFFB9C6) : NovaTheme.green, fontSize: 12, height: 1.5)),
                      ),
                    ],
                    const SizedBox(height: 18),
                  ],
                ),
              ),
              FilledButton.icon(
                onPressed: _saving || _loadingModels ? null : _save,
                icon: _saving ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.verified_user_outlined),
                label: Text(_saving ? 'در حال ذخیره…' : 'اعتبارسنجی و ذخیرهٔ امن'),
              ),
              const SizedBox(height: 8),
              const Text('کلیدها در موبایل و با فضای امن سیستم‌عامل ذخیره می‌شوند؛ هیچ کلیدی در تنظیمات عادی یا کد برنامه قرار ندارد.', textAlign: TextAlign.center, style: TextStyle(color: NovaTheme.muted, fontSize: 10, height: 1.5)),
            ],
          ),
        ),
      ),
    );
  }
}
