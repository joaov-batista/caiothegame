/* CORE — utilidades, input (teclado/toque/gamepad), áudio procedural */
(() => {
  "use strict";
  const G = window.G = {};
  G.W = 960; G.H = 540; G.FLOOR = 452; G.DT = 1 / 60;

  G.rnd = (a, b) => a + Math.random() * (b - a);
  G.ri = (a, b) => Math.floor(G.rnd(a, b + 1));
  G.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.sign = v => (v < 0 ? -1 : 1);
  G.pick = a => a[Math.floor(Math.random() * a.length)];
  G.eo = t => 1 - Math.pow(1 - G.clamp(t, 0, 1), 3);          // ease-out
  G.ei = t => Math.pow(G.clamp(t, 0, 1), 3);                   // ease-in
  G.eio = t => { t = G.clamp(t, 0, 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  G.overlap = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];

  /* ---------------- INPUT ---------------- */
  /* esquemas de controle: "classic" (A/D · W · J K L) ou "mouse" (WASD · SHIFT · Q · mouse) */
  const SCHEMES = {
    classic: {
      left: ["ArrowLeft", "KeyA"], right: ["ArrowRight", "KeyD"],
      jump: ["ArrowUp", "KeyW", "Space"], down: ["ArrowDown", "KeyS"],
      attack: ["KeyJ", "KeyX", "KeyZ"], dash: ["KeyK", "KeyC", "ShiftLeft", "ShiftRight"],
      special: ["KeyL", "KeyV"], pause: ["Escape", "KeyP"], skip: ["Enter", "NumpadEnter"]
    },
    mouse: {
      left: ["KeyA", "ArrowLeft"], right: ["KeyD", "ArrowRight"],
      jump: ["KeyW", "Space", "ArrowUp"], down: ["KeyS", "ArrowDown"],
      attack: ["KeyF"], dash: ["ShiftLeft", "ShiftRight"],
      special: ["KeyQ", "KeyE"], pause: ["Escape", "KeyP"], skip: ["Enter", "NumpadEnter"]
    }
  };
  /** rótulos mostrados no tutorial/ajuda, por esquema */
  G.KEYS = {
    classic: { move: "A / D", jump: "W", atk: "J", dash: "K", sp: "L", down: "S" },
    mouse: { move: "A / D", jump: "W / ESPAÇO", atk: "CLIQUE", dash: "SHIFT", sp: "Q", down: "S" },
    pad: { move: "ANALÓGICO", jump: "✕ / A", atk: "□ / X", dash: "○ / B", sp: "△ / Y", down: "↓" }
  };
  let codeToAct = {};
  G.scheme = "classic";
  G.setScheme = function (name) {
    G.scheme = SCHEMES[name] ? name : "classic";
    codeToAct = {}; const B = SCHEMES[G.scheme];
    for (const a in B) for (const c of B[a]) codeToAct[c] = a;
    if (G.input) G.input.clear();
  };
  /** rótulo do comando atual (controle tem prioridade se estiver conectado) */
  G.key = k => (G.padOn ? G.KEYS.pad : G.KEYS[G.scheme])[k];
  const held = {}, pressedAt = {}, srcs = {};
  let frame = 0;
  function setAct(a, src, v) {
    srcs[a] = srcs[a] || {};
    const was = !!held[a];
    srcs[a][src] = v;
    held[a] = Object.values(srcs[a]).some(Boolean);
    if (held[a] && !was) pressedAt[a] = frame;
  }
  G.input = {
    held: a => !!held[a],
    /** true se foi apertado nos últimos n frames (buffer) */
    pressed(a, buf = 6) { return pressedAt[a] !== undefined && frame - pressedAt[a] <= buf; },
    consume(a) { pressedAt[a] = -999; },
    tick() { frame++; pollPad(); },
    set: setAct,
    clear() { for (const a in held) { held[a] = false; srcs[a] = {}; } },
    axis() { return (held.right ? 1 : 0) - (held.left ? 1 : 0); }
  };
  window.addEventListener("keydown", e => {
    const a = codeToAct[e.code];
    if (!a) return;
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (!e.repeat) setAct(a, "k" + e.code, true);
    if (a === "pause" && !e.repeat && G.onPause) G.onPause();
  });
  window.addEventListener("keyup", e => { const a = codeToAct[e.code]; if (a) setAct(a, "k" + e.code, false); });
  window.addEventListener("blur", () => G.input.clear());
  G.setScheme("classic");
  // mouse (esquema WASD + mouse): esquerdo = atacar, direito = esquivar
  window.addEventListener("mousedown", e => {
    if (G.scheme !== "mouse" || !e.target || e.target.tagName !== "CANVAS") return;
    if (e.button === 0) setAct("attack", "m0", true); else if (e.button === 2) setAct("dash", "m2", true); else if (e.button === 1) setAct("special", "m1", true);
    e.preventDefault();
  });
  window.addEventListener("mouseup", e => { if (e.button === 0) setAct("attack", "m0", false); else if (e.button === 2) setAct("dash", "m2", false); else if (e.button === 1) setAct("special", "m1", false); });
  window.addEventListener("contextmenu", e => { if (G.scheme === "mouse" && e.target && e.target.tagName === "CANVAS") e.preventDefault(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) G.input.clear(); });

  // toque
  function bindTouch() {
    document.querySelectorAll("[data-act]").forEach(el => {
      const act = el.dataset.act;
      const on = e => { e.preventDefault(); el.classList.add("down"); setAct(act, "t" + (e.pointerId ?? 0), true); if (G.audio.ctx == null) G.audio.init(); };
      const off = e => { e.preventDefault(); el.classList.remove("down"); setAct(act, "t" + (e.pointerId ?? 0), false); };
      el.addEventListener("pointerdown", on);
      el.addEventListener("pointerup", off);
      el.addEventListener("pointercancel", off);
      el.addEventListener("pointerleave", off);
      el.addEventListener("contextmenu", e => e.preventDefault());
    });
  }
  G.bindTouch = bindTouch;

  // joystick virtual (metade esquerda da tela): aparece onde o dedo encosta
  function bindJoystick(zone, base, knob) {
    let id = null, ox = 0, oy = 0;
    const R = 56;
    const rest = () => { base.classList.remove("on"); base.style.left = ""; base.style.top = ""; knob.style.transform = ""; };
    const apply = (nx, ny) => {
      setAct("left", "joy", nx < -.32); setAct("right", "joy", nx > .32);
      setAct("down", "joy", ny > .58 && Math.abs(nx) < .8);
      setAct("jump", "joy", ny < -.62);
    };
    const move = e => {
      let dx = e.clientX - ox, dy = e.clientY - oy;
      const d = Math.hypot(dx, dy);
      if (d > R) { // a base segue o dedo se ele passar do limite
        const k = (d - R) / d; ox += dx * k; oy += dy * k; base.style.left = ox + "px"; base.style.top = oy + "px";
        dx = e.clientX - ox; dy = e.clientY - oy;
      }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
      apply(dx / R, dy / R);
    };
    zone.addEventListener("pointerdown", e => {
      e.preventDefault(); if (id !== null) return;
      id = e.pointerId; try { zone.setPointerCapture(id); } catch (_) { }
      ox = e.clientX; oy = e.clientY; base.style.left = ox + "px"; base.style.top = oy + "px"; base.classList.add("on");
      move(e); if (G.audio.ctx == null) G.audio.init();
    });
    zone.addEventListener("pointermove", e => { if (e.pointerId === id) { e.preventDefault(); move(e); } });
    const up = e => { if (e.pointerId !== id) return; id = null; apply(0, 0); rest(); };
    zone.addEventListener("pointerup", up); zone.addEventListener("pointercancel", up); zone.addEventListener("lostpointercapture", up);
    zone.addEventListener("contextmenu", e => e.preventDefault());
  }
  G.bindJoystick = bindJoystick;

  // gamepad
  let padPrev = {};
  function pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const p = pads && [...pads].find(x => x && x.connected);
    if (!p) { G.padOn = false; return; }
    if (!G.padOn) { G.padOn = true; G.padName = /054c|dualshock|dualsense|wireless controller|playstation/i.test(p.id) ? "DUALSHOCK" : "CONTROLE"; G.onPad && G.onPad(G.padName); }
    const b = i => p.buttons[i] && p.buttons[i].pressed;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    const m = {
      left: ax < -.4 || b(14), right: ax > .4 || b(15), down: ay > .6 || b(13),
      jump: b(0) || b(12) || ay < -.7, attack: b(2) || b(5), dash: b(1) || b(7) || b(4), special: b(3) || b(6), skip: b(8)
    };
    for (const a in m) if (m[a] !== !!padPrev[a]) setAct(a, "pad", m[a]);
    padPrev = m;
    if (b(9) && !padPrev.start) { padPrev.start = true; G.onPause && G.onPause(); } else if (!b(9)) padPrev.start = false;
  }

  /* ---------------- ÁUDIO ---------------- */
  const A = G.audio = { ctx: null, on: true, master: null, musicOn: true, theme: null };
  A.init = function () {
    if (A.ctx) { if (A.ctx.state === "suspended") A.ctx.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    A.ctx = new C();
    A.master = A.ctx.createGain(); A.master.gain.value = .55;
    const comp = A.ctx.createDynamicsCompressor();
    A.master.connect(comp); comp.connect(A.ctx.destination);
    A.musicBus = A.ctx.createGain(); A.musicBus.gain.value = .5; A.musicBus.connect(A.master);
    const len = A.ctx.sampleRate * 1;
    A.noiseBuf = A.ctx.createBuffer(1, len, A.ctx.sampleRate);
    const d = A.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    if (A.theme) A.music(A.theme.name, A.theme);
  };
  function tone(type, f0, f1, dur, vol = .2, when = 0, bus) {
    if (!A.ctx || !A.on) return;
    const t = A.ctx.currentTime + when;
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + .008);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(bus || A.master);
    o.start(t); o.stop(t + dur + .02);
  }
  function noise(dur, vol = .2, f = 2000, q = 1, type = "bandpass", when = 0, f1, bus) {
    if (!A.ctx || !A.on) return;
    const t = A.ctx.currentTime + when;
    const s = A.ctx.createBufferSource(); s.buffer = A.noiseBuf;
    const fl = A.ctx.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t);
    if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
    fl.Q.value = q;
    const g = A.ctx.createGain();
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(bus || A.master);
    s.start(t, Math.random() * .5); s.stop(t + dur + .02);
  }
  const SFX = {
    slash: () => { noise(.12, .22, 1200, .8, "bandpass", 0, 5200); tone("triangle", 300, 700, .08, .06); },
    slash2: () => { noise(.12, .22, 5200, .8, "bandpass", 0, 1400); tone("triangle", 700, 320, .08, .06); },
    heavy: () => { noise(.22, .3, 800, .7, "bandpass", 0, 4000); tone("sawtooth", 140, 380, .18, .08); },
    hit: () => { noise(.09, .35, 3000, 1, "highpass"); tone("square", 220, 70, .1, .16); },
    hitH: () => { noise(.2, .45, 1500, 1, "lowpass", 0, 200); tone("sawtooth", 160, 40, .26, .22); tone("square", 520, 90, .1, .1); },
    jump: () => tone("sine", 260, 560, .13, .12),
    jump2: () => tone("sine", 420, 820, .12, .12),
    land: () => noise(.07, .15, 300, 1, "lowpass"),
    dash: () => { noise(.2, .2, 600, 1, "bandpass", 0, 3200); },
    pogo: () => { tone("sine", 380, 980, .14, .2); tone("triangle", 760, 1500, .1, .1, .03); },
    dive: () => { tone("sawtooth", 600, 120, .25, .1); noise(.25, .15, 4000, 1, "highpass"); },
    hurt: () => { tone("sawtooth", 260, 60, .3, .26); noise(.2, .3, 700, 1, "lowpass"); },
    deflect: () => { tone("triangle", 1200, 1800, .07, .12); noise(.05, .2, 6000, 1, "highpass"); },
    special: () => { tone("sawtooth", 200, 900, .35, .14); noise(.4, .3, 500, 1, "bandpass", 0, 6000); },
    ult: () => { for (let i = 0; i < 6; i++) tone("sawtooth", 120 * (1 + i * .5), 900 + i * 200, .6, .1, i * .03); noise(.8, .4, 400, .6, "bandpass", 0, 8000); },
    boom: () => { noise(.5, .6, 400, 1, "lowpass", 0, 60); tone("sine", 90, 30, .5, .5); },
    warn: () => { tone("square", 880, 880, .06, .07); tone("square", 880, 880, .06, .07, .1); },
    shot: () => tone("square", 520, 180, .11, .08),
    zap: () => { noise(.3, .25, 3000, 3, "bandpass", 0, 9000); tone("sawtooth", 1200, 200, .25, .08); },
    pickup: () => { tone("sine", 660, 990, .12, .15); tone("sine", 990, 1320, .15, .15, .09); },
    ui: () => tone("triangle", 520, 700, .06, .1),
    ok: () => { tone("triangle", 520, 780, .08, .14); tone("triangle", 780, 1040, .1, .14, .07); },
    roar: () => { tone("sawtooth", 90, 50, .7, .3); noise(.7, .3, 300, 1, "lowpass", 0, 100); },
    phase: () => { tone("sawtooth", 100, 40, 1, .3); noise(1, .35, 200, 1, "lowpass"); for (let i = 0; i < 4; i++) tone("square", 300 + i * 120, 300 + i * 120, .08, .08, .25 + i * .1); },
    ko: () => { noise(.9, .5, 300, 1, "lowpass", 0, 40); tone("sawtooth", 400, 40, 1.2, .25); },
    win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone("triangle", f, f, .35, .18, i * .1)); },
    lose: () => { [392, 330, 262, 196].forEach((f, i) => tone("triangle", f, f * .97, .4, .2, i * .18)); },
    stagger: () => { tone("square", 700, 200, .2, .15); noise(.2, .3, 2000, 1, "highpass"); },
    tick: () => tone("square", 1100, 1100, .03, .05),
    parry: () => { tone("triangle", 1800, 2400, .12, .2); tone("square", 900, 1200, .08, .1); noise(.15, .35, 7000, 2, "highpass"); tone("sine", 2400, 2400, .5, .08, .05); },
    grab: () => { tone("square", 180, 90, .2, .2); noise(.15, .35, 900, 1, "lowpass"); },
    throw: () => { noise(.4, .35, 400, .8, "bandpass", 0, 3000); tone("sawtooth", 500, 90, .4, .14); },
    glitch: () => { for (let i = 0; i < 6; i++) tone("square", 200 + Math.random() * 1600, 100 + Math.random() * 900, .05, .07, i * .045); },
    sneezeIn: () => { noise(.5, .12, 1800, 2, "bandpass", 0, 3500); },
    sneeze: () => { noise(.45, .7, 2600, .6, "bandpass", 0, 500); tone("sawtooth", 700, 160, .25, .2); noise(.6, .3, 300, 1, "lowpass"); },
    claude: () => { [523, 784, 1047, 1568].forEach((f, i) => tone("sine", f, f, .4, .12, i * .07)); tone("triangle", 1568, 2093, .5, .06, .3); },
    token: () => tone("square", 900 + Math.random() * 600, 1400, .05, .05),
    kart: () => { tone("sawtooth", 70, 140, .5, .18); tone("square", 90, 190, .5, .07); noise(.5, .15, 600, 1, "bandpass", 0, 1400); },
    horn: () => { tone("square", 440, 440, .18, .12); tone("square", 554, 554, .18, .1); },
    ghost: () => { tone("sine", 300, 600, .5, .1); tone("sine", 600, 280, .7, .08, .3); },
    math: () => { tone("triangle", 880, 880, .06, .1); tone("triangle", 1320, 1320, .06, .1, .07); tone("triangle", 1760, 1760, .1, .1, .14); },
    wrong: () => { tone("square", 220, 200, .35, .16); tone("square", 233, 210, .35, .12); },
    right: () => { [660, 880, 1320].forEach((f, i) => tone("triangle", f, f, .16, .16, i * .07)); }
  };
  A.sfx = (n) => { try { SFX[n] && SFX[n](); } catch (_) { } };

  /* música procedural: baixo + arpejo + percussão */
  const SC = { minor: [0, 2, 3, 5, 7, 8, 10], phryg: [0, 1, 3, 5, 7, 8, 10], major: [0, 2, 4, 5, 7, 9, 11], harm: [0, 2, 3, 5, 7, 8, 11] };
  let mt = null, step = 0, nextT = 0, timer = 0;
  A.intensity = 0;
  A.music = function (name, th) {
    A.theme = Object.assign({ name }, th);
    if (!A.ctx) return;
    clearInterval(timer);
    step = 0; nextT = A.ctx.currentTime + .1; mt = A.theme;
    timer = setInterval(schedule, 40);
  };
  A.stop = function () { clearInterval(timer); timer = 0; A.theme = null; };
  function schedule() {
    if (!A.ctx || !mt || !A.on || !A.musicOn) { if (A.ctx) nextT = Math.max(nextT, A.ctx.currentTime); return; }
    const spb = 60 / (mt.bpm + A.intensity * 14) / 4; // 16avos
    while (nextT < A.ctx.currentTime + .25) {
      const s = step % 64, bar = Math.floor(s / 16), pos = s % 16;
      const prog = mt.prog || [0, 0, 3, 4];
      const root = mt.root * Math.pow(2, SC[mt.scale][prog[bar] % 7] / 12);
      const when = nextT - A.ctx.currentTime;
      const bus = A.musicBus;
      if (mt.bass !== false && (pos % 4 === 0 || (pos % 8 === 6 && A.intensity > 0)))
        tone(mt.bassWave || "sawtooth", root / 2, root / 2 * .98, spb * 3.4, .16, when, bus);
      if (mt.arp) {
        const pat = mt.arp[pos % mt.arp.length];
        if (pat >= 0) {
          const n = SC[mt.scale][(prog[bar] + pat) % 7] + 12 * Math.floor((prog[bar] + pat) / 7);
          tone(mt.lead || "square", root * Math.pow(2, n / 12), root * Math.pow(2, n / 12), spb * 1.6, .07, when, bus);
        }
      }
      if (mt.mel) {
        const m = mt.mel[s % mt.mel.length];
        if (m >= 0) {
          const n = SC[mt.scale][m % 7] + 12 * Math.floor(m / 7);
          tone("triangle", root * 2 * Math.pow(2, n / 12), root * 2 * Math.pow(2, n / 12), spb * 3, .1, when, bus);
        }
      }
      if (mt.drums !== false) {
        if (pos % 8 === 0) { tone("sine", 140, 40, .16, .35, when, bus); }
        if (pos % 8 === 4 && A.intensity >= 0) noise(.1, .22, 1800, 1, "bandpass", when, undefined, bus);
        if (pos % 2 === 0 && A.intensity > 0) noise(.03, .07, 8000, 1, "highpass", when, undefined, bus);
      }
      nextT += spb; step++;
    }
  }
  A.toggle = function () {
    A.on = !A.on;
    try { localStorage.setItem("uc_snd", A.on ? "1" : "0"); } catch (_) { }
    return A.on;
  };
  try { A.on = localStorage.getItem("uc_snd") !== "0"; } catch (_) { }
})();
