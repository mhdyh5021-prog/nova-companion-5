# اتصال Nemotron Embedding به NOVA 5.0

## تصمیم سخت‌افزاری و محدودیت سیستم فعلی

سیستم فعلی هدف پروژه Windows 10 + RTX 3060 Ti 8GB است. دو جدول رسمی NVIDIA باید جداگانه تفسیر شوند:

- جدول مدل `nvidia/llama-nemotron-embed-1b-v2`، Compute Capability برابر 8.6 را با FP16 در ردهٔ optimized فهرست می‌کند؛ برای پیکربندی fallback نیز حدود 3.6 GiB حافظه GPU و 9 GB فضای دیسک درج شده است.
- اما راهنمای رسمی **NVIDIA NIM on WSL2** فقط Windows 11 build 23H2 یا جدیدتر و کارت‌های GeForce RTX سری 40 و 50 را در پیش‌نیازهای خود ذکر می‌کند.

بنابراین سازگاری kernel مدل با CC 8.6 به معنی پشتیبانی رسمی NIM روی Windows 10 + RTX 3060 Ti نیست. روی سیستم فعلی کاربر، نصب NIM از مسیر WSL2 رسماً پشتیبانی نمی‌شود و نباید با این راهنما اجرا شود. تا وقتی سیستم‌عامل/سخت‌افزار به ترکیب پشتیبانی‌شده تغییر نکند یا NVIDIA پشتیبانی تازه‌ای اعلام نکند، NIM را به‌عنوان راهکار نصب محلی پیشنهاد نمی‌کنیم.

برای محیط فعلی Windows 10، گزینهٔ اجرایی ساده‌تر استفاده از مدل embedding محلی از طریق Ollama است. کاتالوگ رسمی Ollama، مدل `bge-m3` را به‌عنوان مدل embedding چندزبانه با پشتیبانی بیش از 100 زبان و پنجرهٔ متنی 8192 توکن ارائه می‌کند. اندازهٔ دانلود فعلی در کتابخانهٔ Ollama حدود 1.2 GB درج شده است. این یک مسیر جایگزین است، نه همان مدل Nemotron.

## معماری پیاده‌سازی‌شده در این شاخه

## معماری پیاده‌سازی‌شده در این شاخه

```text
NOVA Desktop / Web / Android
        |
        | HTTPS + NOVA_API_TOKEN
        v
FastAPI: POST /v1/embeddings
        |
        | model / key فقط از Environment
        v
NVIDIA NIM: http://127.0.0.1:8001/v1/embeddings
        |
        v
query vectors / passage vectors
```

ماژول `backend/app/embeddings.py` با API سازگار OpenAI در NIM صحبت می‌کند. مسیر `query` برای متن پرسش و مسیر `passage` برای قطعات سند استفاده می‌شود. کلاینت، بردارها را بر اساس `index` مرتب می‌کند، مقادیر NaN/Inf را رد می‌کند و متن/کلید را در log نمی‌نویسد.

**محدودیت مهم:** این تغییر API تولید بردار را اضافه می‌کند؛ هنوز پایگاه برداری یا حافظه پایدار، chunking فایل‌ها، حذف/به‌روزرسانی اسناد و retrieval نهایی در این مخزن پیاده‌سازی نشده است. بنابراین تا زمان افزودن vector store و تست end-to-end، نباید ادعا شود که حافظه معنایی NOVA کامل شده است.

## راه‌اندازی NIM روی سیستم فعلی

این بخش عمداً به‌عنوان دستور نصب برای Windows 10 + RTX 3060 Ti ارائه نمی‌شود، زیرا پیش‌نیازهای رسمی NVIDIA NIM on WSL2 این ترکیب را پوشش نمی‌دهد. اجرای فرمان‌های Docker زیر روی سیستم فعلی توصیه نمی‌شود.

