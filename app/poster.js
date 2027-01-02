// WakaBack posters for business and event links: one picture with the photo, name, a big QR code,
// the start point and contacts, ready for WhatsApp status, Instagram, flyers and printing.
// Uses window.qrcode (qr.js). window.WBPoster.make(place, link) -> Promise<canvas 1080×1350>.
(function () {
  "use strict";
  const W = 1080, H = 1350;
  const C = { ink: "#10241b", deep: "#0b2017", green: "#1f6b47", green2: "#2d8a5d", amber: "#f3b51b", paper: "#f5f7f2", mist: "#cfe0d5", white: "#ffffff" };
  const HEAD = '"Bricolage Grotesque", "Avenir Next", system-ui, Arial, sans-serif';
  const BODY = 'Figtree, system-ui, Arial, sans-serif';

  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function fitFont(g, text, max, size, min, weight, fam) { let s = size; do { g.font = weight + " " + s + "px " + fam; if (g.measureText(text).width <= max) break; s -= 2; } while (s > min); return s; }
  // Wraps text into at most `lines` lines, shrinking the font until it fits.
  function wrapFit(g, text, max, size, min, weight, fam, lines) {
    for (let s = size; s >= min; s -= 2) {
      g.font = weight + " " + s + "px " + fam;
      const words = String(text).split(/\s+/); const out = []; let cur = "";
      for (const w of words) { const t = cur ? cur + " " + w : w; if (g.measureText(t).width <= max) cur = t; else { if (cur) out.push(cur); cur = w; } }
      if (cur) out.push(cur);
      if (out.length <= lines && out.every((l) => g.measureText(l).width <= max)) return { size: s, lines: out };
    }
    g.font = weight + " " + min + "px " + fam;
    let t = String(text); while (t.length > 3 && g.measureText(t + "…").width > max) t = t.slice(0, -1);
    return { size: min, lines: [t + "…"] };
  }
  const loadImg = (src) => new Promise((ok) => { if (!src) return ok(null); const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
  function cover(g, img, x, y, w, h) {
    const r = Math.max(w / img.width, h / img.height), iw = img.width * r, ih = img.height * r;
    g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  }
  function qrModules(link) { const q = window.qrcode(0, "M"); q.addData(link); q.make(); return q; }
  function when(ms) { try { return new Date(ms).toLocaleString([], { weekday: "short", day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return ""; } }
  function day(ms) { try { return new Date(ms).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }); } catch (e) { return ""; } }

  async function make(p, link) {
    if (!window.qrcode) throw new Error("QR codes need an update of WakaBack.");
    try { await Promise.all(["800 80px \"Bricolage Grotesque\"", "600 40px \"Bricolage Grotesque\"", "600 30px Figtree", "400 30px Figtree"].map((f) => document.fonts && document.fonts.load(f))); } catch (e) {}
    const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
    const ev = p.kind === "event";

    // background: deep green with a soft light, and a dotted amber road running across
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, "#12352a"); bg.addColorStop(1, C.deep);
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    const glow = g.createRadialGradient(W * 0.8, 160, 20, W * 0.8, 160, 700); glow.addColorStop(0, "rgba(45,138,93,.55)"); glow.addColorStop(1, "rgba(45,138,93,0)");
    g.fillStyle = glow; g.fillRect(0, 0, W, H);
    g.save(); g.lineCap = "round"; g.lineJoin = "round";
    const road = () => { g.beginPath(); g.moveTo(-60, 790); g.bezierCurveTo(240, 800, 520, 790, 600, 640); g.bezierCurveTo(680, 470, 760, 150, 1140, 130); };
    road(); g.strokeStyle = "rgba(255,255,255,.06)"; g.lineWidth = 70; g.stroke();
    road(); g.strokeStyle = C.amber; g.lineWidth = 9; g.setLineDash([2, 26]); g.stroke(); g.restore();

    // top bar: WakaBack mark and what this is
    g.fillStyle = C.green; rr(g, 60, 56, 64, 64, 18); g.fill();
    g.fillStyle = C.white; g.beginPath(); g.arc(80, 100, 7, 0, 7); g.arc(104, 76, 7, 0, 7); g.fill();
    g.fillStyle = C.white; g.font = "800 40px " + HEAD; g.textBaseline = "middle"; g.fillText("WakaBack", 140, 90);
    const tag = ev ? "You're invited" : "Find us with WakaBack";
    g.font = "700 28px " + BODY; const tw = g.measureText(tag).width + 44;
    g.fillStyle = C.amber; rr(g, W - 60 - tw, 66, tw, 48, 24); g.fill();
    g.fillStyle = C.ink; g.fillText(tag, W - 60 - tw + 22, 91);

    // photo card, slightly turned, with a shadow, or a big initial if there is no photo
    const photo = await loadImg((p.photos || [])[0]);
    const px = 60, py = 160, pw = 520, ph = 600;
    g.save(); g.translate(px + pw / 2, py + ph / 2); g.rotate(-0.035);
    g.shadowColor = "rgba(0,0,0,.45)"; g.shadowBlur = 50; g.shadowOffsetY = 26;
    g.fillStyle = C.white; rr(g, -pw / 2 - 12, -ph / 2 - 12, pw + 24, ph + 24, 30); g.fill();
    g.shadowColor = "transparent";
    g.save(); rr(g, -pw / 2, -ph / 2, pw, ph, 22); g.clip();
    if (photo) cover(g, photo, -pw / 2, -ph / 2, pw, ph);
    else {
      const pg = g.createLinearGradient(-pw / 2, -ph / 2, pw / 2, ph / 2); pg.addColorStop(0, C.green2); pg.addColorStop(1, C.green);
      g.fillStyle = pg; g.fillRect(-pw / 2, -ph / 2, pw, ph);
      g.fillStyle = "rgba(255,255,255,.92)"; g.textAlign = "center"; g.font = "800 300px " + HEAD; g.fillText((String(p.name).trim()[0] || "W").toUpperCase(), 0, -10);
      g.font = "600 34px " + BODY; g.fillText(ev ? "🎉" : "📍", 0, 200); g.textAlign = "left";
    }
    g.restore(); g.restore();

    // QR card on the right, raised above an amber block for depth
    const qx = 620, qy = 200, qw = 400, qh = 520;
    g.fillStyle = C.amber; rr(g, qx + 18, qy + 22, qw, qh, 30); g.fill();
    g.save(); g.shadowColor = "rgba(0,0,0,.35)"; g.shadowBlur = 40; g.shadowOffsetY = 18;
    g.fillStyle = C.white; rr(g, qx, qy, qw, qh, 30); g.fill(); g.restore();
    const q = qrModules(link), n = q.getModuleCount(), quiet = 2, side = 340, cell = side / (n + quiet * 2);
    const ox = qx + (qw - side) / 2, oy = qy + 30;
    g.fillStyle = "#0b1b13";
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(Math.floor(ox + (k + quiet) * cell), Math.floor(oy + (r + quiet) * cell), Math.ceil(cell), Math.ceil(cell));
    g.textAlign = "center"; g.fillStyle = C.ink;
    g.font = "800 34px " + HEAD; g.fillText("Scan for directions", qx + qw / 2, oy + side + 44);
    g.fillStyle = "#2c4236"; g.font = "500 25px " + BODY; g.fillText("Phone camera. No app needed.", qx + qw / 2, oy + side + 84);
    g.textAlign = "left";

    // name and details
    let y = 830;
    const FOOT = H - 160; // keep clear of the footer band
    const nDet = (ev && p.host ? 1 : 0) + (p.startName ? 1 : 0) + (p.address ? 1 : 0) + ((p.phone || p.whatsapp) ? 1 : 0);
    const need = 22 + (ev || p.category || p.hours ? 62 : 0) + Math.min(3, nDet) * 50;
    let nm = wrapFit(g, p.name, W - 120, 96, 52, "800", HEAD, 2);
    if (y + nm.lines.length * nm.size * 1.02 + need > FOOT) nm = wrapFit(g, p.name, W - 120, Math.max(52, Math.floor((FOOT - y - need) / (nm.lines.length * 1.02))), 52, "800", HEAD, 2);
    g.fillStyle = C.white; g.textBaseline = "alphabetic";
    nm.lines.forEach((l) => { g.font = "800 " + nm.size + "px " + HEAD; g.fillText(l, 60, y + nm.size * 0.8); y += nm.size * 1.02; });
    y += 22;
    const sub = ev ? (p.eventAt ? when(p.eventAt) + (p.eventEndAt > p.eventAt ? "  to  " + day(p.eventEndAt) : "") : "Event")
                   : [p.category, p.hours].filter(Boolean).join("  ·  ");
    if (sub) { g.fillStyle = C.amber; fitFont(g, sub, W - 120, 36, 24, "700", BODY); g.fillText(sub, 60, y + 30); y += 62; }
    const lines = [];
    if (ev && p.host) lines.push(["🤝", "Hosted by " + p.host]);
    if (p.startName) lines.push(["📍", "Start from " + p.startName]);
    if (p.address) lines.push(["🏠", p.address]);
    const tel = p.phone || p.whatsapp; if (tel) lines.push(["📞", (p.phone ? p.phone : "") + (p.whatsapp && p.whatsapp !== p.phone ? (p.phone ? "   WhatsApp " : "WhatsApp ") + p.whatsapp : "")]);
    g.fillStyle = "#e3ece6";
    for (const [ic, t] of lines.slice(0, 3)) { if (y + 40 > FOOT) break; g.font = "30px " + BODY; g.fillText(ic, 60, y + 28); fitFont(g, t, W - 180, 32, 22, "500", BODY); g.fillText(t, 110, y + 28); y += 50; }

    // footer: what WakaBack does, and the link
    g.fillStyle = "rgba(0,0,0,.28)"; g.fillRect(0, H - 150, W, 150);
    g.fillStyle = C.white; g.font = "700 30px " + BODY; g.fillText("Voice directions to the gate, even with no data", 60, H - 104);
    g.fillStyle = C.mist; g.font = "500 24px " + BODY; const short = String(link).replace(/^https?:\/\//, "");
    fitFont(g, short, W - 120, 24, 16, "500", BODY); g.fillText(short, 60, H - 68);
    // invite whoever sees the poster to make their own
    g.fillStyle = C.amber; g.font = "700 26px " + BODY; g.fillText("Get your own directions link and QR code at wakaback.app", 60, H - 28);
    return c;
  }
  window.WBPoster = { make };
})();
