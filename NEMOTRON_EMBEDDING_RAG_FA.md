# اتصال Embedding به NOVA 5.0

## انتخاب مناسب برای سیستم فعلی

سیستم هدف Windows 10 Pro build 19045 و NVIDIA RTX 3060 Ti با 8GB VRAM و درایور 617.42 است.

- برای این سیستم، مسیر پیشنهادی Ollama بومی ویندوز است؛ نیازی به WSL2 یا Docker نیست.
- برای رعایت سقف دانلود 3GB، مدل کوچک‌تر Google DeepMind یعنی EmbeddingGemma 2 نسخهٔ متنی 270M با تگ Ollama برابر `embeddinggemma-2:270m` انتخاب شده است. اندازهٔ این تگ حدود 304 تا 378 مگابایت است.
- مدل اصلی EmbeddingGemma 2 بیش از 100 زبان را پوشش می‌دهد، خروجی 768 بُعدی دارد و پنجرهٔ متنی آن 8192 توکن است. این ادعا تضمین کیفیت برابر برای همه زبان‌ها نیست؛ جست‌وجوی فارسی باید با نمونه‌های واقعی آزموده شود.
- برای کیفیت بازیابی، ورودی query با پیشوند `task: question answering | query:` و متن سند با `title: none | text:` ارسال می‌شود.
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
EmbeddingGemma 2 270M multilingual dense vectors
~~~

ماژول backend/app/embeddings.py دو provider دارد:
- ollama: مسیر بومی ویندوز، POST /api/embed، مدل پیش‌فرض embeddinggemma-2:270m.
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
ollama pull embeddinggemma-2:270m
~~~

تست مستقیم:

~~~powershell
$body = @{
  model = "embeddinggemma-2:270m"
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
NOVA_EMBEDDING_MODEL=embeddinggemma-2:270m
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
- https://ollama.com/library/embeddinggemma-2:270m
- https://github.com/ollama/ollama/releases/expanded_assets/v0.40.21
- https://docs.nvidia.com/nim/nemo-retriever/embedding/latest/support-matrix.html
