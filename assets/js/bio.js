(() => {
  "use strict";

  const P = window.PROFILE || {};
  /* لا يُعرض أي عنصر بلا رابط فعلي */
  const visible = (list) =>
    (list || []).filter((x) => typeof x.url === "string" && x.url.trim() !== "");
  const $ = (s) => document.querySelector(s);

  /* ---------- الأيقونات ---------- */
  const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
  const FILL = 'fill="currentColor"';

  const ICONS = {
    chat: `<path ${STROKE} d="M21 11.5a8.4 8.4 0 0 1-8.5 8.4 9 9 0 0 1-3.7-.8L4 20.5l1.4-4.6A8.3 8.3 0 0 1 4 11.6 8.4 8.4 0 0 1 12.5 3 8.4 8.4 0 0 1 21 11.5Z"/><path ${STROKE} d="M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01"/>`,
    calendar: `<rect ${STROKE} x="3.5" y="5" width="17" height="16" rx="3"/><path ${STROKE} d="M8 3v4M16 3v4M3.5 10h17"/><path ${STROKE} d="M8 14h3v3H8z"/>`,
    folder: `<path ${STROKE} d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.2c.7 0 1.3.3 1.8.8L12.5 7H18a2.5 2.5 0 0 1 2.5 2.5v7A2.5 2.5 0 0 1 18 19H6a2.5 2.5 0 0 1-2.5-2.5z"/>`,
    brain: `<path ${STROKE} d="M9.5 4.5a2.5 2.5 0 0 0-2.5 2.5A2.5 2.5 0 0 0 5 9.5c0 .9.5 1.7 1.2 2.2A2.5 2.5 0 0 0 6 14a2.5 2.5 0 0 0 2.3 2.5A2.5 2.5 0 0 0 12 19V5.8a2 2 0 0 0-2.5-1.3Z"/><path ${STROKE} d="M14.5 4.5A2.5 2.5 0 0 1 17 7a2.5 2.5 0 0 1 2 2.5c0 .9-.5 1.7-1.2 2.2A2.5 2.5 0 0 1 18 14a2.5 2.5 0 0 1-2.3 2.5A2.5 2.5 0 0 1 12 19"/>`,
    gift: `<rect ${STROKE} x="3.5" y="8.5" width="17" height="4" rx="1.2"/><path ${STROKE} d="M5 12.5V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5M12 8.5V21"/><path ${STROKE} d="M12 8.5C10.5 5.5 9 4 7.3 4a2.2 2.2 0 0 0 0 4.5zM12 8.5C13.5 5.5 15 4 16.7 4a2.2 2.2 0 0 1 0 4.5z"/>`,
    game: `<path ${STROKE} d="M6 12h4M8 10v4M15 11h.01M18 13h.01M17.2 5H6.8a4 4 0 0 0-4 4v6a4 4 0 0 0 4 4h10.4a4 4 0 0 0 4-4V9a4 4 0 0 0-4-4Z"/><path ${STROKE} d="M14.5 8.5a2.5 2.5 0 0 1 0 5"/>`,
    clean: `<path ${STROKE} d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v5M14 11v5"/><path ${STROKE} d="M3 6c2-3 16-3 18 0"/>`,
    globe: `<circle ${STROKE} cx="12" cy="12" r="8.5"/><path ${STROKE} d="M3.5 12h17M12 3.5c2.3 2.4 3.4 5.3 3.4 8.5S14.3 18.1 12 20.5c-2.3-2.4-3.4-5.3-3.4-8.5S9.7 5.9 12 3.5Z"/>`,
    whatsapp: `<path ${FILL} d="M17.5 14.4c-.3-.2-1.8-.9-2-1-.3-.1-.5-.1-.7.2l-.6.8c-.2.2-.4.3-.7.1a8.2 8.2 0 0 1-2.4-1.5 9 9 0 0 1-1.6-2c-.2-.3 0-.5.1-.7l.6-.7c.2-.2.2-.4.1-.6l-.9-2.1c-.2-.5-.4-.5-.6-.5h-.6c-.2 0-.6.1-.9.4-.3.4-1.1 1.1-1.1 2.7s1.2 3.1 1.3 3.3c.2.2 2.2 3.4 5.4 4.7 3.2 1.2 3.2.8 3.8.8.6-.1 1.9-.8 2.1-1.5.3-.8.3-1.4.2-1.5-.1-.2-.3-.3-.5-.4ZM12 21.5a9.4 9.4 0 0 1-4.8-1.3L3.5 21l.9-3.5A9.5 9.5 0 1 1 12 21.5Z"/>`,
    tiktok: `<path ${FILL} d="M16.6 3h-2.9v12.1a2.4 2.4 0 1 1-2.4-2.4c.3 0 .5 0 .8.1V9.8a5.4 5.4 0 1 0 4.5 5.3V8.6a5.9 5.9 0 0 0 3.4 1.1V6.7A3.5 3.5 0 0 1 16.6 3Z"/>`,
    instagram: `<rect ${STROKE} x="3.5" y="3.5" width="17" height="17" rx="5"/><circle ${STROKE} cx="12" cy="12" r="4"/><circle ${FILL} cx="17.2" cy="6.8" r="1.2"/>`,
    youtube: `<rect ${STROKE} x="2.5" y="6" width="19" height="12.5" rx="4"/><path ${FILL} d="m10.5 9.5 5 3-5 3z"/>`,
    telegram: `<path ${STROKE} d="m21 3.5-9.2 17-2.4-6.8L3 11.3z"/><path ${STROKE} d="M21 3.5 9.4 13.7"/>`,
  };

  const icon = (name, size = 20) =>
    `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICONS[name] || ICONS.globe}</svg>`;

  /* ---------- التنبيه ---------- */
  let timer;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(timer);
    timer = setTimeout(() => t.classList.remove("show"), 2000);
  }

  /* ---------- الهوية ---------- */
  document.title =
    P.title || [P.brand, P.tagline].filter(Boolean).join(" — ") || document.title;
  $(".brand").textContent = P.brand || "";
  $(".tagline").textContent = P.tagline || "";
  $(".bio").textContent = P.bio || "";

  const logo = P.logo || "assets/img/logo.png";
  document.querySelectorAll(".logo img, .footer-logo img").forEach((img) => {
    img.src = logo;
    img.alt = P.brand || "الشعار";
  });

  /* ---------- روابط ---------- */
  function bind(el, url, label) {
    if (url) {
      el.href = url;
      if (/^https?:/i.test(url)) {
        el.target = "_blank";
        el.rel = "noopener noreferrer";
      }
    } else {
      el.dataset.empty = "1";
      el.setAttribute("role", "button");
      el.addEventListener("click", (e) => {
        e.preventDefault();
        toast(`${label} — الرابط قريبًا`);
      });
    }
  }

  function node(tag, cls, html) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html) el.innerHTML = html;
    return el;
  }

  /* ---------- التواصل ---------- */
  const socials = $("#socials");
  visible(P.socials).forEach((s) => {
    const el = node("a", "soc", icon(s.icon || "globe", 18));
    el.setAttribute("aria-label", s.label || "");
    el.title = s.label || "";
    bind(el, s.url, s.label);
    socials.appendChild(el);
  });

  /* ---------- الأزرار الرئيسية ---------- */
  const main = $("#main");
  main.innerHTML = "";
  visible(P.main).forEach((b) => {
    const isPrimary = b.style !== "outline";
    const el = node("a", `btn ${isPrimary ? "btn-primary" : "btn-outline"}`);
    el.innerHTML =
      (isPrimary ? "" : icon(b.icon)) +
      `<span>${b.label}</span>` +
      (b.live ? `<span class="live"><i></i>LIVE</span>` : "");
    bind(el, b.url, b.label);
    main.appendChild(el);
  });

  /* ---------- الشبكة ---------- */
  /* عدّاد لكل قسم: يعتمد على العناصر التي لها ملف/رابط فعلي فقط */
  const S = window.SITE || {};
  const liveItems = (S.items || []).filter(
    (it) => typeof it.url === "string" && it.url.trim().length > 0
  );
  const sectionCount = (url) => {
    if (!url) return null;
    const m = /[?&]cat=([a-z]+)/.exec(url);
    if (m && m[1] === "skill") return (S.skills || []).length;
    if (m && m[1] === "link") return (S.links || []).length;
    if (m && m[1] === "game") return (S.games || []).length;
    if (m) return liveItems.filter((it) => it.type === m[1]).length;
    if (/resources\.html$/.test(url)) return liveItems.filter((it) => it.type === "file").length;
    return null;
  };

  const grid = $("#grid");
  grid.innerHTML = "";
  visible(P.grid).forEach((b) => {
    const n = sectionCount(b.url);
    const badge = n ? `<span class="count" aria-label="${n} عنصر">${n}</span>` : "";
    const el = node("a", "grid-btn" + (b.full ? " full" : ""), `<span>${b.label}</span>` + badge + icon(b.icon, 19));
    bind(el, b.url, b.label);
    grid.appendChild(el);
  });

  /* ---------- التذييل ---------- */
  const F = P.footer || {};
  $(".footer-text").textContent = F.text || "";
  const wa = $("#wa");
  if (F.whatsappLabel) wa.querySelector("span").textContent = F.whatsappLabel;
  bind(wa, F.whatsapp, F.whatsappLabel || "الواتساب");

  /* ---------- ظهور متتابع ---------- */
  const parts = [".header", ".main", ".grid", ".footer"];
  parts.forEach((sel, i) => {
    const el = $(sel);
    if (el) el.style.animation = `rise .5s ease ${0.08 * i}s backwards`;
  });
})();
