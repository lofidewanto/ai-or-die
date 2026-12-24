/* Draws the tree: foliage on a canvas (static), everything interactive in SVG. */
const COLORS = { // highlight, body, shadow
  blue: ["#8cc4ff", "#0a6fd8", "#062f63"], purple: ["#dcb0f7", "#8944ab", "#3a1650"], green: ["#8fe6a8", "#248a3d", "#0b3b1a"],
  red: ["#ff9b93", "#d70015", "#5c0009"], gold: ["#ffd9a0", "#c96a00", "#5a2c00"], teal: ["#9be8f2", "#0b8299", "#043844"],
  silver: ["#f5f5f7", "#86868b", "#3a3a3c"], dark: ["#98989d", "#3a3a3c", "#0c0c0d"],
};

function treeLayout(narrow) {
  const L = narrow
    ? { W: 480, H: 1945, star: 80, starR: 58, top: 135, ribbons: [405, 685, 965, 1245, 1525], hw: [160, 170, 182, 195, 205], over: 28, bottom: 1810, r: 30, font: 17, rowH: 122, perRow: 3, plaque: 1840, roots: 1897 }
    : { W: 1200, H: 1240, star: 92, starR: 74, top: 160, ribbons: [270, 430, 590, 750, 910], hw: [325, 368, 412, 458, 505], over: 58, bottom: 1085, r: 32, font: 19.5, rowH: 0, perRow: 6, plaque: 1124, roots: 1184 };
  L.narrow = narrow; L.cx = L.W / 2; L.sag = narrow ? 14 : 26;
  L.ribbonY = (i, u) => L.ribbons[i] + L.sag * (1 - u * u); // u = -1..1 along the ribbon
  return L;
}

function rng(seed) { return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; }

