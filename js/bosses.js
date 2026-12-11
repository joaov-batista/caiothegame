/* BOSSES — 15 chefes. Cada um com visual, arena, padrões de ataque e mecânica únicos. */
(() => {
  "use strict";
  const { W, FLOOR, DT, P, fx, audio: A, wave, proj, haz, rnd, ri, pick, clamp, sign } = G;
  const TAU = Math.PI * 2;
  const ox = b => b.x + b.face * 52 * b.def.s;
  const oy = b => FLOOR - b.h - 92 * b.def.s;
  const aimV = (x, y, sp, spread = 0) => { const a = Math.atan2(P.y - 62 - y, P.x - x) + spread; return [Math.cos(a) * sp, Math.sin(a) * sp]; };
  const tell = (b, col) => { A.sfx("warn"); fx.text(b.x, FLOOR - b.h - b.bh - 16, "!", col || "#ff5a5a", 40, .6); b.lit = .9; };
  const melee = (b, o, w, h, live, dmg = 14, oyy) => { const z = haz({ follow: b, ox: o, w, h, warn: 0, live, dmg, fx: "none", silent: true, cx: b.x, by: FLOOR - b.h + (oyy ?? 0) }); return z; };
  const endHaz = z => { z.t = 99; };
  function* rest(b, t = .7) {
    b.setPose("idle"); let e = 0; t /= b.rage;
    while (e < t) {
      e += DT; b.faceP();
      if (b.def.fly) { b.h += ((b.def.hover || 110) + Math.sin(b.t * 2.4) * 14 - b.h) * Math.min(1, DT * 4); }
      const want = P.x + (b.x > P.x ? 1 : -1) * (b.def.pref || 250), d = want - b.x;
      if (Math.abs(d) > 14) { b.x += sign(d) * Math.min(Math.abs(d), (b.def.speed || 150) * b.rage * DT); b.moving = b.def.fly ? 0 : 1; } else b.moving = 0;
      yield 0;
    }
    b.moving = 0;
  }
  function* vanish(b, x, t1 = .22) {
    b.untouchable = true; b.setPose("cast");
    for (let i = 0; i < 12; i++) { b.alpha = 1 - (i + 1) / 12; if (i % 3 === 0) fx.bits(b.x, FLOOR - b.h - 80, [b.def.color, "#fff"], 3, .8, "star"); yield t1 / 12; }
    b.x = clamp(x, 70, W - 70); b.faceP();
    fx.ring(b.x, FLOOR - 90, 90, b.def.color2 || "#fff", .3, 5);
    for (let i = 0; i < 12; i++) { b.alpha = (i + 1) / 12; yield t1 / 12; }
    b.alpha = 1; b.untouchable = false;
  }
  const quake = (b, mag = 10) => { fx.shake(mag); fx.dust(b.x, FLOOR, 12, "#d8cfb8", 1.4); fx.ring(b.x, FLOOR, 120, "#fff", .35, 6); A.sfx("boom"); };
  const splat = (x, col, n = 8) => { fx.bits(x, FLOOR - 6, [col, "#fff"], n, .8, "blob"); fx.dust(x, FLOOR, 3, col, .6); };
  const puddle = (x, color, w = 86, live = 5, dmg = 7, extra = {}) => haz(Object.assign({ cx: clamp(x, 40, W - 40), w, h: 14, warn: 0, live, dmg, fx: "puddle", color, silent: true }, extra));
  const holesLive = () => G.hazs.filter(h => h.hole).length;

  const B = G.BOSSES = [];

  /* ============ 1 · FISCAL DO PAPEL ============ */
  B.push({
    face: "face-12", name: "Inaiara", title: "A Fiscal do Ponto", color: "#9a4a3a", color2: "#ff6a4a", hp: 300, poise: 42, s: 1.25, prop: "stamp", pref: 230, speed: 160,
    style: { shape: "suit", coat: "#8a4a3a", trim: "#c93b3b", pants: "#3a2a2a", boot: "#1c1210", skin: "#d9a07c", leg: 32, torso: 42, head: 68, sw: 26, ww: 18 },
    phases: [.66, .33], intro: "BATEU O PONTO? NÃO BATEU!", phaseSay: ["FALTA INJUSTIFICADA!", "HORA EXTRA NÃO AUTORIZADA!"], recover: "MEU RELÓGIO QUEBROU!",
    *brain(b) {
      const carimbo = function* () {
        b.faceP(); b.setPose("windup"); tell(b); yield .55 / b.rage; b.setPose("slam"); yield .1;
        quake(b, 11); wave(b.x - 30, -1, 330 * b.rage); wave(b.x + 30, 1, 330 * b.rage, {});
        if (b.phase >= 1) { yield .5; quake(b, 9); wave(b.x - 30, -1, 430, { color: "#ff6a4a" }); wave(b.x + 30, 1, 430, { color: "#ff6a4a" }); }
        if (b.phase >= 2) { yield .45; quake(b, 9); wave(b.x - 30, -1, 280); wave(b.x + 30, 1, 280); }
        yield .4;
      };
      const deferido = function* () {
        b.faceP(); b.setPose("cast"); b.say("DEFERIDO!", 1); yield .35;
        const n = 2 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-40, 40), 70, W - 70); haz({ cx: x, w: 110, h: 340, warn: .75 / b.rage, live: .22, dmg: 16, color: "#ff4a4a", onLive: () => { fx.shake(9); fx.dust(x, FLOOR, 8); fx.text(x, FLOOR - 120, "DEFERIDO", "#ff6a6a", 22); A.sfx("boom"); } }); yield .55 / b.rage; }
        yield .7;
      };
      const papelada = function* () {
        b.faceP(); b.setPose("throw"); const n = 3 + b.phase * 2;
        for (let i = 0; i < n; i++) { A.sfx("shot"); proj({ kind: "paper", x: ox(b), y: oy(b), vx: b.face * rnd(180, 460), vy: -rnd(300, 480), g: 800, r: 14, dmg: 10, spin: 9, life: 4, onLand: o => { wave(o.x, -1, 200, { rect: { w: 30, h: 22 }, dmg: 8, color: "#f0e6c8" }); wave(o.x, 1, 200, { rect: { w: 30, h: 22 }, dmg: 8, color: "#f0e6c8" }); } }); yield .28 / b.rage; }
        yield .5;
      };
      const investida = function* () {
        b.faceP(); const dir = b.face; tell(b); b.setPose("windup"); yield .6 / b.rage; b.setPose("charge");
        const z = melee(b, 46, 110, 150, 2, 18); let d = 0; b.moving = 1; b.armor = false;
        while (d < 760 && b.x > 80 && b.x < W - 80) { const sp = 640 * b.rage * DT; b.x += dir * sp; d += sp; b.phaseW += DT * 22; if (Math.random() < .4) fx.dust(b.x - dir * 30, FLOOR, 1); yield 0; }
        endHaz(z); b.moving = 0; fx.dust(b.x, FLOOR, 10); b.setPose("idle"); yield .5;
      };
      const pick1 = G.choose(b, [[carimbo, 0, 2], [deferido, 0, 2], [papelada, 0, 1.4], [investida, 1, 1.6]]);
      yield* pick1(); yield* rest(b, .55);
    }
  });

  /* ============ 2 · RAINHA DO TRAÇO ============ */
  B.push({
    face: "face-06", name: "Andreia", title: "A Psicóloga do Nanquim", color: "#6a3a9a", color2: "#c07aff", hp: 330, poise: 42, s: 1.2, prop: "brush", pref: 270, speed: 170,
    style: { shape: "dress", coat: "#5a2f7a", trim: "#ffd34d", skin: "#c98a6a", boot: "#150f1c", leg: 30, torso: 42, head: 68, sw: 22, ww: 16, hem: 32, cape: "#2a1646" },
    phases: [.66, .33], intro: "COMO ISSO FAZ VOCÊ SE SENTIR?", phaseSay: ["VAMOS FALAR SOBRE ISSO!", "ISSO É PROJEÇÃO SUA!"], recover: "ISSO FOI CATÁRTICO!",
    *brain(b) {
      const beams = function* () {
        b.faceP(); b.setPose("point"); b.say("TRAÇO BAIXO!", 1); tell(b, "#c07aff"); yield .35;
        haz({ cx: W / 2, w: W, h: 44, by: FLOOR, fx: "beam", warn: .9 / b.rage, live: .3, dmg: 16, color: "#9a4aff" }); yield 1.05 / b.rage;
        haz({ cx: W / 2, w: W, h: 50, by: FLOOR - 112, fx: "beam", warn: .8 / b.rage, live: .3, dmg: 16, color: "#c07aff" }); b.say("E O ALTO!", 1);
        if (b.phase >= 1) { yield .9 / b.rage; haz({ cx: W / 2, w: W, h: 44, by: FLOOR, fx: "beam", warn: .7 / b.rage, live: .3, dmg: 16, color: "#9a4aff" }); }
        yield .9;
      };
      const pilares = function* () {
        b.faceP(); b.setPose("cast"); yield .3;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + (i % 2 ? 1 : -1) * rnd(0, 150), 60, W - 60); haz({ cx: x, w: 70, h: 520, fx: "pillar", warn: .85 / b.rage, live: .25, dmg: 15, color: "#b06aff", onLive: () => { fx.shake(5); splat(x, "#6a2aff", 8); } }); yield .5 / b.rage; }
        yield .8;
      };
      const rabisco = function* () {
        b.faceP(); b.setPose("throw"); tell(b, "#c07aff"); yield .35;
        const n = 5 + b.phase * 2;
        for (let i = 0; i < n; i++) { A.sfx("shot"); const [vx, vy] = [b.face * rnd(120, 520), -rnd(380, 600)]; proj({ kind: "ink", x: ox(b), y: oy(b), vx, vy, g: 900, r: 13, dmg: 10, color: "#2a1050", life: 4, onLand: o => { splat(o.x, "#2a1050", 8); puddle(o.x, "#2a1050", 80, 3.5, 7); } }); yield .12; }
        yield .9;
      };
      const pincelada = function* () {
        const side = Math.random() < .5 ? -1 : 1;
        yield* vanish(b, P.x + side * 150); b.faceP();
        const z0 = b.x; tell(b, "#c07aff"); b.setPose("windup"); haz({ cx: b.x + b.face * 80, w: 200, h: 150, warn: .5 / b.rage, live: .2, dmg: 16, color: "#b06aff", silent: true });
        yield .5 / b.rage; b.setPose("slam"); fx.slash(b.x + b.face * 20, FLOOR - 90, b.face, 120, -1.6, 1, "#b06aff", .3, 50); A.sfx("heavy"); yield .6;
        if (b.phase >= 1) { yield* vanish(b, P.x - side * 160); b.faceP(); tell(b, "#c07aff"); haz({ cx: b.x + b.face * 80, w: 200, h: 150, warn: .45, live: .2, dmg: 16, color: "#b06aff", silent: true }); yield .45; fx.slash(b.x + b.face * 20, FLOOR - 90, b.face, 120, -1.6, 1, "#b06aff", .3, 50); yield .5; }
      };
      const obra = function* () {
        b.setPose("cast"); b.armor = true; b.say("OBRA-PRIMA!", 1.4); tell(b); yield .7;
        const gap = clamp(P.x, 100, W - 100);
        for (let i = 0; i < 14; i++) { const x = 40 + i * 64; if (Math.abs(x - gap) < 90) continue; proj({ kind: "ink", x, y: -20, vx: 0, vy: 380, r: 16, dmg: 12, color: "#3a1070", life: 3, onLand: o => { splat(o.x, "#3a1070", 6); puddle(o.x, "#3a1070", 70, 2.5, 6); } }); }
        yield 1.2; b.armor = false; yield .4;
      };
      const p = G.choose(b, [[beams, 0, 2], [pilares, 0, 1.6], [rabisco, 0, 1.6], [pincelada, 0, 1.4], [obra, 2, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 3 · DONA DO CAPRICHO ============ */
  B.push({
    face: "face-05", name: "Neiva", title: "A Recrutadora Implacável", color: "#3a7a5a", color2: "#9affc8", hp: 360, poise: 44, s: 1.2, prop: "chalk", pref: 250, speed: 180,
    style: { shape: "suit", coat: "#2f6a4a", trim: "#f3f1e6", pants: "#1a3a2a", boot: "#150f1c", skin: "#d9a07c", leg: 32, torso: 42, head: 68, sw: 24, ww: 17, collar: "#f3f1e6" },
    phases: [.66, .33], intro: "ONDE VOCÊ SE VÊ EM CINCO ANOS?", phaseSay: ["ENTREVISTA ELIMINATÓRIA!", "DINÂMICA DE GRUPO!"], recover: "PERDI O CURRÍCULO!",
    *brain(b) {
      const circulos = function* () {
        b.faceP(); b.setPose("cast"); b.say("CÍRCULO DE GIZ!", 1); yield .3;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-30, 30), 80, W - 80); haz({ cx: x, w: 170, h: 170, fx: "circle", warn: .85 / b.rage, live: .25, dmg: 16, color: "#f3f1e6", onLive: () => { fx.shake(7); fx.bits(x, FLOOR - 30, ["#fff", "#f3f1e6", "#9affc8"], 12, 1, "star"); A.sfx("boom"); } }); yield .5 / b.rage; }
        yield .7;
      };
      const amarelinha = function* () {
        b.setPose("point"); b.say("AMARELINHA!", 1.2); tell(b); yield .4;
        const n = 7, safe = ri(1, n - 3), tw = 126;
        for (let i = 0; i < n; i++) {
          const x = 70 + i * tw;
          const tile = { cx: x, w: tw - 8, h: 80, fx: "slam", warn: (.9 + i * .16) / b.rage, live: .28, dmg: 15, color: "#fff2a0" };
          if (i === safe || i === safe + 1) { haz(Object.assign(tile, { dmg: 0, color: "#7affc0", silent: true })); } else haz(tile);
        }
        yield (.9 + n * .16) / b.rage + .6;
      };
      const bomba = function* () {
        const x0 = b.x; haz({ cx: x0, w: 190, h: 170, fx: "circle", warn: 1.0 / b.rage, live: .25, dmg: 17, color: "#ffe17d" }); b.say("PROVA SURPRESA!", 1);
        yield* vanish(b, rnd(1, 3) * 200 + (P.x < 480 ? 300 : -300)); b.faceP(); b.setPose("throw"); yield .2;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { A.sfx("shot"); const [vx, vy] = aimV(ox(b), oy(b), 380, (i - (n - 1) / 2) * .25); proj({ kind: "chalk", x: ox(b), y: oy(b), vx, vy, g: 380, r: 12, dmg: 10, spin: 10, bounce: 1, color: "#f3f1e6", life: 4 }); yield .1; }
        yield .9;
      };
      const chuva = function* () {
        b.setPose("cast"); tell(b); yield .4; b.say("SILÊNCIO NA SALA!", 1);
        for (let i = 0; i < 12; i++) { proj({ kind: "chalk", x: rnd(60, W - 60), y: -20, vx: 0, vy: 300, r: 12, dmg: 9, spin: 6, color: "#fff", life: 3 }); yield .13; }
        yield .6;
      };
      const p = G.choose(b, [[circulos, 0, 2], [amarelinha, 0, 2], [bomba, 0, 1.6], [chuva, 1, 1.4]]);
      yield* p(); yield* rest(b, .55);
    }
  });

  /* ============ 4 · CRÍTICA DA BORRACHA ============ */
  B.push({
    face: "face-07", name: "Debora", title: "A Impostora do Atestado", color: "#d07a90", color2: "#ffb0c0", hp: 380, poise: 46, s: 1.3, prop: "eraser", pref: 240, speed: 150,
    style: { shape: "suit", coat: "#e8eef4", trim: "#5ab0e8", pants: "#3a4a66", collar: "#fff", boot: "#1b1626", skin: "#c98a6a", leg: 32, torso: 44, head: 68, sw: 30, ww: 20 },
    phases: [.66, .33], intro: "ATESTADO? SÓ O MEU É VÁLIDO.", phaseSay: ["VOU TE AFASTAR!", "APTO? INAPTO!"], recover: "MEU CRM SUMIU!",
    *brain(b) {
      const addHole = (x, w = 100, warn = .8, live = 4.5) => { if (holesLive() >= 4) return; haz({ cx: clamp(x, 60, W - 60), w, h: 10, fx: "hole", hole: true, warn, live, dmg: 0, color: "#ff8aa8", silent: true }); };
      const rolagem = function* () {
        b.faceP(); const dir = b.face; tell(b); b.setPose("windup"); yield .6 / b.rage; b.setPose("charge");
        const z = melee(b, 48, 130, 120, 3, 18); let d = 0, nextH = 0; b.moving = 1;
        while (d < 820 && b.x > 80 && b.x < W - 80) { const sp = 600 * b.rage * DT; b.x += dir * sp; d += sp; b.phaseW += DT * 22; if (d > nextH) { nextH += 230; addHole(b.x - dir * 90, 100, .5, 4); } yield 0; }
        endHaz(z); b.moving = 0; b.setPose("idle"); yield .6;
      };
      const apagao = function* () {
        b.faceP(); b.setPose("cast"); b.say("APAGA TUDO!", 1); tell(b, "#ffb0c0"); yield .35;
        const xs = [P.x, P.x - 200, P.x + 200].map(x => clamp(x, 80, W - 80));
        xs.forEach((x, i) => addHole(x, 110, .9 + i * .1, 3.6));
        yield 1.6;
      };
      const quicante = function* () {
        b.faceP(); b.setPose("throw"); yield .3; A.sfx("shot");
        proj({ kind: "eraser", x: ox(b), y: oy(b), vx: b.face * 300, vy: -300, g: 1000, r: 24, dmg: 14, spin: 6, bounce: 3, color: "#f09aa8", life: 5 });
        if (b.phase >= 1) { yield .6; proj({ kind: "eraser", x: ox(b), y: oy(b), vx: b.face * 380, vy: -450, g: 1000, r: 24, dmg: 14, spin: 6, bounce: 3, color: "#8ab0e0", life: 5 }); }
        yield 1.2;
      };
      const migalhas = function* () {
        b.setPose("cast"); tell(b); yield .4; b.say("MIGALHAS!", 1);
        const n = 10 + b.phase * 4;
        for (let i = 0; i < n; i++) { proj({ kind: "crumb", x: rnd(40, W - 40), y: -20, vx: rnd(-40, 40), vy: 220, g: 260, r: 10, dmg: 8, spin: 8, color: i % 2 ? "#f09aa8" : "#8ab0e0", life: 4 }); yield .14; }
        yield .5;
      };
      const pulo = function* () {
        b.faceP(); const tx = clamp(P.x, 100, W - 100); yield* b.jump(tx, 190, .8);
        addHole(b.x, 130, .5, 4);
        for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * .6; proj({ kind: "crumb", x: b.x, y: FLOOR - 40, vx: Math.cos(a) * 280, vy: Math.sin(a) * 520, g: 900, r: 10, dmg: 9, spin: 8, color: "#f09aa8", life: 3 }); }
        yield .6;
      };
      const p = G.choose(b, [[rolagem, 0, 2], [apagao, 0, 2], [quicante, 0, 1.4], [migalhas, 0, 1.4], [pulo, 1, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 5 · CHEFA DO GLITTER (voadora) ============ */
  B.push({
    face: "face-02", name: "Geisa", title: "A Rainha da Pista", color: "#d03aa8", color2: "#ff9aee", hp: 400, poise: 46, s: 1.15, prop: "wand", fly: true, hover: 120, pref: 300, speed: 200,
    style: { shape: "dress", coat: "#e84bc4", trim: "#ffd6fb", skin: "#d49a7a", boot: "#8a2a7a", leg: 28, torso: 42, head: 68, sw: 22, ww: 15, hem: 30, cape: "#7a1a8a" },
    phases: [.66, .33], intro: "BORA DANÇAR, CAVALEIRO!", phaseSay: ["AGORA É FUNK!", "NINGUÉM PARA A FESTA!"], recover: "TROPECEI NO SALTO!",
    setup(b) { b.def.fly && (b.h = 700); },
    *brain(b) {
      const chuva = function* () {
        b.setPose("cast"); yield* b.go(clamp(P.x, 140, W - 140), 190, .5); b.say("CHUVA DE GLITTER!", 1.2); yield .3;
        const gap = clamp(P.x + rnd(-80, 80), 80, W - 80), n = 14, col = ["#ff6bd6", "#6be0ff", "#ffe36b"];
        for (let w = 0; w < 1 + (b.phase >= 1 ? 1 : 0); w++) { for (let i = 0; i < n; i++) { const x = 30 + i * 66; if (Math.abs(x - gap) < 80) continue; proj({ kind: "glitter", x, y: -30 - (i % 3) * 30, vx: 0, vy: 330, r: 11, dmg: 10, color: col[i % 3], spin: 4, life: 3 }); } yield .9; }
        yield .5;
      };
      const mergulho = function* () {
        const tx = clamp(P.x, 100, W - 100);
        yield* b.go(tx, 300, .5); tell(b, "#ff9aee"); b.setPose("windup"); b.say("MERGULHO ESTRELAR!", 1.2);
        const zx = clamp(P.x, 100, W - 100); haz({ cx: zx, w: 120, h: 340, warn: .85 / b.rage, live: .22, dmg: 18, color: "#ff9aee", onLive: () => { fx.shake(14); fx.bits(zx, FLOOR - 40, ["#ff6bd6", "#6be0ff", "#ffe36b"], 24, 1.4, "star"); } });
        yield* b.go(zx, 300, .35, G.eo); yield .5 / b.rage; b.setPose("slam");
        yield* b.go(zx, 0, .16, G.ei); quake(b, 14); wave(b.x - 30, -1, 360, { color: "#ff6bd6" }); wave(b.x + 30, 1, 360, { color: "#6be0ff" });
        yield .9; b.setPose("cast"); yield* b.go(b.x, 120, .5);
      };
      const holofote = function* () {
        b.setPose("point"); b.say("HOLOFOTE!", 1); yield .3;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-40, 40), 90, W - 90); haz({ cx: x, w: 180, h: 200, fx: "circle", warn: .8 / b.rage, live: .3, dmg: 15, color: ["#ff6bd6", "#6be0ff", "#ffe36b"][i % 3], onLive: () => { fx.ring(x, FLOOR - 20, 100, "#fff", .3, 6); A.sfx("zap"); } }); yield .5 / b.rage; }
        yield .6;
      };
      const orbes = function* () {
        b.setPose("cast"); yield* b.go(b.x, 170, .4); tell(b, "#ff9aee");
        const n = 6;
        for (let i = 0; i < n; i++) {
          proj({ kind: "star", r: 13, dmg: 11, color: ["#ff6bd6", "#6be0ff", "#ffe36b"][i % 3], spin: 6, life: 6,
            step(o) { if (o.t < 1.3 + i * .22) { const a = o.t * 4.5 + i * TAU / n; o.x = b.x + Math.cos(a) * 95; o.y = FLOOR - b.h - 100 + Math.sin(a) * 55; o.vx = o.vy = 0; } else if (!o.go) { o.go = 1; const v = aimV(o.x, o.y, 420); o.vx = v[0]; o.vy = v[1]; A.sfx("shot"); } } });
        }
        yield 1.3 + n * .22 + .5; b.setPose("idle");
      };
      const p = G.choose(b, [[chuva, 0, 1.8], [mergulho, 0, 2], [holofote, 0, 1.6], [orbes, 1, 1.8]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 6 · AUDITORA DO RABISCO ============ */
  B.push({
    face: "face-10", name: "João", title: "O Jovem Aprendiz do Código", color: "#2a6aa8", color2: "#7fd8ff", hp: 420, poise: 48, s: 1.2, prop: "ruler", propScale: 1, pref: 270, speed: 180,
    style: { shape: "suit", coat: "#24467a", trim: "#7fd8ff", pants: "#14284a", boot: "#0c1628", skin: "#d49a7a", leg: 32, torso: 42, head: 68, sw: 24, ww: 17, collar: "#e8f4ff" },
    phases: [.66, .33], intro: "ESSE BUG É UMA FEATURE.", phaseSay: ["VOU REFATORAR VOCÊ!", "DEPLOY EM PRODUÇÃO!"], recover: "SEGMENTATION FAULT!",
    *brain(b) {
      const grade = function* () {
        b.faceP(); b.setPose("point"); b.say("MEDINDO...", 1); tell(b, "#7fd8ff"); yield .35;
        haz({ cx: W / 2, w: W, h: 46, by: FLOOR, fx: "beam", warn: .85 / b.rage, live: .28, dmg: 16, color: "#4ac8ff" });
        for (let i = 0; i < 2 + b.phase; i++) { const x = clamp(P.x + (i ? rnd(-220, 220) : 0), 50, W - 50); haz({ cx: x, w: 64, h: 520, fx: "pillar", warn: (1.0 + i * .22) / b.rage, live: .25, dmg: 15, color: "#7fd8ff" }); }
        yield 1.9;
      };
      const medicao = function* () {
        b.faceP(); b.setPose("throw"); yield .3; A.sfx("shot");
        wave(ox(b), b.face, 380, { color: "#7fd8ff", dmg: 13 });
        proj({ kind: "ruler", x: ox(b), y: oy(b), vx: b.face * 400, vy: -280, g: 700, r: 22, dmg: 13, spin: 9, color: "#e9d28a", life: 4 });
        if (b.phase >= 1) { yield .5; A.sfx("shot"); wave(ox(b), b.face, 300, { color: "#4ac8ff", dmg: 13 }); }
        yield 1;
      };
      const checklist = function* () {
        b.setPose("cast"); b.say("CHECKLIST!", 1); tell(b); yield .4;
        const dir = P.x < W / 2 ? 1 : -1, sx = dir > 0 ? -40 : W + 40;
        haz({ cx: sx, w: 80, h: 540, fx: "pillar", warn: .9 / b.rage, live: 5, vx: dir * 190, dmg: 17, color: "#4ac8ff", keep: false });
        if (b.phase >= 1) haz({ cx: dir > 0 ? W + 40 : -40, w: 80, h: 540, fx: "pillar", warn: .9 / b.rage, live: 5, vx: -dir * 190, dmg: 17, color: "#7fd8ff" });
        yield 1.0; b.say("DASH ATRAVESSA!", 1.4); yield 3.2;
      };
      const assinatura = function* () {
        b.faceP(); b.setPose("point"); b.say("ASSINE AQUI: X", 1.2); yield .3;
        const xs = [160, 400, 640, 860]; if (Math.random() < .5) xs.reverse();
        xs.forEach((x, i) => haz({ cx: x, w: 56, h: 540, fx: "pillar", warn: (.7 + i * .38) / b.rage, live: .22, dmg: 15, color: "#7fd8ff", onLive: () => fx.shake(4) }));
        yield 2.2 + .4;
      };
      const p = G.choose(b, [[grade, 0, 2], [medicao, 0, 1.6], [checklist, 1, 1.4], [assinatura, 0, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 7 · DIRETORA DO CAPRICHO ============ */
  B.push({
    face: "face-04", name: "Leo", title: "O Rei dos Papéis", color: "#9a5a3a", color2: "#ffc86a", hp: 440, poise: 48, s: 1.22, prop: "folder", pref: 240, speed: 175,
    style: { shape: "suit", coat: "#7a2f3a", trim: "#e8c06a", pants: "#3a1a22", boot: "#150f1c", skin: "#d49a7a", leg: 32, torso: 42, head: 68, sw: 25, ww: 18, collar: "#f4ead0" },
    phases: [.66, .33], intro: "TÁ ASSINADO? TÁ CARIMBADO?", phaseSay: ["PAPELADA URGENTE!", "ARQUIVA ESSE CAVALEIRO!"], recover: "PERDI A PASTA!",
    *brain(b) {
      const pastas = function* () {
        b.faceP(); b.setPose("throw"); tell(b, "#ffc86a"); yield .4;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { A.sfx("shot"); proj({ kind: "folder", x: ox(b), y: oy(b), vx: b.face * (160 + i * 90), vy: -520, g: 900, r: 16, dmg: 11, spin: 7, color: "#e8c06a", life: 4, onLand: o => { fx.dust(o.x, FLOOR, 6); wave(o.x, b.face, 250, { color: "#e8c06a", dmg: 9, rect: { w: 38, h: 26 } }); } }); yield .32 / b.rage; }
        yield .6;
      };
      const grampo = function* () {
        b.faceP(); b.setPose("point"); b.say("GRAMPEADOR!", 1); tell(b); yield .4;
        const n = 6 + b.phase * 3;
        for (let i = 0; i < n; i++) { A.sfx("shot"); const y = FLOOR - [30, 90, 60, 120][i % 4]; const dir = b.face; proj({ kind: "staple", x: ox(b), y, vx: dir * 560, vy: 0, r: 11, dmg: 9, color: "#cfd5dd", life: 3 }); yield .17 / b.rage; }
        yield .6;
      };
      const gavetas = function* () {
        b.setPose("cast"); b.say("ARQUIVO MORTO!", 1); yield .3;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-60, 60) + (i - 1) * 90, 70, W - 70); haz({ cx: x, w: 100, h: 380, warn: .8 / b.rage, live: .22, dmg: 17, color: "#9aa4b2", onLive: () => { fx.shake(10); fx.dust(x, FLOOR, 10, "#9aa4b2"); A.sfx("boom"); fx.text(x, FLOOR - 160, "ARQUIVADO", "#fff", 18); } }); yield .5 / b.rage; }
        yield .7;
      };
      const despacho = function* () {
        b.faceP(); const dir = b.face; tell(b, "#ffc86a"); b.setPose("windup"); yield .55 / b.rage; b.setPose("charge");
        const z = melee(b, 52, 130, 140, 3, 18); let d = 0; b.moving = 1;
        while (d < 740 && b.x > 80 && b.x < W - 80) { const sp = 660 * b.rage * DT; b.x += dir * sp; d += sp; b.phaseW += DT * 22; if (Math.random() < .5) fx.bits(b.x, FLOOR - 70, ["#fff", "#f4ead0"], 1, .8, "rect"); yield 0; }
        endHaz(z); b.moving = 0; yield .4;
        if (b.phase >= 1) { b.faceP(); yield* b.walk(b.x, 1); tell(b); yield .3; wave(b.x, b.face, 420, { color: "#ffc86a" }); }
        yield .5;
      };
      const p = G.choose(b, [[pastas, 0, 2], [grampo, 0, 1.8], [gavetas, 0, 1.8], [despacho, 0, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 8 · MESTRE DA CANETA PERDIDA (escuro) ============ */
  B.push({
    face: "face-11", name: "Arline", title: "A Misteriosa Importante", color: "#4a3a8a", color2: "#9a8aff", hp: 460, poise: 50, s: 1.22, prop: "pen", pref: 260, speed: 190, dark: true,
    style: { shape: "suit", coat: "#2a2a50", trim: "#9a6be0", pants: "#14142a", boot: "#0a0a18", skin: "#d9a07c", leg: 32, torso: 42, head: 68, sw: 24, ww: 17, cape: "#1a1a38", collar: "#9a6be0" },
    phases: [.66, .33], intro: "SOU IMPORTANTE. NÃO PERGUNTE POR QUÊ.", phaseSay: ["NINGUÉM SABE O QUE EU FAÇO!", "APAGUEI A LUZ!"], recover: "ACENDERAM A LUZ?!",
    onPhase(b) { G.arena.darkMul = [1, .78, .6][b.phase] || .6; },
    setup(b) { G.arena.darkMul = 1; },
    *brain(b) {
      const boomerang = function* () {
        b.faceP(); b.setPose("throw"); tell(b, "#9a8aff"); yield .4;
        for (let k = 0; k < 2 + (b.phase >= 1 ? 1 : 0); k++) {
          A.sfx("shot"); const dir = b.face, y0 = oy(b) + (k % 2 ? 40 : 0);
          proj({ kind: "pen", x: ox(b), y: y0, vx: dir * 520, vy: (k - 1) * 40, r: 16, dmg: 12, spin: 16, color: "#9a8aff", life: 4, step(o) { if (o.t > .75 && !o.back) { o.back = 1; o.vx = -o.vx * 1.1; o.vy = (P.y - 60 - o.y) * 1.2; } } });
          yield .7;
        }
        yield .5;
      };
      const sumico = function* () {
        b.setPose("cast"); b.say("...", .6);
        for (let k = 0; k < 1 + b.phase; k++) {
          const side = P.x > W / 2 ? -1 : 1, tx = clamp(P.x + side * 170, 70, W - 70);
          b.untouchable = true; b.alpha = .0; b.vis = false; yield .35;
          haz({ cx: tx + (tx > P.x ? -80 : 80), w: 190, h: 160, warn: .75 / b.rage, live: .2, dmg: 16, color: "#9a8aff", silent: false });
          b.x = tx; b.faceP(); b.vis = true; b.alpha = .12; b.lit = .3; b.setPose("windup"); yield .6 / b.rage;
          b.alpha = 1; b.untouchable = false; b.setPose("slam"); b.lit = 1; fx.slash(b.x + b.face * 30, FLOOR - 90, b.face, 120, -1.5, 1.1, "#9a8aff", .3, 50); A.sfx("heavy"); yield .7;
        }
      };
      const chuvaPen = function* () {
        b.setPose("cast"); b.say("CANETAS!", 1); b.lit = 1; yield .3;
        const n = 6 + b.phase * 2;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-200, 200), 50, W - 50); haz({ cx: x, w: 54, h: 470, fx: "pillar", warn: .8 / b.rage, live: .2, dmg: 14, color: "#9a8aff", silent: true, onLive: () => { fx.bits(x, FLOOR - 30, ["#9a8aff", "#fff"], 8, 1, "star"); fx.shake(4); } }); yield .4 / b.rage; }
        yield 1;
      };
      const vaga = function* () {
        b.setPose("point"); tell(b); yield .35;
        const [vx, vy] = aimV(ox(b), oy(b), 340);
        for (let i = 0; i < 3 + b.phase; i++) { A.sfx("shot"); const [ax, ay] = aimV(ox(b), oy(b), 360); proj({ kind: "orb", x: ox(b), y: oy(b), vx: ax, vy: ay, r: 12, dmg: 10, color: "#9a8aff", life: 3, home: 1.0 }); b.lit = .6; yield .5; }
        yield .5;
      };
      const p = G.choose(b, [[boomerang, 0, 2], [sumico, 0, 2], [chuvaPen, 0, 1.6], [vaga, 1, 1.4]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 9 · GUARDIÃO DO CADERNO ============ */
  B.push({
    face: "face-03", name: "Jessica", title: "A Futura Chefa do RH", color: "#9a6a3a", color2: "#ffd89a", hp: 480, poise: 52, s: 1.35, prop: "book", pref: 270, speed: 140,
    style: { shape: "bulk", coat: "#7a4a2a", trim: "#f4ead0", pants: "#3a2418", boot: "#150f1c", skin: "#d9a07c", leg: 32, torso: 46, head: 66, sw: 32, ww: 22 },
    phases: [.66, .33], intro: "EU VOU ASSUMIR O CARGO. COM CLT.", phaseSay: ["ARTIGO 482!", "JUSTA CAUSA!"], recover: "ORELHA NA PÁGINA!",
    *brain(b) {
      const cortina = function* () {
        b.setPose("cast"); b.say("CORTINA DE PÁGINAS!", 1.2); tell(b, "#ffd89a"); yield .4;
        const set = (d, delay) => { haz({ cx: d > 0 ? -30 : W + 30, w: 40, h: 108, fx: "wall", warn: .8 / b.rage, live: 3.2, vx: d * 190, dmg: 15, color: "#f4ead0", silent: true }); };
        set(1); set(-1); yield 1.0; if (b.phase >= 1) { yield .9; set(1); set(-1); } yield 3.2;
      };
      const silencio = function* () {
        b.faceP(); b.setPose("point"); b.say("SILÊNCIO! NÃO PULE!", 1.4); tell(b); yield .4;
        haz({ cx: W / 2, w: W, h: 80, by: FLOOR - 78, fx: "beam", warn: 1.0 / b.rage, live: .5, dmg: 16, color: "#ffd89a" });
        if (b.phase >= 1) { yield 1.7; haz({ cx: W / 2, w: W, h: 80, by: FLOOR - 78, fx: "beam", warn: .8 / b.rage, live: .5, dmg: 16, color: "#ffd89a" }); }
        yield 1.9;
      };
      const fechado = function* () {
        b.faceP(); b.setPose("windup"); b.say("LIVRO FECHADO!", 1); tell(b); yield .4;
        const n = 1 + (b.phase >= 1 ? 1 : 0) + (b.phase >= 2 ? 1 : 0);
        for (let i = 0; i < n; i++) { const x = clamp(P.x + (i ? rnd(-120, 120) : 0), 120, W - 120); haz({ cx: x, w: 230, h: 400, warn: 1.0 / b.rage, live: .25, dmg: 18, color: "#ffd89a", onLive: () => { fx.shake(12); fx.bits(x, FLOOR - 120, ["#f4ead0", "#fff"], 18, 1.4, "rect"); A.sfx("boom"); } }); yield .6 / b.rage; }
        yield 1.2;
      };
      const folhas = function* () {
        b.setPose("cast"); yield .3;
        const n = 8 + b.phase * 3;
        for (let i = 0; i < n; i++) { const x0 = rnd(60, W - 60), ph = rnd(0, 6); proj({ kind: "page", x: x0, y: -20, vx: 0, vy: 150, r: 14, dmg: 9, color: "#c9a14a", life: 6, step(o) { o.x = x0 + Math.sin(o.t * 3 + ph) * 70; o.rot = Math.sin(o.t * 3 + ph) * .6; } }); yield .22; }
        yield 1.4;
      };
      const p = G.choose(b, [[cortina, 0, 2], [silencio, 0, 1.8], [fechado, 0, 1.8], [folhas, 0, 1.4]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 10 · MINISTRA DA ARTE (piso escorregadio) ============ */
  B.push({
    face: "face-09", name: "Edneide", title: "A Chefa do RH", color: "#b8435a", color2: "#ffd34d", hp: 500, poise: 52, s: 1.2, prop: "palette", pref: 280, speed: 190,
    style: { shape: "dress", coat: "#b8435a", trim: "#ffd34d", skin: "#9a6a4a", boot: "#150f1c", leg: 30, torso: 42, head: 70, sw: 22, ww: 16, hem: 32, cape: "#6a1f3a" },
    phases: [.66, .33], intro: "AVALIAÇÃO DE DESEMPENHO: INSUFICIENTE.", phaseSay: ["FEEDBACK DIFÍCIL!", "PLANO DE MELHORIA!"], recover: "PERDI O FEEDBACK!",
    *brain(b) {
      const cols = ["#e84b65", "#4b7be8", "#f2c93c", "#3cc47c", "#a64be8"];
      const tinta = function* () {
        b.faceP(); b.setPose("throw"); b.say("TINTA FRESCA!", 1); tell(b, "#ffd34d"); yield .4;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { A.sfx("shot"); const c = cols[i % 5]; proj({ kind: "paint", x: ox(b), y: oy(b), vx: b.face * rnd(180, 520), vy: -rnd(380, 560), g: 900, r: 15, dmg: 10, color: c, life: 4, onLand: o => { splat(o.x, c, 10); puddle(o.x, c, 100, 6, 0, { slip: true }); } }); yield .3; }
        yield .8;
      };
      const pincel = function* () {
        b.faceP(); const dir = b.face; tell(b, "#ffd34d"); b.setPose("windup"); yield .7 / b.rage;
        b.setPose("slam"); const z = melee(b, 120, 260, 150, .3, 17); fx.slash(b.x + dir * 20, FLOOR - 90, dir, 170, -1.6, 1.0, "#ff6bd6", .35, 70); A.sfx("heavy");
        for (let i = 0; i < 4; i++) puddle(b.x + dir * (60 + i * 70), cols[i % 5], 90, 5, 0, { slip: true });
        yield .8;
      };
      const vernissage = function* () {
        b.setPose("cast"); b.say("VERNISSAGE!", 1); tell(b); yield .4;
        const n = 6 + b.phase * 2;
        for (let i = 0; i < n; i++) { A.sfx("shot"); const side = i % 2 ? 1 : -1, y = FLOOR - [30, 100, 60, 130][i % 4], c = cols[i % 5]; proj({ kind: "paint", x: side > 0 ? W + 20 : -20, y, vx: -side * 430, vy: 0, r: 15, dmg: 10, color: c, life: 3 }); yield .45 / b.rage; }
        yield .6;
      };
      const splash = function* () {
        yield* b.jump(clamp(P.x, 100, W - 100), 180, .8);
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; proj({ kind: "paint", x: b.x, y: FLOOR - 50, vx: Math.cos(a) * 300, vy: Math.sin(a) * 300 * .0 - (i % 2 ? 0 : 0), r: 13, dmg: 10, color: cols[i % 5], life: 2.4, g: 0 }); }
        puddle(b.x, "#ff6bd6", 130, 6, 0, { slip: true });
        yield .7;
      };
      const p = G.choose(b, [[tinta, 0, 2], [pincel, 0, 1.8], [vernissage, 0, 1.6], [splash, 1, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 11 · CONSELHO DA PAPELARIA (ecos) ============ */
  B.push({
    face: "face-01", name: "Jullia", title: "A Melhor Amiga Arretada", color: "#3a5a8a", color2: "#9ac0ff", hp: 540, poise: 54, s: 1.25, prop: "scroll", pref: 260, speed: 170,
    style: { shape: "suit", coat: "#34425e", trim: "#8aa0c0", pants: "#1a2236", boot: "#0c1020", skin: "#d9b08c", leg: 32, torso: 42, head: 68, sw: 26, ww: 18, collar: "#e8eef8" },
    phases: [.66, .33], intro: "VEM, MEU FI! EU BRIGO COM O CASTELO INTEIRO!", phaseSay: ["AGORA VOCÊ MEXEU COM A RAIZ!", "ARRETADA DA ROÇA, SIM SINHÔ!"], recover: "ÔXE, ME DERRUBOU?!",
    setup(b) { b.extra.ghosts = []; },
    bodyHook(c, b, r, layer) {
      if (layer !== "back") return;
      for (const g of b.extra.ghosts) { g.life -= 1 / 60; G.drawRig(c, Object.assign({}, r, { x: g.x, dir: g.face, alpha: clamp(g.life * 2, 0, .45), tint: { c: "#8aa0ff", a: .5 }, flash: 0 })); }
      b.extra.ghosts = b.extra.ghosts.filter(g => g.life > 0);
    },
    *brain(b) {
      const slots = [140, 480, 820];
      const echoFan = function* () {
        const n = 3, spread = .3, speed = 330;
        const cast = (x, face) => { A.sfx("shot"); const y = FLOOR - 160; for (let i = -1; i <= 1; i++) { const a = Math.atan2(P.y - 60 - y, P.x - x) + i * spread; proj({ kind: "paper", x: x + face * 40, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: 14, dmg: 11, spin: 5, life: 3.2 }); } };
        b.faceP(); b.setPose("point"); b.say("A MESMA ATA...", 1); tell(b); yield .5;
        const others = slots.filter(s => Math.abs(s - b.x) > 150);
        others.forEach(s => b.extra.ghosts.push({ x: s, face: P.x < s ? -1 : 1, life: 1.9 }));
        cast(b.x, b.face); fx.ring(b.x, FLOOR - 120, 60, "#9ac0ff", .3, 4);
        for (let i = 0; i < others.length; i++) { yield .5 / b.rage; const s = others[i]; cast(s, P.x < s ? -1 : 1); fx.ring(s, FLOOR - 120, 60, "#9ac0ff", .3, 4); }
        b.say("...TRÊS VEZES!", 1); yield .9;
        if (b.phase >= 1) { yield* vanish(b, pick(slots)); }
      };
      const slides = function* () {
        b.setPose("cast"); b.say("PRÓXIMO SLIDE!", 1); tell(b); yield .4;
        const n = 5 + b.phase * 2;
        for (let i = 0; i < n; i++) { A.sfx("shot"); const y = FLOOR - [30, 100, 160][i % 3] - 10, side = P.x > W / 2 ? -1 : 1; proj({ kind: "slide", x: side > 0 ? -40 : W + 40, y, vx: side * 400, vy: 0, r: 24, dmg: 11, color: ["#e84b65", "#4b7be8", "#3cc47c"][i % 3], life: 3.5 }); yield .5 / b.rage; }
        yield .6;
      };
      const cafe = function* () {
        b.faceP(); b.setPose("throw"); b.say("INTERVALO!", 1); yield .4;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { A.sfx("shot"); proj({ kind: "cup", x: ox(b), y: oy(b), vx: b.face * rnd(180, 520), vy: -rnd(380, 540), g: 900, r: 13, dmg: 9, spin: 8, color: "#5a3a22", life: 4, onLand: o => { splat(o.x, "#5a3a22", 8); puddle(o.x, "#5a3a22", 90, 3.5, 7); } }); yield .3; }
        yield .7;
      };
      const votacao = function* () {
        b.setPose("cast"); b.say("VOTAÇÃO!", 1); tell(b); yield .4;
        const order = [0, 1, 2].sort(() => Math.random() - .5);
        order.forEach((k, i) => haz({ cx: slots[k] + rnd(-20, 20), w: 130, h: 520, fx: "pillar", warn: (.8 + i * .5) / b.rage, live: .25, dmg: 16, color: "#9ac0ff", onLive: () => fx.shake(6) }));
        yield 2.3;
      };
      const p = G.choose(b, [[echoFan, 0, 2.2], [slides, 0, 1.6], [cafe, 0, 1.4], [votacao, 1, 1.8]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 12 · BANCA SUPREMA DO RABISCO (3 andares) ============ */
  B.push({
    face: "final-02", name: "Francisco", title: "Diretoria · O Juiz do Rabisco", color: "#2a3a7a", color2: "#c9a14a", hp: 600, poise: 56, s: 1.3, prop: "paddle", pref: 300, speed: 170,
    style: { shape: "robe", coat: "#16203a", trim: "#c9a14a", skin: "#d9a07c", boot: "#0a0a18", leg: 30, torso: 44, head: 70, sw: 26, ww: 18, hem: 34, collar: "#c9a14a" },
    phases: [.66, .33], intro: "APRESENTE SUA ARTE.", phaseSay: ["OBJEÇÃO ACEITA!", "SENTENÇA FINAL!"], recover: "ORDEM NO TRIBUNAL!",
    *brain(b) {
      const lanes = [{ by: FLOOR, h: 74 }, { by: 330, h: 90 }, { by: 250, h: 90 }];
      const lane = (k, warn, live = .35) => haz({ cx: W / 2, w: W, h: lanes[k].h, by: lanes[k].by, fx: "beam", warn, live, dmg: 17, color: ["#ffd34d", "#ff6a6a", "#6ac8ff"][k] });
      const veredito = function* () {
        b.setPose("cast"); b.say("VEREDITO!", 1.2); tell(b, "#ffd34d"); yield .4;
        const safe = ri(0, 2), warn = 1.25 / b.rage;
        for (let k = 0; k < 3; k++) if (k !== safe) lane(k, warn);
        fx.text(W / 2, 120, "ANDAR SEGURO: " + (safe === 0 ? "CHÃO" : safe === 1 ? "MEIO" : "ALTO"), "#7affc0", 22, 1.2);
        yield warn + .9;
        if (b.phase >= 1) { const s2 = (safe + 1 + ri(0, 1)) % 3; for (let k = 0; k < 3; k++) if (k !== s2) lane(k, .95 / b.rage); fx.text(W / 2, 120, "ANDAR SEGURO: " + (s2 === 0 ? "CHÃO" : s2 === 1 ? "MEIO" : "ALTO"), "#7affc0", 22, 1); yield 1.9; }
        yield .3;
      };
      const cruz = function* () {
        b.setPose("cast"); b.say("CRUZ DE TINTA!", 1.1); tell(b); yield .5;
        const n = 8 + b.phase * 4;
        for (let rep = 0; rep < 1 + (b.phase >= 2 ? 1 : 0); rep++) { A.sfx("zap"); for (let i = 0; i < n; i++) { const a = i * TAU / n + rep * .2; proj({ kind: "ink", x: b.x, y: FLOOR - 130, vx: Math.cos(a) * 270, vy: Math.sin(a) * 270, r: 13, dmg: 11, color: "#1a1050", life: 3.5 }); } yield .9; }
        yield .5;
      };
      const objecao = function* () {
        b.faceP(); b.setPose("point"); b.say("OBJEÇÃO!", 1); tell(b); yield .35;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-40, 40), 60, W - 60); haz({ cx: x, w: 90, h: 520, fx: "pillar", warn: .8 / b.rage, live: .22, dmg: 16, color: "#ffd34d", onLive: () => { fx.shake(8); A.sfx("boom"); } }); yield .55 / b.rage; }
        yield .7;
      };
      const nota = function* () {
        b.faceP(); b.setPose("throw"); b.say("NOTA 10!", 1); yield .35;
        for (let i = 0; i < 3 + b.phase; i++) { A.sfx("shot"); const [vx, vy] = aimV(ox(b), oy(b), 380, (i % 3 - 1) * .2); proj({ kind: "paper", x: ox(b), y: oy(b), vx, vy, r: 15, dmg: 11, color: "#fff", spin: 4, life: 3.2 }); yield .35; }
        yield .6;
      };
      const p = G.choose(b, [[veredito, 0, 2.4], [cruz, 0, 1.6], [objecao, 0, 1.6], [nota, 0, 1.2]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 13 · CONSELHO DO CAPRICHO (martelo) ============ */
  B.push({
    face: "final-03", name: "Marcio", title: "Diretoria · Martelo do Comitê", color: "#8a2a3a", color2: "#ffcc66", hp: 700, poise: 60, s: 1.4, prop: "gavel", pref: 260, speed: 150,
    style: { shape: "bulk", coat: "#6a1f2a", trim: "#c9a14a", pants: "#2a1015", boot: "#0a0a10", skin: "#d9a07c", leg: 32, torso: 46, head: 66, sw: 34, ww: 23, cape: "#3a0e18" },
    phases: [.66, .33], intro: "O COMITÊ VOTOU CONTRA.", phaseSay: ["ORDEM NA SALA!", "VOTO DE MINERVA!"], recover: "SEM MAIORIA!",
    *brain(b) {
      const martelada = function* () {
        b.faceP(); tell(b, "#ffcc66"); const tx = clamp(P.x, 100, W - 100);
        yield* b.jump(tx, 230, .9);
        wave(b.x - 36, -1, 360); wave(b.x + 36, 1, 360);
        if (b.phase >= 1) { wave(b.x - 36, -1, 230, { color: "#ff6a6a" }); wave(b.x + 36, 1, 230, { color: "#ff6a6a" }); }
        for (let i = 0; i < 6 + b.phase * 3; i++) proj({ kind: "crumb", x: rnd(40, W - 40), y: -20 - i * 30, vx: 0, vy: 240, g: 300, r: 11, dmg: 9, spin: 7, color: "#9a7a6a", life: 3.5 });
        yield .8;
      };
      const aprovado = function* () {
        b.setPose("windup"); b.say("APROVADO!", 1); tell(b); yield .5;
        const n = 1 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + (i ? (i % 2 ? 1 : -1) * 150 : 0), 120, W - 120); haz({ cx: x, w: 220, h: 420, warn: 1.0 / b.rage, live: .25, dmg: 19, color: "#ffcc66", onLive: () => { fx.shake(16); quake({ x, def: b.def }, 0); fx.bits(x, FLOOR - 80, ["#ffcc66", "#fff"], 20, 1.4, "star"); wave(x - 60, -1, 300, { dmg: 11 }); wave(x + 60, 1, 300, { dmg: 11 }); } }); yield .7 / b.rage; }
        yield 1.1;
      };
      const minerva = function* () {
        b.faceP(); b.setPose("slam"); b.say("VOTO DE MINERVA!", 1.2); tell(b); yield .4;
        const d = b.face; quake(b, 8);
        wave(b.x, d, 520, { color: "#ffcc66" }); yield .3; wave(b.x, d, 210, { color: "#ff6a6a" }); yield .3; wave(b.x, d, 520, { color: "#ffcc66" });
        if (b.phase >= 1) { yield .3; wave(b.x, d, 210, { color: "#ff6a6a" }); }
        yield .8;
      };
      const ordem = function* () {
        b.faceP(); tell(b); b.setPose("windup"); b.armor = true; b.say("ORDEM!", 1); yield .6 / b.rage; b.setPose("charge");
        for (let k = 0; k < 2 + (b.phase >= 2 ? 1 : 0); k++) {
          b.faceP(); const dir = b.face; const z = melee(b, 56, 150, 160, 2, 19); let d = 0; b.moving = 1;
          while (d < 600 && b.x > 80 && b.x < W - 80) { const sp = 640 * b.rage * DT; b.x += dir * sp; d += sp; b.phaseW += DT * 22; yield 0; }
          endHaz(z); b.moving = 0; yield .45;
        }
        b.armor = false; yield .4;
      };
      const p = G.choose(b, [[martelada, 0, 2], [aprovado, 0, 2], [minerva, 0, 1.6], [ordem, 1, 1.5]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 14 · CHEFÃO DO KIT SECRETO (esteira) ============ */
  B.push({
    face: "final-01", name: "Gilberto", title: "O Dono Geral da Empresa", color: "#1a3a4a", color2: "#e8c24d", hp: 800, poise: 64, s: 1.32, prop: "scroll", pref: 270, speed: 175, next: "grinch",
    style: { shape: "suit", coat: "#101820", trim: "#e8c24d", pants: "#0a1014", boot: "#05080a", skin: "#d9b08c", leg: 32, torso: 44, head: 68, sw: 28, ww: 19, cape: "#0a1218", collar: "#e8c24d" },
    phases: [.66, .33], intro: "VOCÊ ACHA QUE A ATA ACABOU?", phaseSay: ["HORA EXTRA!", "DEMISSÃO EM MASSA!"], recover: "ISSO NÃO ESTAVA NA PAUTA!",
    setup(b) { b.extra.beltT = 4; G.arena.beltDir = 1; },
    update(b) {
      if (G.mode !== "fight") return;
      b.extra.beltT -= DT;
      if (b.extra.beltT <= 0) { b.extra.beltT = 5 + Math.random() * 2; G.arena.beltDir *= -1; fx.text(W / 2, 150, "ESTEIRA INVERTEU!", "#e8c24d", 26, 1.2); A.sfx("warn"); fx.shake(4); }
    },
    *brain(b) {
      const contratos = function* () {
        b.faceP(); b.setPose("throw"); b.say("ASSINE AQUI!", 1); tell(b, "#e8c24d"); yield .4;
        const n = 5 + b.phase * 2;
        for (let rep = 0; rep < 1 + (b.phase >= 1 ? 1 : 0); rep++) { A.sfx("shot"); for (let i = 0; i < n; i++) { const [vx, vy] = aimV(ox(b), oy(b), 330, (i - (n - 1) / 2) * .22); proj({ kind: "paper", x: ox(b), y: oy(b), vx, vy, r: 14, dmg: 11, spin: 6, life: 3 }); } yield .85; }
        yield .5;
      };
      const demissao = function* () {
        b.faceP(); b.setPose("slam"); b.say("DEMISSÃO!", 1); tell(b); yield .5;
        const d = b.face, n = 7;
        for (let i = 0; i < n; i++) { const x = clamp(b.x + d * (90 + i * 105), 40, W - 40); haz({ cx: x, w: 80, h: 340, warn: .45 / b.rage, live: .2, dmg: 16, color: "#e8c24d", onLive: () => { fx.shake(6); fx.dust(x, FLOOR, 6); A.sfx("boom"); }, silent: true }); yield .17 / b.rage; }
        yield 1.2;
        if (b.phase >= 1) { b.faceP(); const d2 = b.face; for (let i = 0; i < n; i++) { const x = clamp(b.x + d2 * (90 + i * 105), 40, W - 40); haz({ cx: x, w: 80, h: 340, warn: .4 / b.rage, live: .2, dmg: 16, color: "#ff6a6a", silent: true }); yield .15; } yield .9; }
      };
      const horaExtra = function* () {
        b.setPose("cast"); b.say("HORA EXTRA!", 1); tell(b); yield .4;
        for (let i = 0; i < 2 + b.phase; i++) { A.sfx("shot"); const [vx, vy] = aimV(ox(b), oy(b), 220, rnd(-.6, .6)); proj({ kind: "orb", x: ox(b), y: oy(b), vx, vy, r: 15, dmg: 12, color: "#e8c24d", life: 5, home: 1.6 }); yield .55; }
        yield 1;
      };
      const atras = function* () {
        yield* vanish(b, P.x + (P.x > W / 2 ? -1 : 1) * 160); tell(b); b.setPose("windup");
        haz({ cx: b.x + b.face * 90, w: 210, h: 160, warn: .55 / b.rage, live: .22, dmg: 18, color: "#e8c24d", silent: true }); yield .55 / b.rage;
        b.setPose("slam"); fx.slash(b.x + b.face * 20, FLOOR - 100, b.face, 130, -1.6, 1.1, "#e8c24d", .3, 56); A.sfx("heavy");
        wave(b.x + b.face * 80, b.face, 400, { color: "#e8c24d" }); yield .8;
      };
      const p = G.choose(b, [[contratos, 0, 2], [demissao, 0, 2], [horaExtra, 0, 1.5], [atras, 0, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 15 · GRINCH DA EMPRESA (3 fases) ============ */
  B.push({
    face: "grinch", name: "Gilberto Grinch", title: "O Roubador do Natal", color: "#3a8a3a", color2: "#b8ff6a", hp: 1100, poise: 80, s: 1.5, prop: "staff", pref: 280, speed: 170,
    style: { shape: "bulk", coat: "#b32626", trim: "#f4efe3", pants: "#2a5a2a", boot: "#1a1a10", skin: "#8ed34c", leg: 32, torso: 46, head: 70, sw: 34, ww: 22, cape: "#7a1a1a", collar: "#f4efe3" },
    phases: [.72, .4], intro: "AGORA O KIT É PATRIMÔNIO.", phaseSay: ["EU ODEIO REUNIÕES!", "O NATAL ESTÁ CANCELADO!"], recover: "MEU CORAÇÃO CRESCEU?!", noStagger: false,
    setup(b) { b.extra.pull = 0; },
    update(b) {
      if (b.extra.pull > 0) { b.extra.pull -= DT; if (P.st !== "dash" && P.st !== "dead" && G.mode === "fight") { P.x += sign(b.x - P.x) * 175 * DT; } if (Math.random() < .5) fx.spark(P.x + rnd(-100, 100), FLOOR - rnd(10, 90), "#b8ff6a", 1, .3, Math.atan2(0, b.x - P.x)); }
    },
    *brain(b) {
      const fogo = function* () {
        b.faceP(); b.setPose("slam"); b.say("FOGO VERDE!", 1); tell(b, "#b8ff6a"); yield .5;
        const d = b.face, n = 8;
        for (let i = 0; i < n; i++) { const x = clamp(b.x + d * (110 + i * 90), 30, W - 30); haz({ cx: x, w: 70, h: 360, fx: "pillar", warn: .5 / b.rage, live: .28, dmg: 16, color: "#8ed34c", onLive: () => { fx.shake(5); fx.bits(x, FLOOR - 30, ["#8ed34c", "#eaff9b"], 8, 1, "blob"); }, silent: i % 2 }); yield .13 / b.rage; }
        yield 1.2;
        if (b.phase >= 1) { b.faceP(); const d2 = b.face; for (let i = 0; i < n; i++) { const x = clamp(b.x + d2 * (110 + i * 90), 30, W - 30); haz({ cx: x, w: 70, h: 360, fx: "pillar", warn: .45 / b.rage, live: .25, dmg: 16, color: "#b8ff6a", silent: i % 2 }); yield .12; } yield .8; }
      };
      const presentes = function* () {
        b.faceP(); b.setPose("throw"); b.say("PRESENTES!", 1); tell(b); yield .4;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) {
          A.sfx("shot");
          proj({ kind: "gift", x: ox(b), y: oy(b), vx: b.face * rnd(160, 520), vy: -rnd(380, 600), g: 900, r: 17, dmg: 8, spin: 5, bounce: 2, fuse: 2.4, life: 2.4, color: "#2f9a4a", floor: true,
            onExpire(o) { const x = o.x; haz({ cx: x, by: FLOOR, w: 190, h: 190, fx: "circle", warn: .01, live: .3, dmg: 16, color: "#8ed34c", silent: true }); fx.bits(x, FLOOR - 30, ["#d83a3a", "#2f9a4a", "#fff"], 18, 1.2, "rect"); fx.shake(8); A.sfx("boom"); } });
          yield .35 / b.rage;
        }
        yield 1.1;
      };
      const roubar = function* () {
        b.faceP(); b.setPose("cast"); b.armor = true; b.say("ROUBAR O NATAL!", 1.4); tell(b, "#b8ff6a"); yield .6;
        b.extra.pull = 1.8; fx.text(P.x, P.y - 150, "DASH PARA ESCAPAR!", "#b8ff6a", 20, 1.2); yield 1.8;
        b.extra.pull = 0; b.setPose("slam"); haz({ cx: b.x, w: 300, h: 220, fx: "circle", warn: .35, live: .3, dmg: 19, color: "#8ed34c", onLive: () => { quake(b, 14); } }); yield .4;
        wave(b.x - 40, -1, 340, { color: "#8ed34c" }); wave(b.x + 40, 1, 340, { color: "#8ed34c" }); b.armor = false; yield .9;
      };
      const furia = function* () {
        tell(b, "#ff6a6a"); b.setPose("windup"); b.armor = true; b.say("FÚRIA!", 1); yield .6 / b.rage; b.setPose("charge");
        for (let k = 0; k < 2 + b.phase; k++) {
          b.faceP(); const dir = b.face; const z = melee(b, 60, 160, 170, 2, 19); let d = 0; b.moving = 1;
          while (d < 640 && b.x > 80 && b.x < W - 80) { const sp = 700 * b.rage * DT; b.x += dir * sp; d += sp; b.phaseW += DT * 24; if (Math.random() < .6) fx.spark(b.x - dir * 40, FLOOR - 60, "#8ed34c", 1, .5); yield 0; }
          endHaz(z); b.moving = 0; yield .35;
        }
        b.armor = false; yield .5;
      };
      const chuvaFogo = function* () {
        b.setPose("cast"); b.say("NATAL CANCELADO!", 1.4); tell(b); b.armor = true; yield .5;
        for (let i = 0; i < 16; i++) { const x = rnd(50, W - 50); proj({ kind: "fire", x, y: -30, vx: rnd(-40, 40), vy: 300, r: 13, dmg: 11, color: "#8ed34c", life: 3, trail: "#8ed34c" }); if (i % 3 === 0) { const hx = clamp(P.x + rnd(-80, 80), 50, W - 50); haz({ cx: hx, w: 90, h: 340, fx: "pillar", warn: .6, live: .2, dmg: 15, color: "#b8ff6a", silent: true }); } yield .17; }
        b.armor = false; yield 1;
      };
      const p = G.choose(b, [[fogo, 0, 2], [presentes, 0, 1.8], [roubar, 0, 1.6], [furia, 1, 1.8], [chuvaFogo, 2, 2]]);
      yield* p(); yield* rest(b, .45);
    }
  });
})();
