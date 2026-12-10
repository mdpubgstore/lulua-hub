(() => {
  "use strict";

  const C = window.CHAT || {};
  const feed = document.getElementById("feed");
  const form = document.getElementById("form");
  const input = document.getElementById("input");
  const sendBtn = document.getElementById("send");
  const suggest = document.getElementById("suggest");
  const status = document.querySelector(".status");
  const clearBtn = document.getElementById("clear");
  const attachBtn = document.getElementById("attach-btn");
  const fileInput = document.getElementById("attach-file");
  const previewStrip = document.getElementById("attach-preview");
  const thumb = document.getElementById("attach-thumb");
  const attachName = document.getElementById("attach-name");
  const removeBtn = document.getElementById("attach-remove");
  const LOGO = "assets/img/logo.png";

  const MAX_TURNS = 12; // آخر ١٢ رسالة تُرسل مع الطلب
  let messages = [];    // { role, text, image?, err? }
  let pending = null;   // صورة مرفقة قبل الإرسال
  let busy = false;

  /* ---------- أدوات ---------- */
  let toastTimer;
  function toast(msg) {
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 2000);
  }

  function scrollDown(smooth = true) {
    feed.scrollTo({ top: feed.scrollHeight, behavior: smooth ? "smooth" : "auto" });
  }

  function save() {
    try {
      // الصور لا تُحفظ (حجمها كبير) — النص فقط
      const clean = messages.map((m) => ({ role: m.role, text: m.text, err: m.err }));
      sessionStorage.setItem("chat-v1", JSON.stringify(clean.slice(-40)));
    } catch (e) { /* تجاهل */ }
  }

  function load() {
    try {
      const raw = sessionStorage.getItem("chat-v1");
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) return arr.filter((m) => m && m.text && m.role);
      }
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

  /* ---------- الإرسال ---------- */
  async function send(text) {
    if (window.OPS) window.OPS.track("chat", "صفحة الدردشة");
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

  function setTypingNote(el, msg) {
    const b = el.querySelector(".bubble");
    if (b) {
      b.className = "bubble note";
      b.textContent = msg;
      scrollDown(false);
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
      const last = [...messages].reverse().find((m) => m.role === "user");
      if (last) retry(last.text);
    });
    el.querySelector(".bubble").appendChild(btn);
    scrollDown();
  }

  async function retry(text) {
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

  /* ---------- محادثة جديدة ---------- */
  clearBtn.addEventListener("click", () => {
    if (busy) return;
    messages = [];
    sessionStorage.removeItem("chat-v1");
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
})();
