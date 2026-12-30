// WakaBack business and event links ("Find us with WakaBack").
// A business or event organiser records the route from a known junction to their gate, adds details and photos,
// and submits it. It goes live once paid (Google Play, Paystack in the app, or a Paystack link from WakaBack).
// Visitors open …/wayback/#p=ID: they see the photos and start point, get Google Maps directions to the start,
// and WakaBack guides them from there to the gate.
(function () {
  const A = () => window.WBApp;
  const PR = () => window.WBPremium;
  const CFG = window.WAKA_CONFIG || {};
  const IN = window.WBIntl || { money: (n) => "₦" + Number(n).toLocaleString("en-US"), full: (n) => "₦" + Number(n).toLocaleString("en-US"), payWays: () => "card, bank transfer or USSD", chargeNote: () => "", ng: true };
  const PRICES = Object.assign({ month: IN.money(3000), year: IN.money(30000), event: IN.money(3000) + " per event week" }, CFG.placePrices || {});
  // Event links: ₦3,000 per week the event runs (1–7 days = 1 week); must start within 6 months, last at most 31 days. Same rules as the server.
  const EV_DAY = 86400000, EV_WEEK_NGN = 3000;
  const evDays = (s, e) => (s ? Math.floor(((e > s ? e : s) - s) / EV_DAY) + 1 : 1);
  const evWeeks = (s, e) => Math.max(1, Math.ceil(evDays(s, e) / 7));
  const evPrice = (s, e) => IN.full(evWeeks(s, e) * EV_WEEK_NGN);
  const evProblem = (s, e) => !s ? "Choose the event date and time." : (e && e < s) ? "The end must be after the start." : (e > s ? e : s) < Date.now() - EV_DAY ? "This event has already ended."
    : s > Date.now() + 183 * EV_DAY ? "Event links can be made up to 6 months before the event. Please come back closer to the date." : evDays(s, e) > 31 ? "Events longer than a month need a business link (" + IN.money(3000) + " a month)." : "";
  const evText = (p) => evPrice(p.eventAt, p.eventEndAt) + (evWeeks(p.eventAt, p.eventEndAt) > 1 ? " (" + evWeeks(p.eventAt, p.eventEndAt) + " weeks)" : "");
  const SITE = "https://wakaback.app/";
  // Play Store link, once WakaBack is listed (premium-config.js: appUrl). Until then visitors are shown how to add the page to their phone.
  const APP_URL = CFG.appUrl || "";
  const CATS = ["Restaurant or food", "Hotel or guest house", "Church", "Mosque", "School", "Clinic or hospital", "Shop or market stall", "Event centre", "Office", "Estate or house", "Workshop or mechanic", "Other"];
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const linkOf = (id) => SITE + "#p=" + id;
  const day = (ms) => new Date(ms).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
  const when = (ms) => new Date(ms).toLocaleString([], { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  const cloud = () => { const P = PR(); return P && P._state && P._state.cloud; };
  const user = () => { const P = PR(); return P && P._state && P._state.user; };
  const enabled = () => { const P = PR(); return !!(P && P.enabled); };
  const canGoogle = () => { const P = PR(); return !!(P && P.placeStoreReady && P.placeStoreReady()); };
  // Play Store / App Store copies of the app must take payment only through Google Play or Apple, and must not
  // mention or point to other ways to pay. STORE is true there: on iPhone, when the Android app was installed
  // from the Play Store, or when premium-config.js sets storeBilling: true. Copies installed from our own APK keep Paystack.
  let STORE = false;
  async function detectStore() {
    const app = A(); if (!app || !app.NATIVE) return;
    if (CFG.storeBilling === true || !app.IS_ANDROID) STORE = true;
    else { try { const r = app.WN && app.WN.installSource ? await app.WN.installSource() : null; if (r && r.installer === "com.android.vending") STORE = true; } catch (e) {} }
    if (STORE) { const ps = document.getElementById("paysafe");
      if (ps) ps.textContent = "Premium, business links and event links are paid only inside the app, through " + (app.IS_ANDROID ? "Google Play" : "the App Store") + ". We never ask you to transfer money to a personal account, and we don't use agents."; }
  }
  setTimeout(detectStore, 0);
  const storeName = () => (A() && A().IS_ANDROID === false ? "the App Store" : "Google Play");
  // Automatic Paystack (card, bank transfer, USSD). Until the server has a Paystack key, we fall back to emailed Paystack links.
  let PS = { ready: false, launchMonth: 1500, checked: 0 };
  async function paystackReady() {
    if (Date.now() - PS.checked < 5 * 60000) return PS.ready;
    try { const c = cloud(); if (c && c.paystackReady) { const r = await c.paystackReady(); PS = { ready: !!(r && r.ready), launchMonth: (r && r.launchMonth) || 1500, premium: (r && r.premium) || null, checked: Date.now() }; } } catch (e) { PS.checked = Date.now() - 4 * 60000; }
    return PS.ready;
  }
  const ngn = (n) => IN.full(n);

  // ---------- the sheet ----------
  function sheet() {
    let s = $("plsheet"); if (s) return s;
    s = document.createElement("div"); s.className = "sheet"; s.id = "plsheet"; s.hidden = true;
    s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true");
    s.innerHTML = '<div class="card pl"><div id="pl-body"></div></div>';
    s.onclick = (e) => { if (e.target === s) close(); };
    document.body.appendChild(s);
    const st = document.createElement("style");
    st.textContent = `.pl{max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:10px}
.pl h2{margin:0}.pl .seg{display:flex;gap:6px}.pl .seg button{flex:1}
.pl label.f{display:flex;flex-direction:column;gap:4px;font-size:.88rem;font-weight:600}
.pl label.f small{font-weight:400;color:var(--mut,#5b6b62)}
.pl input,.pl select,.pl textarea{border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--bg);color:inherit;font:inherit;font-weight:400}
.pl textarea{min-height:64px;resize:vertical}
.pl .plans{display:grid;grid-template-columns:1fr 1fr;gap:8px}.pl .plan{border:1px solid var(--line);border-radius:12px;padding:10px;background:var(--surface);text-align:left;cursor:pointer;color:inherit;font:inherit}
.pl .plan[aria-pressed="true"]{border-color:var(--fg);box-shadow:0 0 0 2px var(--fg) inset}.pl .plan b{display:block;font-size:1.05rem}
.pl .pc{border:1px solid var(--line);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:6px}
.pl .getapp{background:var(--surface)}
.pl .chip2{display:inline-block;font-size:.75rem;font-weight:700;border-radius:999px;padding:2px 8px;background:var(--surface);border:1px solid var(--line)}
.pl .chip2.live{background:#e5f4ea;border-color:#9bd0ad;color:#145c33}.pl .chip2.wait{background:#fff6df;border-color:#ecd38b;color:#6b5100}.pl .chip2.bad{background:#fdecea;border-color:#f1b5ab;color:#7a1c12}.pl .chip2.grace{background:#fff1cc;border-color:#f3b51b;color:#6b4a00}
.pl .hero{display:flex;gap:6px;overflow-x:auto}.pl .hero img{height:150px;border-radius:10px;object-fit:cover;cursor:zoom-in}
.pl .ok{color:#145c33;font-weight:700;font-size:.85rem}
.pl .rt{border:1px solid var(--line);border-radius:10px;padding:8px;display:flex;flex-direction:column;gap:6px;font-weight:400}.pl .rt small{display:block;color:var(--mut,#5b6b62)}
.pl label.chk{display:flex;gap:8px;align-items:flex-start;font-size:.88rem}.pl label.chk input{margin-top:3px;width:18px;height:18px}.pl label.chk small{color:var(--mut,#5b6b62)}
.pl .types{display:flex;gap:6px;flex-wrap:wrap}.pl .types .btn[aria-pressed="true"]{background:var(--fg);color:var(--bg);border-color:var(--fg)}
.pl .fp{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:1px solid var(--line);border-radius:12px;padding:8px;background:var(--bg);color:inherit;font:inherit;cursor:pointer;margin-bottom:6px}
.pl .fp img,.pl .fpi{width:48px;height:48px;border-radius:8px;object-fit:cover;flex:none;display:flex;align-items:center;justify-content:center;background:var(--surface);font-size:1.4rem}
.pl .fpt{flex:1;min-width:0;display:flex;flex-direction:column}.pl .fpt b{overflow-wrap:anywhere}.pl .fpt small{color:var(--mut,#5b6b62);overflow-wrap:anywhere}.pl .fpd{font-weight:700;font-size:.85rem;white-space:nowrap}
.pl .vnum{font-size:.85rem;background:var(--surface);border-radius:8px;padding:6px 8px}
.pl .from{display:flex;gap:6px;flex-wrap:wrap}.pl .from .btn[aria-pressed="true"]{background:var(--fg);color:var(--bg);border-color:var(--fg)}`;
    document.head.appendChild(st);
    return s;
  }
  function show(html) { const s = sheet(); $("pl-body").innerHTML = html; s.hidden = false; $("pl-body").scrollTop = 0; return $("pl-body"); }
  function close() { const s = $("plsheet"); if (s) s.hidden = true; }
  function btn(label, cls, fn) { const b = document.createElement("button"); b.type = "button"; b.className = "btn" + (cls ? " " + cls : ""); b.textContent = label; b.onclick = fn; return b; }
  function row(...bs) { const r = document.createElement("div"); r.className = "row"; bs.forEach((b) => b && r.appendChild(b)); return r; }
  function needAccount(msg) {
    const b = show(`<h2>🏢 Business &amp; event links</h2><p class="note">${esc(msg)}</p>`);
    b.appendChild(row(btn("Sign in or create account", "primary", () => { close(); A().openSettings("set-acct"); }), btn("Not now", "", close)));
  }

  // ---------- create or edit ----------
  // From a recorded trip (new), or an existing place (edit).
  function openCreate(t, existing) {
    if (!enabled()) return A().openText ? alertBox("Business links are coming soon.") : null;
    if (!user()) return needAccount("Sign in to WakaBack to create a business or event link. It's free to sign up; you only pay when the link goes live.");
    const e = existing || {};
    const F = { kind: e.kind || "business", plan: e.plan || "month", pay: e.pay || (canGoogle() ? "google" : "paystack"),
      photos: (e.photos || A().photosOf(t || {})).slice(0, 3),
      // main route (a recorded trip for a new link; the saved code when editing) + up to 3 more
      main: t ? { trip: t } : { code: e.code }, more: (e.more || []).map((m) => ({ startName: m.startName, code: m.code })),
      listed: e.listed === undefined ? null : !!e.listed };
    const v = (k, d) => esc(e[k] != null ? e[k] : d || "");
    const evVal = e.eventAt ? new Date(e.eventAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
    const evEndVal = e.eventEndAt ? new Date(e.eventEndAt - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "";
    const b = show(`<h2>${existing ? "Edit" : "🏢 Make a"} business or event link</h2>
      <p class="note">${existing ? esc(e.name) : "People open your link, get Google Maps directions to your start point, then WakaBack guides them to your gate."}</p>
      <div class="seg" id="pl-kind"><button class="btn sm" data-k="business">🏢 Business or place</button><button class="btn sm" data-k="event">🎉 Event</button></div>
      <label class="f">Name <input id="pl-name" maxlength="80" value="${v("name")}" placeholder="e.g. Corner Kitchen, or Sam &amp; Ada's wedding"></label>
      <p class="note" id="pl-nametip" hidden></p>
      <label class="f" id="pl-catw">Type of place <select id="pl-cat">${CATS.map((c) => `<option${c === e.category ? " selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
      <div id="pl-evw"><label class="f">Event starts <input type="datetime-local" id="pl-ev" value="${evVal}"></label>
        <label class="f">Event ends <small>(only if it runs more than one day)</small><input type="datetime-local" id="pl-eve" value="${evEndVal}"></label>
        <label class="f">Hosted by <small>(so guests can search your name)</small><input id="pl-host" maxlength="80" value="${v("host")}" placeholder="e.g. Sam &amp; Ada, or the Johnson family"></label></div>
      <label class="f">📍 Where the route starts <small>(a place anyone can find)</small><input id="pl-start" maxlength="80" value="${v("startName", t ? (t.startName || "") : "")}" placeholder="e.g. Main Road junction, by the filling station"></label>
      <label class="f">Area or address <small>(optional)</small><input id="pl-addr" maxlength="120" value="${v("address")}" placeholder="e.g. 12 Station Road, Downtown"></label>
      <label class="f" id="pl-hrsw">Opening hours <small>(optional)</small><input id="pl-hrs" maxlength="80" value="${v("hours")}" placeholder="e.g. Mon–Sat 8am–9pm"></label>
      <label class="f">Phone <small>(for visitors to call)</small><input id="pl-phone" inputmode="tel" maxlength="20" value="${v("phone")}" placeholder="0803 000 0000"></label>
      <label class="f">WhatsApp <small>(optional)</small><input id="pl-wa" inputmode="tel" maxlength="20" value="${v("whatsapp")}" placeholder="0803 000 0000"></label>
      <label class="f">Note for visitors <small>(optional)</small><textarea id="pl-note" maxlength="1000" placeholder="e.g. Blue gate after the church. Ask for Mary.">${v("note", t ? (t.note || "") : "")}</textarea></label>
      <div class="f" style="font-size:.88rem;font-weight:600">Photos <small style="font-weight:400">(up to 3: the gate, the building, a landmark)</small><div id="pl-photos"></div></div>
      <div class="f" style="font-size:.88rem;font-weight:600">🛣️ Starting points <small style="font-weight:400">(visitors choose where they're coming from)</small><div id="pl-routes"></div></div>
      <label class="chk"><input type="checkbox" id="pl-listed"> <span><b>🔎 Show in Find places</b><br><small id="pl-listedhint"></small></span></label>
      <div id="pl-planw"></div>
      <div id="pl-payw"></div>
      <p class="err" id="pl-err"></p>`);
    const paint = () => {
      b.querySelectorAll("#pl-kind button").forEach((x) => x.setAttribute("aria-pressed", String(x.dataset.k === F.kind)));
      const lst = F.listed === null ? F.kind === "business" : F.listed; $("pl-listed").checked = lst;
      $("pl-listedhint").textContent = F.kind === "event" ? "Keep this off for private events (weddings, birthdays at home). Turn it on for public events like concerts or crusades." : "People searching WakaBack nearby can find you, even without your link.";
      paintRoutes();
      $("pl-catw").hidden = F.kind !== "business"; $("pl-hrsw").hidden = F.kind !== "business"; $("pl-evw").hidden = F.kind !== "event";
      if (F.kind === "event") F.plan = "event"; else if (F.plan === "event") F.plan = "month";
      $("pl-planw").innerHTML = F.kind === "event"
        ? (() => { const s = Date.parse($("pl-ev").value) || 0, en = Date.parse($("pl-eve").value) || 0, wk = evWeeks(s, en), why = s ? evProblem(s, en) : "";
            return `<p class="note"><b>Price: ${esc(evPrice(s, en))}</b>${wk > 1 ? ` for ${wk} weeks of event (${esc(IN.money(3000))} per week)` : " for this event"}. The link works until 2 days after the event ends.</p>
              <p class="note">Events of up to 7 days cost ${esc(IN.money(3000))}. Pay up to 6 months before the event.</p>${why ? `<p class="note" style="color:var(--danger,#b3261e)">${esc(why)}</p>` : ""}`; })()
        : `<div class="plans"><button class="plan" data-plan="month"><b>${esc(PRICES.month)}</b><span>${PS.ready && !e.everPaid && F.pay === "paystack" ? "per month · first month " + esc(ngn(PS.launchMonth)) : "per month"}</span></button><button class="plan" data-plan="year"><b>${esc(PRICES.year)}</b><span>per year · 2 months free</span></button></div>`;
      $("pl-planw").querySelectorAll("[data-plan]").forEach((x) => { x.setAttribute("aria-pressed", String(x.dataset.plan === F.plan)); x.onclick = () => { F.plan = x.dataset.plan; paint(); }; });
      const g0 = canGoogle(), multiWeek = F.kind === "event" && evWeeks(Date.parse($("pl-ev").value) || 0, Date.parse($("pl-eve").value) || 0) > 1;
      const g = g0 && !multiWeek;   // Google Play's event product covers events of up to 7 days
      if (STORE) {
        F.pay = "google";
        $("pl-payw").innerHTML = `<div class="f" style="font-size:.88rem;font-weight:600">How you'll pay</div>
          <p class="note">You pay in the app through ${storeName()}. The link goes live as soon as the payment is confirmed.</p>
          <p class="note">🔒 WakaBack never asks for payment by phone call, bank transfer or through agents.</p>`;
      } else {
      if (!g) F.pay = "paystack";
      $("pl-payw").innerHTML = `<div class="f" style="font-size:.88rem;font-weight:600">How you'll pay</div>
        <div class="seg">${g ? `<button class="btn sm" data-pay="google">Google Play</button>` : ""}<button class="btn sm" data-pay="paystack">${PS.ready ? "Card, transfer or USSD" : "Paystack link"}</button></div>
        <p class="note">${F.pay === "google" ? "You pay now in the app. The link goes live straight away." : PS.ready ? "You pay now on Paystack's secure page (" + IN.payWays() + "). The link goes live straight away. " + IN.chargeNote() : "We email you a Paystack payment link (" + IN.payWays() + ") within a few hours. The link goes live once the payment is confirmed."}
        🔒 WakaBack only takes payment in the app or through a Paystack link sent from wakabackapp@gmail.com. <a href="${SITE}terms.html" target="_blank" rel="noopener">Prices, terms and refunds</a></p>`;
      $("pl-payw").querySelectorAll("[data-pay]").forEach((x) => { x.setAttribute("aria-pressed", String(x.dataset.pay === F.pay)); x.onclick = () => { F.pay = x.dataset.pay; paint(); }; });
      }
      const ph = $("pl-photos"); ph.innerHTML = "";
      const list = document.createElement("div"); list.className = "photos";
      F.photos.forEach((src, i) => { const w = document.createElement("div"); w.className = "ph"; const im = document.createElement("img"); im.src = src; im.alt = "Photo " + (i + 1); w.appendChild(im);
        const x = document.createElement("button"); x.type = "button"; x.textContent = "✕"; x.setAttribute("aria-label", "Remove photo " + (i + 1)); x.onclick = () => { F.photos.splice(i, 1); paint(); }; w.appendChild(x); list.appendChild(w); });
      ph.appendChild(list);
      if (F.photos.length < 3) {
        const add = (cam) => () => pickPhoto(cam, (d) => { if (d && F.photos.length < 3) { F.photos.push(d); paint(); } });
        ph.appendChild(row(btn("📷 Take photo", "sm", add(true)), btn("🖼️ Choose photo", "sm", add(false))));
      }
    };
    // ----- starting points -----
    const myTrips = () => { try { return A().S.trips.filter((x) => !x.sample && !x.shared && x.points && x.points.length > 1); } catch (er) { return []; } };
    const tripOpts = (skip) => myTrips().filter((x) => !skip || x.id !== skip).map((x) => `<option value="${esc(x.id)}">${esc(x.name)}</option>`).join("");
    function paintRoutes() {
      const box = $("pl-routes"); box.innerHTML = "";
      const mainName = F.main.trip ? (F.main.trip.startName || "") : "";
      const item = (label, sub, actions) => { const d = document.createElement("div"); d.className = "rt"; d.innerHTML = `<div><b>${label}</b><small>${sub}</small></div>`; const r = row(...actions); d.appendChild(r); return d; };
      box.appendChild(item("1. " + esc($("pl-start") ? ($("pl-start").value.trim() || mainName || "Main start point") : "Main start point"),
        F.main.trip ? "Route: " + esc(F.main.trip.name) : "Saved route",
        [existing && myTrips().length ? btn("Change route", "sm", () => chooseTrip("main")) : null]));
      F.more.forEach((m, i) => box.appendChild(item((i + 2) + ". " + esc(m.startName), m.trip ? "Route: " + esc(m.trip.name) : "Saved route",
        [btn("Remove", "sm danger", () => { F.more.splice(i, 1); paintRoutes(); })])));
      if (F.more.length < 3) {
        if (myTrips().length > 1 || (existing && myTrips().length)) box.appendChild(row(btn("➕ Add another starting point", "sm", () => chooseTrip("more"))));
        else box.appendChild(Object.assign(document.createElement("small"), { className: "note", textContent: "Coming from more than one direction? Record the route from another junction too, then add it here (up to 4 starting points)." }));
      }
    }
    function chooseTrip(which) {
      const box = $("pl-routes"); box.innerHTML = "";
      const skip = which === "more" && F.main.trip ? F.main.trip.id : null;
      const w = document.createElement("div"); w.className = "rt";
      w.innerHTML = `<label class="f">Choose the recorded trip<select id="pl-rtrip">${tripOpts(skip)}</select></label>
        ${which === "more" ? `<label class="f">Where this route starts<input id="pl-rstart" maxlength="80" placeholder="e.g. the big roundabout, or the bus station"></label>` : ""}<p class="err" id="pl-rerr"></p>`;
      box.appendChild(w);
      const sel = $("pl-rtrip"), st = $("pl-rstart");
      const fill = () => { const tr = myTrips().find((x) => x.id === sel.value); if (st && tr && !st.value) st.value = tr.startName || ""; };
      sel.onchange = () => { if (st) st.value = ""; fill(); }; fill();
      w.appendChild(row(btn(which === "more" ? "Add" : "Use this route", "sm primary", () => {
        const tr = myTrips().find((x) => x.id === sel.value); if (!tr) return;
        if (which === "main") { F.main = { trip: tr }; if (tr.startName && !$("pl-start").value.trim()) $("pl-start").value = tr.startName; }
        else { const nm = st.value.trim(); if (!nm) { $("pl-rerr").textContent = "Type where this route starts."; return; } F.more.push({ trip: tr, startName: nm }); }
        paintRoutes();
      }), btn("Cancel", "sm", paintRoutes)));
    }
    $("pl-listed").onchange = () => { F.listed = $("pl-listed").checked; };
    $("pl-ev").onchange = () => paint(); $("pl-eve").onchange = () => paint();
    // Same name already on WakaBack? Suggest adding the area so people can tell them apart (they can still keep the name).
    let nameT = 0;
    $("pl-name").oninput = () => { clearTimeout(nameT); nameT = setTimeout(sameNameTip, 700); };
    async function sameNameTip() {
      const tip = $("pl-nametip"); if (!tip) return;
      const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const mine = norm($("pl-name").value); if (mine.length < 3) { tip.hidden = true; return; }
      try { if (!FIND.list || Date.now() - FIND.at >= 5 * 60000) { FIND.list = await cloud().findPlaces(); FIND.at = Date.now(); } } catch (x) { return; }
      const same = (FIND.list || []).filter((q) => norm(q.name) === mine && (!existing || q.id !== e.id));
      if (!same.length) { tip.hidden = true; return; }
      const where = same[0].address || same[0].startName || "";
      tip.hidden = false;
      tip.innerHTML = `💡 There's already a <b>${esc(same[0].name)}</b> on WakaBack${where ? " (" + esc(where) + ")" : ""}. Add your area to the name so people can tell you apart, e.g. <b>${esc($("pl-name").value.trim())}, ${esc(F.kind === "event" ? "City Hall" : "Downtown")}</b>. You can also keep the name.`;
    }
    paystackReady().then(() => { if ($("pl-payw")) paint(); });
    $("pl-start").addEventListener("input", () => { const f = $("pl-routes").querySelector(".rt b"); if (f && !$("pl-rtrip")) f.textContent = "1. " + ($("pl-start").value.trim() || "Main start point"); });
    b.querySelectorAll("#pl-kind button").forEach((x) => (x.onclick = () => { F.kind = x.dataset.k; paint(); }));
    paint();
    const go = btn(existing ? "Save changes" : "Send request", "primary", async () => {
      const err = (m) => { $("pl-err").textContent = m; $("pl-err").scrollIntoView({ block: "center" }); };
      const name = $("pl-name").value.trim(), start = $("pl-start").value.trim();
      if (name.length < 2) return err("Type the name of your business or event.");
      if (!start) return err("Type where the route starts, so visitors can find it.");
      let eventAt = 0, eventEndAt = 0;
      if (F.kind === "event") { eventAt = Date.parse($("pl-ev").value) || 0; eventEndAt = Date.parse($("pl-eve").value) || 0;
        const why = evProblem(eventAt, eventEndAt); if (why) return err(why);
        if (STORE && evWeeks(eventAt, eventEndAt) > 1) return err("In this app, event links cover events of up to 7 days. For longer events, use a business link."); }
      const phone = $("pl-phone").value.trim(), wa = $("pl-wa").value.trim();
      if (!phone && !wa) return err("Add a phone or WhatsApp number so visitors can reach you.");
      const data = { name, startName: start, address: $("pl-addr").value.trim(), phone, whatsapp: wa, note: $("pl-note").value.trim().slice(0, 1000),
        photos: F.photos, plan: F.plan, pay: F.pay, updatedAt: Date.now() };
      if (F.kind === "business") { data.category = $("pl-cat").value; data.hours = $("pl-hrs").value.trim(); } else { data.eventAt = eventAt; data.eventEndAt = eventEndAt > eventAt ? eventEndAt : 0; data.host = $("pl-host").value.trim().slice(0, 80); }
      data.listed = $("pl-listed").checked;
      const enc = (tr, startName) => { const tt = Object.assign({}, tr, { startName, note: data.note, name }); delete tt.photos; delete tt.audio; return A().encodeTrip(tt, true); };
      try {
        if (F.main.trip) data.code = enc(F.main.trip, start);
        data.more = F.more.map((m) => ({ startName: m.startName.slice(0, 80), code: m.code || enc(m.trip, m.startName) }));
        const mainTrip = F.main.trip || A().decodeTrip(F.main.code || e.code);
        const end = mainTrip && mainTrip.points && mainTrip.points[mainTrip.points.length - 1];
        if (end) data.at = { lat: Math.round(end.lat * 1e5) / 1e5, lng: Math.round(end.lon * 1e5) / 1e5 };
      } catch (x) { return err("Couldn't read one of the routes. Remove it and try again."); }
      if (JSON.stringify(data).length > 900000) return err("Too much for one link. Remove a starting point or a photo.");
      data.thumb = F.photos.length ? await thumbOf(F.photos[0]) : "";
      go.disabled = true; go.textContent = existing ? "Saving…" : "Sending…";
      try {
        const c = cloud();
        if (existing) { await c.placeUpdate(e.id, data); close(); openMine("Saved."); return; }
        const id = c.newPlaceId();
        await c.placeCreate(id, Object.assign({ owner: user().uid, status: "pending", kind: F.kind, createdAt: Date.now() }, data));
        if (F.pay === "google") { if (STORE && !canGoogle()) return done(id, data.name); return payGoogle(id, F.kind, F.plan); }
        if (await paystackReady()) return payPaystack(id, F.kind === "event" ? "event" : F.plan);
        done(id, data.name);
      } catch (x) { go.disabled = false; go.textContent = existing ? "Save changes" : "Send request";
        err(/offline|network|fetch|unavailable/i.test(String(x && (x.code || x.message))) ? "Connect to the internet and try again." : "Couldn't send it. Check the details and try again."); }
    });
    b.appendChild(row(go, btn("Cancel", "", close)));
  }
  function done(id, name) {
    if (STORE) { const s = show(`<h2>✓ Saved</h2><p class="note" style="color:var(--fg)"><b>${esc(name)}</b> is waiting for payment.</p>
      <p class="note">Open My links and tap Pay now to pay through ${storeName()}. Your link goes live as soon as the payment is confirmed.</p>`);
      s.appendChild(row(btn("See my links", "primary", () => openMine()), btn("Close", "", close))); return; }
    const b = show(`<h2>✓ Request sent</h2>
      <p class="note" style="color:var(--fg)"><b>${esc(name)}</b> is waiting for payment.</p>
      <p class="note">We'll email you a Paystack payment link within a few hours (${IN.payWays()}). Your link goes live as soon as the payment is confirmed, and we'll email you when it does.</p>
      <p class="note">🔒 Only pay through a Paystack link sent from <b>wakabackapp@gmail.com</b>. WakaBack never asks for payment by phone call or from another number.</p>`);
    b.appendChild(row(btn("See my links", "primary", () => openMine()), btn("Close", "", close)));
  }
  // ---------- automatic Paystack ----------
  const PENDING_KEY = "wakaback.pay.pending.v1";
  const getPending = () => { try { return JSON.parse(localStorage.getItem(PENDING_KEY) || "null"); } catch (e) { return null; } };
  const setPending = (v) => { try { if (v) localStorage.setItem(PENDING_KEY, JSON.stringify(v)); else localStorage.removeItem(PENDING_KEY); } catch (e) {} };
  async function payPaystack(id, plan) {
    const b = show(`<h2>Opening Paystack…</h2><p class="note">One moment.</p>`);
    let r;
    try { r = await cloud().paystackStart(id, plan); }
    catch (x) {
      const m = (x && x.message) || "";
      if (/not-ready/.test(m)) { PS = { ready: false, launchMonth: PS.launchMonth, checked: Date.now() }; return done(id, ""); }
      show(`<h2>Couldn't open Paystack</h2><p class="note">${esc(/internet|network|unavailable|fetch/i.test(m) ? "Connect to the internet and try again." : m || "Try again in a minute.")} Your request is saved.</p>`)
        .appendChild(row(btn("Try again", "primary", () => payPaystack(id, plan)), btn("See my links", "", () => openMine())));
      return;
    }
    setPending({ ref: r.reference, id, at: Date.now() });
    const app = A();
    if (app.NATIVE && app.WN && app.WN.openUrl) app.WN.openUrl({ url: r.url }).catch(() => window.open(r.url, "_blank"));
    else { location.href = r.url; return; }
    const w = show(`<h2>Pay ${esc(r.amountText)} on Paystack</h2>
      <p class="note" style="color:var(--fg)">Paystack's secure page has opened. Pay by ${IN.payWays()}, then come back to WakaBack. ${IN.chargeNote()}</p>
      <p class="note">Your link goes live by itself as soon as Paystack confirms the payment.</p><p class="note" id="pl-paymsg"></p>`);
    w.appendChild(row(btn("I've paid, check now", "primary", () => checkPaid(true)), btn("Open Paystack again", "", () => app.WN.openUrl({ url: r.url }).catch(() => {})), btn("Later", "", close)));
  }
  // Premium on the website (never offered inside the phone app, which uses Google Play).
  async function payPremium(plan) {
    const b = show(`<h2>Opening Paystack…</h2><p class="note">One moment.</p>`);
    let r;
    try { r = await cloud().premiumStart(plan); }
    catch (x) {
      const m = (x && x.message) || "";
      show(`<h2>Couldn't open Paystack</h2><p class="note">${esc(/not-ready/.test(m) ? "Paying on the website opens soon." : /internet|network|unavailable|fetch/i.test(m) ? "Connect to the internet and try again." : m || "Try again in a minute.")}</p>`)
        .appendChild(row(btn("Try again", "primary", () => payPremium(plan)), btn("Close", "", close)));
      return;
    }
    setPending({ ref: r.reference, id: "premium", at: Date.now() });
    location.href = r.url;
  }
  let checking = false;
  async function checkPaid(byHand) {
    const pend = getPending(); if (!pend || checking) return;
    const c = cloud(); if (!c || !c.paystackCheck || !user()) return;
    checking = true; const msg = (t) => { const m = $("pl-paymsg"); if (m) m.textContent = t; };
    if (byHand) msg("Checking…");
    try {
      const r = await c.paystackCheck(pend.ref);
      if (r && r.status === "live" && (r.kind === "premium" || pend.id === "premium")) {
        setPending(null);
        const PRm = window.WBPremium; if (PRm && PRm.refreshPaid) await PRm.refreshPaid();
        show(`<h2>✓ Premium is active</h2><p class="note" style="color:var(--fg)">Thank you. Your payment was received and Premium is on for your account. We've emailed you the details.</p><p class="note">In the WakaBack phone app, sign in with the same email to use Premium there too.</p>`).appendChild(row(btn("OK", "primary", close)));
      }
      else if (r && r.status === "live") { setPending(null); openMine("✓ Payment received. Your link is live."); }
      else if (r && r.status === "failed") { setPending(null); if (byHand || $("pl-paymsg")) msg("The payment didn't go through. You can try again from My links."); }
      else if (byHand) msg("Not confirmed yet. If you've paid, wait a minute and check again.");
      else if (Date.now() - pend.at > 2 * 86400000) setPending(null);
    } catch (e) { if (byHand) msg("Couldn't check right now. Connect to the internet and try again."); }
    finally { checking = false; }
  }
  // Coming back to the app after paying, or opening it later: check by itself.
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && getPending()) setTimeout(() => checkPaid(false), 800); });
  // Paystack sends the browser back to …/wayback/#paid=REF
  function fromPaystack(ref) {
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    const pend = getPending();
    if (!pend || pend.ref !== ref) setPending({ ref, id: "", at: Date.now() });
    const prem = /^wb_pm_/.test(ref);
    if (prem && (!pend || pend.ref !== ref)) setPending({ ref, id: "premium", at: Date.now() });
    const b = show(`<h2>✓ Thank you</h2><p class="note" style="color:var(--fg)">Paystack is confirming your payment. ${prem ? "Premium switches on by itself in a moment" : "Your link goes live by itself in a moment"}, and we'll email you.</p>
      <p class="note">${A().NATIVE ? "" : "If you paid from the WakaBack app, you can go back to the app now."}</p><p class="note" id="pl-paymsg"></p>`);
    b.appendChild(row(user() ? btn("Check now", "primary", () => checkPaid(true)) : null, btn("OK", user() ? "" : "primary", close)));
    if (user()) setTimeout(() => checkPaid(false), 1500);
  }

  async function payGoogle(id, kind, plan) {
    const b = show(`<h2>Paying with Google Play…</h2><p class="note">Follow the Google Play window. Your link goes live as soon as the payment is confirmed.</p>`);
    try {
      const ok = await PR().buyPlace(kind, plan);
      if (ok === "cancelled") { show(`<h2>Payment not finished</h2><p class="note">Your request is saved. You can pay later in My business links.</p>`).appendChild(row(btn("See my links", "primary", () => openMine()))); return; }
      openMine(ok ? "Payment received. Your link is live." : "Payment received. It can take a few minutes to go live.");
    } catch (x) {
      if (STORE) { show(`<h2>Payment didn't go through</h2><p class="note">Your request is saved. You can try again from My links.</p>`).appendChild(row(btn("See my links", "primary", () => openMine()), btn("Close", "", close))); return; }
      show(`<h2>Payment didn't go through</h2><p class="note">Your request is saved. You can try again, or pay with a Paystack link instead.</p>`)
      .appendChild(row(btn("Use a Paystack link", "primary", async () => { try { await cloud().placeUpdate(id, { pay: "paystack" }); } catch (e) {} done(id, ""); }), btn("Close", "", close))); }
  }

  // ---------- my links ----------
  const GRACE = 3 * 86400000;   // business links keep working 3 days after the end date (same as the server)
  const openUntil = (p) => (p.paidUntil || 0) + (p.kind === "business" ? GRACE : 0);
  function statusOf(p) {
    const now = Date.now();
    if (p.status === "active" && p.paidUntil <= now && openUntil(p) > now) return ["grace", "Ended " + day(p.paidUntil) + ": still working until " + day(openUntil(p)) + ". Renew now"];
    if (p.status === "active" && p.paidUntil > now) return ["live", "Live" + (p.kind === "event" ? " until " + day(p.paidUntil) : " · paid until " + day(p.paidUntil))];
    if (p.status === "rejected") return ["bad", "Needs a change" + (p.rejectReason ? ": " + p.rejectReason : "")];
    if (p.status === "expired" || (p.status === "active" && openUntil(p) <= now)) return ["bad", "Ended " + (p.paidUntil ? day(p.paidUntil) : "")];
    return ["wait", p.pay === "google" ? "Waiting for Google Play payment" : PS.ready ? "Waiting for payment" : "Waiting for payment (Paystack link by email)"];
  }
  async function openMine(msg) {
    if (!enabled()) return alertBox("Business and event links are coming soon.");
    if (!user()) return needAccount("Sign in to see and manage your business and event links.");
    const b = show(`<h2>🏢 My business &amp; event links</h2>${msg ? `<p class="ok">${esc(msg)}</p>` : ""}<p class="note">Loading…</p>`);
    let list = [];
    try { list = await cloud().myPlaces(); } catch (e) { b.querySelector(".note:last-of-type").textContent = "Connect to the internet to see your links."; return; }
    list.sort((x, y) => (y.createdAt || 0) - (x.createdAt || 0));
    const body = show(`<h2>🏢 My business &amp; event links</h2>${msg ? `<p class="ok">${esc(msg)}</p>` : ""}
      ${list.length ? "" : `<p class="note">No links yet. Record the route from a junction people know to your gate, then on Trips tap <b>🏢 Business link</b> on that trip.</p>`}<div id="pl-mine"></div>`);
    const box = $("pl-mine");
    await paystackReady();
    let stats = {}; try { if (list.some((p) => p.status === "active")) stats = (await cloud().myPlaceStats()) || {}; } catch (e) {}
    list.forEach((p) => {
      const [cls, label] = statusOf(p);
      const c = document.createElement("div"); c.className = "pc";
      c.innerHTML = `<div><b>${esc(p.name)}</b> <span class="chip2 ${cls}">${esc(label)}</span></div>
        <div class="note">${p.kind === "event" ? "🎉 Event" + (p.eventAt ? " · " + esc(when(p.eventAt)) : "") : "🏢 " + esc(p.category || "Business")} · ${esc(p.kind === "event" ? evText(p) : PRICES[p.plan] + (p.plan === "year" ? "/year" : "/month"))}${(p.more || []).length ? " · " + (1 + p.more.length) + " starting points" : ""}${p.hidden ? " · hidden from Find places" : (p.listed === false || (p.listed === undefined && p.kind === "event")) ? "" : " · 🔎 in Find places"}</div>
        ${stats[p.id] ? `<div class="vnum">👀 <b>${stats[p.id].week.o}</b> opened · 🧭 <b>${stats[p.id].week.g}</b> used Guide me there <small>(last 7 days)</small><br><small>Since the start: ${stats[p.id].total.o} opened, ${stats[p.id].total.g} guided</small></div>` : ""}`;
      const live = cls === "live" || cls === "grace";
      c.appendChild(row(
        live ? btn("Share link", "sm primary", () => A().openText("Share your link", "Send it on WhatsApp, Instagram, your Google profile or invitations.", shareText(p))) : null,
        live ? btn("Copy link", "sm", async (ev) => { try { await navigator.clipboard.writeText(linkOf(p.id)); ev.target.textContent = "Copied ✓"; } catch (e) { prompt("Copy this link:", linkOf(p.id)); } }) : null,
        live ? btn("🖼️ Poster", "sm primary", () => openPoster(p)) : null,
        live ? btn("QR code", "sm", () => openQR(p)) : null,
        btn("Preview", "sm", () => openPlace(p.id, true)),
        btn("Edit", "sm", () => openCreate(null, p)),
        cls === "grace" ? btn("Renew now", "sm primary", () => renew(p)) : cls === "wait" ? btn(STORE || PS.ready ? "Pay now" : "How to pay", "sm primary", () => renew(p)) : (p.kind === "business" && cls !== "wait") ? btn("Renew", "sm", () => renew(p)) : null,
        btn("Delete", "sm danger", async (ev) => { if (ev.target.dataset.sure !== "1") { ev.target.dataset.sure = "1"; ev.target.textContent = "Tap again to delete"; return; }
          try { await cloud().placeDelete(p.id); openMine("Deleted."); } catch (e) { ev.target.textContent = "Couldn't delete"; } })));
      box.appendChild(c);
    });
    body.appendChild(row(btn("Close", "", close)));
  }
  function renew(p) {
    const g = canGoogle();
    if (STORE) {
      const ev = p.kind === "event";
      const s = show(`<h2>${p.status === "pending" ? "Pay for" : "Renew"} ${esc(p.name)}</h2>
        <p class="note">${ev ? esc(evText(p)) + " for this event." : esc(PRICES.month) + " per month, or " + esc(PRICES.year) + " per year."} You pay through ${storeName()}.</p>
        ${g ? "" : `<p class="note">${storeName()} payments aren't ready on this phone yet. Check your internet and try again in a minute.</p>`}`);
      s.appendChild(row(
        g ? btn("Pay with " + storeName(), "primary", async () => { try { await cloud().placeUpdate(p.id, { pay: "google" }); } catch (e) {} payGoogle(p.id, p.kind, ev ? "event" : p.plan); }) : btn("Try again", "primary", () => renew(p)),
        btn("Back", "", () => openMine())));
      return;
    }
    if (PS.ready) {
      const first = !p.everPaid, ev = p.kind === "event";
      const b2 = show(`<h2>${p.status === "pending" ? "Pay for" : "Renew"} ${esc(p.name)}</h2>
        <p class="note" style="color:var(--fg)">Pay by ${IN.payWays()} on Paystack's secure page. ${IN.chargeNote()} Your link goes live straight away.</p>
        <p class="note">By paying you agree to WakaBack's <a href="${SITE}terms.html" target="_blank" rel="noopener">terms and refund policy</a>.</p>
        ${!ev && p.status === "active" && p.paidUntil > Date.now() ? `<p class="note">The new time is added to the ${esc(day(p.paidUntil))} end date.</p>` : ""}`);
      b2.appendChild(row(
        ev ? btn("Pay " + evText(p), "primary", () => payPaystack(p.id, "event"))
           : btn("Pay " + ngn(first ? PS.launchMonth : 3000) + (first ? " (first month)" : " · 1 month"), "primary", () => payPaystack(p.id, "month")),
        ev ? null : btn("Pay " + ngn(30000) + " · 1 year", "", () => payPaystack(p.id, "year")),
        g ? btn("Google Play", "", async () => { try { await cloud().placeUpdate(p.id, { pay: "google" }); } catch (e) {} payGoogle(p.id, p.kind, ev ? "event" : p.plan); }) : null,
        btn("Back", "", () => openMine())));
      return;
    }
    const b = show(`<h2>${p.status === "pending" ? "Pay for" : "Renew"} ${esc(p.name)}</h2>
      <p class="note">${p.kind === "event" ? esc(evText(p)) + " for this event." : esc(PRICES.month) + " per month, or " + esc(PRICES.year) + " per year."}</p>
      <p class="note">🔒 Pay only in the app or through a Paystack link sent from wakabackapp@gmail.com.</p>`);
    b.appendChild(row(
      g ? btn("Pay with Google Play", "primary", async () => { try { await cloud().placeUpdate(p.id, { pay: "google" }); } catch (e) {} payGoogle(p.id, p.kind, p.plan === "event" ? "event" : p.plan); }) : null,
      btn("Email me a Paystack link", g ? "" : "primary", () => { location.href = "mailto:wakabackapp@gmail.com?subject=" + encodeURIComponent("Paystack link for " + p.name + " (" + p.id + ")") +
        "&body=" + encodeURIComponent("Please send me a Paystack link to " + (p.status === "pending" ? "pay for" : "renew") + " my WakaBack link: " + p.name + " (" + p.id + ")."); }),
      btn("Back", "", () => openMine())));
  }
  function shareText(p) {
    return (p.kind === "event" ? "📍 Directions to " + p.name + (p.eventAt ? " (" + when(p.eventAt) + ")" : "") : "📍 Find " + p.name + " with WakaBack") +
      (p.startName ? "\nStart from: " + p.startName : "") + "\nOpen the route, photos and directions: " + linkOf(p.id) + "\nNo app needed. WakaBack · Go anywhere. Come back safe.";
  }

  // ---------- QR code for flyers, IV cards, receipts and doors ----------
  function qrPicture(p) {
    const q = window.qrcode(0, "M"); q.addData(linkOf(p.id)); q.make();
    const n = q.getModuleCount(), W = 720, quiet = 4, cell = Math.floor(520 / (n + quiet * 2)), side = cell * (n + quiet * 2);
    const c = document.createElement("canvas"); c.width = W; c.height = 960; const g = c.getContext("2d");
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, W, c.height);
    g.fillStyle = "#1e6b45"; g.fillRect(0, 0, W, 14);
    g.textAlign = "center"; g.fillStyle = "#13261b";
    const fit = (txt, size, weight, y, max) => { let s = size; g.font = weight + " " + s + "px system-ui, Arial, sans-serif"; while (g.measureText(txt).width > max && s > 20) { s -= 2; g.font = weight + " " + s + "px system-ui, Arial, sans-serif"; } g.fillText(txt, W / 2, y); };
    fit(p.kind === "event" ? "Directions to" : "Find us with WakaBack", 30, "600", 74, W - 80);
    fit(p.name, 46, "800", 134, W - 60);
    const x0 = (W - side) / 2, y0 = 168;
    g.fillStyle = "#000000";
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) g.fillRect(x0 + (k + quiet) * cell, y0 + (r + quiet) * cell, cell, cell);
    let y = y0 + side + 52; g.fillStyle = "#13261b";
    fit("Scan with your phone camera", 34, "700", y, W - 60); y += 46;
    g.fillStyle = "#3d5246";
    fit(p.startName ? "Start from: " + p.startName : "WakaBack guides you to the gate", 26, "400", y, W - 60); y += 40;
    fit("Works without data after it opens", 24, "400", y, W - 60);
    g.fillStyle = "#1e6b45"; g.font = "800 30px system-ui, Arial, sans-serif"; g.fillText("WakaBack", W / 2, c.height - 34);
    return c;
  }
  // A ready-made poster (photo, name, big QR code, start point, contacts) for WhatsApp status, Instagram, flyers and printing.
  async function openPoster(p) {
    if (!window.WBPoster || !window.qrcode) return alertBox("Update WakaBack to make posters.");
    show(`<h2>Making your poster…</h2><p class="note">One moment.</p>`);
    let url;
    try { url = (await window.WBPoster.make(p, linkOf(p.id))).toDataURL("image/jpeg", 0.9); }
    catch (e) { return show(`<h2>Couldn't make the poster</h2><p class="note">${esc((e && e.message) || "Try again.")}</p>`).appendChild(row(btn("Back", "", () => openMine()))); }
    const b = show(`<h2>Your poster</h2>
      <img src="${url}" alt="Poster for ${esc(p.name)} with QR code" style="width:100%;border-radius:12px;box-shadow:0 10px 30px rgba(0,0,0,.25)">
      <p class="note">Post it on WhatsApp status, Instagram and Facebook, print it for your ${p.kind === "event" ? "invitation cards, programmes and the venue gate" : "shop door, flyers and signboard"}. Anyone who scans the QR code gets voice directions to you.</p>
      <p class="note" id="pl-pmsg"></p>`);
    const name = "WakaBack-poster-" + String(p.name).replace(/[^A-Za-z0-9]+/g, "-").slice(0, 40) + ".jpg";
    const app = A();
    b.appendChild(row(
      btn(app.NATIVE ? "Share or save poster" : "Download poster", "primary", () => {
        if (app.NATIVE && app.WN && app.WN.shareImage) {
          app.WN.shareImage({ data: url.split(",")[1], name, mime: "image/jpeg" }).then((r) => { if (r && r.saved) $("pl-pmsg").textContent = "Saved in your Pictures (WakaBack folder)."; })
            .catch(() => { $("pl-pmsg").textContent = "Couldn't share it on this phone. Take a screenshot of the poster instead."; });
        } else { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
      }),
      btn("Share link", "", () => A().openText("Share your link", "Send it with the poster on WhatsApp, Instagram or Facebook.", shareText(p))),
      btn("Back", "", () => openMine())));
  }
  function openQR(p) {
    if (!window.qrcode) return alertBox("Update WakaBack to make QR codes.");
    const url = qrPicture(p).toDataURL("image/png");
    const b = show(`<h2>QR code for ${esc(p.name)}</h2>
      <img src="${url}" alt="QR code" style="width:100%;max-width:300px;align-self:center;border:1px solid var(--line);border-radius:12px">
      <p class="note">Print it on flyers, ${p.kind === "event" ? "invitation cards (IV), programmes" : "receipts, your shop door, signboard"} or share it on WhatsApp status. Anyone who scans it with a phone camera gets the photos, start point and directions. No app needed.</p>
      <p class="note" id="pl-qrmsg"></p>`);
    const name = "WakaBack-QR-" + String(p.name).replace(/[^A-Za-z0-9]+/g, "-").slice(0, 40) + ".png";
    const app = A();
    b.appendChild(row(
      btn(app.NATIVE ? "Share or save picture" : "Download picture", "primary", () => {
        if (app.NATIVE && app.WN && app.WN.shareImage) {
          app.WN.shareImage({ data: url.split(",")[1], name }).then((r) => { if (r && r.saved) $("pl-qrmsg").textContent = "Saved in your Pictures (WakaBack folder)."; })
            .catch(() => { $("pl-qrmsg").textContent = "Couldn't share it on this phone. Take a screenshot of the QR code instead."; });
        } else { const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
      }),
      btn("Back", "", () => openMine())));
  }

  // ---------- visitor view (…#p=ID) ----------
  async function openPlace(id, preview, fromFind) {
    const b = show(`<h2>Opening…</h2><p class="note">Getting the directions.</p>`);
    const wait = async (k) => { if (cloud()) return true; if (k > 60) return false; await new Promise((r) => setTimeout(r, 150)); return wait(k + 1); };
    if (!(await wait(0))) return show(`<h2>Couldn't open this link</h2><p class="note">Update WakaBack and try again.</p>`).appendChild(row(btn("Close", "", close)));
    let p = null;
    try { p = await cloud().placeGet(id); }
    catch (e) { return show(`<h2>No internet</h2><p class="note">Connect to the internet to open this link the first time. After that, the route works offline.</p>`).appendChild(row(btn("Close", "", close))); }
    if (!p || p.inactive) return show(`<h2>This link isn't active right now</h2><p class="note">Ask the business or the person who sent it for a new link. If it's yours, open WakaBack → 🏢 Business & event links.</p>`).appendChild(row(btn("Close", "", close)));
    const routes = [{ startName: p.startName, code: p.code }].concat((p.more || []).filter((m) => m && m.code));
    let pick = 0, t = null;
    const load = (i) => { pick = i; try { t = A().decodeTrip(routes[i].code); } catch (e) { t = null; } };
    load(0);
    const photos = A().photosOf({ photos: p.photos }).slice(0, 3);
    const tel = (n) => String(n || "").replace(/[^\d+]/g, "");
    const wa = (n) => { let d = tel(n).replace(/^\+/, ""); if (/^0\d{10}$/.test(d)) d = "234" + d.slice(1); return d; };
    const active = p.status === "active" && openUntil(p) > Date.now();
    const body = show(`${preview && !active ? `<p class="chip2 wait" style="align-self:flex-start">Preview: visitors can't open it until it's live</p>` : ""}
      ${photos.length ? `<div class="hero">${photos.map((s, i) => `<img src="${s}" alt="Photo ${i + 1}" data-i="${i}">`).join("")}</div>` : ""}
      <h2>${esc(p.name)}</h2>
      <div class="ok">✓ Checked by WakaBack</div>
      <p class="note">${p.kind === "event" ? "🎉 " + (p.eventAt ? esc(when(p.eventAt)) + (p.eventEndAt > p.eventAt ? " to " + esc(day(p.eventEndAt)) : "") : "Event") + (p.host ? " · Hosted by " + esc(p.host) : "") : "🏢 " + esc(p.category || "")}${p.hours ? " · " + esc(p.hours) : ""}</p>
      ${p.address ? `<p class="note">${esc(p.address)}</p>` : ""}
      ${routes.length > 1 ? `<div class="f" style="font-size:.88rem;font-weight:600">Where are you coming from?</div><div class="from" id="pl-from">${routes.map((r, i) => `<button type="button" class="btn sm" data-i="${i}" aria-pressed="${i === 0}">${esc(r.startName || "Start " + (i + 1))}</button>`).join("")}</div>` : ""}
      <p class="note" style="color:var(--fg)">📍 <b>Start from:</b> <span id="pl-startnm">${esc(p.startName || "the start of the route")}</span></p>
      ${p.note ? `<p class="note" style="color:var(--fg)">📝 ${esc(p.note)}</p>` : ""}
      <ol class="steps"><li>Get to the start point. Use <b>Directions to the start</b> (Google Maps) if you don't know it.</li><li>At the start, tap <b>Guide me there</b>. WakaBack talks you to the gate, even without data.</li></ol>`);
    body.querySelectorAll(".hero img").forEach((im) => (im.onclick = () => { const v = document.getElementById("photoview"); if (v) { document.getElementById("pv-img").src = im.src; v.hidden = false; } }));
    const dir = document.createElement("a"); dir.className = "btn"; dir.target = "_blank"; dir.rel = "noopener"; dir.textContent = "🗺️ Directions to the start";
    const setDir = () => { const st = t && t.points && t.points[0]; dir.hidden = !st; if (st) dir.href = "https://www.google.com/maps/dir/?api=1&destination=" + st.lat.toFixed(5) + "," + st.lon.toFixed(5); };
    setDir();
    body.appendChild(row(
      btn("🧭 Guide me there", "primary", () => { if (!t) return; if (!preview) hit(p.id, "guide"); guide(Object.assign({}, p, { startName: routes[pick].startName || p.startName }), t); }),
      dir));
    body.querySelectorAll("#pl-from button").forEach((x) => (x.onclick = () => { load(+x.dataset.i); body.querySelectorAll("#pl-from button").forEach((y) => y.setAttribute("aria-pressed", String(y === x)));
      $("pl-startnm").textContent = routes[pick].startName || "the start of the route"; setDir(); }));
    if (!preview && active) hit(p.id, "open");
    body.appendChild(row(
      p.phone ? (() => { const a = document.createElement("a"); a.className = "btn sm"; a.href = "tel:" + tel(p.phone); a.textContent = "📞 Call"; return a; })() : null,
      p.whatsapp ? (() => { const a = document.createElement("a"); a.className = "btn sm"; a.target = "_blank"; a.rel = "noopener"; a.href = "https://wa.me/" + wa(p.whatsapp); a.textContent = "💬 WhatsApp"; return a; })() : null,
      fromFind ? btn("Back to search", "sm", openFind) : btn("Close", "sm", close)));
    if (!A().NATIVE) {
      const ad = document.createElement("div"); ad.className = "pc getapp";
      ad.innerHTML = `<b>📲 Keep your phone in your pocket</b><span class="note">In the free WakaBack app, the voice keeps guiding you with the screen off. You can also record your own trips and find your way back.</span>`;
      ad.appendChild(row(btn(APP_URL ? "Get the free app" : "Add WakaBack to your phone", "sm primary", () => { if (APP_URL) window.open(APP_URL, "_blank", "noopener"); else addToPhone(); })));
      body.appendChild(ad);
    }
    const own = document.createElement("p"); own.className = "note"; own.style.textAlign = "center";
    own.innerHTML = `Have a business or an event? <a href="#" id="pl-own">Get your own WakaBack link</a>`;
    body.appendChild(own); own.querySelector("a").onclick = (e) => { e.preventDefault(); ownLink(); };
    body.appendChild(Object.assign(document.createElement("p"), { className: "note", textContent: "Something wrong with this listing? Email wakabackapp@gmail.com." }));
  }
  // "Get your own WakaBack link": how a visitor becomes a customer
  function ownLink() {
    const b = show(`<h2>🏢 Your own WakaBack link</h2>
      <p class="note" style="color:var(--fg)">Help customers or guests find you, like this page does.</p>
      <ol class="steps"><li>Get WakaBack${A().NATIVE ? "" : " (free)"} and create a free account.</li>
      <li>Walk or drive from a junction or landmark people know to your gate, with <b>Start recording</b> on.</li>
      <li>On <b>Trips</b>, tap <b>🏢 Business link</b> on that trip. Add photos, phone and opening hours${""}.</li>
      <li>Pay ${esc(PRICES.month)} a month, ${esc(PRICES.year)} a year, or ${esc(IN.money(3000))} for an event (each week of a longer event is ${esc(IN.money(3000))}). Then share your link and QR code.</li></ol>`);
    b.appendChild(row(
      A().NATIVE ? btn("Start recording", "primary", () => { close(); A().setTab("record"); }) : btn(APP_URL ? "Get the free app" : "Open WakaBack", "primary", () => { if (APP_URL) window.open(APP_URL, "_blank", "noopener"); else { close(); A().setTab("record"); } }),
      btn("Close", "", close)));
  }
  function addToPhone() {
    show(`<h2>📲 Add WakaBack to your phone</h2><p class="note" style="color:var(--fg)">The WakaBack app is coming to the Play Store soon. For now, add this page to your home screen:</p>
      <ol class="steps"><li>In Chrome, tap the <b>⋮</b> menu (top right).</li><li>Tap <b>Add to Home screen</b> or <b>Install app</b>.</li><li>On iPhone (Safari): tap <b>Share</b>, then <b>Add to Home Screen</b>.</li></ol>`).appendChild(row(btn("OK", "primary", close)));
  }
  function guide(p, t) {
    const app = A(); const S = app.S;
    t.name = p.name; if (p.startName) t.startName = p.startName; if (p.note) t.note = p.note;
    const ph = app.photosOf({ photos: p.photos }); if (ph.length) t.photos = ph.slice(0, 2);
    t.place = p.id;
    const ex = S.trips.find((x) => x.place === p.id && x.startName === t.startName) || S.trips.find((x) => x.name === t.name && x.created === t.created);
    if (ex) { Object.assign(ex, { photos: t.photos, note: t.note, startName: t.startName, points: t.points, stops: t.stops }); app.pick(ex.id); }
    else { S.trips.unshift(t); app.pick(t.id); }
    app.saveTrips(); close(); app.setDir("there"); app.setTab("back");
  }

  // small picture for Find places (about 10 KB)
  function thumbOf(src) {
    return new Promise((res) => { const im = new Image(); im.onload = () => { try { const S2 = 112, c = document.createElement("canvas"); c.width = S2; c.height = S2; const g = c.getContext("2d");
      const k = Math.min(im.width, im.height); g.drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, S2, S2); res(c.toDataURL("image/jpeg", 0.6)); } catch (e) { res(""); } };
      im.onerror = () => res(""); im.src = src; });
  }

  // ---------- visitor numbers ----------
  // Counted once a day per phone per link; the owner's own visits don't count (the server checks).
  function hit(id, what) {
    const k = "wakaback.hit." + what + "." + id, today = new Date().toISOString().slice(0, 10);
    try { if (localStorage.getItem(k) === today) return; localStorage.setItem(k, today); } catch (e) {}
    const c = cloud(); if (c && c.placeHit) c.placeHit(id, what).catch(() => {});
  }

  // ---------- Find places ----------
  const TYPES = [["All", null], ["🎉 Events", "event"], ["🍲 Food", ["Restaurant or food"]], ["🏨 Hotels", ["Hotel or guest house"]], ["🛍️ Shops", ["Shop or market stall"]],
    ["⛪ Church / Mosque", ["Church", "Mosque"]], ["🏥 Health", ["Clinic or hospital"]], ["🔧 Mechanics", ["Workshop or mechanic"]], ["🏫 Schools", ["School"]]];
  let FIND = { list: null, at: 0, type: 0, q: "", me: null };
  function km(a, b) { const R = 6371, r = Math.PI / 180, dLa = (b.lat - a.lat) * r, dLo = (b.lng - a.lng) * r;
    const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }
  function whereAmI() {
    return new Promise((res) => {
      try { const f = A().LOC && A().LOC.fix; if (f && Date.now() - f.t < 10 * 60000) return res({ lat: f.lat, lng: f.lon }); } catch (e) {}
      try { const l = A().lastKnown(); if (l) return res({ lat: l.lat, lng: l.lon }); } catch (e) {}
      if (!navigator.geolocation) return res(null);
      navigator.geolocation.getCurrentPosition((p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }), () => res(null), { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
    });
  }
  async function openFind() {
    if (!enabled()) return alertBox("Find places is coming soon.");
    const b = show(`<h2>🔎 Find places</h2>
      <input id="fp-q" type="search" placeholder="Search: name, host, type or area" autocomplete="off" value="${esc(FIND.q)}" aria-label="Search places">
      <div class="types" id="fp-types">${TYPES.map((t, i) => `<button type="button" class="btn sm" data-i="${i}" aria-pressed="${i === FIND.type}">${esc(t[0])}</button>`).join("")}</div>
      <p class="note" id="fp-msg">Loading places…</p><div id="fp-list"></div>`);
    b.appendChild(row(btn("Close", "", close)));
    const draw = () => {
      const box = $("fp-list"), msg = $("fp-msg"); if (!box) return;
      if (!FIND.list) return;
      const q = FIND.q.toLowerCase().trim(), ty = TYPES[FIND.type][1];
      let L = FIND.list.filter((p) => (!ty || (ty === "event" ? p.kind === "event" || p.category === "Event centre" : ty.includes(p.category)))
        && (!q || [p.name, p.category, p.address, p.startName, p.host, p.kind === "event" ? "event" : ""].join(" ").toLowerCase().includes(q)));
      L.forEach((p) => { p.km = FIND.me && p.at ? km(FIND.me, p.at) : null; });
      if (ty === "event") L.sort((x, y) => (x.kind === "event" ? x.eventAt || 0 : 9e15) - (y.kind === "event" ? y.eventAt || 0 : 9e15));   // events: soonest first
      else L.sort((x, y) => (x.km == null ? 1e9 : x.km) - (y.km == null ? 1e9 : y.km) || x.name.localeCompare(y.name));
      msg.innerHTML = !FIND.list.length ? "No places yet. Businesses appear here when they get a WakaBack link."
        : !L.length ? "Nothing found. Try another word or type."
        : (ty === "event" ? "Upcoming events, soonest first. Search the event or the host's name." : FIND.me ? "Nearest first." : "Turn on location to see the nearest first.") + ` ${L.length} ${ty === "event" ? "found" : "place" + (L.length === 1 ? "" : "s")}.`;
      box.innerHTML = "";
      L.slice(0, 60).forEach((p) => {
        const r = document.createElement("button"); r.type = "button"; r.className = "fp";
        r.innerHTML = `${p.thumb && /^data:image\/jpeg;base64,/.test(p.thumb) ? `<img src="${p.thumb}" alt="">` : `<span class="fpi">${p.kind === "event" ? "🎉" : "🏢"}</span>`}
          <span class="fpt"><b>${esc(p.name)}</b><small>${esc(p.kind === "event" ? (p.eventAt ? when(p.eventAt) : "Event") + (p.host ? " · Hosted by " + p.host : "") : p.category)}${p.address ? " · " + esc(p.address) : ""}</small></span>
          ${p.km != null ? `<span class="fpd">${p.km < 1 ? Math.max(50, Math.round(p.km * 20) * 50) + " m" : (p.km < 10 ? p.km.toFixed(1) : Math.round(p.km)) + " km"}</span>` : ""}`;
        r.onclick = () => openPlace(p.id, false, true);
        box.appendChild(r);
      });
      if (FIND.list.length < 200) { const own = document.createElement("p"); own.className = "note"; own.style.textAlign = "center";
        own.innerHTML = `Have a business? <a href="#">Get found here</a>`; own.querySelector("a").onclick = (e) => { e.preventDefault(); ownLink(); }; box.appendChild(own); }
    };
    $("fp-q").oninput = () => { FIND.q = $("fp-q").value; draw(); };
    b.querySelectorAll("#fp-types button").forEach((x) => (x.onclick = () => { FIND.type = +x.dataset.i; b.querySelectorAll("#fp-types button").forEach((y) => y.setAttribute("aria-pressed", String(y === x))); draw(); }));
    if (FIND.list && Date.now() - FIND.at < 5 * 60000) draw();
    const wait = async (k) => { if (cloud()) return true; if (k > 60) return false; await new Promise((r) => setTimeout(r, 150)); return wait(k + 1); };
    if (!(await wait(0))) { $("fp-msg").textContent = "Update WakaBack to search places."; return; }
    whereAmI().then((me) => { if (me) { FIND.me = me; draw(); } });
    try { if (!FIND.list || Date.now() - FIND.at >= 5 * 60000) { FIND.list = await cloud().findPlaces(); FIND.at = Date.now(); } draw(); }
    catch (e) { if (!FIND.list && $("fp-msg")) $("fp-msg").textContent = "Connect to the internet to search places."; }
  }

  // ---------- small helpers ----------
  let PICK = null;
  function pickPhoto(cam, cb) {
    let inp = $("pl-file"); if (!inp) { inp = document.createElement("input"); inp.type = "file"; inp.accept = "image/*"; inp.id = "pl-file"; inp.hidden = true; document.body.appendChild(inp);
      inp.onchange = async () => { const f = inp.files && inp.files[0]; const done_ = PICK; PICK = null; if (!f || !done_) return; try { done_(await A().shrinkPhoto(f)); } catch (e) { done_(null); } }; }
    if (cam) inp.setAttribute("capture", "environment"); else inp.removeAttribute("capture");
    PICK = cb; inp.value = ""; inp.click();
  }
  function alertBox(m) { show(`<h2>🏢 Business &amp; event links</h2><p class="note">${esc(m)}</p>`).appendChild(row(btn("OK", "primary", close))); }

  window.WBPlaces = { openCreate, openMine, openPlace, openFind, linkOf, payPremium, isStore: () => STORE, paystackReady: async () => { await paystackReady(); return PS; } };
  // Opened from a business link
  const h = decodeURIComponent(location.hash || "");
  if (/^#p=/.test(h)) { const id = h.slice(3); try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} setTimeout(() => openPlace(id), 0); }
  window.addEventListener("hashchange", () => { const hh = decodeURIComponent(location.hash || ""); if (/^#p=/.test(hh)) { try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {} openPlace(hh.slice(3)); }
    else if (/^#paid=/.test(hh)) fromPaystack(hh.slice(6).replace(/[^A-Za-z0-9_-]/g, "")); });
  // Back from Paystack's page (…#paid=REF), or a payment still waiting from earlier
  if (/^#paid=/.test(h)) { const ref = h.slice(6).replace(/[^A-Za-z0-9_-]/g, ""); setTimeout(() => fromPaystack(ref), 1500); }
  else if (getPending()) setTimeout(() => checkPaid(false), 4000);
})();
