# ساخت APK بدون نصب ابزار توسعه روی رایانهٔ شخصی

این مخزن Workflow زیر را دارد:

`.github/workflows/android-apk.yml`

## پیش‌نیاز

سورس پروژه باید در یک Repository متعلق به کاربر روی GitHub قرار بگیرد و GitHub Actions برای آن Repository فعال باشد. هیچ Secret یا API Key برای ساخت Debug APK لازم نیست.

## روش اجرا

1. کل پوشهٔ `Nova_Companion_5.0` را در یک Repository خصوصی یا عمومی که خودت کنترل می‌کنی قرار بده.
2. مطمئن شو مسیرهای `mobile/` و `.github/workflows/android-apk.yml` در شاخهٔ پیش‌فرض Repository وجود دارند.
3. در GitHub وارد زبانهٔ **Actions** شو.
4. Workflow با نام **Nova Companion Android APK** را انتخاب کن.
5. **Run workflow** را بزن.
6. پس از پایان موفق Job، Artifact با نام `Nova_Companion_5.0_Android_ARM64_Debug` را از صفحهٔ اجرای Workflow دانلود کن.
7. فایل APK را روی دستگاه Android 7.0/API 24 یا بالاتر نصب کن.

هر Push که فایل‌های `mobile/` یا Workflow را تغییر دهد نیز Build را خودکار اجرا می‌کند.

## چه چیزی ساخته می‌شود؟

- APK مخصوص ARM64 با امضای Debug برای نصب و آزمایش محلی.
- گزارش Build و SHA-256.
- تست‌های Flutter و تحلیل ایستای Dart پیش از ساخت.

## محدودیت انتشار

این خروجی برای تست و نصب مستقیم است، نه انتشار Google Play. برای انتشار عمومی باید Release keystore را خارج از سورس نگهداری، به‌صورت GitHub Actions Secrets/secure files تنظیم، سپس Release build و امضای آن جداگانه پیکربندی شود. فایل keystore و رمز آن را هرگز داخل ZIP یا Repository قرار نده.

## عیب‌یابی

اگر Workflow شکست خورد، Artifact با نام `Nova_Companion_5.0_Android_Build_Diagnostics` یا گزارش `BUILD_ANDROID_REPORT.txt` را بررسی کن. تست شکست‌خورده نباید دور زده شود تا APK به‌زور ساخته شود.
