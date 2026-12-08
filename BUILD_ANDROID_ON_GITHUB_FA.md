# ساخت APK بدون نصب ابزار توسعه روی رایانهٔ شخصی

این مخزن Workflow زیر را دارد:

`.github/workflows/android-apk.yml`

## پیش‌نیاز

سورس پروژه باید در یک Repository متعلق به کاربر روی GitHub قرار بگیرد و GitHub Actions برای آن Repository فعال باشد. هیچ Secret یا API Key برای ساخت Debug APK لازم نیست.

## روش اجرا

1. همین Repository را باز کن: `https://github.com/mhdyh5021-prog/nova-companion-5`.
2. فایل `Nova_Companion_5.0_Android_Source.zip` باید در ریشهٔ مخزن باشد؛ Workflow پروژهٔ Flutter را از داخل همین آرشیو استخراج می‌کند، بنابراین لازم نیست پوشهٔ `mobile/` در ریشهٔ مخزن وجود داشته باشد.
3. فایل `.github/workflows/android-apk.yml` باید در شاخهٔ پیش‌فرض `main` موجود باشد.
4. در GitHub وارد زبانهٔ **Actions** شو.
4. Workflow با نام **Nova Companion Android APK** را انتخاب کن.
5. **Run workflow** را بزن.
6. پس از پایان موفق Job، Artifact با نام `Nova_Companion_5.0_Android_ARM64_Debug` را از صفحهٔ اجرای Workflow دانلود کن.
7. فایل APK را روی دستگاه Android 7.0/API 24 یا بالاتر نصب کن.

هر Push که آرشیو سورس، فایل‌های `mobile/` (در صورت انتقال سورس به ریشه)، یا Workflow را تغییر دهد نیز Build را خودکار اجرا می‌کند.

## چه چیزی ساخته می‌شود؟

- APK مخصوص ARM64 با امضای Debug برای نصب و آزمایش محلی.
- گزارش Build و SHA-256.
- تست‌های Flutter و تحلیل ایستای Dart پیش از ساخت.

## محدودیت انتشار

این خروجی برای تست و نصب مستقیم است، نه انتشار Google Play. برای انتشار عمومی باید Release keystore را خارج از سورس نگهداری، به‌صورت GitHub Actions Secrets/secure files تنظیم، سپس Release build و امضای آن جداگانه پیکربندی شود. فایل keystore و رمز آن را هرگز داخل ZIP یا Repository قرار نده.

## عیب‌یابی

اگر Workflow شکست خورد، Artifact با نام `Nova_Companion_5.0_Android_Build_Diagnostics` یا گزارش `BUILD_ANDROID_REPORT.txt` را بررسی کن. تست شکست‌خورده نباید دور زده شود تا APK به‌زور ساخته شود.
