# Nova Companion Mobile 5.0 — Android

نسخهٔ موبایل Nova 5.0 به‌صورت یک کلاینت مستقل Flutter برای Android توسعه داده شده است. این برنامه از قراردادهای Provider نسخهٔ دسکتاپ پیروی می‌کند، اما به Python، WebView2 یا DPAPI ویندوز وابسته نیست.

## وضعیت این تحویل

- سورس Flutter: موجود
- رابط فارسی RTL و تم تیرهٔ بنفش/سبز: پیاده‌سازی شده
- چت و مدیریت چند گفت‌وگو: پیاده‌سازی شده
- اتصال Cloud به OpenAI، OpenRouter، Gemini و Groq: پیاده‌سازی شده در کد
- اتصال اختیاری Ollama از طریق HTTPS و Bearer token: پیاده‌سازی شده در کد
- کلیدهای API و کلید پایگاه داده: `flutter_secure_storage` با رمزگذاری Android (RSA-OAEP + AES-GCM)
- محتوای پیام‌ها و عنوان گفت‌وگو: AES-256-GCM با AAD مستقل برای هر رکورد
- تنظیمات غیرمحرمانه: `SharedPreferencesAsync`
- Orb متحرک سبک: Canvas/CustomPainter؛ مدل سه‌بعدی Rigged نیست
- تست‌های واحد Dart: اضافه شده، اما در این محیط اجرا نشده‌اند
- APK: در این محیط ساخته نشده؛ Flutter و Android SDK نصب نیستند و شبکهٔ بسته امکان دریافت آن‌ها را ندارد

## پیش‌نیاز ساخت

- Flutter 3.50.1 یا بالاتر (پروژه با Dart 3.14 و Flutter 3.50 طراحی شده است) (نسخهٔ رسمی 3.50 در ۱۱ نوامبر ۲۰۲۶ منتشر شده است)
- Dart همراه Flutter SDK
- Android Studio یا Android SDK Command-line Tools
- Android SDK Platform و Build Tools سازگار با Flutter نصب‌شده
- Java/JDK سازگار با Gradle نسخهٔ تولیدشده توسط Flutter
- Android دستگاه هدف: API 24 یا بالاتر؛ نسخهٔ `flutter_secure_storage` 11.x حداقل API 24 می‌خواهد.

## ساخت خودکار APK با GitHub Actions (بدون نصب Flutter روی رایانهٔ شخصی)

فایل Workflow در مسیر `.github/workflows/android-apk.yml` قرار دارد. برای استفاده، ریشهٔ همین پروژه را در یک GitHub Repository که خودت کنترل می‌کنی قرار بده؛ سپس از زبانهٔ Actions، Workflow با نام `Nova Companion Android APK` را با گزینهٔ `Run workflow` اجرا کن. این Workflow روی Windows Runner اجرا می‌شود، Java/Flutter را آماده می‌کند، مجوزهای Android SDK را می‌پذیرد، اسکریپت ساخت موجود را اجرا می‌کند و در صورت موفقیت APK ARM64 را به‌عنوان Artifact بارگذاری می‌کند.

راهنمای جزئیات: `BUILD_ANDROID_ON_GITHUB_FA.md`. ساخت GitHub تا زمانی که سورس را در Repository خودت قرار نداده و Workflow را اجرا نکرده‌ای، انجام‌شده محسوب نمی‌شود.

## ساخت APK آزمایشی در Windows

1. Flutter را نصب کن و `flutter\bin` را به PATH اضافه کن.
2. Android Studio را نصب و Android SDK را از SDK Manager آماده کن.
3. در ترمینال اجرا کن:

```powershell
flutter doctor -v
flutter doctor --android-licenses
```

4. پوشهٔ `mobile` را از سورس پروژه باز کن.
5. فایل زیر را اجرا کن:

```text
BUILD_ANDROID.bat
```

اسکریپت در صورت نبود پوشهٔ `android/`، میزبان استاندارد Android را با Flutter CLI می‌سازد، مجوز اینترنت را اضافه می‌کند، Android Auto Backup را غیرفعال می‌کند، cleartext HTTP را می‌بندد، حداقل Android API را روی 24 می‌گذارد، سپس این دستورات را اجرا می‌کند:

```powershell
flutter pub get
flutter analyze
flutter test --reporter expanded
flutter build apk --debug --target-platform android-arm64
```

خروجی در این مسیر قرار می‌گیرد:

```text
NOVA_ANDROID_OUTPUT\Nova_Companion_5.0_Android_arm64_Debug.apk
```

این APK با امضای Debug ساخته می‌شود و برای نصب آزمایشی/sideload است؛ نسخهٔ امضاشدهٔ انتشار فروشگاهی نیست. برای انتشار باید کلید امضای شخصی خارج از سورس نگهداری و Release Signing جداگانه تنظیم شود.

## اتصال Providerهای ابری

از تنظیمات Nova، Provider را انتخاب کن، API Key را وارد کن، فهرست مدل‌ها را دریافت کن، مدل را انتخاب و ذخیره کن. کلیدها در Android secure storage نگهداری می‌شوند و در SharedPreferences یا کد برنامه نوشته نمی‌شوند.

Providerها:

- OpenAI
- OpenRouter
- Google Gemini
- Groq

