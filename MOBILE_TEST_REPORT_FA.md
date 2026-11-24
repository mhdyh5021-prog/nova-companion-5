# گزارش آزمون Nova Companion Mobile 5.0 — به‌روزرسانی بستهٔ ساخت

## نتیجهٔ بررسی فعلی

- کنترل ایستای سورس موبایل: **۸۰ مورد موفق، صفر مورد ناموفق**.
- بررسی XML دارایی‌های Android: موفق.
- بررسی importهای نسبی Dart و وجود فایل‌ها: موفق.
- بررسی ایستای سیاست حافظه، Bearer Token، HTTPS برای Ollama، محدودیت Android API 24 و خاموش بودن Auto Backup: موفق.
- بررسی فایل GitHub Actions برای Windows Runner، Java، Flutter، اجرای اسکریپت ساخت، محرک دستی و Upload Artifact: موفق.
- تست‌های واحد دسکتاپ: **۹۶ از ۹۶ موفق** در محیط Linux.
- Preflight دسکتاپ، `py_compile` و `node --check`: موفق.

## موارد اجرا نشده

- `flutter pub get`: اجرا نشده.
- `flutter analyze`: اجرا نشده.
- ۱۳ تست Dart: اجرا نشده.
- تولید Android Gradle Host: اجرا نشده.
- ساخت APK: اجرا نشده.
- نصب و اجرای APK روی گوشی: اجرا نشده.
- اتصال زندهٔ Cloud Providerها از Android: اجرا نشده.
- اتصال زندهٔ Ollama از گوشی: اجرا نشده.
- رفتار Android Keystore روی دستگاه واقعی: اجرا نشده.
- رمزگذاری و بازیابی SQLite AES-GCM روی دستگاه واقعی: اجرا نشده.

## علت

در محیط ساخت حاضر فقط Java 21 موجود است؛ Flutter، Dart، Android SDK و Gradle در دسترس نیستند. وجود Java به‌تنهایی برای ساخت APK کافی نیست. بنابراین این تحویل APK ندارد و هیچ ادعایی دربارهٔ Build یا نصب موفق مطرح نمی‌کند.

## مسیر ساخت اضافه‌شده

Workflow در `.github/workflows/android-apk.yml` برای GitHub Actions آماده شده است. پس از قرارگرفتن سورس در Repository کاربر و اجرای Workflow، یک Windows Runner، Java 17، Flutter 3.50.1 و Android SDK را بررسی می‌کند؛ سپس `mobile/tools/build_android.ps1` را اجرا می‌کند. در صورت موفقیت، APK مخصوص ARM64 با امضای Debug به‌همراه SHA-256 به‌عنوان Artifact ذخیره می‌شود. راهنمای فارسی در `BUILD_ANDROID_ON_GITHUB_FA.md` است.

## محدودیت خروجی

APK خروجی این Pipeline، Debug-signed و مناسب sideload/testing است، نه انتشار فروشگاهی. برای انتشار عمومی باید Release keystore به‌صورت امن، خارج از سورس و در Secrets تنظیم شود.

## امنیت و داده

- API Keyها و کلید پایگاه داده با `flutter_secure_storage` نگهداری می‌شوند؛ رفتار Native Keystore در دستگاه واقعی هنوز باید تست شود.
- متن پیام‌ها و عنوان گفت‌وگو با AES-256-GCM به‌صورت رکوردی رمزگذاری می‌شوند؛ Metadata مانند Role و Timestamp در SQLite قابل خواندن می‌ماند. این SQLCipher یا رمزگذاری کامل فایل دیتابیس نیست.
- ارسال حافظه به Cloud پیش‌فرض خاموش است.
- HTTP ساده برای Ollama مسدود است؛ URL Ollama باید HTTPS معتبر باشد.
- Android Auto Backup خاموش است تا دیتابیس بدون کلید دستگاه به دستگاه دیگری Restore نشود.
