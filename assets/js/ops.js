/* سجل العمليات — تتبّع نشاط الزوار (عميل خفيف)
   يرسل: visit (مع منع تكرار الجلسة القريبة) / chat / download
   يخزن المعلّقات مؤقتًا ويعيد إرسالها لاحقًا عند توفر الشبكة. */
(() => {
  "use strict";

  const ENDPOINT = "https://lulua-chat.vercel.app/api/ops";
  const LS = {
    vid: "ops_vid",
    queue: "ops_queue",
    lastVisit: "ops_last_visit",
  };
  const VISIT_GAP = 30 * 60 * 1000; /* 30 دقيقة */

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };

  function vid() {
    let v = store.get(LS.vid, "");
    if (!v) {
      v = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
      store.set(LS.vid, v);
    }
    return v;
  }

  function queue(event) {
    const q = store.get(LS.queue, []);
    q.push(event);
    store.set(LS.queue, q.slice(-50));
  }

  function optedOut() {
    try { return localStorage.getItem("ops_off") === "1"; } catch (e) { return false; }
  }

  function flush() {
    if (optedOut()) return;
    const q = store.get(LS.queue, []);
    if (!q.length) return;
    const event = q[0];
    const body = JSON.stringify(event);
    const done = () => {
      const rest = store.get(LS.queue, []).slice(1);
      store.set(LS.queue, rest);
      if (rest.length) flush();
    };
    const fail = () => { /* يبقى في الطابور للمحاولة لاحقًا */ };

    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: body,
      keepalive: true,
    })
      .then((r) => (r.ok ? done() : fail()))
      .catch(() => {
        /* آخر محاولة: إرسال كبقعة (Beacon) ثم نفترض النجاح فقط عند عدم توفر fetch */
        try {
          const blob = new Blob([body], { type: "application/json" });
          if (navigator.sendBeacon && navigator.sendBeacon(ENDPOINT, blob)) { setTimeout(done, 500); return; }
        } catch (e) {}
        fail();
      });
  }

  function name() {
    try { return localStorage.getItem("ops_name") || ""; } catch (e) { return ""; }
  }

  function track(type, item) {
    if (optedOut()) return;
    queue({ type: type, item: item || "", vid: vid(), name: name(), t: Date.now() });
    flush();
  }

  function pageview() {
    if (optedOut()) return;
    const last = store.get(LS.lastVisit, 0);
    if (Date.now() - last < VISIT_GAP) { flush(); return; }
    store.set(LS.lastVisit, Date.now());
    track("visit", document.title || "");
  }

  window.OPS = {
    track: track,
    pageview: pageview,
    name: name,
    setName(v) { try { localStorage.setItem("ops_name", String(v || "").slice(0, 40)); } catch (e) {} },
    endpoint: ENDPOINT,
    /* قراءة السجل للوحة التحكم */
    load(pin) {
      return fetch(ENDPOINT, {
        cache: "no-store",
        headers: { "X-Ops-Pin": String(pin || "") },
      }).then((r) => (r.status === 401 ? { unauthorized: true } : r.json()));
    },
    reset(pin) {
      return fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reset: 1, pin: pin }),
      }).then((r) => r.json());
    },
  };

  window.addEventListener("online", flush);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) flush(); });
  flush();
})();
