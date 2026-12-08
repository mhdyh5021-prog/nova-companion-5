# اتصال Embedding به NOVA 5.0

## انتخاب مناسب برای سیستم فعلی

سیستم هدف Windows 10 Pro build 19045 و NVIDIA RTX 3060 Ti با 8GB VRAM و درایور 617.42 است.

- برای این سیستم، راهکار پیشنهادی Ollama بومی ویندوز + BGE-M3 است؛ نیازی به WSL2 یا Docker نیست.
- مستندات رسمی Ollama از Windows 10 22H2 یا جدیدتر و کارت NVIDIA با درایور سازگار پشتیبانی می‌کند.
- مدل bge-m3 در کتابخانهٔ Ollama حدود 1.2 GB است، بیش از 100 زبان را پشتیبانی می‌کند و context window آن 8192 توکن است.
- NVIDIA NIM روی WSL2 را برای این سیستم نصب نمی‌کنیم: پیش‌نیازهای رسمی آن Windows 11 23H2+ و GeForce RTX 40/50 را ذکر می‌کنند. سازگاری Compute Capability به‌تنهایی مجوز پشتیبانی رسمی NIM نیست.

## معماری این شاخه

~~~text
NOVA local backend
       |
       | authenticated POST /v1/embeddings
       v
FastAPI embedding adapter
       |
       | loopback only
       v
Ollama: http://127.0.0.1:11434/api/embed
       |
       v
BGE-M3 multilingual dense vectors
~~~

ماژول backend/app/embeddings.py دو provider دارد:
- ollama: مسیر بومی ویندوز، POST /api/embed، مدل پیش‌فرض bge-m3.
- nim: مسیر NVIDIA NIM با قرارداد OpenAI-compatible، فقط برای میزبان پشتیبانی‌شده.

انتخاب provider، URL و نام مدل فقط از متغیرهای محیطی بک‌اند خوانده می‌شود. کاربر نمی‌تواند مقصد شبکه یا مدل را در بدنهٔ درخواست تغییر دهد. Ollama با HTTP فقط روی loopback پذیرفته می‌شود. redirect HTTP دنبال نمی‌شود.

## راه‌اندازی محلی در Windows 10

این بستهٔ مستقل CLI را از انتشار رسمی Ollama می‌گیریم:

~~~text
ollama-windows-amd64.zip
Release: v0.40.21
SHA-256: fa72024c5efea1161a595d09838e045f2a100feb8ab0c01f4d5b3c9d92c64130
~~~

پیش از استخراج، SHA-256 باید با مقدار فوق تطبیق داده شود. سپس محتویات ZIP در مسیر برنامهٔ محلی NOVA قرار می‌گیرد و API سرویس باید روی 127.0.0.1:11434 پاسخ دهد.

مدل را دریافت کنید:

~~~powershell
ollama pull bge-m3
~~~

تست مستقیم:

~~~powershell
$body = @{
  model = "bge-m3"
  input = @("این یک آزمون بازیابی معنایی فارسی برای نوا است.")
} | ConvertTo-Json -Depth 4

Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/embed" -Method Post -ContentType "application/json" -Body $body
~~~

پاسخ باید دارای model و آرایهٔ embeddings باشد. مقدارهای عددی، ابعاد ثابت بردار و پاسخ واقعی روی سیستم باید کنترل شوند.

## تنظیم بک‌اند NOVA

در فایل محلی و خارج از Git، backend/.env:

~~~dotenv
NOVA_EMBEDDING_ENABLED=true
NOVA_EMBEDDING_PROVIDER=ollama
NOVA_EMBEDDING_BASE_URL=http://127.0.0.1:11434
NOVA_EMBEDDING_MODEL=bge-m3
NOVA_EMBEDDING_TIMEOUT_SECONDS=60
NOVA_EMBEDDING_MAX_BATCH=4
~~~

سپس بک‌اند را اجرا کنید. endpoint احراز‌شده:
- POST /v1/embeddings
- body با input و input_type=query برای پرسش
- برای index کردن سند از input_type=passage استفاده کنید.

Ollama در هر دو حالت query/passage از همان endpoint dense embedding استفاده می‌کند؛ input_type در قرارداد NOVA حفظ شده تا در صورت تعویض provider سازگار باقی بماند.

## وضعیت تکمیل و محدودیت‌ها

این شاخه تولید بردار را برای هر دو provider آماده می‌کند. اما vector store، chunking اسناد، ذخیرهٔ پایدار، حذف/به‌روزرسانی اسناد و retrieval نهایی هنوز پیاده‌سازی نشده‌اند. پس از تست live مدل، مرحله بعد اضافه کردن پایگاه برداری و pipeline کامل RAG است. این PR به‌تنهایی ادعای حافظه بلندمدت کامل نمی‌کند.

CI با HTTP mock اجرا می‌شود و به نصب Ollama یا NIM واقعی نیاز ندارد.

## منابع رسمی

- https://github.com/ollama/ollama/blob/main/docs/windows.mdx
- https://docs.ollama.com/api/embed
- https://ollama.com/library/bge-m3
- https://github.com/ollama/ollama/releases/expanded_assets/v0.40.21
- https://docs.nvidia.com/nim/nemo-retriever/embedding/latest/support-matrix.html
