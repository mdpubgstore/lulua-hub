/* محرّك الدردشة المشترك (chat.html + نافذة الدردشة في index.html) */
(() => {
  "use strict";

  const C = window.CHAT || {};
  const MAX_TURNS = 12;

  /* عبارة الدعم الفني — تُضاف حرفيًا كما هي عند الحاجة */
  const SUPPORT_LINE =
    "ويمكنك التواصل مع الدعم الفني عبر:\nواتساب: https://wa.me/966508881266\nتلجرام: https://t.me/mdpubg90";
  const NEED_CONTACT = /(تواصل|أتواصل|اتواصل|رقم|واتس|واتساب|وتساب|تلجرام|تليجرام|دعم فني|\bsupport\b|\bcontact\b|whatsapp|telegram)/i;
  const HUMAN_ONLY = /(خارج ما أستطيع|لا أستطيع (التحقق|تأكيد|المساعدة في ذلك)|غير متوفر|لا تتوفر|لا أعرف|لست متأكد|أرسل تفاصيل أوضح|راجع سياسة|حسب سياسة|يتطلب (تدخل|مراجعة)|لا يمكنني الوصول)/i;
  const ASK_HELP = /(ساعدني|ساعدوني|مساعدة|مشكلة|خطأ|عطل|ما يشتغل|لا يعمل|لا يشتغل|ما يفتح|توقف|معلق|إصلاح|اصلاح|why|problem|error|help)/i;
  const STORE_ANSWER = /(google play|app store|متجر جوجل|جوجل بلاي|آب ستور|آبستور|الأب ستور)/i;

  function lastUserText(messages) {
    const list = (messages || []).filter((m) => m && m.role === "user" && !m.err);
    const last = list[list.length - 1];
    if (!last) return "";
    if (typeof last.text === "string" && last.text) return last.text;
    if (Array.isArray(last.content)) {
      return last.content.map((p) => (p && p.text) || "").join(" ");
    }
    return "";
  }

  /* ضمان وجود عبارة الدعم في الحالات التي تتطلبها تعليمات المساعد */
  function addSupport(reply, messages) {
    const text = (reply || "").trim();
    if (!text) return text;
    const hasLinks = /wa\.me\/966508881266|t\.me\/mdpubg90|api\.whatsapp\.com\/send/.test(text);
    /* نسخة مترجمة أو معدّلة من العبارة → تُستبدل بالنص الحرفي المعتمد */
    if (hasLinks && !text.includes(SUPPORT_LINE)) {
      const rest = text
        .split("\n")
        .filter((l) => !/api\.whatsapp\.com\/send|wa\.me\/966508881266|t\.me\/mdpubg90/i.test(l))
        .join("\n")
        .trim();
      return (rest ? rest + "\n\n" : "") + SUPPORT_LINE;
    }
    if (hasLinks) return text;
    const q = lastUserText(messages);
    /* ردود التثبيت من المتجر الرسمي: بلا أي رابط تواصل */
    if (STORE_ANSWER.test(text) && !ASK_HELP.test(q)) return text;
    const needed = NEED_CONTACT.test(q) || ASK_HELP.test(q) || HUMAN_ONLY.test(text);
    return needed ? text + "\n\n" + SUPPORT_LINE : text;
  }

  function buildHistory(messages) {
    const list = (messages || [])
      .filter((m) => m && (m.text || m.image) && !m.err)
      .slice(-MAX_TURNS);
    const last = list[list.length - 1];
    const q = last && typeof last.text === "string" ? last.text : "";
    /* تذكير لغوي حاسم في آخر التعليمات: النماذج الصغيرة تتجاهل القاعدة البعيدة */
    const latin = /[A-Za-z]/.test(q) && !/[\u0600-\u06FF]/.test(q);
    const hint = latin
      ? "\n\nتنبيه أخير: لغة سؤال العميل إنجليزية؛ اكتب الرد كاملًا بالإنجليزية."
      : "\n\nتنبيه أخير: اكتب الرد بلغة سؤال العميل نفسها.";
    return [
      { role: "system", content: (C.system || "") + hint },
      ...list.map((m) => {
          const role = m.role === "user" ? "user" : "assistant";
          // الصور تُرسل فقط إلى Gemini (يدعمها)، وبصيغة OpenAI المتوافقة
          if (m.image && role === "user") {
            return {
              role,
              content: [
                { type: "text", text: m.text || "حلّل هذه الصورة." },
                { type: "image_url", image_url: { url: m.image } },
              ],
            };
          }
          return { role, content: m.text || "" };
        }),
    ];
  }

  /* تصغير الصورة قبل الإرسال (توفير بيانات + سرعة) */
  function readImage(file, max = 1280) {
    return new Promise((resolve, reject) => {
      const byExt = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test((file && file.name) || "");
      if (!file || (!/^image\//.test(file.type) && !byExt)) return reject(new Error("not-image"));
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        let out = c.toDataURL("image/jpeg", 0.82);
        if (out.length > 1_200_000) out = c.toDataURL("image/jpeg", 0.6);
        resolve(out);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("decode"));
      };
      img.src = url;
    });
  }

  /* رابط يستحق جلب الصفحة: في آخر رسالة، أو متابعة قصيرة لرابط حديث */
  function lastUrl(history) {
    const users = history.filter((m) => m.role === "user" && typeof m.content === "string");
    const grab = (txt) => {
      const found = txt.match(/https?:\/\/[^\s<>"')]+/g);
      return found ? found[found.length - 1] : null;
    };

    const last = users[users.length - 1];
    if (!last) return null;
    const direct = grab(last.content);
    if (direct) return direct;

    // متابعة قصيرة مثل «لخّصه» تعتمد على رابط سابق
    if (last.content.trim().length > 60) return null;
    for (let i = users.length - 2; i >= 0 && i >= users.length - 4; i--) {
      const u = grab(users[i].content);
      if (u) return u;
    }
    return null;
  }

  /* قائمة النماذج: الأساسي ثم البدائل عند الازدحام */
  function modelList() {
    const list = Array.isArray(C.models) && C.models.length ? C.models : [C.model];
    return list.filter(Boolean).filter((v, i, a) => a.indexOf(v) === i);
  }

  function busyError(res) {
    const err = new Error("busy");
    err.busy = true;
    err.retry = res.status === 402 ? 48 : 0;
    return err;
  }

  const SKIP = [400, 401, 403, 404, 405, 501, 502, 503, 504];

  /* قراءة رابط فعليًا: عبر أداة urlContext في Gemini مباشرة أو عبر الوسيط */
  async function askUrl(history, ctrl, modelName, endpoint) {
    const isProxy = !!endpoint && !/generativelanguage\.googleapis\.com/.test(endpoint);
    const uctrl = new AbortController();
    const utimer = setTimeout(() => uctrl.abort(), 20000);
    const onAbort = () => uctrl.abort();
    ctrl.signal.addEventListener("abort", onAbort);

    try {
      let target;
      let init;

      if (isProxy) {
        target = endpoint;
        init = {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ messages: history, url: lastUrl(history) }),
        };
      } else {
        const contents = history
          .filter((m) => m.role !== "system" && typeof m.content === "string")
          .map((m) => ({
            role: m.role === "user" ? "user" : "model",
            parts: [{ text: m.content }],
          }));

        const body = { contents, tools: [{ urlContext: {} }] };
        if (C.system) body.systemInstruction = { parts: [{ text: C.system }] };

        target =
          "https://generativelanguage.googleapis.com/v1beta/models/" +
          encodeURIComponent(modelName || C.model || "gemini-3.6-flash") +
          ":generateContent?key=" +
          encodeURIComponent(C.key);
        init = { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
      }

      let res;
      try {
        res = await fetch(target, { ...init, signal: uctrl.signal });
      } catch (netErr) {
        if (netErr.name === "AbortError") {
          const err = new Error("url-timeout");
          err.timeout = true;
          throw err;
        }
        const err = new Error("skip network");
        err.skip = true;
        throw err;
      }

      if (res.status === 429 || res.status === 402) {
        const info = await res.text().catch(() => "");
        const err = busyError(res);
        const wait = /"retryDelay"\s*:\s*"(\d+)(?:\.\d+)?s"/i.exec(info);
        if (wait) err.retry = Math.min(Number(wait[1]) + 2, 90);
        throw err;
      }
      if (SKIP.includes(res.status)) {
        const err = new Error("skip " + res.status);
        err.skip = true;
        throw err;
      }
      if (!res.ok) throw new Error("HTTP " + res.status);

      const data = await res.json();
      const text = isProxy
        ? String(data?.choices?.[0]?.message?.content || "").trim()
        : (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || "").join("").trim();
      if (!text) throw new Error("empty");
      return text;
    } finally {
      clearTimeout(utimer);
      ctrl.signal.removeEventListener("abort", onAbort);
    }
  }

  async function ask(history, endpoint, modelName) {
    const direct = /generativelanguage\.googleapis\.com/.test(endpoint) && C.key;
    const isProxy = !!C.proxy && endpoint === C.proxy;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), direct ? 30000 : isProxy ? 30000 : 20000);

    try {
      const hasImage = history.some((m) => Array.isArray(m.content));
      // المصادر البديلة لا تدعم الصور → تجاوزها عند وجود صورة (الوسيط يدعمها)
      if (hasImage && !direct && !isProxy) {
        const err = new Error("skip image");
        err.skip = true;
        throw err;
      }

      // رابط في المحادثة → اقرأ الصفحة فعليًا (Gemini urlContext)
      if ((direct || isProxy) && !hasImage && lastUrl(history)) {
        try {
          return await askUrl(history, ctrl, modelName, endpoint);
        } catch (e) {
          // فشل الجلب أو انتهت المدة → أجب نصيًا بصراحة بدل التعليق
          if (!(e.timeout || e.skip)) throw e;
        }
      }

      const headers = { "Content-Type": "application/json" };
      if (direct) headers.Authorization = "Bearer " + C.key;

      let res;
      try {
        res = await fetch(endpoint, {
          method: "POST",
          headers,
          signal: ctrl.signal,
          body: JSON.stringify({
            model: direct || isProxy ? modelName || C.model || "gemini-flash-lite-latest" : "openai",
            messages: history,
          }),
        });
      } catch (netErr) {
        if (netErr.name === "AbortError") throw netErr;
        const err = new Error("skip network");
        err.skip = true;
        throw err;
      }

      if (res.status === 429 || res.status === 402) {
        const info = await res.text().catch(() => "");
        const wait = /(\d+)\s*seconds?/i.exec(info) || /"retryDelay"\s*:\s*"(\d+)s"/i.exec(info);
        const err = new Error("busy");
        err.busy = true;
        // 402: الخدمة تحدد المدة عادة (افتراضي 48 ث). 429: انتظار متزايد في askWithRetry.
        err.retry = wait ? Math.min(Number(wait[1]) + 3, 90) : res.status === 402 ? 48 : 0;
        throw err;
      }

      // مصدر غير متاح (دالة غير منشورة، مفتاح خاطئ، موديل متوقف) → جرّب المصدر التالي
      if ([400, 401, 403, 404, 405, 501, 502, 503, 504].includes(res.status)) {
        const err = new Error("skip " + res.status);
        err.skip = true;
        throw err;
      }

      if (!res.ok) throw new Error("HTTP " + res.status);

      const data = await res.json();
      const reply =
        data?.choices?.[0]?.message?.content?.trim() ||
        data?.choices?.[0]?.text?.trim() ||
        "";
      if (!reply) throw new Error("empty");
      return reply;
    } finally {
      clearTimeout(timer);
    }
  }

  /* ترتيب المصادر: Gemini مباشرة (أسرع) → الوسيط إن نُشر → Pollinations كبديل */
  function endpoints() {
    return [C.key ? C.api : "", C.proxy, C.fallback]
      .filter(Boolean)
      .filter((v, i, a) => a.indexOf(v) === i);
  }

  /* إعادة المحاولة تلقائيًا عند ازدحام الخدمة:
     - 402: انتظار المدة التي تحددها الخدمة (عدّاد ظاهر)
     - 429: انتظار المدة المذكورة أو متزايد 4 ثم 8 ثوانٍ
     - خطأ شبكي/مصدر غير متاح: انتقال فوري للمصدر التالي */
  async function askWithRetry(messages, onNote) {
    const history = buildHistory(messages);
    const hasImage = history.some((m) => Array.isArray(m.content));
    const MAX_RETRIES = 2;
    const list = endpoints();
    let lastErr;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      let busy = false;

      for (const endpoint of list) {
        const direct = /generativelanguage\.googleapis\.com/.test(endpoint) && C.key;
        const tries = direct ? modelList() : [null];
        for (const modelName of tries) {
          try {
            const reply = await ask(history, endpoint, modelName);
            // بعض المصادر ترد نصًا يفيد بعدم دعم الصور — رسالة واضحة بدل عرضها للمستخدم
            if (hasImage && /does not support image input/i.test(reply)) {
              const err = new Error("vision");
              err.vision = true;
              throw err;
            }
            return addSupport(reply, messages);
          } catch (e) {
            lastErr = e;
            if (e.skip) continue;
            if (e.busy) { busy = true; continue; }
            throw e;
          }
        }
      }

      if (!busy || attempt === MAX_RETRIES) break;

      const wait = lastErr.retry || Math.pow(2, attempt) * 2; // 4 ثم 8 ثوانٍ
      for (let s = Math.round(wait); s > 0; s--) {
        if (onNote) onNote(s);
        await new Promise((r) => setTimeout(r, 1000));
      }
    }
    throw lastErr;
  }

  window.AI = { MAX_TURNS, buildHistory, ask, askWithRetry, endpoints, readImage, addSupport };
})();
