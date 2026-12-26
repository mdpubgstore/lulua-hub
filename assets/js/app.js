(() => {
  "use strict";

  const S = window.SITE || { items: [], profile: {} };
  /* كل قسم يقرأ بياناته المستقلة فقط — لا تداخل بين الأقسام */
  const SECTIONS = {
    file: { key: "files", label: "ملفات" },
    skill: { key: "skills", label: "مهارات" },
    link: { key: "links", label: "روابط" },
    game: { key: "games", label: "ألعاب" },
  };
  const wanted = new URLSearchParams(location.search).get("cat");
  const section = SECTIONS[wanted];
  const source = section && Array.isArray(S[section.key]) ? S[section.key] : S.items;
  /* الزر العلوي: «الرئيسية» أو «الكل» حسب وجود تصنيف محدد */
  const backBtn = document.querySelector("a.home");
  if (backBtn && wanted) {
    backBtn.setAttribute("href", "resources.html");
    backBtn.innerHTML = backBtn.innerHTML.replace("الرئيسية", "الكل");
  }
  /* تُعرض العناصر التي لها رابط/ملف فعلي، والمهارات تُعرض بوصفها حتى بلا ملف */
  const items = (source || []).filter(
    (it) =>
      (typeof it.url === "string" && it.url.trim().length > 0) ||
      it.type === "skill" ||
      it.type === "link" ||
      it.type === "game"
  );
  const profile = S.profile || {};

  const TYPES = {
    game: { label: "لعبة", icon: '<rect x="2.5" y="7" width="19" height="11" rx="4"/><path d="M6.5 11.5h4M8.5 9.5v4M15.5 11h.01M17.5 13h.01"/>' },
    video: { label: "فيديو", icon: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v11a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"/><path d="m10.5 9 4.5 3-4.5 3z"/>' },
    file: { label: "ملف", icon: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>' },
    tool: { label: "أداة", icon: '<path d="M14.7 6.3a4 4 0 0 0 5 5l-8.4 8.4a2.8 2.8 0 0 1-4-4z"/><path d="M17.5 3.5 21 7l-2.3 2.3-3.5-3.5z"/>' },
    model: { label: "إضافة نموذج", icon: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M9 9h6v6H9zM12 2v2M12 20v2M2 12h2M20 12h2"/>' },
    skill: { label: "مهارة", icon: '<path d="M12 3a3 3 0 0 0-3 3 3 3 0 0 0-2 5.2A3 3 0 0 0 7 17a3 3 0 0 0 5 2 3 3 0 0 0 5-2 3 3 0 0 0 0-5.8A3 3 0 0 0 15 6a3 3 0 0 0-3-3z"/><path d="M12 12v7"/>' },
    link: { label: "رابط", icon: '<path d="M10 13a5 5 0 0 0 7.1 0l1.4-1.4a5 5 0 0 0-7-7L10.4 6"/><path d="M14 11a5 5 0 0 0-7.1 0l-1.4 1.4a5 5 0 0 0 7 7L13.6 18"/>' },
  };

  const $ = (id) => document.getElementById(id);
  const grid = $("grid");
  const chipsBox = $("chips");
  const search = $("q");
  const empty = $("empty");

  let activeCat = "all";
  let query = "";

  /* ---------- الهوية ---------- */
  $("name").textContent = profile.name || "";
  $("role").textContent = profile.role || "";
  $("bio").textContent = profile.bio || "";
  $("updated").textContent = profile.updated || "";
  document.title = `${profile.name || ""} — الملفات والأدوات`;

  const socials = $("socials");
  (S.socials || []).forEach((s) => {
    if (!s.url) return;
    const a = document.createElement("a");
    a.href = s.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = s.label;
    socials.appendChild(a);
  });

  /* ---------- التصنيفات ---------- */
  const counts = items.reduce((m, it) => ((m[it.type] = (m[it.type] || 0) + 1), m), {});
  const cats = [{ key: "all", label: "الكل", n: items.length }].concat(
    Object.keys(TYPES)
      .filter((k) => counts[k])
      .map((k) => ({ key: k, label: TYPES[k].label, n: counts[k] }))
  );

  if (!items.length) chipsBox.hidden = true;

  cats.forEach((c, i) => {
    const b = document.createElement("button");
    b.className = "chip";
    b.type = "button";
    b.setAttribute("role", "tab");
    b.setAttribute("aria-selected", String(c.key === "all"));
    b.dataset.cat = c.key;
    b.innerHTML = `${c.label} <span>${c.n}</span>`;
    b.addEventListener("click", () => {
      activeCat = c.key;
      chipsBox.querySelectorAll(".chip").forEach((x) =>
        x.setAttribute("aria-selected", String(x.dataset.cat === c.key))
      );
      render();
    });
    chipsBox.appendChild(b);
    b.style.opacity = "0";
    b.animate?.([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], {
      duration: 300, delay: 40 * i, fill: "forwards", easing: "ease-out",
    });
  });

  /* ---------- البطاقات ---------- */
  const norm = (s) =>
    String(s)
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, "")
      .replace(/[إأآٱ]/g, "ا")
      .replace(/ى/g, "ي")
      .replace(/ة/g, "ه")
      .replace(/[ؤئ]/g, "ء");

  const searchIndex = items.map((it) =>
    norm([it.title, it.desc, it.tag, it.keywords, TYPES[it.type]?.label].join(" "))
  );

  function card(it, i) {
    const type = TYPES[it.type] || TYPES.link;
    const el = document.createElement("article");
    el.className = "card";
    el.style.animationDelay = Math.min(i * 35, 320) + "ms";

    const hasUrl = typeof it.url === "string" && it.url.trim().length > 0;
    const action = hasUrl
      ? (it.download
        ? `<a class="open" href="${escapeAttr(it.url)}" download>
             تنزيل
             <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 3v12M7 11l5 5 5-5M5 19h14"/></svg>
           </a>`
        : `<a class="open" href="${escapeAttr(it.url)}" target="_blank" rel="noopener noreferrer">
             فتح
             <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M7 17 17 7M9 7h8v8"/></svg>
           </a>`)
      : it.type === "skill"
        ? ""
        : `<span class="pending">بانتظار الرابط</span>`;

    el.innerHTML = `
      <div class="card-top">
        <div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${type.icon}</svg></div>
        <div class="titles">
          <h3></h3>
          <p class="tagline"></p>
        </div>
      </div>
      <p class="desc"></p>
      <div class="card-foot">
        ${action}
        ${hasUrl ? `<button class="copy" type="button" aria-label="نسخ الرابط">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3h-6A3.5 3.5 0 0 0 3 6.5v6A2.5 2.5 0 0 0 5.5 15"/></svg>
        </button>` : ""}
      </div>`;

    el.querySelector("h3").textContent = it.title || "";
    el.querySelector(".tagline").textContent = it.tag || type.label;
    el.querySelector(".desc").textContent = it.desc || "";

    if (hasUrl) {
      el.querySelector(".copy").addEventListener("click", () => copy(it.url, "تم نسخ الرابط"));
    }

    /* سجل العمليات: تحميل/فتح/نسخ لملف أو مهارة */
    if (window.OPS && (it.type === "file" || it.type === "skill")) {
      const hit = () => window.OPS.track("download", it.title || "");
      const open = el.querySelector(".open");
      const cp = el.querySelector(".copy");
      if (open) open.addEventListener("click", hit);
      if (cp) cp.addEventListener("click", hit);
    }
    return el;
  }

  function render() {
    grid.innerHTML = "";
    const q = norm(query.trim());
    let shown = 0;

    items.forEach((it, i) => {
      if (activeCat !== "all" && it.type !== activeCat) return;
      if (q && !searchIndex[i].includes(q)) return;
      grid.appendChild(card(it, shown));
      shown++;
    });

    empty.hidden = shown > 0;
    empty.textContent = !items.length
      ? section
        ? `لا توجد ${section.label} بعد — سيُضاف الجديد قريبًا.`
        : "لا توجد عناصر بعد — سيُضاف الجديد قريبًا."
      : query.trim()
        ? "لا يوجد شيء بهذا الاسم — جرّب كلمة أخرى."
        : "لا توجد عناصر في هذا القسم بعد.";
    $("count").textContent =
      shown === items.length
        ? `${items.length} عنصرًا في الصفحة`
        : `${shown} من ${items.length} عنصرًا`;
  }

  search.addEventListener("input", () => {
    query = search.value;
    render();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== search) {
      e.preventDefault();
      search.focus();
    }
    if (e.key === "Escape") closeQr();
  });

  /* ---------- الباركود ---------- */
  const sheet = $("qrSheet");
  const qrBox = $("qrCanvas");
  let qrDataUrl = "";

  function pageUrl() {
    if (location.protocol === "file:") return "https://example.com";
    const dir = location.pathname.replace(/[^/]*$/, "");
    return location.origin + dir;
  }

  function buildQr() {
    const url = pageUrl();
    $("qrUrl").textContent = url;

    if (typeof qrcode === "function") {
      try {
        const qr = qrcode(0, "M");
        qr.addData(url);
        qr.make();
        qrDataUrl = qr.createDataURL(8, 2);
        qrBox.innerHTML = `<img src="${qrDataUrl}" alt="باركود الصفحة" width="240" height="240" />`;
        return;
      } catch (e) { /* تجاهل */ }
    }
    qrBox.innerHTML = `<p style="color:#111;font-size:12px;margin:0;padding:16px">افتح الصفحة من رابط منشور لعرض الباركود</p>`;
  }

  function openQr() {
    buildQr();
    sheet.hidden = false;
    document.body.style.overflow = "hidden";
  }
  function closeQr() {
    if (sheet.hidden) return;
    sheet.hidden = true;
    document.body.style.overflow = "";
  }

  $("qrBtn").addEventListener("click", openQr);
  $("qrClose").addEventListener("click", closeQr);
  sheet.addEventListener("click", (e) => { if (e.target === sheet) closeQr(); });

  $("qrDownload").addEventListener("click", () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = "qr-lulua.png";
    a.click();
    toast("تم تحميل الباركود");
  });

  $("qrCopy").addEventListener("click", () => copy(pageUrl(), "تم نسخ الرابط"));

  /* ---------- مشاركة ---------- */
  $("shareBtn").addEventListener("click", async () => {
    const data = {
      title: document.title,
      text: profile.bio || "",
      url: pageUrl(),
    };
    if (navigator.share) {
      try { await navigator.share(data); return; } catch (e) { /* أُلغي */ }
    }
    copy(data.url, "تم نسخ الرابط");
  });

  /* ---------- أدوات ---------- */
  function escapeAttr(s) {
    return String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  async function copy(text, msg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      toast(msg);
    } catch (e) {
      toast("تعذّر النسخ");
    }
  }

  let toastTimer;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 1800);
  }

  /* ---------- المظهر ---------- */
  const root = document.documentElement;
  const saved = localStorage.getItem("theme");
  if (saved) root.dataset.theme = saved;

  $("themeBtn").addEventListener("click", () => {
    const next = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = next;
    localStorage.setItem("theme", next);
  });

  /* ---------- تشغيل ---------- */
  if (wanted && TYPES[wanted]) {
    activeCat = wanted;
    chipsBox.querySelectorAll(".chip").forEach((x) =>
      x.setAttribute("aria-selected", String(x.dataset.cat === wanted))
    );
  }
  render();
})();
