// WakaBack "Tell a friend" and invite codes.
// Everyone with an account gets a short invite code and link (…/wayback/#i=CODE).
// A friend who signs up with it, confirms their email and records a first trip gets 7 days of Premium free,
// and so does the person who invited them (up to 10 friends a year). The server (claimInvite) checks everything.
(function () {
  const A = () => window.WBApp;
  const PR = () => window.WBPremium;
  const SITE = "https://sabigo2026-cell.github.io/wayback/";
  const FROM_KEY = "wakaback.invite.from.v1", MINE_KEY = "wakaback.invite.mine.v1", DONE_KEY = "wakaback.invite.done.v1";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const get = (k) => { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } };
  const put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} };
  const st = () => { const P = PR(); return (P && P._state) || {}; };
  const enabled = () => { const P = PR(); return !!(P && P.enabled); };
  const clean = (c) => String(c || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);

  // My own code, remembered on this phone so share messages can include it offline.
  function mine() { const m = get(MINE_KEY).split(":"); const u = st().user; return u && m[0] === u.uid ? m[1] : ""; }
  async function loadMine() {
    const s = st(); if (!s.cloud || !s.user || !s.cloud.myInvite) return null;
    const r = await s.cloud.myInvite(); if (r && r.code) put(MINE_KEY, s.user.uid + ":" + r.code); return r;
  }
  const inviteLink = (code) => SITE + (code ? "#i=" + code : "");

  // Last line of shared routes, live links and arrived messages.
  function line() {
    const c = enabled() ? mine() : "";
    return c ? "\nGet WakaBack free (invite code " + c + "): " + inviteLink(c) : "\nGet WakaBack free: " + SITE;
  }

  function message(code) {
    return "I use WakaBack to find my way back in places I don't know: markets, new estates, events, a new city. " +
      "It records where I go and talks me back the same way, even without data. It also has an SOS button.\n" +
      "It's free: " + inviteLink(code) +
      (code ? "\nUse my invite code " + code + " and we both get 7 days of Premium free." : "");
  }

  // ---------- "Tell a friend" sheet ----------
  function sheet() {
    let s = $("ivsheet"); if (s) return s;
    s = document.createElement("div"); s.className = "sheet"; s.id = "ivsheet"; s.hidden = true;
    s.setAttribute("role", "dialog"); s.setAttribute("aria-modal", "true");
    s.innerHTML = '<div class="card iv"><div id="iv-body"></div></div>';
    s.onclick = (e) => { if (e.target === s) s.hidden = true; };
    document.body.appendChild(s);
    const css = document.createElement("style");
    css.textContent = `.iv{max-height:92vh;overflow:auto;display:flex;flex-direction:column;gap:10px}.iv h2{margin:0}
.iv .code{font:800 1.6rem/1 ui-monospace,monospace;letter-spacing:.15em;text-align:center;padding:12px;border:2px dashed var(--line);border-radius:12px}
.iv .msg{white-space:pre-wrap;font-size:.86rem;border:1px solid var(--line);border-radius:10px;padding:10px;background:var(--surface)}
.iv .row{display:flex;gap:8px;flex-wrap:wrap}.iv input{border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--bg);color:inherit;font:inherit;text-transform:uppercase;flex:1;min-width:0}
.iv .ok{color:var(--ok,#1e6b45);font-weight:600}.iv .err{color:var(--danger,#b3261e)}`;
    document.head.appendChild(css);
    return s;
  }
  function show(html) { const s = sheet(); const b = $("iv-body"); b.innerHTML = html; s.hidden = false; return b; }
  function btn(label, cls, fn) { const b = document.createElement("button"); b.type = "button"; b.className = "btn" + (cls ? " " + cls : ""); b.textContent = label; b.onclick = fn; return b; }
  function row(...k) { const r = document.createElement("div"); r.className = "row"; k.filter(Boolean).forEach((x) => r.appendChild(x)); return r; }
  const close = () => { const s = $("ivsheet"); if (s) s.hidden = true; };

  async function tellFriend() {
    const s = st(); let code = enabled() ? mine() : "", info = null;
    const draw = () => {
      const signed = enabled() && s.user;
      const b = show(`<h2>📣 Tell a friend</h2>
        ${signed && code ? `<p class="note" style="color:var(--fg)">For every friend who joins with your code and records a trip, you <b>both</b> get <b>7 days of Premium free</b> (up to 10 friends a year).</p>
          <div class="code" aria-label="Your invite code">${esc(code)}</div>
          ${info && info.invited ? `<p class="ok">${info.invited} friend${info.invited === 1 ? "" : "s"} joined with your code. Thank you!</p>` : ""}
          ${info && info.bonusUntil > Date.now() ? `<p class="note">Your free Premium runs until ${esc(new Date(info.bonusUntil).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" }))}.</p>` : ""}`
        : signed ? `<p class="note">Getting your invite code…</p>`
        : enabled() ? `<p class="note">Send WakaBack to friends and family. <b>Tip:</b> sign in to get your own invite code. You both get 7 days of Premium free for every friend who joins.</p>`
        : `<p class="note">Send WakaBack to friends and family.</p>`}
        <div class="msg" id="iv-msg"></div>`);
      const text = message(code);
      $("iv-msg").textContent = text;
      b.appendChild(row(
        btn("💬 WhatsApp", "primary", () => A().sendWhatsApp(text)),
        btn("Other apps", "", () => { const app = A(); if (app.NATIVE && app.WN) app.WN.shareText({ text }).catch(() => {}); else if (navigator.share) navigator.share({ text }).catch(() => {}); else app.openText("Tell a friend", "", text); }),
        btn("Copy", "", async (e) => { try { await navigator.clipboard.writeText(text); e.target.textContent = "Copied ✓"; } catch (er) { prompt("Copy this message:", text); } })));
      const r2 = row(enabled() && !s.user ? btn("Sign in for my code", "", () => { close(); A().openSettings("set-acct"); }) : null, btn("Close", "", close));
      b.appendChild(r2);
    };
    draw();
    if (enabled() && s.user) {
      try { info = await loadMine(); if (info && info.code) code = info.code; } catch (e) {}
      if (!$("ivsheet").hidden) draw();
    }
  }

  // ---------- "Got an invite code?" in Premium & account ----------
  function codeBox() {
    let box = $("invsec");
    const acct = $("acctsec"); if (!acct) return;
    if (!box) { box = document.createElement("div"); box.id = "invsec"; box.className = "pm"; acct.after(box); }
    const s = st();
    if (!enabled() || !s.user) { box.hidden = true; return; }
    box.hidden = false;
    const done = get(DONE_KEY) === s.user.uid, from = get(FROM_KEY);
    if (done) { box.innerHTML = `<p class="note">🎁 Invite code used. Want more free days? Tap <b>📣 Tell a friend</b> on the Record screen.</p>`; return; }
    box.innerHTML = `<h3 style="margin:0">🎁 Got an invite code?</h3>
      <p class="note">From a friend's message. You both get 7 days of Premium free after you confirm your email and record your first trip.</p>
      <div class="row" style="display:flex;gap:8px"><input id="iv-code" maxlength="12" placeholder="e.g. K7Q2MX" value="${esc(from)}" style="border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:var(--bg);color:inherit;font:inherit;text-transform:uppercase;flex:1;min-width:0"><button type="button" class="btn sm primary" id="iv-use">Use code</button></div>
      <p class="note" id="iv-note"></p>`;
    $("iv-use").onclick = () => { const c = clean($("iv-code").value); if (!c) { $("iv-note").textContent = "Type the invite code."; return; } put(FROM_KEY, c); tryClaim(true); };
  }

  // ---------- claiming (automatic once everything is ready) ----------
  let claiming = false, lastTry = 0;
  function ownTrips() { try { return A().S.trips.filter((t) => !t.sample && !t.shared && t.points && t.points.length > 1).length; } catch (e) { return 0; } }
  async function tryClaim(byHand) {
    const s = st(), code = clean(get(FROM_KEY)), note = (m, ok) => { const n = $("iv-note"); if (n) { n.textContent = m; n.className = "note" + (ok ? " ok" : ""); } };
    if (!code || !enabled() || !s.cloud || !s.user || !s.cloud.claimInvite || claiming) return;
    if (get(DONE_KEY) === s.user.uid) return;
    if (!byHand && Date.now() - lastTry < 5 * 60000) return;
    const trips = ownTrips();
    if (!trips) { if (byHand) note("Saved. Record your first trip and your 7 free days start by themselves."); return; }
    claiming = true; lastTry = Date.now(); if (byHand) note("Checking…");
    try {
      await s.cloud.claimInvite(code, trips);
      put(DONE_KEY, s.user.uid); put(FROM_KEY, "");
      try { await PR().recheck(); } catch (e) {}
      codeBox();
      celebrate();
    } catch (e) {
      const m = (e && e.message) || "Couldn't use the code right now. Try again later.";
      const final = /isn't right|own invite|already used|new accounts/i.test(m);
      if (final && !/isn't right/i.test(m)) put(FROM_KEY, "");
      if (byHand || final) note(m);
    } finally { claiming = false; }
  }
  function celebrate() {
    const b = show(`<h2>🎉 7 days of Premium free</h2><p class="note" style="color:var(--fg)">Thanks for joining with a friend's code. You both get 7 days of Premium: online backup, hidden trips, live sharing with family and no adverts.</p>
      <p class="note">Invite your own friends to get more free days.</p>`);
    b.appendChild(row(btn("📣 Tell a friend", "primary", tellFriend), btn("OK", "", close)));
  }

  // Opened from an invite link (…#i=CODE)
  function fromLink(h) {
    const code = clean(h.slice(3)); if (!code) return;
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
    if (mine() === code) return;
    put(FROM_KEY, code);
    setTimeout(() => {
      const signed = st().user;
      const b = show(`<h2>👋 A friend invited you to WakaBack</h2>
        <p class="note" style="color:var(--fg)">WakaBack records where you go and talks you back the same way, even without data. It also has an SOS button for emergencies.</p>
        <p class="note">${enabled() ? `Create a free account, confirm your email and record your first trip: you and your friend both get <b>7 days of Premium free</b>. Invite code <b>${esc(code)}</b> is saved.` : "Record your first trip to try it."}</p>`);
      b.appendChild(row(
        enabled() && !signed ? btn("Create free account", "primary", () => { close(); A().openSettings("set-acct"); }) : null,
        btn("Start recording", enabled() && !signed ? "" : "primary", () => { close(); A().setTab("record"); }),
        btn("Later", "", close)));
    }, 400);
  }

  window.WBInvite = { line, tellFriend, tryClaim, codeBox };
  function boot() {
    if (!window.WBApp || !window.WBPremium) return setTimeout(boot, 60);
    const h = decodeURIComponent(location.hash || ""); if (/^#i=/.test(h)) fromLink(h);
    window.addEventListener("hashchange", () => { const hh = decodeURIComponent(location.hash || ""); if (/^#i=/.test(hh)) fromLink(hh); });
    // keep the code box and the automatic claim up to date
    let lastUid = null;
    setInterval(() => {
      const u = st().user, uid = u ? u.uid : null;
      if (uid !== lastUid) { lastUid = uid; codeBox(); if (uid) loadMine().catch(() => {}); }
      if (get(FROM_KEY)) tryClaim(false);
    }, 3000);
    const ab = $("acctsec"); if (ab) new MutationObserver(() => { if (!$("invsec") || $("acctsec").nextElementSibling !== $("invsec")) codeBox(); }).observe(ab.parentNode, { childList: true });
  }
  boot();
})();
