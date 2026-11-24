# گزارش تحویل و بررسی سورس NOVA COMPANION 5.0 Android

- آرشیو اصلی سالم بود و ZIP CRC بدون خطا بررسی شد.
- اسکریپت `mobile/tools/verify_mobile_project.py` اجرا شد: 80 بررسی PASS، صفر FAIL.
- سورس پروژه Flutter/Dart است.
- Workflow ساخت ابری GitHub Actions از قبل در `.github/workflows/android-apk.yml` موجود است.
- فایل `mobile/SOURCE_SHA256SUMS.txt` یک اختلاف داشت؛ در این بسته Manifest بر اساس فایل‌های فعلی دوباره محاسبه شده است.
- Flutter/Dart در محیط فعلی نصب نیست؛ بنابراین `flutter pub get`, `flutter analyze`, تست‌های Dart و Build واقعی APK اجرا نشده‌اند.
- APK هنوز تولید یا روی گوشی واقعی آزمایش نشده است.
- خروجی Workflow فعلی ARM64 Debug است، نه Release برای انتشار عمومی.

این گزارش، بررسی سورس است و گواهی عملکرد روی دستگاه واقعی محسوب نمی‌شود.
