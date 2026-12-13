/* لوحة «سجل العمليات» — ملخص + سجل زمني + بحث وتصفية + تصفير */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const modal = $("opsModal");
  if (!modal) return;

  let all = [];
  let filter = "all";
  let query = "";

  const TYPES = {
    visit: { label: "زيارة", cls: "v" },
    chat: { label: "دردشة", cls: "c" },
    download: { label: "تحميل", cls: "d" },
    login: { label: "دخول", cls: "n" },
  };

  function fmt(ts) {
    try {
      return new Date(ts).toLocaleString("ar-EG", {
        year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit",
      });
    } catch (e) { return new Date(ts).toISOString().slice(0, 16); }
  }

  function render() {
    const q = query.trim();
    const rows = all.filter((e) => {
      if (filter !== "all" && e.type !== filter) return false;
      if (!q) return true;
      return (e.item || "").indexOf(q) !== -1 || (TYPES[e.type] || {}).label.indexOf(q) !== -1;
    });
    $("ops-log").innerHTML = rows.length
      ? rows.slice(0, 200).map((e) => {
          const t = TYPES[e.type] || { label: e.type, cls: "" };
          return `<li class="ops-row"><span class="ops-tag ${t.cls}">${t.label}</span>
            <span class="ops-item">${escapeHtml(e.item || "—")}${e.name ? ` <span class="ops-who">${escapeHtml(e.name)}</span>` : ""}</span>
            <span class="ops-time">${fmt(e.t)}</span></li>`;
        }).join("")
      : `<li class="ops-empty">لا توجد عمليات مطابقة.</li>`;
    $("ops-note").textContent = rows.length > 200 ? "عرض أول 200 عملية — استخدم البحث للتبسيط." : "";
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  }

  function fill(data) {
    $("ops-visits").textContent = (data.visits && data.visits.total) || 0;
    $("ops-uniq").textContent = (data.visits && data.visits.unique) || 0;
    $("ops-chat").textContent = data.chat || 0;
    $("ops-dl").textContent = data.downloads || 0;
    $("ops-logins").textContent = data.logins || 0;
    const nm = data.names || {};
    $("ops-names").innerHTML = Object.keys(nm)
      .map((k) => ({ k: k, n: (nm[k] && nm[k].n) || 1, last: (nm[k] && nm[k].last) || 0 }))
      .sort((a, b) => b.n - a.n)
      .slice(0, 60)
      .map((x) => `<span class="ops-who" title="آخر دخول">${escapeHtml(x.k)} · ${x.n}</span>`)
      .join("");
    all = Array.isArray(data.log) ? data.log : [];
    render();
  }

  async function load(pin) {
    $("ops-log").innerHTML = `<li class="ops-empty">جارِ التحميل…</li>`;
    try {
      const j = await window.OPS.load(pin || askPin());
      if (j && j.unauthorized) {
        try { sessionStorage.removeItem("ops_pin"); } catch (e) {}
        close();
        alert("رمز غير صحيح.");
        return;
      }
      if (!j || !j.ready) {
        $("ops-log").innerHTML = `<li class="ops-empty">السجل غير مهيّأ بعد على الخادم.</li>`;
        return;
      }
      fill(j.data || {});
    } catch (e) {
      $("ops-log").innerHTML = `<li class="ops-empty">تعذّر الاتصال بالسجل.</li>`;
    }
  }

  function askPin() {
    let p = "";
    try { p = sessionStorage.getItem("ops_pin") || ""; } catch (e) {}
    if (p) return p;
    p = prompt("رمز دخول سجل العمليات:");
    if (p === null) return "";
    try { sessionStorage.setItem("ops_pin", p); } catch (e) {}
    return p;
  }

  function open() {
    const pin = askPin();
    if (!pin) return;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    load(pin);
  }
  function close() {
    modal.hidden = true;
    document.body.style.overflow = "";
  }

  /* زر مخفي: 3 نقرات على شعار التذييل خلال ثانية ونصف */
  const logo = $("foot-logo");
  if (logo) {
    let taps = 0;
    let timer = null;
    logo.addEventListener("click", () => {
      taps += 1;
      clearTimeout(timer);
      if (taps >= 3) { taps = 0; open(); return; }
      timer = setTimeout(() => { taps = 0; }, 1500);
    });
  }
  $("ops-close").addEventListener("click", close);
  modal.addEventListener("click", (e) => { if (e.target === modal) close(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !modal.hidden) close(); });

  $("ops-refresh").addEventListener("click", () => load());
  $("ops-q").addEventListener("input", (e) => { query = e.target.value; render(); });

  $("ops-filters").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    filter = b.dataset.f;
    $("ops-filters").querySelectorAll("button").forEach((x) =>
      x.setAttribute("aria-selected", String(x === b)));
    render();
  });

  $("ops-reset").addEventListener("click", async () => {
    const pin = prompt("أدخل رمز التصفير:");
    if (pin === null) return;
    try {
      const j = await window.OPS.reset(pin);
      if (j && j.ok) { fill(j.data || {}); alert("تم تصفير السجل."); }
      else alert("تعذّر التصفير (رمز غير صحيح أو التصفير معطّل).");
    } catch (e) { alert("تعذّر الاتصال بالخادم."); }
  });
})();
