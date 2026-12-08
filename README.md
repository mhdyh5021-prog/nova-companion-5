# NOVA COMPANION 5.0

مخزن سورس و مسیر ساخت نسخهٔ Android برنامهٔ Nova Companion 5.0.

## وضعیت واقعی پروژه

| بخش | وضعیت |
|---|---|
| سورس Flutter Android | در آرشیو ZIP مخزن |
| حداقل نسخهٔ Android | Android 7.0 / API 24 |
| معماری هدف | ARM64 |
| خروجی تعریف‌شده | APK آزمایشی Debug |
| CI ساخت | GitHub Actions |
| تست Dart و تحلیل Flutter | در CI تعریف شده؛ نتیجه فقط پس از اجرای موفق قابل تأیید است |
| نصب روی گوشی واقعی | هنوز تأیید نشده |
| انتشار Google Play | آماده/تأییدشده محسوب نمی‌شود |

**مهم:** وجود Workflow یا گزارش بررسی ایستا به‌تنهایی به معنی ساخته‌شدن APK نیست. تا وقتی اجرای GitHub Actions با وضعیت موفق تمام نشده و Artifact قابل دریافت نباشد، APK تحویل‌شده محسوب نمی‌شود.

## شروع سریع

1. فایل `Nova_Companion_5.0_Android_Source.zip` را از ریشهٔ مخزن نگه دارید.
2. به [GitHub Actions](../../actions) بروید.
3. Workflow با نام **Nova Companion Android APK** را انتخاب کنید.
4. روی **Run workflow** بزنید.
5. پس از موفقیت کامل، Artifact با نام `Nova_Companion_5.0_Android_ARM64_Debug` را دانلود کنید.
6. فایل APK را روی دستگاه ARM64 با Android 7.0 یا بالاتر نصب و جداگانه آزمایش کنید.

در صورت شکست، Artifact با نام `Nova_Companion_5.0_Android_Build_Diagnostics` و گزارش `BUILD_ANDROID_REPORT.txt` را بررسی کنید. تست ناموفق نباید نادیده گرفته شود.

## کنترل کیفیت در CI

Workflow این مراحل را اجرا می‌کند:

- استخراج سورس Flutter از ZIP و پیدا کردن `mobile/pubspec.yaml`
- آماده‌سازی Java 17، Flutter و Android SDK
- `flutter pub get`
- `flutter analyze --fatal-infos`
- `flutter test --reporter expanded`
- ساخت APK با هدف `android-arm64`
- محاسبهٔ SHA-256 و تولید گزارش ساخت
- بارگذاری Artifact ساخت و Artifact عیب‌یابی

## اسناد پروژه

- [راهنمای موبایل و قابلیت‌ها](README_MOBILE_FA.md)
- [راهنمای ساخت APK در GitHub](BUILD_ANDROID_ON_GITHUB_FA.md)
- [گزارش آزمون و محدودیت‌ها](MOBILE_TEST_REPORT_FA.md)
- [گزارش بررسی سورس](AUDIT_REPORT_FA.md)
- [مشخصات چت، جست‌وجو و تحلیل عمیق](CHAT_SEARCH_DEEP_MODES_SPEC_FA.md)
- [گزارش پیاده‌سازی تجربه فضایی سه‌بعدی](NOVA_SPATIAL_IMPLEMENTATION_FA.md)
- [افزودن Nemotron Embedding و آماده‌سازی RAG](NEMOTRON_EMBEDDING_RAG_FA.md)

## امنیت و انتشار

- کلید API، Bearer Token، keystore و رمزهای امضا را در سورس یا ZIP قرار ندهید.
- برای انتشار عمومی باید Release keystore به‌صورت امن در GitHub Secrets/secure files تنظیم و فرآیند امضای Release جداگانه پیاده‌سازی و آزمایش شود.
- APK فعلی Debug-signed و فقط برای sideload/testing است.
- پیش از انتشار، رفتار ذخیره‌سازی امن، رمزگذاری داده، شبکه، مجوزها و بازیابی داده روی دستگاه واقعی بررسی شود.

## وضعیت و گزارش‌دهی

هر ادعای موفقیت باید به اجرای مشخص GitHub Actions و Artifact همان اجرا متصل باشد. گزارش‌های ایستا، اجرای تست‌های واقعی یا نصب روی دستگاه را جایگزین نمی‌کنند.
