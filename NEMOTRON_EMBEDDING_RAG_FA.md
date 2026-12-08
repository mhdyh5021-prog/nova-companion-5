# اتصال Nemotron Embedding به NOVA 5.0

## تصمیم سخت‌افزاری

سیستم هدف این پروژه Windows 10 + RTX 3060 Ti 8GB است. طبق Support Matrix رسمی NVIDIA:

- RTX 3060 Ti بر پایه Compute Capability 8.6 است.
- مدل `nvidia/llama-nemotron-embed-1b-v2` برای Compute Capability 8.6 با FP16 در جدول پیکربندی‌های بهینه‌شده آمده است.
- پیکربندی fallback همین مدل به حدود 3.6 GiB حافظه GPU و 9 GB فضای دیسک (کانتینر و مدل با هم) نیاز دارد و سقف طول ورودی آن 4096 توکن است.
- مدل جدیدتر `Nemotron-3.5-Embed-1B` در فهرست GPUهای بهینه‌شده، RTX 3060 Ti را ندارد؛ بنابراین انتخاب پیش‌فرض این دستگاه نیست.
- مدل قدیمی `llama-nemotron-embed-1b-v2` در صفحه مدل میزبانی‌شده NVIDIA deprecated اعلام شده است. این پروژه از مسیر self-hosted NIM استفاده می‌کند؛ پیش از هر ارتقای نسخه باید پشتیبانی نسخه کانتینر و مدل دوباره بررسی شود.

این جدول تضمین عملکرد واقعی روی دستگاه کاربر نیست. اجرای عملی، مصرف حافظه و سرعت هنوز روی سیستم Windows 10 کاربر آزمایش نشده‌اند. هنگام اجرای هم‌زمان مدل گفت‌وگوی Ollama، حافظه GPU مشترک می‌شود؛ برای اولین آزمایش، batch کوچک و اجرای embedding به‌صورت نوبتی توصیه می‌شود.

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

## راه‌اندازی NIM در Windows 10

NVIDIA برای اجرای NIM روی RTX AI PC/Workstation استفاده از WSL2 را لازم می‌داند. Docker Desktop باید با backend مربوط به WSL2 و دسترسی GPU آماده باشد. قبل از ادامه، پشتیبانی GPU در WSL و Docker را جداگانه بررسی کنید.

1. یک حساب NVIDIA NGC بسازید و شرایط مجوز مدل/کانتینر را در صفحه NGC بپذیرید.
2. در توزیع Ubuntu داخل WSL2، یک NGC API key و یک Hugging Face token را فقط در shell امن خود تنظیم کنید؛ آن‌ها را در Git ذخیره نکنید.
3. به NGC login کنید:

```bash
export NGC_API_KEY="YOUR_NGC_API_KEY"
export HF_TOKEN="YOUR_HUGGING_FACE_TOKEN"
echo "$NGC_API_KEY" | docker login nvcr.io --username '$oauthtoken' --password-stdin
```

4. cache بسازید و کانتینر را با checkpoint سازگار با Compute Capability 8.6 اجرا کنید:

```bash
export IMG_NAME="nvcr.io/nim/nvidia/nemotron-embed:2.5.0"
export LOCAL_NIM_CACHE="$HOME/.cache/nova-nim"
mkdir -p "$LOCAL_NIM_CACHE/cache" "$LOCAL_NIM_CACHE/weights"

docker pull "$IMG_NAME"

docker run --rm --name nova-nemotron-embed \
  --gpus all \
  -p 127.0.0.1:8001:8000 \
  -e NIM_ENGINE_MODEL_NAME=nvidia/llama-nemotron-embed-1b-v2 \
  -e NIM_ENGINE_PRECISION=fp16 \
  -e HF_TOKEN \
  -v "$LOCAL_NIM_CACHE/cache:/opt/cache" \
  -v "$LOCAL_NIM_CACHE/weights:/model" \
  "$IMG_NAME"
```

اگر دانلود مدل از Hugging Face در دسترس نبود، روش دانلود NGC و متغیر `NIM_ENGINE_MODEL_DOWNLOAD_PROVIDER=ngc` را طبق راهنمای رسمی NIM تنظیم کنید. NGC_API_KEY برای pull کردن کانتینر لازم است؛ در روش دانلود وزن از NGC نیز همان کلید به کانتینر داده می‌شود. برای provider پیش‌فرض Hugging Face از HF_TOKEN استفاده می‌شود.

5. در ترمینال دیگر آماده بودن سرویس را بررسی کنید:

```bash
curl http://127.0.0.1:8001/v1/health/ready
curl http://127.0.0.1:8001/v1/models
```

شناسه واقعی مدل برگشتی از `/v1/models` باید با `NOVA_EMBEDDING_MODEL` یکسان باشد. در صورت تفاوت، مقدار پیکربندی را با شناسه سرو‌شده هماهنگ کنید.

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
