(() => {
  const $ = (id) => document.getElementById(id);
  const MIN = 1940, MAX = 2026;
  const byId = Object.fromEntries(MILESTONES.map((m) => [m.id, m]));
  const timeline = [...MILESTONES].sort((a, b) => a.year - b.year); // stable: ties keep data order
  const icon = (n) => `<svg viewBox="0 0 ${ICONS[n][0]} ${ICONS[n][0]}" aria-hidden="true">${ICONS[n][1]}</svg>`;
  const hydrate = (el) => el.querySelectorAll("i[data-icon]").forEach((i) => { i.innerHTML = icon(i.dataset.icon); });
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const compact = matchMedia("(max-width: 1099px)"), narrow = matchMedia("(max-width: 700px)");

  const state = { selected: null, year: MAX, decade: null, era: null, card: null, cats: new Set(), query: "", audio: false, tour: false };
  const settings = { snow: !calm, twinkle: !calm, sway: !calm, pace: 8, music: true, volume: 2 };
  try { Object.assign(settings, JSON.parse(localStorage.getItem("xmas-tree-settings"))); } catch (e) { /* storage unavailable */ }

  function saveSettings() { try { localStorage.setItem("xmas-tree-settings", JSON.stringify(settings)); } catch (e) { /* storage unavailable */ } }

  /* ── Filtering ── */
  const decadeOf = (m) => (m.year < MIN ? "roots" : Math.floor(m.year / 10) * 10);
  const searchText = (m) => [m.title, ERAS[m.tier].name, m.label.join(" "), when(m), CATEGORIES[m.cat].name, m.text].join(" ").toLowerCase();
  const matches = (m) => m.year <= state.year
    && (state.decade === null || decadeOf(m) === state.decade)
    && (state.era === null || String(m.tier) === state.era)
    && (!state.cats.size || state.cats.has(m.cat))
    && (!state.query || searchText(m).includes(state.query));

  function render() {
    let n = 0;
    MILESTONES.forEach((m) => {
      const on = matches(m), el = $("tree").querySelector(`[data-id="${m.id}"]`), sel = m.id === state.selected;
      if (on) n++;
      el.classList.toggle("dim", !on); el.classList.toggle("sel", sel); el.setAttribute("aria-pressed", sel);
    });
    $("count").textContent = n === MILESTONES.length ? `${n} milestones` : n ? `${n} of ${MILESTONES.length} milestones lit` : "No milestones match";
    $("clear").hidden = n === MILESTONES.length && !state.query && !state.cats.size && state.decade === null && state.era === null && state.year === MAX;
    document.querySelectorAll("[data-era]").forEach((g) => g.setAttribute("aria-pressed", g.dataset.era === state.era));
    document.querySelectorAll("#decades button").forEach((b) => b.setAttribute("aria-pressed", b.dataset.v === String(state.decade)));
    document.querySelectorAll("#cats button").forEach((b) => b.setAttribute("aria-pressed", state.cats.has(b.dataset.v)));
    $("year").value = state.year; $("yearOut").textContent = state.year;
    $("year").style.setProperty("--p", `${((state.year - MIN) / (MAX - MIN)) * 100}%`);
  }

  function resetFilters() { Object.assign(state, { year: MAX, decade: null, era: null, query: "" }); state.cats.clear(); $("search").value = ""; }

  /* ── Selection and inspector ── */
  function select(id, { speak = state.audio } = {}) {
    state.selected = id; state.card = null;
    const m = byId[id], ins = $("inspector"), body = $("insBody");
    ins.classList.toggle("empty", !m); $("closeIns").hidden = !m;
    if (m) {
      body.innerHTML = `<span class="tag-chip">${when(m)} · ${esc(CATEGORIES[m.cat].name)}</span><h3>${esc(m.title)}</h3><p class="meta">${esc(ERAS[m.tier].name)}</p>
        <p class="body">${esc(m.text)}</p><p class="body"><b>Impact:</b> ${esc(m.impact)}</p><pre>${esc(m.code)}</pre>
        <div class="ins-foot"><span><button class="icon-btn" data-step="-1" aria-label="Earlier milestone"><i data-icon="chevron-left"></i></button><button class="icon-btn" data-step="1" aria-label="Later milestone"><i data-icon="chevron-right"></i></button></span>
        <a href="${/^https/.test(m.link) ? m.link : WIKI + m.link}" target="_blank" rel="noopener">Learn more</a></div>`;
      hydrate(body); ins.scrollTop = 0;
    } else body.innerHTML = `<p class="meta">Click any ornament on the tree to read its story.</p>`;
    try { history.replaceState(null, "", m ? `#${id}` : location.pathname + location.search); } catch (e) { /* file:// */ }
    hideTip(); render(); stopSpeech();
    if (m && speak) say(id, m);
  }
  // Explains an era in the inspector, without filtering the tree
  function showEra(k) {
    const e = ERAS[k];
    state.card = k;
    $("inspector").classList.remove("empty"); $("closeIns").hidden = false;
    $("insBody").innerHTML = `<span class="tag-chip">${e.age ? "One of the four ages" : "Background era"}</span><h3>${esc(e.name)}</h3>
      <p class="body">${esc(e.text)}</p><p class="body"><b>${e.age ? "Lesson" : "Impact"}:</b> ${esc(e.impact)}</p>
      <ul class="era-list">${timeline.filter((m) => String(m.tier) === k).map((m) => `<li><button class="link" data-go="${m.id}">${esc(m.title)}</button> <span class="meta">${when(m)}</span></li>`).join("")}</ul>
      ${e.age ? `<div class="ins-foot"><span></span><a href="${POST}" target="_blank" rel="noopener">Read the post</a></div>` : ""}`;
    hydrate($("insBody")); $("inspector").scrollTop = 0;
  }
  // Clicking a ribbon also lights up its era
  function pickEra(k) {
    stopTour();
    const off = state.era === k;
    resetFilters(); select(null);
    if (!off) {
      state.era = k; showEra(k);
      if (state.audio) say(`era-${k}`, ERAS[k]);
    }
    render();
  }
  function pick(id) { stopTour(); select(id); }
  function step(d) {
    stopTour();
    const i = timeline.findIndex((m) => m.id === state.selected);
    const next = i < 0 ? (d > 0 ? 0 : timeline.length - 1) : (i + d + timeline.length) % timeline.length;
    select(timeline[next].id); reveal(timeline[next].id);
  }
  // On small screens keep the ornament visible above the bottom sheet
  function reveal(id) {
    if (!compact.matches) return;
    const b = $("tree").querySelector(`[data-id="${id}"]`).getBoundingClientRect();
    scrollBy({ top: b.top - 52 - innerHeight * 0.12, behavior: calm ? "auto" : "smooth" });
  }

  /* ── Audio guide: recordings in audio/, the browser's voice only as a fallback ── */
  const synth = window.speechSynthesis, player = new Audio();
  let speaking = 0; // counts up, so that callbacks of an interrupted text are ignored
  function stopSpeech() { speaking++; player.pause(); if (synth) synth.cancel(); Music.duck(false); }
  function say(id, m, done) {
    stopSpeech();
    const me = speaking, end = () => { if (me === speaking) { speaking++; Music.duck(false); if (done) done(); } };
    const browserVoice = () => { if (me === speaking) { if (synth) speakWithBrowser(m, end); else end(); } };
    Music.duck(true);
    if (AUDIO[id] !== textKey(m)) return browserVoice();
    player.onended = end; player.onerror = browserVoice;
    player.src = `audio/${id}.mp3`;
    player.play().catch((e) => { if (e.name === "NotAllowedError") end(); });
  }
  function speakWithBrowser(m, end) {
    const u = new SpeechSynthesisUtterance(`${m.title || m.name}. ${m.text} ${m.impact}`);
    // macOS lists joke voices first, under translated names, so prefer voices known to be good
    const good = /^(Samantha|Ava|Allison|Zoe|Evan|Nathan|Tom|Susan|Daniel|Karen|Moira|Serena|Kate|Google|Microsoft)/;
    const score = (v) => (good.test(v.name) ? 8 : 0) + (v.default ? 1 : 0) + (/natural|premium|enhanced|neural|siri/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (v.lang.startsWith("en-US") ? 1 : 0);
    const v = synth.getVoices().filter((x) => x.lang.startsWith("en")).sort((a, b) => score(b) - score(a))[0];
    if (v) u.voice = v;
    u.lang = v ? v.lang : "en-US"; u.rate = 0.95; u.onend = u.onerror = end;
    synth.speak(u);
  }

  /* ── Background music: starts with the first click, because browsers block sound before that ── */
  const VOLUME = { 1: 0.1, 2: 0.2, 3: 0.4 };
  function musicUi() { $("music").setAttribute("aria-pressed", Music.on); }
  function setMusic(on) {
    settings.music = on; if (on) Music.start(); else Music.stop();
    saveSettings(); musicUi();
  }
  function firstGesture(e) {
    if (e.target.closest && e.target.closest("#music")) return; // the button decides for itself
    if (e.type === "keydown" && /^(Tab|Shift|Control|Alt|Meta|Escape)$/.test(e.key)) return;
    removeEventListener("click", firstGesture, true); removeEventListener("keydown", firstGesture, true);
    if (settings.music && !Music.on) { Music.start(); musicUi(); }
  }
  addEventListener("click", firstGesture, true); addEventListener("keydown", firstGesture, true);
  $("music").addEventListener("click", () => setMusic(!Music.on));
  document.addEventListener("visibilitychange", () => Music.hidden(document.hidden));
  if (!Music.supported) $("music").hidden = true;

  /* ── Tour ── */
  let timer = 0, tourIndex = 0;
  function tourStep() {
    clearTimeout(timer);
    if (tourIndex >= timeline.length) { state.year = MAX; render(); stopTour(); return; }
    const m = timeline[tourIndex++];
    state.year = Math.max(MIN, m.year);
    select(m.id, { speak: false }); reveal(m.id);
    if (state.audio) {
      timer = setTimeout(tourStep, 60000); // safety net if the browser never reports the end
      say(m.id, m, () => { clearTimeout(timer); timer = setTimeout(tourStep, 900); });
    } else timer = setTimeout(tourStep, settings.pace * 1000);
  }
  function tourUi() {
    $("play").innerHTML = `<i data-icon="${state.tour ? "pause-fill" : "play-fill"}"></i> <span>${state.tour ? "Pause Tour" : tourIndex && tourIndex < timeline.length ? "Resume Tour" : "Play History Tour"}</span>`;
    $("play").setAttribute("aria-label", $("play").textContent.trim());
    hydrate($("play"));
  }
  // The tour continues from the year on the slider. Far left includes everything before 1940, far right starts over.
  function tourFrom(year) {
    const i = year <= MIN ? 0 : timeline.findIndex((m) => m.year >= year);
    tourIndex = i < 0 ? 0 : i;
    tourUi();
  }
  function startTour() {
    if (tourIndex >= timeline.length) tourIndex = 0;
    resetFilters(); state.tour = true; tourUi(); tourStep();
  }
  function stopTour() {
    if (!state.tour) return;
    clearTimeout(timer); state.tour = false; stopSpeech(); tourUi();
  }

  /* ── Tooltip ── */
  const tip = $("tip");
  function hideTip() { tip.classList.remove("on"); }
  function showTip(el) {
    const m = byId[el.dataset.id];
    if (compact.matches || m.id === state.selected) return hideTip();
    tip.innerHTML = `<b>${when(m)} • ${esc(m.title)}</b>${esc(m.impact)}`;
    const s = $("stage").getBoundingClientRect(), b = (el.querySelector(".swing") || el).getBoundingClientRect();
    const left = b.left - s.left - 238, right = b.right - s.left + 8;
    const x = left + s.left > 8 && b.left + b.width / 2 < s.left + s.width / 2 ? left : right;
    tip.style.left = `${Math.min(x, innerWidth - s.left - 240)}px`; tip.style.top = `${b.top - s.top}px`;
    tip.classList.add("on");
  }

  /* ── Snow ── */
  const snow = $("snow"), sc = snow.getContext("2d");
  let flakes = [], raf = 0;
  function sizeSnow() {
    snow.width = innerWidth; snow.height = innerHeight;
    flakes = Array.from({ length: Math.min(110, Math.round(innerWidth / 13)) }, () => ({ x: Math.random() * innerWidth, y: Math.random() * innerHeight, r: 0.7 + Math.random() * 2, v: 14 + Math.random() * 28, p: Math.random() * 6 }));
  }
  let last = 0, flakeColor = "";

  /* ── Theme (shared with the rest of the site) ── */
  const root = document.documentElement;
  function renderTheme() {
    const dark = root.getAttribute("data-theme") === "dark";
    $("theme").innerHTML = `<i data-icon="${dark ? "moon-stars-fill" : "sun-fill"}"></i><span data-theme-label>${dark ? "Dark" : "Light"}</span>`;
    hydrate($("theme"));
    flakeColor = dark ? "rgba(245,245,247,.55)" : "rgba(120,140,170,.35)";
    document.querySelector('meta[name="theme-color"]').content = dark ? "#000000" : "#fbfbfd";
  }
  $("theme").addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try { localStorage.setItem("aiordie-theme", next); } catch (e) { /* storage unavailable */ }
    renderTheme();
  });
  $("site-nav-links").addEventListener("click", () => { $("navbar").classList.remove("nav-open"); $("menu").setAttribute("aria-expanded", "false"); });
  $("menu").addEventListener("click", () => $("menu").setAttribute("aria-expanded", $("navbar").classList.toggle("nav-open")));
  function snowFrame(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    sc.clearRect(0, 0, snow.width, snow.height); sc.fillStyle = flakeColor;
    for (const f of flakes) {
      f.y += f.v * dt; f.x += Math.sin(t / 1600 + f.p) * 10 * dt;
      if (f.y > snow.height + 4) { f.y = -4; f.x = Math.random() * snow.width; }
      sc.beginPath(); sc.arc(f.x, f.y, f.r, 0, 7); sc.fill();
    }
    raf = requestAnimationFrame(snowFrame);
  }

  function applySettings() {
    Music.volume(VOLUME[settings.volume] || VOLUME[2]);
    $("stage").classList.toggle("twinkle", settings.twinkle); $("stage").classList.toggle("sway", settings.sway);
    cancelAnimationFrame(raf); sc.clearRect(0, 0, snow.width, snow.height);
    if (settings.snow) raf = requestAnimationFrame(snowFrame);
    document.querySelectorAll("[data-set]").forEach((el) => { if (el.type === "checkbox") el.checked = settings[el.dataset.set]; else el.value = settings[el.dataset.set]; });
  }

  /* ── Build ── */
  function draw() {
    const L = treeLayout(narrow.matches);
    $("stage").classList.toggle("narrow", narrow.matches);
    $("stage").style.aspectRatio = `${L.W} / ${L.H}`;
    drawFoliage($("foliage"), L); buildTree($("tree"), L); render();
  }
  $("decades").innerHTML = [1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020].map((d) => `<button data-v="${d}">${d}s${d === 2020 ? "+" : ""}</button>`).join("") + `<button class="wide" data-v="roots">Before 1940</button>`;
  $("cats").innerHTML = Object.entries(CATEGORIES).map(([k, c]) => `<button data-v="${k}"><i data-icon="${c.icon}"></i>${esc(c.name)}</button>`).join("");
  $("ticks").innerHTML = [1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2026].map((y) => `<span style="left:${((y - MIN) / (MAX - MIN)) * 100}%">${y}</span>`).join("");
  $("print").innerHTML = `<h1>The History of Software Development</h1><p class="lead">A holiday timeline from Ada Lovelace to AI agents • AI or DIE: Series, Christmas 2026</p>` +
    timeline.map((m) => `<article><div class="y">${when(m)}</div><div><h2>${esc(m.title)} <span class="c">${esc(ERAS[m.tier].name)}</span></h2><p>${esc(m.text)} <b>Impact:</b> ${esc(m.impact)}</p></div></article>`).join("");
  hydrate(document); renderTheme(); draw(); sizeSnow(); applySettings();
  const toArticle = location.hash === "#article";
  const fromHash = () => { const id = decodeURIComponent(location.hash.slice(1)); return byId[id] ? id : null; };
  select(fromHash(), { speak: false });
  if (!state.selected && !compact.matches) showEra("ai"); // start with the present: everything lit, Modern Age explained

  if (toArticle) { history.replaceState(null, "", "#article"); $("article").scrollIntoView(); }

  /* ── Events ── */
  // Age buttons in the article light up the era on the tree
  document.querySelector(".ages").addEventListener("click", (e) => {
    const b = e.target.closest("[data-show-era]"); if (!b) return;
    if (state.era !== b.dataset.showEra) pickEra(b.dataset.showEra);
    const band = $("tree").querySelector(`[data-era="${b.dataset.showEra}"] .band`);
    scrollBy({ top: band.getBoundingClientRect().top - (compact.matches ? 90 : innerHeight * 0.3), behavior: calm ? "auto" : "smooth" });
  });
  narrow.addEventListener("change", draw);
  addEventListener("resize", sizeSnow);
  new ResizeObserver(() => $("app").style.setProperty("--bar-h", `${document.querySelector(".bar").offsetHeight}px`)).observe(document.querySelector(".bar"));
  addEventListener("hashchange", () => { const id = fromHash(); if (id && id !== state.selected) pick(id); });
  addEventListener("pagehide", stopSpeech);

  const tree = $("tree"), target = (e) => e.target.closest("[data-id]");
  tree.addEventListener("click", (e) => { const el = target(e); if (el) { pick(el.dataset.id); reveal(el.dataset.id); } else { const g = e.target.closest("[data-era], [data-era-click]"); if (g) pickEra(g.dataset.era || g.dataset.eraClick); } });
  tree.addEventListener("keydown", (e) => { const el = target(e); if (el && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pick(el.dataset.id); }
    const g = e.target.closest("[data-era]"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); pickEra(g.dataset.era); } });
  tree.addEventListener("pointerover", (e) => { const el = target(e); if (el && e.pointerType === "mouse") showTip(el); else hideTip(); });
  tree.addEventListener("pointerleave", hideTip);
  tree.addEventListener("focusin", (e) => { const el = target(e); if (el && el.matches(":focus-visible")) showTip(el); });
  tree.addEventListener("focusout", hideTip);

  $("decades").addEventListener("click", (e) => {
    const v = e.target.dataset.v; if (!v) return;
    stopTour(); const d = v === "roots" ? v : +v;
    state.decade = state.decade === d ? null : d; state.era = null; state.year = MAX; render();
  });
  $("cats").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; stopTour(); const v = b.dataset.v; if (!state.cats.delete(v)) state.cats.add(v); render(); });
  $("search").addEventListener("input", (e) => { stopTour(); state.query = e.target.value.trim().toLowerCase(); render(); });
  $("search").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" || !state.query) return;
    const hits = timeline.filter(matches), m = hits.find((x) => x.title.toLowerCase().includes(state.query)) || hits[0];
    if (m) { e.target.blur(); pick(m.id); reveal(m.id); }
  });
  $("clear").addEventListener("click", () => { stopTour(); resetFilters(); render(); });
  $("year").addEventListener("input", (e) => { stopTour(); state.decade = null; state.era = null; state.year = +e.target.value; tourFrom(state.year); render(); });
  $("play").addEventListener("click", () => (state.tour ? stopTour() : startTour()));
  $("closeIns").addEventListener("click", () => { state.era = null; pick(null); });
  $("insBody").addEventListener("click", (e) => { const go = e.target.closest("[data-go]"); if (go) { pick(go.dataset.go); reveal(go.dataset.go); return; } const b = e.target.closest("[data-step]"); if (b) { const d = b.dataset.step; step(+d); $("insBody").querySelector(`[data-step="${d}"]`).focus({ preventScroll: true }); } });
  $("navToggle").addEventListener("click", () => $("navToggle").setAttribute("aria-expanded", $("navigator").classList.toggle("open")));
  $("about").addEventListener("click", () => $("aboutDlg").showModal());
  $("settings").addEventListener("click", () => $("settingsDlg").showModal());
  $("export").addEventListener("click", () => { stopTour(); window.print(); });
  $("audio").addEventListener("click", () => {
    state.audio = !state.audio; $("audio").setAttribute("aria-pressed", state.audio);
    if (state.tour) { tourIndex = Math.max(0, tourIndex - 1); stopSpeech(); tourStep(); }
    else if (state.audio && byId[state.selected]) say(state.selected, byId[state.selected]);
    else if (state.audio && state.card !== null) say(`era-${state.card}`, ERAS[state.card]);
    else stopSpeech();
  });
  $("settingsDlg").addEventListener("change", (e) => {
    const el = e.target; settings[el.dataset.set] = el.type === "checkbox" ? el.checked : +el.value;
    saveSettings();
    applySettings();
  });
  document.querySelectorAll("dialog").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d) d.close(); }));
  document.addEventListener("keydown", (e) => {
    if (e.target.matches("input, select") || document.querySelector("dialog[open]") || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); }
    else if (e.key === "Escape") { state.era = null; pick(null); }
  });
})();