برای اجرای رسمی NIM ابتدا باید سیستم به یک پیکربندی پشتیبانی‌شده برسد؛ سپس پیش‌نیازهای WSL2، درایور NVIDIA، runtime کانتینر و مدل/مجوزهای دقیق نسخهٔ 2.5.0 از مستندات NVIDIA دوباره بررسی شوند. حتی در آن شرایط نیز شناسهٔ مدل سرو‌شده باید با خروجی `/v1/models` تطبیق داده شود.

## جایگزین پیشنهادی برای Windows 10: Ollama + BGE-M3

Ollama مدل `bge-m3` را با API محلی `POST http://127.0.0.1:11434/api/embed` ارائه می‌کند. روی دستگاهی که Ollama از قبل نصب است، پس از اتصال مجدد به رایانه می‌توان مدل را دریافت و آزمایش کرد:

```powershell
ollama pull bge-m3
```

سپس در PowerShell:

```powershell
$body = @{
  model = "bge-m3"
  input = @("این یک آزمون بازیابی معنایی فارسی برای نوا است.")
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/embed" -Method Post -ContentType "application/json" -Body $body
```

این تست باید یک بردار عددی برگرداند. اجرای واقعی و کیفیت بازیابی روی دستگاه کاربر هنوز آزمایش نشده است. در این شاخه، endpoint بک‌اند فعلاً کلاینت NVIDIA NIM را پیاده‌سازی می‌کند؛ اتصال provider به Ollama باید به‌عنوان تغییر جداگانه و با تست مستقل افزوده شود، نه اینکه صرفاً نشانی endpoint عوض شود.

## تنظیم بک‌اند NOVA

در `backend/.env` (فایل محلی و خارج از Git):

```dotenv
NOVA_EMBEDDING_ENABLED=true
NOVA_EMBEDDING_BASE_URL=http://127.0.0.1:8001/v1
NOVA_EMBEDDING_MODEL=nvidia/llama-nemotron-embed-1b-v2
NOVA_EMBEDDING_API_KEY=
NOVA_EMBEDDING_TIMEOUT_SECONDS=60
NOVA_EMBEDDING_MAX_BATCH=4
```

NIM محلی به Bearer key جداگانه نیاز ندارد؛ در استفاده از سرویس میزبانی‌شده/HTTPS، کلید ارائه‌دهنده را فقط در secret محیط بک‌اند بگذارید.

سپس بک‌اند را طبق `backend/README_FA.md` اجرا کنید. API عمومی NOVA به endpoint احراز‌شده زیر دسترسی دارد:

- `POST /v1/embeddings`
- body: `{"input":["متن پرسش"],"input_type":"query"}`
- برای index کردن سند از `"input_type":"passage"` استفاده کنید.

این endpoint از Bearer token فعلی NOVA استفاده می‌کند؛ این token فعلاً مدل احراز هویت ساده توسعه است، نه سامانه حساب کاربری چندکاربره. آن را در وب‌سایت عمومی یا APK قرار ندهید.

## آزمون

از پوشه `backend`:

```bash
pip install -r requirements.txt
pip install pytest pytest-asyncio
pytest -q
```

تست‌ها با HTTP mock اجرا می‌شوند و به NVIDIA NIM زنده نیاز ندارند. تست زنده باید جداگانه با `/v1/health/ready`، `/v1/models` و یک درخواست query/passage انجام شود.

## مراجع رسمی

- [صفحه NGC کانتینر Nemotron Embed 2.5.0](https://catalog.ngc.nvidia.com/orgs/nim/nvidia/containers/nemotron-embed/2.5.0)
- [جدول پشتیبانی GPU و مدل‌ها](https://docs.nvidia.com/nim/nemo-retriever/embedding/latest/support-matrix.html)
- [راهنمای راه‌اندازی و اجرای NIM](https://docs.nvidia.com/nim/nemo-retriever/embedding/latest/getting-started.html)
- [قرارداد API و input_type](https://docs.nvidia.com/nim/nemo-retriever/embedding/latest/use-the-api-openai.html)
