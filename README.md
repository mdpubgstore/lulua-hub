# AI- @L-ai-dsh — صفحة الباركود + الملفات

صفحتان بلا بناء (HTML/CSS/JS فقط)، تُفتحان بباركود في نهاية الفيديوهات.

| الصفحة | الوظيفة |
|---|---|
| `index.html` | صفحة الباركود: الشعار، النبذة، أزرار الدردشة/الاستشارة/الملفات/المهارات/الطلبات + واتساب |
| `chat.html` | الدردشة الفورية كصفحة مستقلة (تُفتح تلقائيًا إن تعذّر JS) |
| `resources.html` | ملفات الشروحات والأدوات مع بحث وتصنيفات + زر توليد الباركود |

## التشغيل محليًا
```
cd ~/projects/lulua-hub
python -m http.server 8080
```
ثم `http://localhost:8080` (الباركود يحتاج رابطًا منشورًا).

## التعديل — ملف واحد: `content.js`
- `PROFILE`: الشعار، الاسم، الوصف، الحسابات، الأزرار، التذييل، رقم واتساب.
  - `url` فارغ = يظهر تنبيه «الرابط قريبًا».
  - `socials` / `main` / `grid`: كل زر = `label`, `icon`, `url` (+ `live`, `full`).
  - `CHAT`: إعدادات صفحة الدردشة (`api`, `model`, `system`, `greeting`, `suggestions`).
  - الأيقونات المتاحة: `globe`, `whatsapp`, `tiktok`, `instagram`, `youtube`, `chat`, `calendar`, `folder`, `brain`, `gift`.
- `SITE.items`: عناصر صفحة الملفات. النوع `video | file | tool | model | link`.
- الملفات المرفوعة في `assets/files/` واستخدم `assets/files/xxx.pdf`.

### الشعار
ضع صورتك في `assets/img/logo.png` (مربعة، خلفية كريمية أو شفافة). الشعار الحالي رسم مؤقت.

## الرابط الدائم
**https://mdpubgstore.github.io/lulua-hub/**

مستضاف مجانًا على GitHub Pages (لا ينتهي، ولا يحتاج تجديد):
- المستودع: `github.com/mdpubgstore/lulua-hub` (عام).
- النشر تلقائي عبر GitHub Actions عند كل `push` على `main`.
- المفتاح **غير موجود** في المستودع: يُحقن وقت البناء من `secrets.GEMINI_KEY`.

### نشر على استضافة أخرى (اختياري)
الموقع ثابت بالكامل، والدردشة تعمل مباشرة بلا سيرفر:
- **Vercel Drop**: `vercel.com/drop` → اختر ملف ZIP.
- **Netlify Drop**: `app.netlify.com/drop` → اختر ملف ZIP.

بعد النشر: افتح `resources.html` → **باركود الصفحة** → **تحميل PNG**.

## الدردشة
- المحرّك: Gemini مجاني مباشرة من المتصفح (مفتاح في `content.js` → `CHAT.key`).
- الموديل: `gemini-3.1-flash-lite` (سريع ومجاني، ويدعم الصور).
- **زر الصور 📎**: أرفق لقطة شاشة أو صورة (تُصغَّر تلقائيًا، حتى ١٥ م.ب) والمساعد يقرأها.
- **قراءة الروابط**: يفتح الصفحات العادية فعليًا (أداة urlContext من Gemini) ويلخّصها. تيك توك/إنستغرام/يوتيوب تحجب الجلب غالبًا → يطلب لقطة شاشة بصراحة.
- قواعد المساعد: لا يدّعي تصفّح الروابط أو الحسابات، ولا ينفي وجود منتج لمجرد عدم معرفته، ويطلب صورة/مصدرًا عند الشك.
- الصور لا تُحفظ في الجلسة (نص المحادثة فقط) لتوفير المساحة.
- إن فشل Gemini: `/api/chat` إن نشرته، ثم Pollinations تلقائيًا.
- المفتاح ظاهر في كود الصفحة (موقع ثابت). **الأفضل:** انشر الوسيط `api/chat.js` (Vercel) أو `netlify/functions/chat.js` (Netlify) واضبط `GEMINI_KEY` هناك، ثم ضع رابط الوسيط في `CHAT.proxy` واحذف `CHAT.key`.
- الوسيط يدعم النصوص والصور وقراءة الروابط، ويجرّب النماذج بالترتيب، ويحمي من الإساءة (CORS + حد طلبات + منع العناوين الداخلية).
- لتغيير المفتاح: `aistudio.google.com` → أنشئ مفتاحًا جديدًا → استبدل القيمة.

الملفات: `netlify/functions/chat.js` + `netlify.toml` (Netlify)، و`api/chat.js` (Vercel).

## البنية
```
index.html            صفحة الباركود
chat.html             الدردشة الفورية كصفحة مستقلة
resources.html        الملفات والأدوات
content.js            كل المحتوى والأزرار
manifest.webmanifest  تثبيت على الشاشة الرئيسية
assets/css/bio.css    تصميم صفحة الباركود (كريمي/كحلي/برتقالي)
assets/css/chat.css   تصميم صفحة الدردشة
assets/css/chat-sheet.css  تصميم نافذة الدردشة داخل index
assets/css/style.css  تصميم صفحة الملفات (فاتح/داكن)
assets/js/bio.js      عرض الأزرار
assets/js/app.js      البحث، التصنيفات، الباركود
assets/js/ai.js       محرّك الدردشة المشترك (API + إعادة المحاولة)
assets/js/chat.js     صفحة chat.html
assets/js/chat-sheet.js نافذة الدردشة في index.html
netlify/functions/chat.js  وسيط Gemini على Netlify (/api/chat)
api/chat.js           وسيط Gemini على Vercel (/api/chat)
netlify.toml          إعدادات النشر + توجيه /api/chat
assets/fonts/         خط Cairo
assets/img/           logo.png + الأيقونات
assets/vendor/        مولّد QR محلي (بلا إنترنت)
assets/files/         ملفاتك
```

بلا مكتبات خارجية: الخط والأيقونات والباركود كلها محلية.

## ملاحظة الدردشة
تعمل بلا مفتاح عبر `text.pollinations.ai` (مجاني، قد يتوقف). لتغيير المزوّد: عدّل `CHAT.api` في `content.js` إلى أي نقطة متوافقة مع OpenAI، وأضف مفتاحًا عبر وسيط آمن — لا تضعه في الصفحة.
