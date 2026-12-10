/* نافذة الدردشة الفورية داخل الصفحة الرئيسية */
(() => {
  "use strict";

  const C = window.CHAT || {};
  const P = window.PROFILE || {};
  const $ = (id) => document.getElementById(id);

  const sheet = $("sheet");
  if (!sheet) return;

  const feed = $("sheet-feed");
  const form = $("sheet-form");
  const input = $("sheet-input");
  const sendBtn = $("sheet-send");
  const suggest = $("sheet-suggest");
  const status = $("sheet-status");
  const toastEl = $("sheet-toast");
  const attachBtn = $("sheet-attach-btn");
  const fileInput = $("sheet-attach-file");
  const previewStrip = $("sheet-attach-preview");
  const thumb = $("sheet-attach-thumb");
  const attachName = $("sheet-attach-name");
  const removeBtn = $("sheet-attach-remove");
  const LOGO = P.logo || "assets/img/logo.png";
  const KEY = "chat-v1"; // نفس محادثة chat.html

  let messages = [];
  let pending = null; // صورة مرفقة قبل الإرسال
  let busy = false;
  let built = false;
  let opener = null;

  const logo = $("sheet-logo");
  if (logo) logo.src = LOGO;
  const brand = sheet.querySelector(".sheet-who b");
  if (brand && P.brand) brand.textContent = P.brand;

  /* ---------- أدوات ---------- */
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2000);
  }

  function scrollDown(smooth = true) {
    feed.scrollTo({ top: feed.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }

  function save() {
    try {
      // الصور لا تُحفظ (حجمها كبير) — النص فقط
      const clean = messages.map((m) => ({ role: m.role, text: m.text, err: m.err }));
      sessionStorage.setItem(KEY, JSON.stringify(clean.slice(-40)));
    } catch (e) { /* تجاهل */ }
  }

  function load() {
    try {
      const arr = JSON.parse(sessionStorage.getItem(KEY) || "[]");
      if (Array.isArray(arr)) return arr.filter((m) => m && m.text && m.role);
    } catch (e) { /* تجاهل */ }
    return [];
  }

  /* ---------- العرض ---------- */
  function bubbleEl(role, text, isErr, image) {
    const el = document.createElement("div");
    el.className = "msg " + (role === "user" ? "user" : "ai") + (isErr ? " err" : "");

    if (role !== "user") {
      const pic = document.createElement("div");
      pic.className = "pic";
      pic.innerHTML = `<img src="${LOGO}" alt="" width="28" height="28">`;
      el.appendChild(pic);
    }

    const b = document.createElement("div");
    b.className = "bubble";

    if (image) {
      const img = document.createElement("img");
      img.className = "shot";
      img.src = image;
      img.alt = "صورة مرفقة";
      b.appendChild(img);
    }
    if (text) {
      const span = document.createElement("span");
      span.textContent = text;
      b.appendChild(span);
    }

    el.appendChild(b);
    return el;
  }

  function add(role, text, isErr, image) {
    const el = bubbleEl(role, text, isErr, image);
    feed.appendChild(el);
    scrollDown();
    return el;
  }

  function typingEl() {
    const el = document.createElement("div");
    el.className = "msg ai typing";
    el.innerHTML = `<div class="pic"><img src="${LOGO}" alt="" width="28" height="28"></div>
      <div class="bubble"><span class="dots"><i></i><i></i><i></i></span></div>`;
    feed.appendChild(el);
    scrollDown();
    return el;
  }

  function setBusy(v) {
    busy = v;
    sendBtn.disabled = v;
    status.classList.toggle("busy", v);
    status.lastChild.textContent = v ? " يكتب…" : " مساعد ذكي";
  }

  function setTypingNote(el, msg) {
    const b = el.querySelector(".bubble");
    if (b) {
      b.className = "bubble note";
      b.textContent = msg;
      scrollDown(false);
    }
  }

  /* ---------- الإرسال ---------- */
  async function send(text) {
    if (window.OPS) window.OPS.track("chat", "الدردشة الفورية");
    if (busy) return;
    const clean = (text || "").trim();
    const image = pending;
    if (!clean && !image) return;

    suggest.classList.add("hide");
    add("user", clean, false, image);
    messages.push({ role: "user", text: clean || "حلّل هذه الصورة.", image });
    save();
    clearAttachment();

    input.value = "";
    autoGrow();
    setBusy(true);
    const t = typingEl();
    if (/https?:\/\//.test(clean)) setTypingNote(t, "أقرأ الرابط…");

    try {
      const reply = await AI.askWithRetry(messages, (s) =>
        setTypingNote(t, `الخدمة مزدحمة… إعادة المحاولة خلال ${s} ث`)
      );
      t.remove();
      add("ai", reply);
      messages.push({ role: "assistant", text: reply });
      save();
    } catch (e) {
      t.remove();
      showError(e);
    } finally {
      setBusy(false);
      input.focus();
    }
  }

  function showError(e) {
    const el = add(
      "ai",
      e && e.vision
        ? "تعذّر على المساعد قراءة الصورة الآن. أعد المحاولة، أو اكتب سؤالك نصيًا."
        : e && e.busy
        ? "المساعد مزدحم الآن مؤقتًا. انتظر قليلًا ثم أعد المحاولة."
        : "تعذّر الوصول للمساعد الآن. تحقّق من الاتصال وحاول مرة أخرى.",
      true
    );
    const btn = document.createElement("button");
    btn.className = "retry";
    btn.type = "button";
    btn.textContent = "إعادة المحاولة";
    btn.addEventListener("click", () => {
      el.remove();
      retry();
    });
    el.querySelector(".bubble").appendChild(btn);
    scrollDown();
  }

  async function retry() {
    if (busy) return;
    setBusy(true);
    const t = typingEl();
    try {
      const reply = await AI.askWithRetry(messages, (s) =>
        setTypingNote(t, `الخدمة مزدحمة… إعادة المحاولة خلال ${s} ث`)
      );
      t.remove();
      add("ai", reply);
      messages.push({ role: "assistant", text: reply });
      save();
    } catch (e) {
      t.remove();
      showError(e);
    } finally {
      setBusy(false);
    }
  }

  /* ---------- الإدخال ---------- */
  function autoGrow() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 130) + "px";
  }

  input.addEventListener("input", autoGrow);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    send(input.value);
  });

  /* ---------- الصورة المرفقة ---------- */
  function clearAttachment() {
    pending = null;
    fileInput.value = "";
    previewStrip.hidden = true;
    thumb.removeAttribute("src");
    attachName.textContent = "صورة";
  }

  attachBtn.addEventListener("click", () => fileInput.click());

  removeBtn.addEventListener("click", clearAttachment);

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      toast("الصورة كبيرة — اختر أصغر من ٥ م.ب");
      clearAttachment();
      return;
    }
    try {
      const data = await AI.readImage(file);
      pending = data;
      thumb.src = data;
      attachName.textContent = file.name || "صورة";
      previewStrip.hidden = false;
    } catch (e) {
      toast("تعذّر قراءة الصورة");
      clearAttachment();
    }
  });

  /* ---------- محادثة جديدة ---------- */
  $("sheet-clear").addEventListener("click", () => {
    if (busy) return;
    messages = [];
    try { sessionStorage.removeItem(KEY); } catch (e) { /* تجاهل */ }
    feed.innerHTML = "";
    clearAttachment();
    greet();
    save();
    suggest.classList.remove("hide");
    input.focus();
    toast("محادثة جديدة");
  });

  /* ---------- البدء ---------- */
  function greet() {
    const g = C.greeting || "أهلًا! كيف أساعدك؟";
    add("ai", g);
    if (!messages.length) messages.push({ role: "assistant", text: g });
  }

  function buildSuggestions() {
    (C.suggestions || []).forEach((s) => {
      const b = document.createElement("button");
      b.className = "sugg";
      b.type = "button";
      b.textContent = s;
      b.addEventListener("click", () => send(s));
      suggest.appendChild(b);
    });
  }

  function init() {
    if (built) return;
    built = true;
    buildSuggestions();

    const saved = load();
    if (saved.length) {
      messages = saved;
      messages.forEach((m) => add(m.role, m.text, m.err));
      if (messages.some((m) => m.role === "user")) suggest.classList.add("hide");
      scrollDown(false);
    } else {
      greet();
      save();
    }
    autoGrow();
  }

  /* ---------- فتح/إغلاق ---------- */
  function open() {
    if (!sheet.hidden) return;
    opener = document.activeElement;
    init();

    sheet.hidden = false;
    document.documentElement.classList.add("sheet-open");
    document.body.classList.add("sheet-open");

    requestAnimationFrame(() => {
      scrollDown(false);
      if (window.matchMedia("(min-width: 640px)").matches) input.focus();
    });
  }

  function close() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    document.documentElement.classList.remove("sheet-open");
    document.body.classList.remove("sheet-open");
    if (opener && opener.focus) opener.focus();
  }

  $("sheet-close").addEventListener("click", close);

  sheet.addEventListener("click", (e) => {
    if (e.target === sheet) close();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !sheet.hidden) close();
  });

  /* أي رابط يشير إلى chat.html يفتح النافذة بدل الانتقال */
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href$="chat.html"]');
    if (!a) return;
    e.preventDefault();
    open();
  });

  window.ChatSheet = { open, close };
})();