function drawFoliage(canvas, L) {
  const scale = L.narrow ? 2.4 : 2, R = rng(24);
  canvas.width = L.W * scale; canvas.height = L.H * scale;
  const c = canvas.getContext("2d");
  c.scale(scale, scale); c.lineCap = "round";
  const { cx } = L;

  // roots and trunk
  const rootY = L.roots, spread = L.narrow ? 0.62 : 1;
  for (let i = 0; i < 26; i++) {
    const u = (i / 25) * 2 - 1, len = (150 + R() * 160) * spread, x0 = cx + u * 48;
    c.strokeStyle = ["#2a1a10", "#3d2616", "#523520"][i % 3];
    let px = x0, py = L.plaque - 40, w = 17 - Math.abs(u) * 6;
    const ex = cx + u * len, ey = rootY + 6 + R() * 34 - Math.abs(u) * 6;
    for (let t = 0.05; t <= 1.001; t += 0.05) {
      const x = x0 + (ex - x0) * t ** 1.8 + Math.sin(t * 9 + i) * 3, y = L.plaque - 40 + (ey - L.plaque + 40) * (1 - (1 - t) ** 1.7);
      c.lineWidth = Math.max(1, w * (1 - t * 0.9)); c.beginPath(); c.moveTo(px, py); c.lineTo(x, y); c.stroke(); px = x; py = y;
    }
  }
  const g = c.createLinearGradient(cx - 60, 0, cx + 60, 0);
  g.addColorStop(0, "#1c110a"); g.addColorStop(0.45, "#5a3b24"); g.addColorStop(1, "#1f130b");
  c.fillStyle = g; c.beginPath(); c.moveTo(cx - 44, L.bottom - 90); c.lineTo(cx + 44, L.bottom - 90); c.lineTo(cx + 58, L.plaque + 8); c.lineTo(cx - 58, L.plaque + 8); c.fill();

  // outline: every tier flares towards its lower edge
  const edges = [L.top, ...L.ribbons.map((y) => y + 6), L.bottom];
  const wide = [L.hw[0] * 0.7, ...L.hw.map((w) => w + L.over)];
  const halfW = (y) => {
    let i = 0; while (i < edges.length - 2 && y > edges[i + 1]) i++;
    const t = Math.min(1, Math.max(0, (y - edges[i]) / (edges[i + 1] - edges[i])));
    const from = i ? wide[i - 1] * 0.9 : 14;
    return from + (wide[i] - from) * t ** 0.8;
  };
  c.fillStyle = "#07170f"; c.beginPath(); c.moveTo(cx, L.top + 14);
  for (let y = L.top + 34; y <= L.bottom - 20; y += 10) c.lineTo(cx + halfW(y) * 0.86, y);
  for (let y = L.bottom - 20; y >= L.top + 34; y -= 10) c.lineTo(cx - halfW(y) * 0.86, y);
  c.fill();

  const needles = (x0, y0, x1, y1, n, len, hue, light, bend) => {
    const a = Math.atan2(y1 - y0, x1 - x0);
    c.beginPath();
    for (let k = 0; k < n; k++) {
      const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t + bend * Math.sin(t * Math.PI), l = len * (1 - t * 0.55) * (0.75 + R() * 0.5);
      for (const s of [-1, 1]) { const b = a + s * (0.55 + R() * 0.45); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); }
    }
    c.strokeStyle = `hsl(${hue} 42% ${light}%)`; c.lineWidth = 1.25; c.stroke();
  };
  const step = 33;
  for (let y = L.bottom - 18; y > L.top + 12; y -= step) {
    const w = halfW(y), n = Math.max(3, Math.round(w / 27));
    // shadow under each layer of branches gives depth
    const sg = c.createLinearGradient(0, y - 30, 0, y + 34);
    sg.addColorStop(0, "rgba(2,12,9,0)"); sg.addColorStop(0.6, "rgba(2,12,9,.6)"); sg.addColorStop(1, "rgba(2,12,9,0)");
    c.globalCompositeOperation = "source-atop"; c.fillStyle = sg; c.fillRect(cx - w * 0.84, y - 30, w * 1.68, 64); c.globalCompositeOperation = "source-over";
    const order = [...Array(n).keys()].sort((a, b) => Math.abs(b - (n - 1) / 2) - Math.abs(a - (n - 1) / 2));
    for (const k of order) {
      const u = Math.max(-1, Math.min(1, (k / (n - 1)) * 2 - 1 + (R() - 0.5) * 0.12)), reach = 0.88 + R() * 0.22;
      const x1 = cx + u * w * reach, y1 = y + (1 - u * u) * 22 + R() * 12 - 4;
      const x0 = cx + u * w * 0.42, y0 = y - 34 - Math.abs(u) * 14;
      const edge = Math.abs(u), hue = 138 + R() * 22, light = 14 + R() * 13 + edge * 9;
      c.strokeStyle = "#2b1d10"; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      const len = Math.hypot(x1 - x0, y1 - y0);
      for (let t = 0.25; t < 0.95; t += 24 / len) for (const s of [-1, 1]) {
        const a = Math.atan2(y1 - y0, x1 - x0) + s * 0.62, l = 34 * (1 - t * 0.45), bx = x0 + (x1 - x0) * t, by = y0 + (y1 - y0) * t;
        needles(bx, by, bx + Math.cos(a) * l, by + Math.sin(a) * l, 11, 10, hue, light * (0.72 + t * 0.5), 0);
      }
      needles(x0, y0, x1, y1, Math.round(len / 3), 13, hue - 14, light + 9, 0);
    }
  }
  // soft shade in the middle keeps the labels readable
  c.globalCompositeOperation = "source-atop";
  const sh = c.createRadialGradient(cx, L.H * 0.55, 20, cx, L.H * 0.55, L.H * 0.55);
  sh.addColorStop(0, "rgba(3,16,14,.42)"); sh.addColorStop(1, "rgba(3,16,14,0)");
  c.fillStyle = sh; c.fillRect(0, 0, L.W, L.plaque - 40);
  c.globalCompositeOperation = "source-over";
}

