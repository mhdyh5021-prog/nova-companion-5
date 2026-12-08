# Nova Companion 5.0

پروژه دستیار شخصی Nova شامل وب‌اپ/PWA، ابزار مدیریت شیفت، پایه بک‌اند FastAPI، ماژول مسیریاب هوش مصنوعی ویندوز و بسته سورس Flutter برای Android است.

## بخش‌ها

| مسیر | توضیح | وضعیت |
|---|---|---|
| `site/` | داشبورد فارسی، وظایف، یادداشت‌ها، تمرکز، بازی‌ها و PWA | نمونه وب محلی |
| `site/work-manager.html` | تقویم شیفت، ثبت کارکرد و برآورد حقوق قابل تنظیم | محلی؛ بدون sync |
| `backend/` | FastAPI و قرارداد /v1/chat | پایه API؛ بدون حساب و DB |
| `desktop/` | مسیریاب Ollama/Cloud برای Windows | ماژول مستقل، بدون UI کامل |
| `Nova_Companion_5.0_Android_Source.zip` | سورس Flutter و اسکریپت ساخت Android | سورس؛ APK تأییدشده نیست |

## اجرا و توسعه

### وب
محتویات پوشه `site` را روی میزبان استاتیک قرار بده. GitHub Pages با Workflow موجود از همین پوشه deploy می‌شود. در حالت محلی می‌توان از یک سرور فایل استاتیک استفاده کرد؛ Service Worker روی HTTPS یا localhost فعال می‌شود.

### Backend
از پوشه `backend`:
```bash
python -m pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --host 127.0.0.1 --port 8000
python -m pytest -q
```
مقادیر واقعی را فقط در محیط محلی یا Secretهای میزبان قرار بده. توکن مشترک فعلی برای انتشار چندکاربره مناسب نیست.

### Windows router
راهنمای فارسی در `desktop/README_FA.md` است. این ماژول به UI کامل ویندوز متصل نشده است. Ollama باید فقط روی loopback در دسترس باشد و fallback ابری به‌صورت پیش‌فرض خاموش است.

### Android
راهنماها:
- `README_MOBILE_FA.md`
- `BUILD_ANDROID_ON_GITHUB_FA.md`
- `MOBILE_TEST_REPORT_FA.md`

Workflow ساخت APK از سورس ZIP استفاده می‌کند. خروجی Debug برای آزمایش است، نه انتشار فروشگاهی. تا وقتی Workflow و نصب واقعی روی دستگاه موفق نشده‌اند، APK را تأییدشده فرض نکن.

## تست خودکار
- `site/tests/check-site.mjs`: نحو JavaScript در صفحات، شناسه‌های تکراری، دارایی‌های محلی، manifest و سیاست cache.
- `backend/tests/`: قرارداد API، URL Provider و تنظیمات rate limit.
- `desktop/tests/`: سیاست مسیریابی و اعتبارسنجی Cloud.
- `.github/workflows/`: اجرای بررسی‌های خودکار روی Pull Request.

## محدودیت‌های شناخته‌شده
- حساب Nova، DB و حافظه ابری هنوز وجود ندارند.
- وب، Android و Windows هنوز تجربه یکپارچه با حافظه مشترک ندارند.
- STT/TTS، مکالمه زنده، RAG و File Assistant کامل نیستند.
- GitHub Pages فقط فایل‌های استاتیک را میزبانی می‌کند و میزبان FastAPI نیست.

## امنیت
به `SECURITY_NOTES_FA.md` مراجعه کن. هیچ کلید یا رمز واقعی را در مخزن قرار نده.