کلیدهای API از دستگاه مستقیماً به دامنهٔ رسمی Provider منتخب ارسال می‌شوند. ارسال حافظهٔ شخصی به Providerهای ابری به‌صورت پیش‌فرض خاموش است و فقط پس از فعال‌سازی صریح گزینهٔ «ارسال حافظه به سرویس ابری» در تنظیمات انجام می‌شود. برای Ollama، حافظه در مسیر محلی قابل استفاده است.

## اتصال امن Ollama روی رایانه

برنامهٔ Android نمی‌تواند با `127.0.0.1` به Ollama روی رایانهٔ Windows متصل شود؛ در گوشی، این آدرس خود گوشی است. برای استفاده از Ollama رایانه:

1. Ollama را روی رایانه اجرا کن.
2. سرویس را مستقیماً روی اینترنت عمومی منتشر نکن؛ API پیش‌فرض Ollama را نباید بدون حفاظت در معرض اینترنت گذاشت.
3. از VPN خصوصی مانند WireGuard/Tailscale به‌همراه Reverse Proxy دارای TLS معتبر و احراز هویت استفاده کن.
4. در تنظیمات موبایل، URL ریشهٔ HTTPS و در صورت نیاز Bearer Token را وارد کن.
5. فهرست مدل‌های محلی را دریافت کن و مدل را انتخاب کن.

موبایل عمداً HTTP ساده، حتی روی LAN، را رد می‌کند. گواهی TLS باید توسط Android قابل اعتماد باشد؛ برای گواهی self-signed نامعتبر، اعتبارسنجی TLS را خاموش نکن.

## نگهداری و رمزگذاری داده

- API Keyها، Bearer Token، کلید AES پایگاه داده و متن حافظه در `flutter_secure_storage` ذخیره می‌شوند.
- متن پیام‌ها و عنوان گفت‌وگو با AES-256-GCM و دادهٔ احراز هویت‌شدهٔ وابسته به شناسهٔ رکورد رمز می‌شوند.
- نقش پیام، شناسه‌ها و timestampهای SQLite برای مرتب‌سازی قابل مشاهده‌اند؛ این فایل، SQLCipher یا رمزگذاری کامل پایگاه داده نیست.
- تنظیمات غیرمحرمانه در SharedPreferences سیستم‌عامل ذخیره می‌شوند.
- Android Auto Backup غیرفعال است تا پایگاه دادهٔ رمزگذاری‌شده بدون کلید Keystore به دستگاه دیگری Restore نشود.
- حذف برنامه می‌تواند داده‌های برنامه و کلیدهای Keystore را حذف کند؛ پیش از حذف، قابلیت Backup امن باید جداگانه طراحی و تست شود.

## تست‌های اضافه‌شده

`test/provider_catalog_test.dart` شامل آزمون‌های اعتبارسنجی مدل و API Key، فیلتر فهرست مدل OpenAI/Gemini، مدل‌های Ollama و OpenRouter و ردکردن URL ناامن Ollama است.

## حریم خصوصی حافظه

- یادداشت‌های شخصی به‌صورت پیش‌فرض به هیچ Provider ابری ارسال نمی‌شوند.
- برای ارسال حافظه به Cloud باید گزینهٔ جداگانهٔ آن را در تنظیمات فعال کنی.
- حافظه هنگام استفاده از Ollama از مسیر تنظیم‌شدهٔ محلی ارسال می‌شود.
- متن پیام جاری برای پاسخ‌گویی به Provider انتخابی فرستاده می‌شود؛ این رفتار ذاتی چت ابری است.

## محدودیت‌های فعلی موبایل

این نسخهٔ Android هنوز شامل موارد زیر نیست:

- STT یا دسترسی میکروفون
- TTS و صدای فارسی
- Voice streaming و barge-in
- Lip Sync و آواتار زنانهٔ Rigged/VRM
- RAG و جست‌وجوی معنایی
- همگام‌سازی گفت‌وگو و حافظه با نسخهٔ Windows
- File Assistant و Automation Center
- ورود با حساب کاربری یا سرویس Backend مرکزی
- iOS Runner و تست iPhone

Orb فعلی یک نمایشگر متحرک دوبعدی/Canvas است و نباید به‌عنوان آواتار سه‌بعدی کامل معرفی شود.

## نسخه‌ها و وابستگی‌ها

نسخه‌های مستقیم در `pubspec.yaml` قفل‌شده/محدود شده‌اند. هنگام انتشار، `pubspec.lock` را همراه سورس و گزارش Build نگه دار. وابستگی‌های اصلی:

- `dio` برای HTTP و لغو درخواست
- `flutter_secure_storage` برای ذخیره‌سازی امن Android
- `sqflite` برای SQLite
- `cryptography` + `cryptography_flutter` برای AES-GCM و پیاده‌سازی native
- `shared_preferences` با API جدید `SharedPreferencesAsync`

## وضعیت تأیید

این تحویل، سورس توسعه‌ای Android و اسکریپت ساخت است. تا وقتی `flutter analyze`, `flutter test`, `flutter build apk`, نصب روی گوشی و تست Provider واقعی اجرا و ثبت نشده‌اند، هیچ APK یا قابلیت موبایلی را «تأییدشدهٔ نهایی» تلقی نکن.
