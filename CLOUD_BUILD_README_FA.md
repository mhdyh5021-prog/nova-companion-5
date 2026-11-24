# NOVA COMPANION 5.0 — بسته آماده ساخت ابری APK

## نکته مهم
این بسته سورس Flutter است، نه فایل APK. مسیر ساخت ابری از قبل با GitHub Actions تعریف شده است. برای اجرای آن باید خودتان یک مخزن GitHub در حساب خود ایجاد/انتخاب کنید؛ این بسته هیچ رمز، API Key یا دسترسی حسابی در خود ندارد.

## مراحل ساخت ابری بدون نصب Flutter روی رایانه
1. در GitHub یک Repository جدید بسازید (ترجیحاً Private).
2. محتوای این پوشه را در ریشه Repository قرار دهید؛ یعنی مسیرهای `.github/` و `mobile/` مستقیماً در ریشه باشند.
3. در GitHub به Actions بروید و در صورت درخواست، فعال‌سازی Actions را تأیید کنید.
4. Workflow با نام `Nova Companion Android APK` را باز کنید.
5. گزینه `Run workflow` را اجرا کنید.
6. صبر کنید مراحل Flutter analyze، تست‌ها و ساخت APK کامل شوند.
7. فقط اگر Workflow سبز و موفق شد، Artifact با نام `Nova_Companion_5.0_Android_ARM64_Debug` را دانلود کنید.
8. فایل APK داخل Artifact را روی گوشی ARM64 و Android 7/API 24 یا بالاتر نصب کنید. ممکن است لازم باشد نصب از منبع موردنظر را در Android فعال کنید.

## وضعیت فعلی
- Cloud build workflow موجود است.
- Providerهای OpenAI، OpenRouter، Gemini و Groq در سورس هستند.
- Ollama با URL HTTPS و Bearer Token اختیاری پشتیبانی می‌شود.
- گفتگوها در SQLite رمزگذاری‌شده ذخیره می‌شوند.
- کلیدها در فضای امن اندروید ذخیره می‌شوند.
- 80 بررسی ایستای پروژه در محیط بررسی موفق شدند.
- 13 تست Dart در سورس وجود دارند؛ هنوز در این محیط اجرا نشده‌اند.
- APK هنوز در این محیط ساخته یا روی گوشی نصب و تست نشده است.

## امنیت Ollama
برای اتصال گوشی به Ollama روی رایانه، آدرس امن HTTPS و احراز هویت تنظیم کنید. Ollama را بدون محافظت روی اینترنت عمومی منتشر نکنید. اگر گوشی و رایانه در یک شبکه محلی هستند، از VPN خصوصی یا Reverse Proxy امن استفاده کنید. تنظیمات فعلی پروژه HTTP ساده را نمی‌پذیرد.

## کلیدهای AI
برای ساخت APK به API Key نیاز نیست. پس از نصب، کلید سرویس انتخابی را داخل تنظیمات NOVA وارد کنید. کلید را در سورس، GitHub Repository یا فایل workflow قرار ندهید.

## خروجی و امضا
Workflow فعلی APK نوع Debug برای تست می‌سازد. این خروجی Release امضاشده برای Google Play نیست. برای انتشار عمومی باید Release signing با Keystore و GitHub Secrets به‌صورت جداگانه پیکربندی شود؛ Keystore را هرگز در Repository آپلود نکنید.

## اگر Build شکست خورد
از همان اجرای Workflow، Artifact تشخیصی `Nova_Companion_5.0_Android_Build_Diagnostics` و گزارش Build را دریافت کنید. خطاها را برای اصلاح ارسال کنید؛ تست‌ها را دور نزنید.
