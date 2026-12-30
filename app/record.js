// WakaBack property records: "Mark a point" while recording (pillars, gates, boreholes…), and a PDF a
// surveyor, estate agent, engineer or owner can hand to a client: route sketch, QR code that opens the
// route, written directions, coordinates (WGS84 and UTM), photos, and (Premium) their own name and
// company. Premium also exports GPX and KML. Everything is made on the phone, without data.
(function () {
  "use strict";
  const A = () => window.WBApp;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isPrem = () => { try { const P = window.WBPremium; return !!(P && P._state && P._state.premium); } catch (e) { return false; } };
  const BRAND_KEY = "wakaback.brand.v1";
  const getBrand = () => { try { return JSON.parse(localStorage.getItem(BRAND_KEY) || "{}") || {}; } catch (e) { return {}; } };
  const setBrand = (b) => { try { localStorage.setItem(BRAND_KEY, JSON.stringify(b)); } catch (e) {} };

  // ---------- a sheet like the business-link screens ----------
  function sheet() {
    let s = $("rcsheet"); if (s) return s;
    s = document.createElement("div"); s.className = "sheet"; s.id = "rcsheet"; s.hidden = true;
    s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true");
    s.innerHTML = '<div class="card pl rc"><div id="rc-body"></div></div>';
    s.onclick = (e) => { if (e.target === s) close(); };
    document.body.appendChild(s);
    const st = document.createElement("style");
    st.textContent = `.rc{max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:10px}.rc h2{margin:0}
.rc label.f{display:flex;flex-direction:column;gap:4px;font-size:.88rem;font-weight:600}.rc label.f small{font-weight:400;color:var(--mut,#5b6b62)}
.rc input,.rc textarea{border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--bg);color:inherit;font:inherit;font-weight:400}
.rc textarea{min-height:64px;resize:vertical}.rc details{border:1px solid var(--line);border-radius:12px;padding:8px 12px}.rc details[open]{display:flex;flex-direction:column;gap:8px}
.rc .chips{display:flex;flex-wrap:wrap;gap:6px}.rc .chips button{border:1px solid var(--line);border-radius:999px;padding:5px 10px;background:var(--surface);color:inherit;font:inherit;font-size:.85rem;cursor:pointer}
.rc .ph{width:96px;height:72px;object-fit:cover;border-radius:8px;border:1px solid var(--line)}
.rc .box{border:1px solid var(--line);border-radius:12px;padding:10px 12px;background:var(--surface)}
.rc .box.prem{border-color:#f3b51b;background:#fff8e3}.rc .warnb{color:#7a1c12;background:#fdecea;border-radius:8px;padding:8px 10px}
.rc ol{margin:0;padding-left:1.2em}.rc li{margin:2px 0}`;
    document.head.appendChild(st);
    return s;
  }
  function show(html) { const s = sheet(); $("rc-body").innerHTML = html; s.hidden = false; $("rc-body").scrollTop = 0; return $("rc-body"); }
  function close() { const s = $("rcsheet"); if (s) s.hidden = true; }
  function btn(label, cls, fn) { const b = document.createElement("button"); b.type = "button"; b.className = "btn" + (cls ? " " + cls : ""); b.textContent = label; b.onclick = fn; return b; }
  function row(...bs) { const r = document.createElement("div"); r.className = "row"; bs.forEach((b) => b && r.appendChild(b)); return r; }
  function pickPhoto(cam) {
    return new Promise((ok) => {
      const inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; if (cam) inp.setAttribute("capture", "environment");
      inp.onchange = async () => { const f = inp.files && inp.files[0]; if (!f) return ok(null); try { ok(await A().shrinkPhoto(f)); } catch (e) { ok(null); } };
      inp.click();
    });
  }

  // ---------- Mark a point (while recording) ----------
  const KINDS = ["Pillar", "Gate", "Corner", "Borehole", "Building", "Landmark"];
  function markPoint() {
    const app = A(), S = app && app.S; if (!S || !S.rec) return;
    const B = S.rec.B; B.marks = B.marks || [];
    if (!S.rec.cur) { show(`<h2>📍 Mark a point</h2><p class="note">Waiting for GPS. Try again in a few seconds.</p>`).appendChild(row(btn("OK", "primary", close))); return; }
    const n = B.marks.length + 1; let photo = null;
    const b = show(`<h2>📍 Mark this point</h2>
      <p class="note" id="rc-acc"></p>
      <label class="f">Name of this point <input id="rc-label" maxlength="60" value="Point ${n}"></label>
      <div class="chips" id="rc-kinds">${KINDS.map((k) => `<button type="button" data-k="${k}">${k}</button>`).join("")}</div>
      <div id="rc-ph"></div>`);
    const count = (k) => B.marks.filter((m) => String(m.label || "").indexOf(k) === 0).length + 1;
    b.querySelectorAll("#rc-kinds button").forEach((x) => (x.onclick = () => { $("rc-label").value = x.dataset.k + " " + count(x.dataset.k); }));
    const accLine = () => { const a = S.rec && S.rec.acc; const el = $("rc-acc"); if (!el) return;
      el.className = a && a > 15 ? "note warnb" : "note";
      el.textContent = a ? (a > 15 ? "GPS is weak right now (±" + Math.round(a) + " m). Stand still for a few seconds for a better reading, or save anyway." : "GPS accuracy: ±" + Math.round(a) + " m. Stand at the exact spot, then save.") : "Getting GPS accuracy…"; };
    accLine(); const tm = setInterval(() => { if (!$("rc-acc")) return clearInterval(tm); accLine(); }, 1000);
    const drawPh = () => { const box = $("rc-ph"); box.innerHTML = "";
      if (photo) { const im = document.createElement("img"); im.className = "ph"; im.src = photo; im.alt = "Photo of this point"; box.appendChild(im); box.appendChild(row(btn("Remove photo", "sm", () => { photo = null; drawPh(); }))); }
      else box.appendChild(row(btn("📷 Take photo", "sm", async () => { const p = await pickPhoto(true); if (p) { photo = p; drawPh(); } }), btn("🖼️ Choose photo", "sm", async () => { const p = await pickPhoto(false); if (p) { photo = p; drawPh(); } }))); };
    drawPh();
    b.appendChild(row(btn("Save point", "primary", () => {
      const c = S.rec && S.rec.cur; if (!c) return close();
      const m = { lat: c.lat, lon: c.lon, acc: S.rec.acc ? Math.round(S.rec.acc) : null, t: Date.now(), label: ($("rc-label").value || "Point " + n).trim().slice(0, 60) };
      if (photo) m.photo = photo;
      B.marks.push(m); clearInterval(tm); close();
      try { app.renderRec(); app.draw(); } catch (e) {}
      try { app.say("Point saved"); } catch (e) {}
    }), btn("Cancel", "", () => { clearInterval(tm); close(); })));
  }

  // ---------- coordinates ----------
  function utm(lat, lon) {   // WGS84 UTM (the datum phones use; Nigerian survey plans may use Minna datum)
    const a = 6378137, f = 1 / 298.257223563, k0 = 0.9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
    const zone = Math.floor((lon + 180) / 6) + 1, lon0 = ((zone - 1) * 6 - 180 + 3) * Math.PI / 180;
    const φ = lat * Math.PI / 180, λ = lon * Math.PI / 180;
    const N = a / Math.sqrt(1 - e2 * Math.sin(φ) ** 2), T = Math.tan(φ) ** 2, C = ep2 * Math.cos(φ) ** 2, Aa = Math.cos(φ) * (λ - lon0);
    const M = a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * φ - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * φ) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * φ) - (35 * e2 ** 3 / 3072) * Math.sin(6 * φ));
    const E = k0 * N * (Aa + (1 - T + C) * Aa ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * Aa ** 5 / 120) + 500000;
    let Nn = k0 * (M + N * Math.tan(φ) * (Aa * Aa / 2 + (5 - T + 9 * C + 4 * C * C) * Aa ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * Aa ** 6 / 720));
    if (lat < 0) Nn += 10000000;
    return { zone: zone + (lat >= 0 ? "N" : "S"), e: Math.round(E), n: Math.round(Nn) };
  }
  const ll = (p) => p.lat.toFixed(6) + ", " + p.lon.toFixed(6);
  const utmText = (p) => { const u = utm(p.lat, p.lon); return u.zone + " " + u.e + " E " + u.n + " N"; };

  // ---------- written directions from the recording ----------
  const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  function niceDist(m) { if (m < 100) return Math.max(10, Math.round(m / 10) * 10) + " m"; if (m < 1000) return Math.round(m / 50) * 50 + " m"; return (Math.round(m / 100) / 10).toFixed(1) + " km"; }
  function directions(t, startName, marks) {
    const app = A(); const pts = app.simplify(t.points, 10); if (pts.length < 2) return [];
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + app.dist(pts[i - 1], pts[i]));
    // where each marked point sits along the route, and on which side
    const placed = (marks || []).map((m, k) => {
      let best = { d: Infinity, along: 0, side: "" };
      for (let i = 0; i < pts.length - 1; i++) {
        const P = pts[i], Q = pts[i + 1], kx = Math.cos(P.lat * Math.PI / 180) * 111320, ky = 110540;
        const ax = 0, ay = 0, bx = (Q.lon - P.lon) * kx, by = (Q.lat - P.lat) * ky, mx = (m.lon - P.lon) * kx, my = (m.lat - P.lat) * ky;
        const L2 = bx * bx + by * by || 1e-9; let f = (mx * bx + my * by) / L2; f = Math.max(0, Math.min(1, f));
        const dx = mx - (ax + bx * f), dy = my - (ay + by * f), d = Math.hypot(dx, dy);
        if (d < best.d) best = { d, along: cum[i] + Math.sqrt(L2) * f, side: bx * my - by * mx > 0 ? "left" : "right" };
      }
      return { k: k + 1, m, ...best };
    });
    // events along the route in order: turns, marked points, the end; each step covers the stretch up to the next event
    const ev = [];
    for (let j = 1; j < pts.length - 1; j++) {
      const b1 = app.bearing(pts[j - 1], pts[j]), b2 = app.bearing(pts[j], pts[j + 1]); const dl = ((b2 - b1 + 540) % 360) - 180;
      if (Math.abs(dl) < 35) continue;
      ev.push({ at: cum[j], turn: (Math.abs(dl) >= 120 ? "make a sharp turn " : Math.abs(dl) >= 60 ? "turn " : "bear ") + (dl > 0 ? "right" : "left"), o: 1 });
    }
    placed.filter((p) => p.d <= 60).forEach((p) => ev.push({ at: Math.max(0, p.along - 4), mark: p, o: 0 }));   // a point at a corner comes before the turn
    const total = cum[cum.length - 1];
    ev.sort((x, y) => x.at - y.at || x.o - y.o);
    const h0 = COMPASS[Math.round(app.bearing(pts[0], pts[1]) / 45) % 8];
    const out = [(startName ? "Start at " + startName + "." : "Start at the starting point (coordinates below).") + " Head " + h0 + "."];
    let prev = 0, lastWasMarkHere = false;
    const name = (p) => "point " + p.k + " (" + p.m.label + ")" + (p.d >= 6 ? ", on your " + p.side + (p.d > 8 ? " about " + niceDist(p.d) + " from the path" : "") : "");
    for (const e of ev) {
      const d = e.at - prev;
      if (e.mark) { out.push(d < 15 ? (out.length === 1 ? "At the start you are at " : "Here is ") + name(e.mark) + "." : "Go about " + niceDist(d) + " to " + name(e.mark) + "."); lastWasMarkHere = true; }
      else { out.push(d < 15 && lastWasMarkHere ? "Then " + e.turn + "." : "Go about " + niceDist(d) + ", then " + e.turn + "."); lastWasMarkHere = false; }
      prev = e.at;
    }
    const d = total - prev;
    out.push(d < 15 ? "This is the end of the route. You have arrived." : "Go about " + niceDist(d) + " to the end of the route. You have arrived.");
    placed.filter((p) => p.d > 60).forEach((p) => out.push("Point " + p.k + " (" + p.m.label + ") is " + niceDist(p.d) + " away from the route. Use its coordinates."));
    return out;
  }

  // ---------- the link in the QR code ----------
  async function routeLink(t, startName) {
    const app = A(); const tt = Object.assign({}, t, { startName: startName || t.startName || "" });
    const P = window.WBPremium;
    if (isPrem() && navigator.onLine !== false && P && P.makeShareLink) {   // short, cancellable link (needs data once)
      try { const id = await Promise.race([P.makeShareLink(tt), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 9000))]); if (id) return { url: app.SITE + "#c=" + id, short: true }; } catch (e) {}
    }
    for (const tol of [0, 8, 15, 25, 40, 70, 120, 200, 350]) {   // the route itself inside the link: works with no server
      const copy = Object.assign({}, tt, { points: tol ? app.simplify(t.points, tol) : t.points });
      const url = app.SITE + "#t=" + app.encodeTrip(copy, true);
      if (url.length <= 1150) return { url, short: false, simplified: tol >= 40 };
    }
    return { url: null };
  }

  // ---------- route sketch picture ----------
  function sketch(t, marks, W, H) {
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const pts = A().simplify(t.points, 3);
    g.fillStyle = "#f5f7f2"; g.fillRect(0, 0, W, H);
    const all = pts.concat(marks || []);
    const lat0 = all.reduce((s, p) => s + p.lat, 0) / all.length, kx = Math.cos(lat0 * Math.PI / 180) * 111320, ky = 110540;
    const xs = all.map((p) => p.lon * kx), ys = all.map((p) => p.lat * ky);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const pad = 60, sx = (W - 2 * pad) / Math.max(1, maxX - minX), sy = (H - 2 * pad) / Math.max(1, maxY - minY), s = Math.min(sx, sy);
    const ox = pad + ((W - 2 * pad) - (maxX - minX) * s) / 2, oy = pad + ((H - 2 * pad) - (maxY - minY) * s) / 2;
    const X = (p) => [ox + (p.lon * kx - minX) * s, H - (oy + (p.lat * ky - minY) * s)];
    // grid every "nice" distance
    const span = Math.max(maxX - minX, maxY - minY) || 50; const steps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000];
    const gridM = steps.find((v) => span / v <= 6) || 100000;
    g.strokeStyle = "#dfe6dd"; g.lineWidth = 1;
    for (let x = Math.floor(minX / gridM) * gridM; x <= maxX + gridM; x += gridM) { const px = ox + (x - minX) * s; g.beginPath(); g.moveTo(px, 0); g.lineTo(px, H); g.stroke(); }
    for (let y = Math.floor(minY / gridM) * gridM; y <= maxY + gridM; y += gridM) { const py = H - (oy + (y - minY) * s); g.beginPath(); g.moveTo(0, py); g.lineTo(W, py); g.stroke(); }
    // route
    g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#1f6b47"; g.lineWidth = 7; g.beginPath();
    pts.forEach((p, i) => { const [x, y] = X(p); if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
    const pin = (p, txt, fill) => { const [x, y] = X(p); g.beginPath(); g.arc(x, y, 17, 0, 7); g.fillStyle = fill; g.fill(); g.lineWidth = 4; g.strokeStyle = "#fff"; g.stroke();
      g.fillStyle = "#fff"; g.font = "bold 18px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt, x, y + 1); };
    pin(pts[0], "A", "#1f6b47"); if (pts.length > 1) pin(pts[pts.length - 1], "B", "#10241b");
    (marks || []).forEach((m, k) => { const [x, y] = X(m); g.beginPath(); g.arc(x, y, 15, 0, 7); g.fillStyle = "#f3b51b"; g.fill(); g.lineWidth = 3; g.strokeStyle = "#fff"; g.stroke();
      g.fillStyle = "#10241b"; g.font = "bold 16px Arial, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(k + 1), x, y + 1); });
    // north arrow and scale
    g.fillStyle = "#10241b"; g.beginPath(); g.moveTo(W - 40, 22); g.lineTo(W - 52, 52); g.lineTo(W - 40, 45); g.lineTo(W - 28, 52); g.closePath(); g.fill();
    g.font = "bold 16px Arial, sans-serif"; g.textAlign = "center"; g.fillText("N", W - 40, 70);
    const barM = steps.find((v) => v * s >= 80) || gridM, barPx = barM * s;
    g.fillStyle = "#10241b"; g.fillRect(24, H - 30, barPx, 6); g.font = "15px Arial, sans-serif"; g.textAlign = "left"; g.textBaseline = "alphabetic";
    g.fillText(barM >= 1000 ? barM / 1000 + " km" : barM + " m", 24, H - 38);
    return c.toDataURL("image/jpeg", 0.88);
  }

  // ---------- PDF ----------
  let jspdfP = null;
  function loadPdf() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    if (!jspdfP) jspdfP = new Promise((ok, no) => { const s = document.createElement("script"); s.src = "jspdf.js"; s.onload = () => (window.jspdf && window.jspdf.jsPDF ? ok(window.jspdf.jsPDF) : no(new Error("PDF maker didn't load"))); s.onerror = () => { jspdfP = null; no(new Error("PDF maker didn't load")); }; document.head.appendChild(s); });
    return jspdfP;
  }
  // The PDF's built-in font covers Western letters only: swap fancy punctuation and drop emoji.
  const clean = (s) => String(s == null ? "" : s).replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-").replace(/…/g, "...").replace(/₦/g, "N").replace(/±/g, "+/-")
    .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, "").replace(/\s+$/g, "");
  const fmtDay = (ms) => { try { return new Date(ms).toLocaleDateString([], { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return ""; } };
  const fmtTime = (ms) => { try { return new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } };

  async function makePdf(t, o) {
    const jsPDF = await loadPdf(); const app = A(); const prem = isPrem();
    const doc = new jsPDF({ unit: "mm", format: "a4" }); const W = 210, H = 297, M = 15; let y = 0;
    const green = [31, 107, 71], ink = [16, 36, 27], grey = [70, 86, 77], amber = [243, 181, 27];
    const marks = t.marks || [];
    const brand = prem ? getBrand() : {};
    const txt = (s, x, yy, opt) => doc.text(clean(s), x, yy, opt);
    const wrap = (s, w) => doc.splitTextToSize(clean(s), w);
    const need = (h) => { if (y + h > H - 22) { doc.addPage(); y = 18; } };
    const heading = (s) => { need(12); doc.setFont("helvetica", "bold"); doc.setFontSize(12.5); doc.setTextColor(...ink); txt(s, M, y); y += 2; doc.setDrawColor(...green); doc.setLineWidth(0.5); doc.line(M, y, W - M, y); y += 6; };

    // header band
    doc.setFillColor(...green); doc.rect(0, 0, W, 30, "F");
    doc.setTextColor(255, 255, 255); doc.setFont("helvetica", "bold"); doc.setFontSize(20); txt("Property record", M, 14);
    doc.setFont("helvetica", "normal"); doc.setFontSize(10);
    const by = [brand.name, brand.company].filter(Boolean).join(", ");
    txt(by ? "Prepared by " + by : "Made with WakaBack: route, directions and coordinates", M, 22);
    if (prem && (brand.phone || brand.email)) txt([brand.phone, brand.email].filter(Boolean).join("   "), M, 27);
    if (prem && brand.logo) { try { doc.addImage(brand.logo, "JPEG", W - M - 22, 4, 22, 22); } catch (e) {} }
    else { doc.setFont("helvetica", "bold"); doc.setFontSize(12); txt("WakaBack", W - M, 14, { align: "right" }); doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); txt("wakaback.app", W - M, 19, { align: "right" }); }
    y = 42;

    // title
    doc.setTextColor(...ink); doc.setFont("helvetica", "bold"); doc.setFontSize(17);
    wrap(o.title || t.name, W - 2 * M).slice(0, 2).forEach((l) => { txt(l, M, y); y += 7; });
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...grey);
    const meta = [o.client ? "Prepared for: " + o.client : "", "Recorded on " + fmtDay(t.points[0].t), "Document made on " + fmtDay(Date.now())].filter(Boolean);
    txt(meta.join("     "), M, y); y += 7;

    // sketch + QR
    const skW = 112, skH = 78; const img = sketch(t, marks, 1120, 780);
    doc.addImage(img, "JPEG", M, y, skW, skH); doc.setDrawColor(213, 221, 213); doc.setLineWidth(0.3); doc.rect(M, y, skW, skH);
    doc.setFontSize(8); doc.setTextColor(...grey); txt("A = start   B = end" + (marks.length ? "   1, 2, 3 = marked points" : "") + "   (sketch, not to survey scale)", M, y + skH + 4);
    const qx = M + skW + 6, qw = W - M - qx;
    const link = o.link;
    if (link && link.url && window.qrcode) {
      const q = window.qrcode(0, link.url.length > 600 ? "L" : "M"); q.addData(link.url); q.make();
      const n = q.getModuleCount(), size = Math.min(qw, 56), cell = size / (n + 4), x0 = qx + (qw - size) / 2, y0 = y;
      doc.setFillColor(255, 255, 255); doc.rect(x0, y0, size, size, "F"); doc.setFillColor(0, 0, 0);
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) doc.rect(x0 + (k + 2) * cell, y0 + (r + 2) * cell, cell + 0.02, cell + 0.02, "F");
      doc.setTextColor(...ink); doc.setFont("helvetica", "bold"); doc.setFontSize(10.5); txt("Scan to be guided there", qx + qw / 2, y0 + size + 5, { align: "center" });
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...grey);
      wrap("Point your phone camera at this code. No app needed. Scan it before you travel, while you have network; after that the route works without data." + (link.simplified ? " (Route shortened to fit the code.)" : ""), qw).forEach((l, i) => txt(l, qx + qw / 2, y0 + size + 10 + i * 3.6, { align: "center" }));
    } else {
      doc.setFontSize(9); doc.setTextColor(...grey); wrap("This route is too long for a QR code. Ask the sender for the WakaBack link.", qw).forEach((l, i) => txt(l, qx, y + 6 + i * 4));
    }
    y += skH + 12;

    // key facts
    heading("Key facts");
    const first = t.points[0], last = t.points[t.points.length - 1];
    const accs = t.points.map((p) => p.acc).filter((a) => typeof a === "number").sort((a, b) => a - b); const accMid = accs.length ? accs[Math.floor(accs.length / 2)] : null;
    const facts = [
      ["Start (landmark)", o.startName || "Not named"],
      ["Start (GPS)", ll(first) + "   UTM " + utmText(first)],
      ["End (GPS)", ll(last) + "   UTM " + utmText(last)],
      ["Route length", app.fmtDist(app.pathLen(t.points))],
      ["Marked points", marks.length ? String(marks.length) : "None"],
      ["Typical GPS accuracy", accMid ? "about " + Math.round(accMid) + " m" : "phone GPS, usually 3-10 m"],
      ["Coordinates", "Latitude, longitude in degrees (WGS84). UTM is WGS84, not Minna datum."]];
    doc.setFontSize(9.5);
    facts.forEach(([k, v]) => { const lines = wrap(v, W - 2 * M - 45); need(lines.length * 4.6 + 1); doc.setFont("helvetica", "bold"); doc.setTextColor(...ink); txt(k, M, y); doc.setFont("helvetica", "normal"); doc.setTextColor(...grey); lines.forEach((l, i) => txt(l, M + 45, y + i * 4.6)); y += lines.length * 4.6 + 1.2; });
    y += 3;

    // directions
    heading("How to get there");
    doc.setFontSize(10); doc.setTextColor(...ink); doc.setFont("helvetica", "normal");
    directions(t, o.startName, marks).forEach((s, i) => { const lines = wrap(s, W - 2 * M - 8); need(lines.length * 5 + 1); doc.setFont("helvetica", "bold"); txt((i + 1) + ".", M, y); doc.setFont("helvetica", "normal"); lines.forEach((l, k) => txt(l, M + 8, y + k * 5)); y += lines.length * 5 + 1.5; });
    if (o.notes) { y += 2; const lines = wrap("Note from the person who recorded it: " + o.notes, W - 2 * M); need(lines.length * 5); doc.setTextColor(...grey); doc.setFont("helvetica", "italic"); lines.forEach((l) => { txt(l, M, y); y += 5; }); doc.setFont("helvetica", "normal"); }
    y += 4;

    // marked points
    if (marks.length) {
      need(20 + Math.min(marks.length, 3) * 5.2);   // keep the heading with its first rows
      heading("Marked points");
      if (prem) {
        const cols = [M, M + 9, M + 52, M + 98, M + 158]; doc.setFontSize(8.8);
        doc.setFont("helvetica", "bold"); doc.setTextColor(...ink); ["No.", "Name", "Latitude, longitude (WGS84)", "UTM (WGS84)", "Accuracy"].forEach((h, i) => txt(h, cols[i], y)); y += 5;
        doc.setFont("helvetica", "normal"); doc.setTextColor(...grey);
        marks.forEach((m, k) => { need(6); txt(String(k + 1), cols[0], y); txt(wrap(m.label, 41)[0], cols[1], y); txt(ll(m), cols[2], y); txt(utmText(m), cols[3], y); txt(m.acc ? "+/- " + m.acc + " m" : "-", cols[4], y); y += 5.2; });
      } else {
        doc.setFontSize(9.5); doc.setTextColor(...grey);
        marks.forEach((m, k) => { need(5.5); txt((k + 1) + ". " + m.label, M, y); y += 5.2; });
        y += 1; doc.setTextColor(...ink); doc.setFont("helvetica", "italic"); need(6);
        txt("The exact coordinates and photos of each point are included with WakaBack Premium.", M, y); doc.setFont("helvetica", "normal"); y += 6;
      }
      y += 3;
    }

    // photos
    const photos = [];
    const tp = app.photosOf(t); if (tp.length) photos.push(...(prem ? tp : tp.slice(0, 1)).map((p, i) => ({ src: p, cap: "Photo " + (i + 1) + " of the route" })));
    if (prem) marks.forEach((m, k) => { if (m.photo && /^data:image\/jpeg/.test(m.photo)) photos.push({ src: m.photo, cap: "Point " + (k + 1) + ": " + m.label }); });
    if (photos.length) {
      heading("Photos");
      const pw = (W - 2 * M - 6) / 2, ph = pw * 0.72;
      for (let i = 0; i < photos.length; i += 2) {
        need(ph + 9);
        for (let j = 0; j < 2 && i + j < photos.length; j++) { const x = M + j * (pw + 6); try { doc.addImage(photos[i + j].src, "JPEG", x, y, pw, ph); } catch (e) {} doc.setFontSize(8.5); doc.setTextColor(...grey); txt(photos[i + j].cap, x, y + ph + 4); }
        y += ph + 9;
      }
    }

    // footer on every page
    const pages = doc.getNumberOfPages();
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p); doc.setDrawColor(213, 221, 213); doc.setLineWidth(0.3); doc.line(M, H - 16, W - M, H - 16);
      doc.setFontSize(7.5); doc.setTextColor(...grey);
      txt("Phone GPS is usually accurate to 3-10 metres. This record helps people find the place. It does not replace a survey plan or land documents.", M, H - 12);
      txt("Made with WakaBack, wakaback.app" + (prem && by ? "  |  Prepared by " + by : ""), M, H - 8);
      txt("Page " + p + " of " + pages, W - M, H - 8, { align: "right" });
    }
    return doc;
  }

  // ---------- GPX / KML ----------
  const xml = (s) => clean(s).replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" }[c]));
  function gpx(t, o) {
    const iso = (ms) => new Date(ms).toISOString(); const marks = t.marks || []; const f = t.points[0], l = t.points[t.points.length - 1];
    return '<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="WakaBack (wakaback.app)" xmlns="http://www.topografix.com/GPX/1/1">\n'
      + `<metadata><name>${xml(o.title || t.name)}</name><time>${iso(f.t)}</time></metadata>\n`
      + `<wpt lat="${f.lat.toFixed(6)}" lon="${f.lon.toFixed(6)}"><name>Start${o.startName ? ": " + xml(o.startName) : ""}</name></wpt>\n`
      + marks.map((m, k) => `<wpt lat="${m.lat.toFixed(6)}" lon="${m.lon.toFixed(6)}"><time>${iso(m.t)}</time><name>${k + 1}. ${xml(m.label)}</name>${m.acc ? `<desc>Accuracy about ${m.acc} m</desc>` : ""}</wpt>\n`).join("")
      + `<wpt lat="${l.lat.toFixed(6)}" lon="${l.lon.toFixed(6)}"><name>End</name></wpt>\n`
      + `<trk><name>${xml(o.title || t.name)}</name><trkseg>\n` + t.points.map((p) => `<trkpt lat="${p.lat.toFixed(6)}" lon="${p.lon.toFixed(6)}"><time>${iso(p.t)}</time></trkpt>`).join("\n") + "\n</trkseg></trk>\n</gpx>\n";
  }
  function kml(t, o) {
    const marks = t.marks || []; const f = t.points[0], l = t.points[t.points.length - 1];
    const pm = (name, p) => `<Placemark><name>${name}</name><Point><coordinates>${p.lon.toFixed(6)},${p.lat.toFixed(6)},0</coordinates></Point></Placemark>\n`;
    return '<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document>\n'
      + `<name>${xml(o.title || t.name)}</name>\n<Style id="route"><LineStyle><color>ff476b1f</color><width>4</width></LineStyle></Style>\n`
      + pm("Start" + (o.startName ? ": " + xml(o.startName) : ""), f) + marks.map((m, k) => pm((k + 1) + ". " + xml(m.label), m)).join("") + pm("End", l)
      + `<Placemark><name>Route</name><styleUrl>#route</styleUrl><LineString><tessellate>1</tessellate><coordinates>\n` + t.points.map((p) => p.lon.toFixed(6) + "," + p.lat.toFixed(6) + ",0").join("\n") + "\n</coordinates></LineString></Placemark>\n</Document></kml>\n";
  }

  // ---------- saving and sharing files ----------
  const safeName = (s) => clean(s).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "WakaBack";
  const b64 = (str) => btoa(unescape(encodeURIComponent(str)));
  async function saveFile(base64, name, mime) {
    const app = A();
    if (app.NATIVE && app.WN && app.WN.shareImage) { const r = await app.WN.shareImage({ data: base64, name, mime }); return r && r.saved ? "Saved in your Downloads (WakaBack folder)." : ""; }
    const bin = atob(base64); const u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([u8], { type: mime }));
    const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000);
    return "Downloaded.";
  }

  // ---------- the Property record screen ----------
  function open(t) {
    if (!t || !t.points || t.points.length < 2) return;
    const app = A(); const prem = isPrem(); const marks = t.marks || []; const brand = getBrand();
    const len = app.fmtDist(app.pathLen(t.points)); const nPh = app.photosOf(t).length + marks.filter((m) => m.photo).length;
    const b = show(`<h2>📄 Property record</h2>
      <p class="note">A PDF you can print or send: route sketch, QR code that guides people there, written directions, coordinates and photos. Made on this phone, no data needed.</p>
      <label class="f">Title <input id="rc-title" maxlength="80" value="${esc(t.name)}" placeholder="e.g. Plot 14, Riverside Road"></label>
      <label class="f">Prepared for <small>(optional)</small><input id="rc-client" maxlength="80" placeholder="e.g. Mr and Mrs Johnson"></label>
      <label class="f">Starting landmark <small>(helps people recognise the start)</small><input id="rc-start" maxlength="80" value="${esc(app.startOf(t))}" placeholder="e.g. Main Road junction, by the filling station"></label>
      <label class="f">Notes <small>(optional)</small><textarea id="rc-notes" maxlength="600" placeholder="e.g. Beacon numbers, plot size, who to call at the site">${esc(app.noteOf(t))}</textarea></label>
      <div class="box"><b>${esc(len)}</b> route · <b>${marks.length}</b> marked point${marks.length === 1 ? "" : "s"} · <b>${nPh}</b> photo${nPh === 1 ? "" : "s"}${marks.length ? "" : `<br><span class="note">Tip for next time: tap 📍 Mark a point while recording to save pillars, gates or a borehole with their exact GPS position.</span>`}</div>
      ${prem ? `<div class="box prem"><b>⭐ Full version</b><br><span class="note" style="color:inherit">Every marked point with its coordinates, all photos, your name and company on the document, and GPX/KML files for Google Earth and survey software.</span></div>
        <details id="rc-brandbox"${brand.name || brand.company ? "" : " open"}><summary><b>Your details on documents</b></summary>
          <label class="f">Your name <input id="rc-bname" maxlength="60" value="${esc(brand.name || "")}" placeholder="e.g. Surv. Chidi Eze"></label>
          <label class="f">Company <input id="rc-bco" maxlength="60" value="${esc(brand.company || "")}" placeholder="e.g. Eze Survey & Mapping"></label>
          <label class="f">Phone <input id="rc-bphone" maxlength="30" value="${esc(brand.phone || "")}"></label>
          <label class="f">Email <input id="rc-bmail" maxlength="60" value="${esc(brand.email || "")}"></label>
          <div id="rc-logo"></div></details>`
        : `<div class="box prem"><b>Free version:</b> route sketch, QR code, directions, start and end coordinates.<br><span class="note" style="color:inherit">⭐ Premium adds every marked point's coordinates, all photos, <b>your own name and company</b> on the document, and GPX/KML files. Your clients see you, not just WakaBack.</span></div>`}
      <p class="note" id="rc-msg"></p>`);
    let logo = brand.logo || "";
    const drawLogo = () => { const box = $("rc-logo"); if (!box) return; box.innerHTML = "";
      if (logo) { const im = document.createElement("img"); im.src = logo; im.className = "ph"; im.alt = "Your logo"; im.style.objectFit = "contain"; box.appendChild(im); box.appendChild(row(btn("Remove logo", "sm", () => { logo = ""; drawLogo(); }))); }
      else box.appendChild(row(btn("Add your logo", "sm", async () => { const p = await pickPhoto(false); if (p) { logo = p; drawLogo(); } }))); };
    drawLogo();
    const opts = () => {
      if (prem && $("rc-bname")) setBrand({ name: $("rc-bname").value.trim(), company: $("rc-bco").value.trim(), phone: $("rc-bphone").value.trim(), email: $("rc-bmail").value.trim(), logo });
      return { title: $("rc-title").value.trim() || t.name, client: $("rc-client").value.trim(), startName: $("rc-start").value.trim(), notes: $("rc-notes").value.trim() };
    };
    const msg = (s) => { const el = $("rc-msg"); if (el) el.textContent = s; };
    const go = btn("📄 Make PDF", "primary", async () => {
      const o = opts(); go.disabled = true; msg("Making your PDF…");
      try {
        o.link = await routeLink(t, o.startName);
        const doc = await makePdf(t, o);
        const data = doc.output("datauristring").split(",")[1];
        const name = "WakaBack-record-" + safeName(o.title) + ".pdf";
        const pages = doc.getNumberOfPages();
        const done = show(`<h2>✓ Your property record is ready</h2>
          <p class="note">${pages} page${pages === 1 ? "" : "s"}${o.link && o.link.url ? ", with a QR code that guides people there" : ""}. Send it on WhatsApp or email, or print it and keep it with the land papers.</p>
          ${o.link && o.link.short ? `<p class="note">The QR code uses a short online link you can cancel in Premium &amp; account. People need data once to open it.</p>` : ""}
          <p class="note" id="rc-msg"></p>`);
        done.appendChild(row(btn(app.NATIVE ? "Share or save PDF" : "Download PDF", "primary", async () => { try { msg(await saveFile(data, name, "application/pdf")); } catch (e) { msg("Couldn't share it on this phone: " + ((e && e.message) || "try again")); } }),
          btn("Back", "", () => open(t)), btn("Close", "", close)));
        window.__wbLastPdf = { name, pages, size: data.length };   // for tests
      } catch (e) { go.disabled = false; msg("Couldn't make the PDF: " + ((e && e.message) || "try again") + "."); }
    });
    const exp = (kind) => btn(kind === "gpx" ? "GPX file" : "KML file", "", async () => {
      if (!prem) return;
      const o = opts(); const text = kind === "gpx" ? gpx(t, o) : kml(t, o);
      try { msg(await saveFile(b64(text), "WakaBack-" + safeName(o.title) + "." + kind, kind === "gpx" ? "application/gpx+xml" : "application/vnd.google-earth.kml+xml")); }
      catch (e) { msg("Couldn't share the file: " + ((e && e.message) || "try again")); }
    });
    b.appendChild(row(go, prem ? exp("gpx") : null, prem ? exp("kml") : null,
      prem ? null : btn("⭐ Get Premium", "", () => { close(); app.openSettings("set-acct"); }), btn("Close", "", close)));
  }

  // ---------- the "Property record" box on the main screen ----------
  function home() {
    const app = A(); const S = app.S;
    const trips = (S.trips || []).filter((t) => !t.sample && t.points && t.points.length > 1);
    const b = show(`<h2>📄 Property record</h2>
      <p class="note">For land, houses, farms and sites. Make a PDF with a QR code that guides people there, written directions, coordinates and photos. For owners, surveyors, estate agents and engineers.</p>
      <div class="box"><b>How it works</b><ol>
        <li>At a place people know, like a junction, tap <b>Record a property</b>.</li>
        <li>Walk or drive to the property. At each pillar, gate or corner, tap <b>📍 Mark a point</b>.</li>
        <li>Tap <b>Stop and save</b>, then <b>📄 Property record</b> on the trip to make the PDF.</li></ol></div>
      <h3 style="margin:6px 0 0;font-size:1rem">Or make a PDF from a trip you already recorded</h3>
      <div id="rc-trips" style="display:flex;flex-direction:column;gap:6px"></div>`);
    const box = $("rc-trips");
    if (!trips.length) box.innerHTML = `<p class="note">No trips yet. Record your first property above.</p>`;
    trips.slice(0, 30).forEach((t) => {
      const r = document.createElement("button"); r.type = "button"; r.className = "btn"; r.style.justifyContent = "flex-start"; r.style.textAlign = "left";
      r.textContent = "📄 " + t.name + "  ·  " + app.fmtDist(app.pathLen(t.points)) + ((t.marks || []).length ? "  ·  " + t.marks.length + " points" : "");
      r.onclick = () => open(t); box.appendChild(r);
    });
    b.appendChild(row(
      S.rec ? null : btn("📍 Record a property", "primary", () => { close(); app.setTab("record"); try { app.recStart(); } catch (e) {} }),
      btn("Close", "", close)));
  }

  window.WBRecord = { markPoint, open, home, _test: { directions, utm, gpx, kml, routeLink, makePdf } };
  try { A() && A().renderRec && A().renderRec(); } catch (e) {}
})();
