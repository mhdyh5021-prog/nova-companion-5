# راهنمای ساخت Nova Companion برای Android

## وضعیت

این پوشه سورس اپ Android است. APK در محیط فعلی ساخته نشده، چون Flutter/Dart SDK و Android SDK نصب نیستند. فایل `BUILD_ANDROID.bat` روی Windows، Flutter و Android Toolchain را بررسی می‌کند، در صورت نصب Python ممیزی ایستای سورس را اجرا می‌کند، پروژهٔ میزبان Android را در صورت نیاز می‌سازد، تنظیمات امنیتی Manifest و آیکون Nova را اعمال می‌کند، سپس `flutter pub get`، `flutter analyze`، تست‌ها و APK آزمایشی ARM64 را اجرا می‌کند.

## پیش‌نیازها

- Flutter 3.50.1 یا بالاتر و Dart همراه آن
- Android Studio یا Android SDK Command-line Tools
- Android SDK Platform/Build Tools سازگار با Flutter
- JDK سازگار با Gradle تولیدشده توسط Flutter
- دستگاه Android با ABI `arm64-v8a` و Android API 24 یا بالاتر

دلیل API 24: نسخهٔ `flutter_secure_storage` 11.x و `shared_preferences` 2.5.6 به Android API 24 یا بالاتر نیاز دارند.

## ساخت

1. Flutter و Android SDK را نصب کن.
2. در ترمینال اجرا کن: `flutter doctor -v`
3. مجوزهای Android را بپذیر: `flutter doctor --android-licenses`
4. وارد پوشهٔ `mobile` شو.
5. `BUILD_ANDROID.bat` را اجرا کن.
6. گزارش را در `BUILD_ANDROID_REPORT.txt` بخوان.
7. در صورت موفقیت، APK در `NOVA_ANDROID_OUTPUT` قرار می‌گیرد.

APK پیش‌فرض Debug-signed است و برای آزمایش/sideload است، نه انتشار Play Store. برای Release Signing باید keystore اختصاصی خارج از سورس و خارج از ZIP نگهداری شود.

## اتصال به سرویس‌ها

- OpenAI، OpenRouter، Gemini و Groq با API Key اختصاصی کار می‌کنند.
- Ollama موبایل باید از طریق HTTPS و ترجیحاً VPN خصوصی یا Reverse Proxy امن قابل دسترسی باشد. `127.0.0.1` روی گوشی به خود گوشی اشاره می‌کند، نه رایانهٔ Windows.
- توکن Bearer Ollama در هر دو درخواست فهرست مدل و تولید پاسخ ارسال می‌شود.
- حافظهٔ شخصی به سرویس‌های ابری به‌صورت پیش‌فرض ارسال نمی‌شود و گزینهٔ مجزای opt-in دارد.

## داده و امنیت

- کلیدهای Provider، توکن Ollama و کلید رمزگذاری SQLite در `flutter_secure_storage` نگهداری می‌شوند.
- پیام‌ها و عنوان گفتگو با AES-256-GCM و AAD وابسته به شناسهٔ رکورد رمز می‌شوند. نقش پیام و timestamp برای فهرست‌سازی در SQLite قابل مشاهده‌اند؛ این SQLCipher یا رمزگذاری تمام فایل DB نیست.
- Android Auto Backup در Manifest غیرفعال می‌شود تا DB رمزگذاری‌شده بدون کلید مربوط به Keystore به دستگاه دیگر منتقل نشود.
- گزینهٔ `migrateWithBackup` در `flutter_secure_storage` فقط پشتیبان موقت برای مهاجرت داخلی رمزگذاری Plugin است و با Android Auto Backup یکی نیست.
- اگر کلید DB وجود نداشته باشد اما DB قبلی موجود باشد، برنامه fail-closed می‌شود و DB را بازنویسی نمی‌کند.

## آزمون‌ها و محدودیت‌ها

`test/provider_catalog_test.dart` دارای ۱۳ تست منبع است؛ تا اجرای Flutter Test نتیجهٔ آن‌ها `NOT RUN` محسوب می‌شود. STT، TTS، streaming، barge-in، RAG، sync دسکتاپ/موبایل، آواتار Rigged و File Assistant هنوز پیاده‌سازی نشده‌اند.