const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const when = (m) => m.when || String(m.year);

function starPath(cx, cy, r, inner) {
  return [...Array(10)].map((_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? inner : r; return `${(cx + Math.cos(a) * q).toFixed(1)},${(cy + Math.sin(a) * q).toFixed(1)}`; });
}

function buildTree(svg, L) {
  const R = rng(7), { cx, r } = L, out = [];
  const attrs = (m, cls) => `class="ms ${cls}" data-id="${m.id}" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(m.title.replace(/"/g, ""))}, ${when(m)}"`;

  const eraAttrs = (k) => `class="era" data-era="${k}" role="button" tabindex="0" aria-pressed="false" aria-label="Era: ${esc(ERAS[k].name)}"`;

  out.push("<defs>");
  for (const [k, [a, b, d]] of Object.entries(COLORS)) out.push(`<radialGradient id="g-${k}" cx=".34" cy=".28" r=".8"><stop offset="0" stop-color="${a}"/><stop offset=".42" stop-color="${b}"/><stop offset="1" stop-color="${d}"/></radialGradient>`);
  out.push(`<linearGradient id="rib" x1="0" x2="1"><stop offset="0" stop-color="#161617"/><stop offset=".2" stop-color="#48484a"/><stop offset=".5" stop-color="#2c2c2e"/><stop offset=".8" stop-color="#48484a"/><stop offset="1" stop-color="#161617"/></linearGradient>
    <linearGradient id="cap" x1="0" x2="1"><stop offset="0" stop-color="#8d6420"/><stop offset=".4" stop-color="#ffe6a0"/><stop offset="1" stop-color="#7a5317"/></linearGradient>
    <radialGradient id="halo"><stop offset="0" stop-color="#fff0b8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc95e" stop-opacity=".45"/><stop offset="1" stop-color="#ffb740" stop-opacity="0"/></radialGradient>`);
  out.push('<linearGradient id="rib-age" x1="0" x2="1"><stop offset="0" stop-color="#8f000e"/><stop offset=".2" stop-color="#e3001b"/><stop offset=".55" stop-color="#d70015"/><stop offset="1" stop-color="#d95a00"/></linearGradient>');
  const LIGHT = { warm: "#ffd277", cyan: "#7fe9f5", red: "#ff7a6b" };
  for (const [k, v] of Object.entries(LIGHT)) out.push(`<radialGradient id="l-${k}"><stop offset="0" stop-color="#fff"/><stop offset=".22" stop-color="${v}"/><stop offset=".4" stop-color="${v}" stop-opacity=".35"/><stop offset="1" stop-color="${v}" stop-opacity="0"/></radialGradient>`);
  out.push("</defs>");

  // fairy lights: a garland per tier plus some scattered ones
  const light = (x, y, k, s) => `<circle class="light" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${s}" fill="url(#l-${k})" style="animation-delay:-${(R() * 5).toFixed(2)}s"/>`;
  const kinds = ["warm", "warm", "warm", "cyan", "warm", "red"];
  const deco = [];
  L.ribbons.forEach((y, i) => {
    const w = L.hw[i] + L.over * 0.5, n = Math.round(w / 21);
    for (let k = 0; k <= n; k++) { const u = (k / n) * 2 - 1; deco.push(light(cx + u * w, L.ribbonY(i, u) + 44 + Math.abs(Math.sin(u * 9)) * 26, kinds[k % 6], 8 + R() * 4)); }
    if (L.narrow) for (let k = 0; k < 7; k++) deco.push(light(cx + (R() * 2 - 1) * w, y + 150 + R() * 90, kinds[k % 6], 9));
  });
  const crownTop = L.narrow ? 150 : 185, crownBot = L.ribbons[0] - 25;
  for (let k = 0; k < 26; k++) { const t = k / 25, y = crownTop + (crownBot - crownTop) * t, w = L.hw[0] * 0.62 * t + 8; deco.push(light(cx + Math.sin(k * 1.35) * w, y, kinds[k % 6], 8 + R() * 4)); }
  out.push(`<g aria-hidden="true" pointer-events="none">${deco.join("")}</g>`);

  // ribbons
  L.ribbons.forEach((y, i) => {
    const w = L.hw[i] * (L.narrow ? 1 : 0.93), h = L.narrow ? 32 : 36, s = L.sag * 2, l = cx - w, q = cx + w;
    out.push(`<g ${eraAttrs(i)}><path d="M${l} ${y} Q${cx} ${y + s} ${q} ${y} l7 ${h} Q${cx} ${y + s + h + 4} ${l - 7} ${y + h}Z" transform="translate(0 7)" fill="#000" opacity=".45"/>
      <path d="M${l} ${y} Q${cx} ${y + s} ${q} ${y} l7 ${h} Q${cx} ${y + s + h + 4} ${l - 7} ${y + h}Z" fill="url(#${ERAS[i].age ? "rib-age" : "rib"})" class="band"/>
      <path id="rp${i}" d="M${l} ${y + h * 0.69} Q${cx} ${y + s + h * 0.69} ${q} ${y + h * 0.69}" fill="none"/>
      <text class="rib-t" font-size="${L.narrow ? 18 : 23}"><textPath href="#rp${i}" startOffset="50%" text-anchor="middle">${esc((L.narrow && ERAS[i].short) || ERAS[i].name)}</textPath></text></g>`);
  });

  // ornaments
  L.ribbons.forEach((_, tier) => {
    MILESTONES.filter((m) => m.tier === tier).forEach((m, k) => {
      const col = k % L.perRow, row = Math.floor(k / L.perRow), u = (col / (L.perRow - 1)) * 2 - 1;
      const x = cx + u * (L.narrow ? 148 : L.hw[tier] * 0.97), y = L.ribbonY(tier, u) + (L.narrow ? 74 : 78) + row * L.rowH;
      const s = m.glyph ? 0 : r * 1.12, [vb, paths] = m.icon ? ICONS[m.icon] : [16, ""];
      const art = m.glyph
        ? `<text x="${x}" y="${y}" dy=".35em" text-anchor="middle" fill="#fff" font-weight="800" ${m.serif ? 'style="font-family:Georgia,serif"' : ""} font-size="${{ 1: 38, 2: 29, 3: 20, 4: 18, 5: 14.5 }[m.glyph.length]}">${m.glyph}</text>`
        : `<g fill="#fff" transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / vb})">${paths}</g>`;
      out.push(`<g ${attrs(m, "orn")}><circle cx="${x}" cy="${y + 12}" r="${r + 16}" fill="transparent"/>
        <g class="swing" style="transform-origin:${x}px ${y - r - 14}px;animation-delay:-${(R() * 5).toFixed(2)}s">
        <circle class="ring" cx="${x}" cy="${y}" r="${r * 1.75}" fill="url(#halo)"/>
        <path d="M${x} ${y - r - 6}v-8" stroke="#ffe6a0" stroke-width="1.5"/><circle cx="${x}" cy="${y - r - 9}" r="4" fill="none" stroke="#e8c46c" stroke-width="2"/>
        <rect x="${x - 7}" y="${y - r - 6}" width="14" height="9" rx="2" fill="url(#cap)"/>
        <circle cx="${x}" cy="${y}" r="${r}" fill="url(#g-${m.color})" stroke="rgba(255,255,255,.28)"/>${art}
        <ellipse cx="${x - r * 0.38}" cy="${y - r * 0.6}" rx="${r * 0.32}" ry="${r * 0.15}" fill="#fff" opacity=".5" transform="rotate(-32 ${x - r * 0.38} ${y - r * 0.6})"/>
        <circle class="ring" cx="${x}" cy="${y}" r="${r + 3}" fill="none" stroke="#ff9f0a" stroke-width="3.5"/></g>
        <text class="lbl" font-size="${m.label.length > 2 ? L.font - 2 : L.font}">${m.label.map((t, j) => `<tspan x="${x}" y="${y + r + L.font + j * L.font * (m.label.length > 2 ? 0.92 : 1.05)}">${esc(t)}</tspan>`).join("")}</text></g>`);
    });
  });

  // star and AI era
  const sr = L.starR, pts = starPath(cx, L.star, sr, sr * 0.44);
  const facets = pts.map((p, i) => `<polygon points="${p} ${pts[(i + 1) % 10]} ${cx},${L.star}" fill="${i % 2 ? "#e9a93a" : "#ffe49a"}"/>`).join("");
  out.push(`<g class="star" data-era-click="ai"><circle class="halo" cx="${cx}" cy="${L.star}" r="${sr * 1.9}" fill="url(#halo)"/>${facets}<polygon points="${pts.join(" ")}" fill="none" stroke="#fff3c4" stroke-width="3" stroke-linejoin="round"/></g>`);
  const ai = MILESTONES.filter((m) => m.tier === "ai");
  if (L.narrow) {
    out.push(`<g ${eraAttrs("ai")}><rect class="band" x="${cx - 150}" y="146" width="300" height="36" rx="18" fill="url(#rib-age)"/><text class="rib-t" text-anchor="middle" x="${cx}" y="170" font-size="18">${esc(ERAS.ai.name)}</text></g>`);
    ai.forEach((m, i) => { const w = [196, 160, 268, 220][i], y = 190 + i * 41;
      out.push(`<g ${attrs(m, "pill")}><rect x="${cx - w / 2}" y="${y}" width="${w}" height="36" rx="18"/><text class="lbl" x="${cx}" y="${y + 24}" font-size="16.5">${esc(m.label[0])}</text></g>`); });
  } else {
    out.push(`<g ${eraAttrs("ai")}><rect class="band" x="${cx + 108}" y="26" width="336" height="38" rx="19" fill="url(#rib-age)"/><text class="rib-t" x="${cx + 126}" y="52.5" font-size="22">${esc(ERAS.ai.name)}</text></g>`);
    ai.forEach((m, i) => { const y = 72 + i * 33;
      out.push(`<g ${attrs(m, "ai")}><rect x="${cx + 108}" y="${y}" width="${[212, 160, 300, 236][i]}" height="32" rx="16" fill="transparent" stroke="transparent" stroke-width="1.5"/><circle cx="${cx + 122}" cy="${y + 16}" r="3.5"/><text x="${cx + 134}" y="${y + 22.5}" font-size="18.5">${esc(m.label[0])}</text></g>`); });
  }

  // roots
  const pw = L.narrow ? 330 : 420;
  out.push(`<g ${eraAttrs("roots")}><rect class="band" x="${cx - pw / 2}" y="${L.plaque - 19}" width="${pw}" height="38" rx="19" fill="url(#rib)"/><text class="rib-t" text-anchor="middle" x="${cx}" y="${L.plaque + 7}" font-size="${L.narrow ? 18 : 23}">${esc(ERAS.roots.name)}</text></g>`);
  MILESTONES.filter((m) => m.tier === "roots").forEach((m, i) => {
    const w = L.narrow ? 136 : 146, x = cx + (i - 1) * (L.narrow ? 150 : 172);
    out.push(`<g ${attrs(m, "pill")}><rect x="${x - w / 2}" y="${L.roots - 19}" width="${w}" height="38" rx="19"/><text class="lbl" x="${x}" y="${L.roots + 6}" font-size="${L.font}">${esc(m.label[0])}</text></g>`);
  });

  svg.setAttribute("viewBox", `0 0 ${L.W} ${L.H}`);
  svg.innerHTML = out.join("");
}
