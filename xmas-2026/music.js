/* Quiet background music: "Silent Night" (Franz Xaver Gruber, 1818, public domain),
   played live by a small synthesised music box. No audio file needed. */
const Music = (() => {
  const EIGHTH = 0.43, BAR = 6 * EIGHTH;
  const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (n) => N[n[0]] + 12 * (+n[1] + 1), hz = (m) => 440 * 2 ** ((m - 69) / 12);
  // one string per bar in 6/8: note and length in eighths
  const A = "G4 1.5 A4 .5 G4 1 E4 3", B = "A4 2 A4 1 C5 1.5 B4 .5 A4 1";
  const TUNE = [A, A, "D5 2 D5 1 B4 3", "C5 2 C5 1 G4 3", B, A, B, A, "D5 2 D5 1 F5 1.5 D5 .5 B4 1", "C5 3 E5 3", "C5 1 G4 1 E4 1 G4 1.5 F4 .5 D4 1", "C4 6", "", ""];
  const C = "C3 G3 E4", F = "F3 A3 C4", G = "G2 D3 B3", CHORDS = [C, C, G, C, F, C, F, C, G, C, C, C, C, ""];

  function build(ctx) {
    const out = ctx.createGain(), dry = ctx.createGain(), wet = ctx.createGain(), room = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.6), ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    room.buffer = ir; dry.gain.value = 0.75; wet.gain.value = 0.35;
    const soft = ctx.createBiquadFilter(); soft.type = "lowpass"; soft.frequency.value = 3200;
    soft.connect(dry); soft.connect(room); room.connect(wet); dry.connect(out); wet.connect(out);
    const tone = (type, f, t, peak, attack, end) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type; o.frequency.value = f; o.connect(g); g.connect(soft);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + end);
      o.start(t); o.stop(t + end + 0.05);
    };
    const bell = (m, t, v) => { const f = hz(m); tone("sine", f, t, 0.3 * v, 0.008, 2.4); tone("sine", f * 2, t, 0.09 * v, 0.006, 1.3); tone("sine", f * 4.02, t, 0.025 * v, 0.004, 0.5); };
    // verse 0: melody alone, 1: with plucked chords, 2: an octave higher with chords
    const bar = (i, verse, t) => {
      const p = (TUNE[i] || "").split(" ").filter(Boolean);
      for (let k = 0, at = t; k < p.length; k += 2) { bell(midi(p[k]) + (verse === 2 ? 12 : 0), at, verse === 2 ? 0.7 : 1); at += p[k + 1] * EIGHTH; }
      const c = CHORDS[i].split(" ").filter(Boolean).map(midi);
      c.forEach((m, k) => tone("sine", hz(m), t, 0.07, 0.7, BAR + 0.6));
      if (verse) [0, 1, 2, 1, 2, 1].forEach((k, j) => { if (c[k]) bell(c[k] + 12, t + j * EIGHTH, 0.16); });
    };
    return { out, bar };
  }

  let ctx = null, box = null, timer = 0, pos = 0, next = 0, level = 0.2, quiet = false, on = false;
  const apply = (s) => { if (box) box.out.gain.setTargetAtTime(on ? level * (quiet ? 0.35 : 1) : 0, ctx.currentTime, s); };
  function schedule() {
    while (next < ctx.currentTime + 1.5) { box.bar(pos % TUNE.length, Math.floor(pos / TUNE.length) % 3, next); pos++; next += BAR; }
    timer = setTimeout(schedule, 500);
  }
  return {
    supported: !!(window.AudioContext || window.webkitAudioContext),
    build, BAR, bars: TUNE.length,
    get on() { return on; },
    start() { // must be called from a click or key press
      if (on || !this.supported) return;
      on = true; clearTimeout(timer);
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); box = build(ctx); box.out.gain.value = 0; box.out.connect(ctx.destination); }
      ctx.resume(); pos = 0; next = ctx.currentTime + 0.15; apply(1.2); schedule();
    },
    stop() { on = false; clearTimeout(timer); apply(0.25); if (ctx) setTimeout(() => { if (!on) ctx.suspend(); }, 1200); },
    volume(v) { level = v; apply(0.3); },
    duck(q) { quiet = q; apply(0.4); }, // softer while the audio guide speaks
    hidden(h) { if (ctx && on) { if (h) { clearTimeout(timer); ctx.suspend(); } else { ctx.resume(); clearTimeout(timer); schedule(); } } },
  };
})();
