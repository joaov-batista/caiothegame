/* BOSSES — 15 chefes + fase extra. Cada um com visual, arena, padrões de ataque e mecânica únicos. */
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
  /** golpe rápido de quem fica colado no chefe (punição de quem só fica batendo parado) */
  function* jab(b) {
    b.faceP(); b.setPose("windup", 30); b.lit = 1; fx.text(b.x, FLOOR - b.h - b.bh - 16, "!", "#ffb04a", 34, .4); A.sfx("warn");
    yield .3 / b.rage;
    b.setPose("slam", 40); const z = melee(b, b.bw * .5 + 40, 130, 140, .14, 13);
    fx.slash(b.x + b.face * 20, FLOOR - b.h - 90 * b.def.s, b.face, 115, -1.6, 1, b.def.color2 || "#fff", .22, 42); A.sfx("heavy");
    b.x = clamp(b.x + b.face * 30, 60, W - 60);
    yield .38;
  }
  G.bossJab = jab;
  function* rest(b, t = .7) {
    b.setPose("idle"); let e = 0, close = 0; t = t * .62 / b.rage;
    while (e < t) {
      e += DT; b.faceP();
      if (!b.def.fly && Math.abs(P.x - b.x) < b.bw / 2 + 80 && P.y > FLOOR - 170) { close += DT; if (close > .26 / b.rage) { yield* jab(b); return; } }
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
  /** anúncio do golpe especial (roda uma vez em cada troca de fase) */
  const superFx = (b, name) => {
    G.banner(name, "GOLPE ESPECIAL", b.def.color2 || "#ffd34d", 1.4); fx.flash(.5, b.def.color2 || "#fff"); fx.shake(14);
    A.sfx("phase"); b.say(name, 1.6); b.setPose("taunt");
  };
  const minionsOf = tag => G.minions.filter(m => m.tag === tag && !m.dead);

  /* ---------- o "Claude": estrela laranja que luta pelos chefes ---------- */
  /** mascote do Claude em pixel art: bloquinho laranja, olhos pretos, bracinhos e quatro perninhas */
  function drawClaude(c, x, y, s, t, m) {
    const u = 7 * s; // tamanho de um "pixel"
    const face = m && m.face ? m.face : 1;
    const bob = Math.round(Math.sin(t * 5) * 1.2) * u * .5;
    c.save(); c.translate(Math.round(x), Math.round(y + bob));
    // brilho suave atrás (para destacar na arena)
    const g = c.createRadialGradient(0, 0, u, 0, 0, u * 9); g.addColorStop(0, "rgba(255,170,120,.35)"); g.addColorStop(1, "rgba(255,140,90,0)");
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, u * 9, 0, TAU); c.fill();
    // sombra/pensamento: bolinhas cinza quando está preparando um ataque
    if (m && m.cd !== undefined && m.cd < .7 && m.cd > 0) {
      const k = 1 - m.cd / .7;
      c.fillStyle = "#8a8a92";
      [[5.5, -4.5, .55], [7, -6.5, .75], [8.8, -8.8, 1]].forEach(([px, py, r], i) => { if (k > i * .3) { c.beginPath(); c.arc(face * px * u, py * u, r * u, 0, TAU); c.fill(); } });
    }
    c.scale(face, 1);
    const R = (px, py, w, h, col) => { c.fillStyle = col; c.fillRect(px * u, py * u, w * u + .5, h * u + .5); };
    const OR = "#d97757", DK = "#b85c3e", LT = "#e8946f", OUT = "#5a2a18";
    // perninhas (andando no ar)
    const step = Math.floor(t * 8) % 2;
    [-4, -2, 1, 3].forEach((lx, i) => { const lift = (i % 2) === step ? .5 : 0; R(lx - .12, 3 - .12, 1.24, 2.24 - lift, OUT); R(lx, 3, 1, 2 - lift, DK); });
    // contorno do corpo e dos bracinhos
    R(-5.15, -3.15, 10.3, 6.3, OUT); R(-6.15, -1.15, 12.3, 2.3, OUT);
    // corpo
    R(-5, -3, 10, 6, OR); R(-6, -1, 1, 2, OR); R(5, -1, 1, 2, OR);
    R(-5, -3, 10, 1, LT); R(-5, 2, 10, 1, DK); // luz em cima, sombra embaixo
    // olhos
    const blink = (t % 3.1) > 2.95;
    if (blink) { R(-2.6, -.3, 1.2, .4, "#1a0c06"); R(1.4, -.3, 1.2, .4, "#1a0c06"); }
    else { R(-2.5, -1.5, 1, 2, "#1a0c06"); R(1.5, -1.5, 1, 2, "#1a0c06"); R(-2.5, -1.5, .4, .4, "#fff"); R(1.5, -1.5, .4, .4, "#fff"); }
    // bochechas
    c.globalAlpha *= .5; R(-4, .6, 1, .6, "#ff9a8a"); R(3, .6, 1, .6, "#ff9a8a"); c.globalAlpha /= .5;
    if (m && m.flash > 0) { c.globalAlpha = Math.min(1, m.flash * 5); R(-6, -3, 12, 8, "#fff"); }
    c.restore();
  }
  G.drawClaude = drawClaude;
  const TOKENS = ["{ }", "</>", "=>", "✱", ";", "[ ]", "()", "&&"];
  G.PERGUNTAS_PSI = ["E COMO ISSO TE FAZ SENTIR?", "COMO FOI SUA INFÂNCIA?", "ISSO TEM A VER COM SEU PAI?", "VOCÊ SE SENTE ENCURRALADO?", "POR QUE VOCÊ CARREGA UM LÁPIS GIGANTE?", "ISSO É RAIVA OU É MEDO?", "VOCÊ SONHA COM CHEFES?", "QUANDO FOI QUE VOCÊ PAROU DE SORRIR?", "VAMOS FALAR SOBRE O SEU CHEFE?", "VOCÊ JÁ TENTOU RESPIRAR FUNDO?", "E SE O VILÃO FOR VOCÊ?", "POR QUE VOCÊ FOGE DOS SEUS PROBLEMAS?", "VOCÊ SE ACHA UM BOM AMIGO SECRETO?", "O QUE ESSE KIT SIGNIFICA PRA VOCÊ?", "VOCÊ ESTÁ PROJETANDO, SABIA?", "SUA SESSÃO TERMINA QUANDO EU QUISER."];

  /* ---------- fantasma de jovem não admitido ---------- */
  function drawGhost(c, m) {
    const t = m.t, x = m.x, y = m.y + Math.sin(t * 3 + m.seed) * 6;
    c.save(); c.translate(x, y); c.scale(m.face, 1);
    c.globalAlpha *= .82;
    const g = c.createLinearGradient(0, -50, 0, 40); g.addColorStop(0, "#eef6ff"); g.addColorStop(1, "rgba(170,200,255,.2)");
    c.fillStyle = g; c.strokeStyle = "rgba(60,80,140,.8)"; c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(-24, 30); c.lineTo(-24, -18); c.quadraticCurveTo(-24, -48, 0, -48); c.quadraticCurveTo(24, -48, 24, -18); c.lineTo(24, 30);
    for (let i = 0; i < 4; i++) c.quadraticCurveTo(18 - i * 12, 40 + Math.sin(t * 8 + i) * 5, 12 - i * 12, 30);
    c.closePath(); c.fill(); c.stroke();
    // gravata de entrevista
    c.fillStyle = m.tie; c.beginPath(); c.moveTo(-4, -6); c.lineTo(4, -6); c.lineTo(6, 14); c.lineTo(0, 20); c.lineTo(-6, 14); c.fill();
    // olhos tristes
    c.fillStyle = "#1a2040"; c.beginPath(); c.ellipse(-8, -26, 3.5, 5, 0, 0, TAU); c.ellipse(9, -26, 3.5, 5, 0, 0, TAU); c.fill();
    c.strokeStyle = "#1a2040"; c.lineWidth = 2; c.beginPath(); c.moveTo(-13, -34); c.lineTo(-4, -31); c.moveTo(13, -34); c.lineTo(4, -31); c.stroke();
    c.beginPath(); c.arc(0, -12, 5, Math.PI + .3, -.3); c.stroke();
    // currículo
    c.rotate(.15); c.fillStyle = "#fffdf2"; c.fillRect(16, -10, 22, 28); c.strokeStyle = "#5a5a70"; c.lineWidth = 1.5; c.strokeRect(16, -10, 22, 28);
    c.fillStyle = "#d33"; c.font = "900 8px sans-serif"; c.textAlign = "center"; c.fillText("CV", 27, -1); c.fillStyle = "#888"; for (let i = 0; i < 3; i++) c.fillRect(19, 4 + i * 4, 16, 1.5);
    c.restore();
  }

  /* ---------- o espirro do Leo (poeira dos arquivos) ---------- */
  G.leoSneeze = function* (b, quick, dusty) {
    b.faceP(); const dir = b.face, top = FLOOR - b.h - b.bh;
    b.setPose("taunt", 10);
    if (quick) { b.say("A... ATCHIM NA SUA CARA!", 1); A.sfx("sneezeIn"); fx.text(b.x, top - 20, "!!", "#ffc86a", 46, .4); yield .3 / b.rage; }
    else {
      b.say("A...", .5); A.sfx("sneezeIn"); yield .4 / b.rage;
      b.say("AAA...", .5); yield .3 / b.rage;
      b.say("AAAAAAH...", .6); tell(b, "#ffc86a");
      haz({ cx: clamp(b.x + dir * 180, 0, W), w: 320, h: 170, warn: .4 / b.rage, live: .01, dmg: 0, color: "#e8dcb0", silent: true });
      yield .4 / b.rage;
    }
    b.setPose("charge", 40); b.say("ATCHIIIIM!!!", 1.1); A.sfx("sneeze"); fx.shake(18); fx.flash(.2, "#f4ead0"); fx.stop(3);
    haz({ cx: clamp(b.x + dir * 180, 0, W), w: 320, h: 170, warn: 0, live: .2, dmg: quick ? 12 : 15, fx: "none", silent: true });
    if (sign(P.x - b.x) === dir && Math.abs(P.x - b.x) < 640) G.push(dir * (quick ? 950 : 720), quick ? .55 : .85);
    for (let i = 0; i < 4; i++) fx.spark(b.x + dir * 50, FLOOR - b.h - 110 * b.def.s, ["#fff", "#e8e0c8", "#c8bca0", "#9ad0ff"][i], 12, 1.8, dir > 0 ? 0 : Math.PI);
    fx.dust(b.x + dir * 80, FLOOR - 60, 14, "#d8cfb8", 2);
    for (let i = 0; i < 4 + b.phase * 2; i++) proj({ kind: "paper", x: b.x + dir * 50, y: FLOOR - rnd(40, 160), vx: dir * rnd(420, 720), vy: rnd(-220, 40), g: 260, r: 13, dmg: 9, spin: 14, life: 3 });
    if (dusty) for (const o of G.projs) if (o.kind === "dust") { o.vx = dir * rnd(380, 560); o.dmg = 10; }
    b.x = clamp(b.x - dir * 50, 60, W - 60);
    yield .55;
  };

  /* ---------- Edneide invoca o Claude (ela usa muito no RH) ---------- */
  const CHAMADAS = ["CRAUDE!!", "CLAUDINHO, ME AJUDA!", "CRAUDE, FAZ UM FEEDBACK PRA ELE!", "CLAUDINHO, ESCREVE UM PDI!", "CRAUDE! CADÊ O CRAUDE?!", "CLAUDINHO, RESOLVE AÍ!", "CRAUDE, GERA UMA ADVERTÊNCIA!", "CLAUDINHO, MEU FILHO, VEM!", "CRAUDE, ME SALVA!", "CLAUDINHO, FAZ UMA PLANILHA DE DEMISSÃO!"];
  const CLAUDE_HIT = ["VOCÊ TEM TODA RAZÃO!", "ÓTIMA PERGUNTA!", "PEÇO DESCULPAS PELA CONFUSÃO!", "ENTENDO SUA FRUSTRAÇÃO.", "EXCELENTE OBSERVAÇÃO!"];
  function spawnClaude(b, x) {
    const cl = G.minion({
      tag: "claude", x, y: 120, w: 112, h: 84, hp: 120, color: "#ff9a6a", face: -1, life: 17, cd: 1.2, hitCd: 0, k: ri(0, 4), hx: x, dash: 0, touch: 0,
      update(m) {
        m.hitCd = Math.max(0, m.hitCd - DT);
        const rg = G.boss ? G.boss.rage : 1;
        if (m.dash > 0) { // investida: "rodando Claude Code" na sua cara
          m.dash -= DT; m.x += m.dvx * DT; m.y += m.dvy * DT; m.touch = 14;
          if (Math.random() < .7) G.glyph({ txt: pick(TOKENS), x: m.x - m.face * 50, y: m.y + rnd(-20, 20), vx: 0, vy: 0, r: 9, dmg: 0, color: "#ffb08a", life: .35 });
          m.y = clamp(m.y, 90, FLOOR - 50);
          if (m.dash <= 0) m.touch = 0;
          return;
        }
        m.face = P.x < m.x ? -1 : 1;
        const want = clamp(P.x + (m.x > P.x ? 1 : -1) * 220, 90, W - 90); m.hx += (want - m.hx) * DT * 1.1;
        m.x += (m.hx - m.x) * 3 * DT; m.y += ((210 + Math.sin(m.t * 2) * 24) - m.y) * 3 * DT;
        m.cd -= DT;
        if (m.cd > 0) return;
        m.k = (m.k + 1) % 5; m.cd = 1.7 / rg;
        if (m.k === 0) { m.say("GERANDO FEEDBACK...", 1.2); A.sfx("token"); for (let r = 0; r < 2; r++) for (let i = -2; i <= 2; i++) { const [vx, vy] = aimV(m.x, m.y, 330 + r * 90, i * .2); proj({ kind: "paper", x: m.x, y: m.y, vx, vy, r: 13, dmg: 11, spin: 6, life: 3 }); } }
        else if (m.k === 1) { m.say("ANALISANDO SEU PERFIL...", 1.2); const low = P.y > FLOOR - 40; haz({ cx: W / 2, w: W, h: 46, by: low ? FLOOR : FLOOR - 112, fx: "beam", warn: .75, live: .3, dmg: 16, color: "#ff9a6a" }); haz({ cx: W / 2, w: W, h: 46, by: low ? FLOOR - 112 : FLOOR, fx: "beam", warn: 1.45, live: .3, dmg: 16, color: "#ff9a6a" }); }
        else if (m.k === 2) { m.say("AQUI ESTÁ UM PDI DE 40 PÁGINAS:", 1.4); for (let i = 0; i < 12; i++) { const x0 = clamp(P.x + (i - 6) * 62, 30, W - 30); if (Math.abs(x0 - P.x) < 40 && i % 3) continue; proj({ kind: "page", x: x0, y: -20 - i * 26, vx: 0, vy: 300, r: 14, dmg: 10, color: "#ff9a6a", life: 4 }); } }
        else if (m.k === 3) { m.say("CLARO! POSSO AJUDAR COM ISSO!", 1.2); A.sfx("zap"); for (let r = 0; r < 2; r++) for (let i = 0; i < 12; i++) { const a = i * TAU / 12 + r * .26; G.glyph({ txt: pick(TOKENS), x: m.x, y: m.y, vx: Math.cos(a) * (220 + r * 80), vy: Math.sin(a) * (220 + r * 80), r: 12, dmg: 10, color: "#ffb08a", life: 2.6 }); } }
        else { m.say("RODANDO CLAUDE CODE...", 1); A.sfx("claude"); fx.text(m.x, m.y - 70, "!", "#ff9a6a", 40, .45); const [vx, vy] = aimV(m.x, m.y, 760); m.dvx = vx; m.dvy = vy; m.dash = .55; m.cd = 1.4 / rg; }
      },
      onHit(m) { if (m.hitCd <= 0) { m.hitCd = 1.3; m.say(pick(CLAUDE_HIT), 1.2); } },
      onDie(m) {
        fx.text(m.x, m.y - 60, "CONTEXTO ESGOTADO...", "#ffb08a", 22, 1.4);
        const bb = G.boss; if (bb && !bb.dead && bb.def.name === "Edneide") { bb.say(pick(["CRAUDE?! VOLTA!", "CLAUDINHO, NÃÃÃO!", "VOU TER QUE PENSAR SOZINHA?!"]), 1.6); bb.extra.cd = 8; bb.stunNow(); }
      },
      onExpire(m) { fx.text(m.x, m.y - 60, "LIMITE DE USO ATINGIDO.", "#ffb08a", 20, 1.4); fx.bits(m.x, m.y, ["#ff9a6a", "#fff"], 14, 1, "star"); if (G.boss) G.boss.extra.cd = 6; },
      draw(c, m) { drawClaude(c, m.x, m.y, 1.35, m.t, m); }
    });
    return cl;
  }
  G.edneideSummon = function* (b, n) {
    n = Math.min(n, 2 - minionsOf("claude").length);
    if (n <= 0) { b.say("CRAUDE, CAPRICHA AÍ!", 1.2); yield .4; return; }
    b.extra.calls++; b.armor = true; b.countering = true; b.faceP(); b.setPose("cast", 20); b.say(pick(CHAMADAS), 1.9); A.sfx("claude");
    fx.flash(.3, "#ffb08a"); yield .45;
    for (let i = 0; i < n; i++) {
      const x = clamp(i === 0 ? b.x - b.face * 60 : W - b.x, 100, W - 100);
      haz({ cx: x, w: 90, h: 540, fx: "pillar", warn: .01, live: .35, dmg: 0, color: "#ff9a6a", silent: true });
      fx.ring(x, 220, 120, "#ff9a6a", .5, 8); fx.bits(x, 220, ["#ff9a6a", "#fff", "#ffd34d"], 24, 1.4, "star"); fx.shake(8);
      const cl = spawnClaude(b, x); cl.say(i === 0 ? "OLÁ! COMO POSSO AJUDAR?" : "OI, EU SOU O CLAUDINHO!", 1.6);
      if (n > 1) cl.hp = cl.maxHp = 90;
      yield .4;
    }
    b.armor = false; b.countering = false; yield .6;
  };

  const B = G.BOSSES = [];

  /* ============ 1 · FISCAL DO PAPEL ============ */
  B.push({
    face: "face-12", name: "Inaiara", title: "A Fiscal do Ponto", color: "#9a4a3a", color2: "#ff6a4a", hp: 300, poise: 42, s: 1.25, prop: "stamp", pref: 230, speed: 160,
    style: { shape: "suit", coat: "#8a4a3a", trim: "#c93b3b", pants: "#3a2a2a", boot: "#1c1210", skin: "#d9a07c", leg: 32, torso: 42, head: 68, sw: 26, ww: 18 },
    phases: [.66, .33], intro: "DIA DE FECHAMENTO... VOU ASSINAR SEU PONTO NA MARRA!", defeat: "MEU PONTO... FICOU... EM ABERTO...", phaseSay: ["FALTA INJUSTIFICADA!", "HORA EXTRA NÃO AUTORIZADA!"], recover: "MEU RELÓGIO QUEBROU!",
    grabSay: ["CADÊ SEU CRACHÁ?!", "PONTO BATIDO NA MARRA!"], throwSay: ["BANCO DE HORAS NEGATIVO!", "VAI PRA RUA!"],
    *brain(b) {
      const pontoCortado = function* () { // especial: relógio de ponto enlouquecido
        superFx(b, "PONTO CORTADO!"); yield .7;
        for (let r = 0; r < 3 + b.phase; r++) {
          b.faceP(); b.setPose("windup"); yield .3; b.setPose("slam"); quake(b, 10);
          wave(b.x - 30, -1, 300 + r * 60, { color: r % 2 ? "#ff6a4a" : "#ffd34d" }); wave(b.x + 30, 1, 300 + r * 60, { color: r % 2 ? "#ff6a4a" : "#ffd34d" });
          const x = clamp(P.x, 70, W - 70); haz({ cx: x, w: 100, h: 340, warn: .55, live: .2, dmg: 16, color: "#ff4a4a", onLive: () => { fx.shake(8); fx.text(x, FLOOR - 140, "BATEU!", "#ff6a6a", 22); A.sfx("boom"); } });
          yield .55;
        }
        yield .5;
      };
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
      const pick1 = b.takeSuper() ? pontoCortado : G.choose(b, [[carimbo, 0, 2], [deferido, 0, 2], [papelada, 0, 1.4], [investida, 0, 1.6]]);
      yield* pick1(); yield* rest(b, .55);
    }
  });

  /* ============ 2 · RAINHA DO TRAÇO ============ */
  B.push({
    face: "face-06", name: "Andreia", title: "A Psicóloga da Mente", color: "#6a3a9a", color2: "#c07aff", hp: 390, poise: 46, s: 1.2, prop: "brush", pref: 270, speed: 200, rage0: 1.15, heatMax: 4.2,
    style: { shape: "dress", coat: "#5a2f7a", trim: "#ffd34d", skin: "#c98a6a", boot: "#150f1c", leg: 30, torso: 42, head: 68, sw: 22, ww: 16, hem: 32, cape: "#2a1646" },
    phases: [.66, .33], intro: "DEITA NO DIVÃ... E ME CONTA COMO É PERDER PRA MIM.", defeat: "ACHO QUE... EU QUE PRECISO DE TERAPIA...", phaseSay: ["SUA MENTE É MINHA!", "ISSO É PROJEÇÃO SUA!"], recover: "ISSO FOI CATÁRTICO!",
    grabSay: ["VAMOS TRABALHAR ESSA AGRESSIVIDADE.", "RESPIRA... E VOA!"], throwSay: ["SESSÃO ENCERRADA!", "ALTA MÉDICA!"], missSay: "ERA SÓ UMA ILUSÃO...",
    setup(b) { b.extra.pull = 0; b.extra.supers = 0; b.extra.auraT = 0; },
    bodyHook(c, b, r, layer) { // aura de dano em área durante a sessão
      if (layer !== "back" || !G.room) return;
      const k = .5 + .5 * Math.sin(b.t * 6);
      c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = .25 + .2 * k; c.fillStyle = "#b06aff";
      c.beginPath(); c.ellipse(b.x, FLOOR - 70, 120, 90, 0, 0, TAU); c.fill(); c.restore();
      c.save(); c.strokeStyle = "#9a4aff"; c.globalAlpha = .6; c.lineWidth = 3; c.setLineDash([10, 8]); c.lineDashOffset = -b.t * 40;
      c.beginPath(); c.ellipse(b.x, FLOOR - 4, 120, 18, 0, 0, TAU); c.stroke(); c.restore();
    },
    update(b) {
      const e = b.extra, R = G.room;
      if (R && G.mode === "fight") { // SALA DE ATENDIMENTO: 30s presos com ela
        R.t -= DT; R.qT -= DT;
        if (R.qT <= 0) { R.q = pick(G.PERGUNTAS_PSI.filter(q => q !== R.q)); R.qT = 3; b.say(R.q, 2.6); A.sfx("tick"); }
        e.auraT -= DT;
        if (e.auraT <= 0 && Math.abs(P.x - b.x) < 125 && P.y > FLOOR - 170) { e.auraT = .7; if (G.hurtPlayer(8, b.x)) fx.text(P.x, P.y - 120, "PERTO DEMAIS!", "#c07aff", 18, .7); }
        if (R.t <= 0) {
          G.room = null; b.dmgTakenMul = 1; b.rage = Math.max(1, b.rage - .4);
          G.banner("FIM DA SESSÃO", "ALTA CONCEDIDA", "#c07aff", 1.3); b.say("NOSSO TEMPO ACABOU. ATÉ SEMANA QUE VEM.", 2); fx.flash(.6, "#fff");
        }
      }
      if (e.pull > 0) { e.pull -= DT; if (P.st !== "dash" && P.st !== "dead" && P.st !== "grabbed" && G.mode === "fight") P.x += sign(e.px - P.x) * 160 * DT; if (Math.random() < .6) fx.spark(e.px + rnd(-120, 120), FLOOR - rnd(20, 200), "#c07aff", 1, .4, Math.atan2(0, e.px - P.x)); }
    },
    // anti-spam: teleporta pras suas costas e te agarra
    counter(b) { return (function* () { b.countering = true; b.heat = 0; b.say("ATRÁS DE VOCÊ.", 1); yield* vanish(b, P.x - (P.dir || 1) * 95, .14); b.countering = false; yield* G.grabCounter(b); })(); },
    *brain(b) {
      const ilusao = function* () {
        b.setPose("cast"); b.say("QUAL DE NÓS É REAL?", 1.4); tell(b, "#c07aff"); yield .4;
        const spots = [170, 480, 790].sort(() => Math.random() - .5);
        yield* vanish(b, spots[0], .18);
        const n = 2 + (b.phase >= 2 ? 1 : 0);
        for (let i = 0; i < n; i++) {
          const sx = spots[1 + i] ?? rnd(100, W - 100);
          G.minion({ tag: "ilusao", x: sx, y: FLOOR - b.bh / 2, w: b.bw, h: b.bh, hp: 1, hideHp: true, color: "#c07aff", seed: rnd(0, 9), face: -1, life: 5.5,
            update(m) { m.face = P.x < m.x ? -1 : 1; m.cd = (m.cd ?? rnd(.6, 1.2)) - DT; if (m.cd <= 0) { m.cd = 1.4; const [vx, vy] = aimV(m.x, FLOOR - 120, 300); proj({ kind: "orb", x: m.x + m.face * 50, y: FLOOR - 120, vx, vy, r: 12, dmg: 9, color: "#c07aff", life: 3 }); A.sfx("shot"); } },
            onDie(m) { fx.text(m.x, FLOOR - 200, "ILUSÃO!", "#e0b0ff", 26, .9); A.sfx("glitch"); for (let k = 0; k < 6; k++) { const a = k * TAU / 6; proj({ kind: "orb", x: m.x, y: FLOOR - 100, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220, r: 11, dmg: 9, color: "#9a4aff", life: 2 }); } },
            draw(c, m) { const bb = G.boss, d = bb.def; const flick = Math.sin(m.t * 6 + m.seed) > .9 ? .45 : 1; G.drawRig(c, { x: m.x, y: FLOOR, dir: m.face, s: d.s, style: d.style, head: G.img[d.face], t: bb.t + m.seed, phase: 0, moving: 0, lean: bb.pose.lean, crouch: bb.pose.crouch, armF: bb.pose.armF, armB: bb.pose.armB, prop: { kind: d.prop, ang: bb.pose.propAng, scale: 1 }, flash: m.flash, alpha: flick }); } });
        }
        let t = 0; const hp0 = b.hp;
        while (t < 5.5 && b.hp === hp0) { t += DT; b.faceP(); b.setPose(Math.sin(t * 3) > 0 ? "point" : "cast"); if (Math.floor(t / 1.4) !== Math.floor((t - DT) / 1.4)) { const [vx, vy] = aimV(ox(b), oy(b), 300); proj({ kind: "orb", x: ox(b), y: oy(b), vx, vy, r: 12, dmg: 9, color: "#c07aff", life: 3 }); A.sfx("shot"); } yield 0; }
        for (const m of minionsOf("ilusao")) { m.dead = true; fx.bits(m.x, FLOOR - 100, ["#c07aff", "#fff"], 10, 1, "star"); }
        if (b.hp !== hp0) b.say("COMO VOCÊ SOUBE?!", 1);
        yield .4;
      };
      const teleporte = function* () {
        b.say("TELETRANSPORTE!", .8);
        for (let k = 0; k < 3 + b.phase; k++) {
          const side = Math.random() < .5 ? -1 : 1;
          yield* vanish(b, P.x + side * 140, .12); b.faceP(); tell(b, "#c07aff"); b.setPose("windup");
          haz({ cx: b.x + b.face * 80, w: 190, h: 150, warn: .36 / b.rage, live: .16, dmg: 14, color: "#b06aff", silent: true });
          yield .36 / b.rage; b.setPose("slam"); fx.slash(b.x + b.face * 20, FLOOR - 90, b.face, 120, -1.6, 1, "#b06aff", .25, 50); A.sfx("heavy"); yield .22;
        }
        yield .5;
      };
      const inversao = function* () {
        b.faceP(); b.setPose("taunt"); b.say("ESQUERDA É DIREITA AGORA.", 1.5); tell(b, "#e0b0ff"); yield .6;
        G.invert(3.5 + b.phase); fx.ring(P.x, P.y - 60, 140, "#c07aff", .5, 8);
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-120, 120), 60, W - 60); haz({ cx: x, w: 70, h: 520, fx: "pillar", warn: .9 / b.rage, live: .22, dmg: 14, color: "#b06aff", onLive: () => fx.shake(5) }); yield .6 / b.rage; }
        yield .6;
      };
      const hipnose = function* () {
        b.setPose("cast"); b.say("OLHE PARA O PÊNDULO...", 1.4); tell(b, "#c07aff"); yield .4;
        const px = clamp(b.x + b.face * 160, 120, W - 120); b.extra.px = px; b.extra.pull = 2.4;
        const orb = proj({ kind: "orb", x: px, y: FLOOR - 150, vx: 0, vy: 0, r: 26, dmg: 0, color: "#c07aff", life: 2.6, step(o) { o.r = 24 + Math.sin(o.t * 12) * 5; } });
        for (let i = 0; i < 5 + b.phase * 2; i++) { const a = i * 1.1; A.sfx("zap"); proj({ kind: "orb", x: px, y: FLOOR - 150, vx: Math.cos(a) * 200, vy: Math.abs(Math.sin(a)) * 160 + 40, r: 11, dmg: 10, color: "#e0b0ff", life: 2.4 }); yield .4; }
        haz({ cx: px, w: 200, h: 200, fx: "circle", warn: .25, live: .25, dmg: 16, color: "#9a4aff", onLive: () => { fx.shake(10); A.sfx("boom"); } });
        yield .6; b.extra.pull = 0;
      };
      const telecinese = function* () {
        b.faceP(); b.setPose("cast"); b.say("DEITA NO DIVÃ!", 1.2); tell(b); yield .4;
        const n = 2 + b.phase;
        for (let i = 0; i < n; i++) {
          const x0 = clamp(P.x + rnd(-200, 200), 60, W - 60);
          proj({ kind: "glyph", txt: "🛋️", x: x0, y: FLOOR - 20, vx: 0, vy: 0, r: 22, dmg: 13, color: "#c07aff", life: 4,
            step(o) { if (o.t < .8) { o.vy = -180; o.vx = 0; o.rot = Math.sin(o.t * 30) * 2; } else if (!o.go) { o.go = 1; const v = aimV(o.x, o.y, 520); o.vx = v[0]; o.vy = v[1]; A.sfx("shot"); } } });
          yield .35;
        }
        yield 1;
      };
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
      const surto = function* () { // especial: colapso mental total
        superFx(b, "COLAPSO MENTAL!"); yield .6;
        G.invert(3); yield* teleporte(); yield* ilusao();
      };
      /* ===== ESPECIAL: SALA DE ATENDIMENTO (30s presos numa sala branca) ===== */
      const sala = function* () {
        superFx(b, "SALA DE ATENDIMENTO"); yield .6;
        G.room = { t: 30, x0: 180, x1: 780, q: "VAMOS COMEÇAR A SESSÃO.", qT: 3, fade: 0 };
        fx.flash(1, "#fff"); A.sfx("phase"); G.clearThreats(); G.killMinions();
        P.x = clamp(P.x, 230, 730); b.x = P.x < 480 ? 690 : 270; b.faceP();
        b.rage += .4; b.dmgTakenMul = .6;
        b.say("SENTA. VAMOS CONVERSAR.", 1.8); yield .9;
      };
      const ondas = function* () { // ondas mentais em área: pule!
        b.setPose("taunt"); tell(b, "#c07aff"); b.say("RESPIRA FUNDO...", 1); yield .45 / b.rage;
        for (let k = 0; k < 3; k++) {
          const w = 240 + k * 200;
          haz({ cx: b.x, w, h: 100, fx: "circle", warn: .5 / b.rage, live: .2, dmg: 16, color: k % 2 ? "#e0b0ff" : "#9a4aff", onLive: () => { fx.shake(8); A.sfx("zap"); } });
          yield .42 / b.rage;
        }
        fx.text(P.x, P.y - 150, "PULE AS ONDAS!", "#e0b0ff", 18, .8); yield .5;
      };
      const zonas = function* () {
        b.setPose("cast"); b.say("ONDE DÓI?", 1); yield .3;
        for (let i = 0; i < 4 + b.phase; i++) { const x = clamp(P.x + rnd(-90, 90), 220, 740); haz({ cx: x, w: 140, h: 220, fx: "circle", warn: .7 / b.rage, live: .22, dmg: 16, color: "#b06aff", onLive: () => { fx.shake(6); A.sfx("boom"); } }); yield .38 / b.rage; }
        yield .4;
      };
      const feixe = function* () {
        b.faceP(); b.setPose("point"); b.say("E POR QUE VOCÊ PULOU?", 1.2); tell(b, "#c07aff"); yield .3;
        haz({ cx: W / 2, w: W, h: 46, by: FLOOR, fx: "beam", warn: .65 / b.rage, live: .25, dmg: 16, color: "#9a4aff" }); yield .8 / b.rage;
        haz({ cx: W / 2, w: W, h: 50, by: FLOOR - 112, fx: "beam", warn: .55 / b.rage, live: .25, dmg: 16, color: "#c07aff" }); yield .7;
      };
      const mente = function* () {
        b.setPose("cast"); A.sfx("glitch"); yield .25;
        for (let r = 0; r < 2 + b.phase; r++) { for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + r * .3; proj({ kind: "orb", x: b.x, y: FLOOR - 110, vx: Math.cos(a) * 240, vy: Math.sin(a) * 240, r: 11, dmg: 10, color: "#c07aff", life: 2.5 }); } yield .55 / b.rage; }
        yield .3;
      };
      if (G.room) { // dentro da sessão: só ataques da sala
        if (b.superQ) b.superQ = false;
        const q = G.choose(b, [[ondas, 0, 2], [zonas, 0, 1.6], [feixe, 0, 1.4], [mente, 0, 1.4], [teleporte, 0, 1.2]]);
        yield* q(); yield* rest(b, .2); return;
      }
      const sup = b.takeSuper() ? (b.extra.supers++ === 0 ? sala : surto) : null;
      const p = sup || G.choose(b, [[beams, 0, 1.2], [pilares, 0, 1], [rabisco, 0, 1], [pincelada, 0, 1], [obra, 2, 1.2], [ilusao, 0, 2], [teleporte, 0, 2], [inversao, 1, 1.6], [hipnose, 0, 1.4], [telecinese, 0, 1.4]]);
      yield* p(); yield* rest(b, .4);
    }
  });

  /* ============ 3 · DONA DO CAPRICHO ============ */
  B.push({
    face: "face-05", name: "Neiva", title: "A Recrutadora Implacável", color: "#3a7a5a", color2: "#9affc8", hp: 360, poise: 44, s: 1.2, prop: "chalk", pref: 250, speed: 180,
    style: { shape: "suit", coat: "#2f6a4a", trim: "#f3f1e6", pants: "#1a3a2a", boot: "#150f1c", skin: "#d9a07c", leg: 32, torso: 42, head: 68, sw: 24, ww: 17, collar: "#f3f1e6" },
    phases: [.66, .33], intro: "ME DÁ UM ABRAÇO... VOU QUEBRAR TODAS AS SUAS COSTELAS!", defeat: "VOCÊ... ESTÁ... CONTRATADO...", phaseSay: ["ENTREVISTA ELIMINATÓRIA!", "DINÂMICA DE GRUPO!"], recover: "PERDI O CURRÍCULO!",
    grabSay: ["VOCÊ NÃO PASSOU NA DINÂMICA!", "PERFIL NÃO ADERENTE!"], throwSay: ["AGUARDE NOSSO CONTATO!", "REPROVADO!"],
    *brain(b) {
      const FALAS = ["EU TINHA EXPERIÊNCIA!", "ERA MEU PRIMEIRO EMPREGO!", "NUNCA ME LIGARAM DE VOLTA...", "PEDIRAM 5 ANOS DE EXPERIÊNCIA!", "AGUARDE NOSSO CONTATO...", "EU FIZ TODAS AS DINÂMICAS!", "ME VIRAM SÓ PELO LINKEDIN!", "PERFIL NÃO ADERENTE?!", "EU SÓ QUERIA ESTÁGIO!", "MANDEI 300 CURRÍCULOS!"];
      const TIES = ["#d33", "#36c", "#3a3", "#c90", "#93c"];
      const fantasma = (x, y) => G.minion({
        tag: "fantasma", x: clamp(x, 40, W - 40), y, w: 50, h: 80, hp: 14, color: "#bcd4ff", seed: rnd(0, 9), tie: pick(TIES), face: -1, life: 10, touch: 11, st: "drift", stT: 0,
        update(m) {
          m.stT += DT; m.face = P.x < m.x ? -1 : 1;
          if (m.st === "drift") {
            m.x += sign(P.x - m.x) * 55 * DT; m.y += ((P.y - 70) - m.y) * .6 * DT;
            if (m.stT > 1.6 + m.seed * .15 && Math.abs(P.x - m.x) < 320) { m.st = "lunge"; m.stT = 0; const v = aimV(m.x, m.y, 430); m.vx = v[0]; m.vy = v[1]; m.say(pick(FALAS), 1.4); A.sfx("ghost"); }
          } else if (m.st === "lunge") {
            m.x += m.vx * DT; m.y += m.vy * DT; if (Math.random() < .5) fx.parts.push({ k: "blob", x: m.x, y: m.y, vx: 0, vy: 0, life: .3, max: .3, r: 10, col: "rgba(190,215,255,.6)" });
            if (m.stT > .7) { m.st = "drift"; m.stT = -rnd(0, .6); }
          }
          m.y = clamp(m.y, 120, FLOOR - 40);
        },
        onDie(m) { fx.text(m.x, m.y - 50, pick(["ENFIM... CONTRATADO.", "VOU FAZER CONCURSO.", "TCHAU, RH."]), "#bcd4ff", 16, 1.2); },
        draw(c, m) { drawGhost(c, m); }
      });
      const invocar = function* (n) {
        b.setPose("cast"); b.say(pick(["BANCO DE TALENTOS!", "VOLTEM, REPROVADOS!", "PROCESSO SELETIVO DO ALÉM!"]), 1.4); tell(b, "#bcd4ff"); A.sfx("ghost"); yield .5;
        const ja = minionsOf("fantasma").length;
        for (let i = 0; i < Math.min(n, 5 - ja); i++) { const x = rnd(80, W - 80); fx.ring(x, FLOOR - 10, 60, "#bcd4ff", .5, 5); fx.bits(x, FLOOR - 20, ["#bcd4ff", "#fff"], 10, 1, "star"); fantasma(x, FLOOR - 60); yield .25; }
        yield .5;
      };
      const fantasmas = function* () { yield* invocar(2 + b.phase); };
      const massa = function* () { // especial
        superFx(b, "PROCESSO SELETIVO EM MASSA!"); yield .6;
        yield* invocar(5);
        for (let i = 0; i < 4; i++) { const x = clamp(P.x + rnd(-40, 40), 80, W - 80); haz({ cx: x, w: 170, h: 170, fx: "circle", warn: .8, live: .25, dmg: 16, color: "#f3f1e6", onLive: () => { fx.shake(7); A.sfx("boom"); } }); yield .6; }
      };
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
      const vivos = minionsOf("fantasma").length;
      const p = b.takeSuper() ? massa : G.choose(b, [[circulos, 0, 2], [amarelinha, 0, 2], [bomba, 0, 1.6], [chuva, 1, 1.4], [fantasmas, 0, vivos >= 3 ? .3 : 2.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 4 · CRÍTICA DA BORRACHA ============ */
  B.push({
    face: "face-07", name: "Debora", title: "A Impostora do Atestado", color: "#d07a90", color2: "#ffb0c0", hp: 380, poise: 46, s: 1.3, prop: "eraser", pref: 240, speed: 150,
    style: { shape: "suit", coat: "#e8eef4", trim: "#5ab0e8", pants: "#3a4a66", collar: "#fff", boot: "#1b1626", skin: "#c98a6a", leg: 32, torso: 44, head: 68, sw: 30, ww: 20 },
    phases: [.66, .33], intro: "ATESTADO? O MEU É VÁLIDO... O SEU VAI SER DE ÓBITO!", defeat: "VOU... PEDIR... ATESTADO...", phaseSay: ["VOU TE AFASTAR!", "APTO? INAPTO!"], recover: "MEU CRM SUMIU!",
    grabSay: ["DEIXA EU TE EXAMINAR!", "ABRE A BOCA E DIZ AAA!"], throwSay: ["15 DIAS DE AFASTAMENTO!", "INAPTO!"],
    *brain(b) {
      const coletivo = function* () { // especial
        superFx(b, "ATESTADO COLETIVO!"); yield .6;
        const safe = ri(0, 3);
        for (let i = 0; i < 4; i++) if (i !== safe) haz({ cx: 120 + i * 240, w: 200, h: 10, fx: "hole", hole: true, warn: 1.1, live: 3.2, dmg: 0, color: "#ff8aa8", silent: true });
        fx.text(120 + safe * 240, FLOOR - 120, "AQUI!", "#7affc0", 26, 1.2); yield 1.3;
        for (let i = 0; i < 14; i++) { proj({ kind: "crumb", x: rnd(40, W - 40), y: -20, vx: rnd(-40, 40), vy: 240, g: 260, r: 10, dmg: 8, spin: 8, color: i % 2 ? "#f09aa8" : "#8ab0e0", life: 4 }); yield .12; }
        yield 1;
      };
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
      const p = b.takeSuper() ? coletivo : G.choose(b, [[rolagem, 0, 2], [apagao, 0, 2], [quicante, 0, 1.4], [migalhas, 0, 1.4], [pulo, 0, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 5 · CHEFA DO GLITTER (voadora) ============ */
  B.push({
    face: "face-02", name: "Geisa", title: "A Rainha da Pista", color: "#d03aa8", color2: "#ff9aee", hp: 400, poise: 46, s: 1.15, prop: "wand", fly: true, hover: 120, pref: 300, speed: 200,
    style: { shape: "dress", coat: "#e84bc4", trim: "#ffd6fb", skin: "#d49a7a", boot: "#8a2a7a", leg: 28, torso: 42, head: 68, sw: 22, ww: 15, hem: 30, cape: "#7a1a8a" },
    phases: [.66, .33], intro: "TÁ NA HORA... DO POSTE MIJAR NO CACHORRO!", defeat: "A FESTA... ACABOU...", phaseSay: ["AGORA É FUNK!", "NINGUÉM PARA A FESTA!"], recover: "TROPECEI NO SALTO!",
    setup(b) { b.def.fly && (b.h = 700); },
    grabSay: ["VEM DANÇAR COMIGO!", "SEGURA NA MÃO!"], throwSay: ["GIRA, GIRA!", "SAI DA PISTA!"],
    *brain(b) {
      const baile = function* () { // especial
        superFx(b, "BAILE DA RAINHA!"); yield .5;
        yield* b.go(W / 2, 200, .5);
        for (let r = 0; r < 3; r++) {
          for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + r * .3; proj({ kind: "star", x: b.x, y: FLOOR - b.h - 90, vx: Math.cos(a) * 260, vy: Math.sin(a) * 260, r: 12, dmg: 10, spin: 6, color: ["#ff6bd6", "#6be0ff", "#ffe36b"][i % 3], life: 3 }); }
          A.sfx("zap"); fx.ring(b.x, FLOOR - b.h - 90, 120, "#ff9aee", .4, 6);
          const x = clamp(P.x, 90, W - 90); haz({ cx: x, w: 170, h: 200, fx: "circle", warn: .7, live: .3, dmg: 15, color: "#ffe36b" });
          yield .9;
        }
        yield .4;
      };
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
      const p = b.takeSuper() ? baile : G.choose(b, [[chuva, 0, 1.8], [mergulho, 0, 2], [holofote, 0, 1.6], [orbes, 0, 1.8]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 6 · AUDITORA DO RABISCO ============ */
  B.push({
    face: "face-10", name: "João", title: "O Jovem Aprendiz do Código", color: "#2a6aa8", color2: "#7fd8ff", hp: 500, poise: 50, s: 1.2, prop: "ruler", propScale: 1, pref: 260, speed: 250, rage0: 1.25, heatMax: 4.1, dmgMul: 1.05,
    style: { shape: "suit", coat: "#24467a", trim: "#7fd8ff", pants: "#14284a", boot: "#0c1628", skin: "#d49a7a", leg: 32, torso: 42, head: 68, sw: 24, ww: 17, collar: "#e8f4ff" },
    phases: [.66, .33], intro: "VOCÊ É MEU IRMÃO... MAS SÓ PODE EXISTIR UM VIBECODER NESSA EMPRESA!", defeat: "GIT REVERT... GIT REVERT...", phaseSay: ["VOU REFATORAR VOCÊ!", "DEPLOY EM PRODUÇÃO!"], recover: "SEGMENTATION FAULT!",
    grabSay: ["GIT REVERT EM VOCÊ!", "CTRL+Z!", "CATCH (VOCÊ)!"], throwSay: ["THROW NEW ERROR!", "RM -RF VOCÊ!"], missSay: "NULL POINTER?!",
    setup(b) { b.extra.ghosts = []; },
    bodyHook(c, b, r, layer) { // rastros de "Ctrl+C Ctrl+V"
      if (layer !== "back") return;
      for (const g of b.extra.ghosts) { g.life -= 1 / 60; G.drawRig(c, Object.assign({}, r, { x: g.x, dir: g.face, alpha: clamp(g.life * 2, 0, .5), tint: { c: "#4ac8ff", a: .6 }, flash: 0 })); }
      b.extra.ghosts = b.extra.ghosts.filter(g => g.life > 0);
    },
    *brain(b) {
      const CODE = ["{ }", "</>", "=>", ";", "01", "if", "NaN", "!==", "[]", "null", "404", "&&"];
      const codigo = function* () {
        b.setPose("cast"); b.say("CHUVA DE CÓDIGO!", 1); tell(b, "#7fd8ff"); A.sfx("glitch"); yield .35;
        const gap = clamp(P.x + rnd(-60, 60), 80, W - 80);
        for (let w = 0; w < 2 + b.phase; w++) {
          for (let i = 0; i < 15; i++) { const x = 30 + i * 64 + (w % 2) * 32; if (Math.abs(x - gap) < 70) continue; G.glyph({ txt: pick(CODE), x, y: -20 - (i % 3) * 26, vx: 0, vy: 360 + w * 40, r: 13, dmg: 10, color: w % 2 ? "#7dffa8" : "#7fd8ff", life: 3 }); }
          yield .6;
        }
        yield .3;
      };
      const ctrlv = function* () {
        b.say("CTRL+C... CTRL+V!", 1.1); A.sfx("glitch");
        for (let k = 0; k < 3 + b.phase; k++) {
          b.extra.ghosts.push({ x: b.x, face: b.face, life: .6 });
          const side = P.x > W / 2 ? -1 : 1, tx = clamp(P.x + side * 220, 70, W - 70);
          b.x = tx; b.faceP(); fx.ring(b.x, FLOOR - 90, 70, "#7fd8ff", .25, 4); tell(b, "#7fd8ff"); b.setPose("windup"); yield .3 / b.rage;
          b.setPose("charge"); const dir = b.face, z = melee(b, 40, 110, 150, 1, 13); let d = 0; b.moving = 1;
          while (d < 380 && b.x > 70 && b.x < W - 70) { const sp = 900 * DT; b.x += dir * sp; d += sp; b.phaseW += DT * 30; if (Math.floor(d / 60) !== Math.floor((d - sp) / 60)) b.extra.ghosts.push({ x: b.x, face: dir, life: .35 }); yield 0; }
          endHaz(z); b.moving = 0; G.glyph({ txt: pick(CODE), x: b.x, y: FLOOR - 120, vx: dir * 420, vy: 0, r: 14, dmg: 9, color: "#7fd8ff", life: 2 }); yield .12;
        }
        b.setPose("idle"); yield .4;
      };
      const miniClaude = (x, y) => G.minion({
        tag: "mini", x, y, w: 56, h: 44, hp: 14, color: "#ff9a6a", face: -1, life: 7, cd: rnd(.4, 1),
        update(m) { m.face = P.x < m.x ? -1 : 1; m.x += ((m.hx ?? x) + Math.sin(m.t * 2 + x) * 40 - m.x) * 2 * DT; m.y = y + Math.sin(m.t * 3 + x) * 14; m.cd -= DT; if (m.cd <= 0) { m.cd = 1.1; const [vx, vy] = aimV(m.x, m.y, 330); G.glyph({ txt: pick(TOKENS), x: m.x, y: m.y, vx, vy, r: 11, dmg: 8, color: "#ffb08a", life: 3 }); A.sfx("token"); } },
        onDie(m) { fx.text(m.x, m.y - 40, pick(["CONTEXTO ESGOTADO", "RATE LIMIT!", "TIMEOUT"]), "#ffb08a", 16, 1); },
        draw(c, m) { drawClaude(c, m.x, m.y, .6, m.t, m); }
      });
      const agentes = function* () {
        b.setPose("cast"); b.say("RODANDO " + (3 + b.phase) + " AGENTES EM PARALELO!", 1.6); tell(b, "#ff9a6a"); A.sfx("claude"); yield .6;
        for (let i = 0; i < 3 + b.phase - minionsOf("mini").length; i++) { const x = 140 + i * 210 + rnd(-30, 30), y = rnd(150, 260); fx.ring(x, y, 60, "#ff9a6a", .4, 5); miniClaude(x, y); yield .2; }
        yield .5;
      };
      const forcePush = function* () {
        b.faceP(); b.setPose("windup"); b.say("GIT PUSH --FORCE!", 1.3); tell(b, "#ff5a5a"); yield .5 / b.rage;
        const dir = b.face; b.setPose("slam"); A.sfx("zap"); fx.shake(8);
        haz({ cx: b.x + dir * 60, w: 90, h: 540, fx: "pillar", warn: .25, live: 2.2, vx: dir * 520, dmg: 16, color: "#ff5a5a" });
        fx.text(P.x, P.y - 150, "ESQUIVE ATRAVÉS!", "#ffe17d", 20, 1);
        yield 1.3;
      };
      const deploy = function* () { // especial
        superFx(b, "DEPLOY NA SEXTA-FEIRA!"); A.sfx("glitch"); yield .6;
        yield* agentes(); yield* codigo(); yield* ctrlv();
      };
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
      const nMini = minionsOf("mini").length;
      const p = b.takeSuper() ? deploy : G.choose(b, [[grade, 0, 1], [medicao, 0, 1], [checklist, 1, 1], [assinatura, 0, 1], [codigo, 0, 2], [ctrlv, 0, 2.2], [agentes, 0, nMini ? .2 : 1.8], [forcePush, 0, 1.4]]);
      yield* p(); yield* rest(b, .3);
    }
  });

  /* ============ 7 · DIRETORA DO CAPRICHO ============ */
  B.push({
    face: "face-04", name: "Leo", title: "O Rei dos Papéis", color: "#9a5a3a", color2: "#ffc86a", hp: 440, poise: 48, s: 1.22, prop: "folder", pref: 240, speed: 175,
    style: { shape: "suit", coat: "#7a2f3a", trim: "#e8c06a", pants: "#3a1a22", boot: "#150f1c", skin: "#d49a7a", leg: 32, torso: 42, head: 68, sw: 25, ww: 18, collar: "#f4ead0" },
    phases: [.66, .33], intro: "EU SOU DE BOA, MANO... NA REAL, NEM SEI POR QUE A GENTE TÁ BRIGANDO.", defeat: "ATCHIM... SAÚDE... TCHAU...", phaseSay: ["ESSA POEIRA... A... AAA...", "ARQUIVO DE 1987! ATCHIM!"], recover: "SAÚDE! OBRIGADO.",
    // anti-spam: espirra na sua cara
    counter(b) { return (function* () { b.countering = true; b.armor = true; b.heat = 0; yield* G.leoSneeze(b, true); b.armor = false; b.countering = false; })(); },
    *brain(b) {
      const espirroGrande = function* () { yield* G.leoSneeze(b, false); };
      const poeira = function* () {
        b.faceP(); b.setPose("slam"); b.say("ARQUIVO MORTO DE 1987!", 1.2); tell(b, "#c8bca0"); yield .4; quake(b, 8);
        for (let i = 0; i < 5 + b.phase * 2; i++) proj({ kind: "dust", x: b.x + rnd(-60, 60), y: FLOOR - rnd(40, 160), vx: rnd(-120, 120), vy: rnd(-40, 10), r: 20, dmg: 7, color: "rgba(200,190,160,.85)", life: 3.6, step(o) { o.vx *= .985; o.vy = Math.sin(o.t * 2) * 30; } });
        yield .6; b.say("A... A...", .8); A.sfx("sneezeIn"); yield .6;
        yield* G.leoSneeze(b, false, true);
      };
      const alergia = function* () { // especial
        superFx(b, "ALERGIA TOTAL!"); yield .6;
        for (let k = 0; k < 3; k++) { yield* G.leoSneeze(b, false, true); b.x = clamp(W - b.x, 90, W - 90); fx.ring(b.x, FLOOR - 90, 80, "#ffc86a", .3, 5); }
        yield .4;
      };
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
      const p = b.takeSuper() ? alergia : G.choose(b, [[pastas, 0, 1.6], [grampo, 0, 1.5], [gavetas, 0, 1.5], [despacho, 0, 1.4], [espirroGrande, 0, 2.2], [poeira, 0, 1.6]]);
      yield* p();
      if (Math.random() < .22) { b.say("A... ATCHIM!", .7); A.sfx("sneeze"); fx.dust(b.x + b.face * 40, FLOOR - 100, 8, "#d8cfb8", 1); b.setPose("charge"); yield .25; } // espirro involuntário
      yield* rest(b, .45);
    }
  });

  /* ============ 8 · MESTRE DA CANETA PERDIDA (escuro) ============ */
  B.push({
    face: "face-11", name: "Arline", title: "A Misteriosa Importante", color: "#4a3a8a", color2: "#9a8aff", hp: 460, poise: 50, s: 1.22, prop: "pen", pref: 260, speed: 190, dark: true,
    style: { shape: "suit", coat: "#2a2a50", trim: "#9a6be0", pants: "#14142a", boot: "#0a0a18", skin: "#d9a07c", leg: 32, torso: 42, head: 68, sw: 24, ww: 17, cape: "#1a1a38", collar: "#9a6be0" },
    phases: [.66, .33], intro: "SEI LÁ, SOU NOVA AQUI... SÓ TÔ NA ONDA DE BRIGAR COM VOCÊ!", defeat: "NOVA AQUI... E JÁ APANHEI...", phaseSay: ["NINGUÉM SABE O QUE EU FAÇO!", "APAGUEI A LUZ!"], recover: "ACENDERAM A LUZ?!",
    onPhase(b) { G.arena.darkMul = [1, .78, .6][b.phase] || .6; },
    setup(b) { G.arena.darkMul = 1; },
    grabSay: ["PSIU. NINGUÉM VIU NADA.", "ISSO É CONFIDENCIAL."], throwSay: ["ESQUECE QUE ME VIU!", "SIGILO ABSOLUTO!"],
    *brain(b) {
      const apagao = function* () { // especial
        superFx(b, "APAGÃO TOTAL!"); G.arena.darkMul = .45; yield .6;
        for (let k = 0; k < 4; k++) {
          const side = Math.random() < .5 ? -1 : 1, tx = clamp(P.x + side * 160, 70, W - 70);
          b.untouchable = true; b.vis = false; yield .25;
          haz({ cx: tx - side * 80, w: 190, h: 160, warn: .5, live: .2, dmg: 16, color: "#9a8aff" });
          b.x = tx; b.faceP(); b.vis = true; b.alpha = .15; b.lit = .3; b.setPose("windup"); yield .5;
          b.alpha = 1; b.untouchable = false; b.setPose("slam"); b.lit = 1; fx.slash(b.x + b.face * 30, FLOOR - 90, b.face, 120, -1.5, 1.1, "#9a8aff", .3, 50); A.sfx("heavy"); yield .35;
        }
        G.arena.darkMul = [1, .78, .6][b.phase] || .6; yield .4;
      };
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
      const p = b.takeSuper() ? apagao : G.choose(b, [[boomerang, 0, 2], [sumico, 0, 2], [chuvaPen, 0, 1.6], [vaga, 0, 1.4]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 9 · GUARDIÃO DO CADERNO ============ */
  B.push({
    face: "face-03", name: "Jessica", title: "A Futura Chefa do RH", color: "#9a6a3a", color2: "#ffd89a", hp: 480, poise: 52, s: 1.35, prop: "book", pref: 270, speed: 140,
    style: { shape: "bulk", coat: "#7a4a2a", trim: "#f4ead0", pants: "#3a2418", boot: "#150f1c", skin: "#d9a07c", leg: 32, torso: 46, head: 66, sw: 32, ww: 22 },
    phases: [.66, .33], intro: "AMIGO... EU VOU LHE MATAR. CADÊ MINHA PLANILHA?!", defeat: "AMIGO... A PLANILHA... TAVA NO DRIVE...", phaseSay: ["AMIGO... AGORA EU VOU LHE MATAR.", "AMIGO, VOU LHE MATAR! COM CLT!"], recover: "AMIGO... ME DÁ UM MINUTO.",
    grabSay: ["AMIGO, VOU LHE MATAR!", "AMIGO... VEM CÁ."], throwSay: ["ARTIGO 482!", "JUSTA CAUSA, AMIGO!"], throwDmg: 16, dmgMul: 1.05,
    *brain(b) {
      const amigo = function* (reps) {
        b.faceP(); b.setPose("taunt"); b.say("AMIGO...", 1); yield .7 / b.rage;
        b.say("...VOU LHE MATAR!", 1.3); fx.flash(.25, "#ff3a3a"); A.sfx("roar"); tell(b, "#ff3a3a"); b.setPose("windup"); b.armor = true; yield .35 / b.rage;
        for (let k = 0; k < (reps || 1 + (b.phase >= 1 ? 1 : 0)); k++) {
          b.faceP(); const dir = b.face; b.setPose("charge"); const z = melee(b, 56, 150, 130, 3, 19); let d = 0; b.moving = 1;
          while (d < 720 && b.x > 80 && b.x < W - 80) { const sp = 760 * b.rage * DT; b.x += dir * sp; d += sp; b.phaseW += DT * 24; if (Math.random() < .5) fx.bits(b.x, FLOOR - 80, ["#f4ead0", "#fff"], 1, .8, "rect"); yield 0; }
          endHaz(z); b.moving = 0; b.setPose("slam"); quake(b, 12);
          haz({ cx: b.x + dir * 60, w: 200, h: 300, warn: .01, live: .2, dmg: 16, color: "#ffd89a", silent: true });
          wave(b.x - 30, -1, 380, { color: "#ffd89a" }); wave(b.x + 30, 1, 380, { color: "#ffd89a" });
          yield .4;
        }
        b.armor = false; yield .5;
      };
      const amigoUma = function* () { yield* amigo(); };
      const deVerdade = function* () { // especial
        superFx(b, "AMIGO, VOU LHE MATAR!"); yield .7; yield* amigo(3);
        b.setPose("cast"); b.say("CORTINA DE PÁGINAS!", 1); haz({ cx: -30, w: 40, h: 108, fx: "wall", warn: .6, live: 3.2, vx: 210, dmg: 15, color: "#f4ead0", silent: true }); haz({ cx: W + 30, w: 40, h: 108, fx: "wall", warn: .6, live: 3.2, vx: -210, dmg: 15, color: "#f4ead0", silent: true }); yield 2.6;
      };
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
      const p = b.takeSuper() ? deVerdade : G.choose(b, [[cortina, 0, 1.6], [silencio, 0, 1.5], [fechado, 0, 1.6], [folhas, 0, 1.2], [amigoUma, 0, 2.4]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 10 · MINISTRA DA ARTE (piso escorregadio) ============ */
  B.push({
    face: "face-09", name: "Edneide", title: "A Chefa do RH", color: "#b8435a", color2: "#ffd34d", hp: 540, poise: 54, s: 1.2, prop: "book", pref: 280, speed: 200, rage0: 1.12,
    style: { shape: "dress", coat: "#b8435a", trim: "#ffd34d", skin: "#9a6a4a", boot: "#150f1c", leg: 30, torso: 42, head: 70, sw: 22, ww: 16, hem: 32, cape: "#6a1f3a" },
    phases: [.66, .33], intro: "VOCÊ TÁ USANDO OS CRÉDITOS DO MEU CLAUDINHO?! VAI PAGAR POR ISSO!", defeat: "CRAUDE... ME AJUDA... CRAUDE...", phaseSay: ["FEEDBACK DIFÍCIL!", "PLANO DE MELHORIA!"], recover: "PERDI O FEEDBACK!",
    grabSay: ["VAMOS TER UMA CONVERSA DIFÍCIL.", "SALA DO RH. AGORA."], throwSay: ["DESLIGADO!", "SEM AVISO PRÉVIO!"],
    setup(b) { Object.assign(b.extra, { burst: 0, cd: 2, wantClaude: false, calls: 0, marks: [.85, .5, .2] }); },
    onHurt(b, d) {
      const e = b.extra; e.burst += d;
      // tomou muito dano: chama o Claude ao passar de 85%, 50% e 20% de vida
      while (e.marks.length && b.hp / b.maxHp < e.marks[0]) { e.marks.shift(); if (!G.minions.some(m => m.tag === "claude")) e.wantClaude = true; }
    },
    update(b) {
      const e = b.extra;
      e.burst = Math.max(0, e.burst - 9 * DT); e.cd = Math.max(0, e.cd - DT);
      if (!e.wantClaude && e.cd <= 0 && e.burst >= 38 && !G.minions.some(m => m.tag === "claude")) e.wantClaude = true;
      if (e.wantClaude && b.stun <= 0 && b.inv <= 0 && !b.countering && !b.intro && G.mode === "fight") { e.wantClaude = false; e.burst = 0; e.cd = 12; b.interrupt(G.edneideSummon(b, 1)); }
    },
    *brain(b) {
      const cols = ["#e84b65", "#4b7be8", "#f2c93c", "#3cc47c", "#a64be8"];
      const digitando = function* () { // enquanto o Claude luta, ela digita prompts
        b.setPose("cast"); b.say(pick(["DIGITANDO PROMPT...", "CRAUDE, CAPRICHA!", "ISSO, CLAUDINHO!", "AGORA REESCREVE MAIS FORMAL..."]), 1.4);
        yield .9;
        b.faceP(); b.setPose("throw"); for (let i = 0; i < 2 + b.phase; i++) { const [vx, vy] = aimV(ox(b), oy(b), 380, (i - .5) * .25); G.glyph({ txt: "✉", x: ox(b), y: oy(b), vx, vy, r: 15, dmg: 10, color: "#4b7be8", life: 3 }); } A.sfx("token");
        yield .7;
      };
      const dupla = function* () { // especial
        superFx(b, "CRAUDE E CLAUDINHO!"); yield .6; yield* G.edneideSummon(b, 2);
      };
      if (b.takeSuper()) { yield* dupla(); yield* rest(b, .4); return; }
      if (G.minions.some(m => m.tag === "claude")) { yield* digitando(); yield* rest(b, .3); return; }
      const cafe = function* () { // café derramado: o piso já é encerado...
        b.faceP(); b.setPose("throw"); b.say(pick(["CAFEZINHO DO RH!", "PAUSA PRO CAFÉ!"]), 1); tell(b, "#ffd34d"); yield .4;
        const n = 3 + b.phase;
        for (let i = 0; i < n; i++) { A.sfx("shot"); proj({ kind: "cup", x: ox(b), y: oy(b), vx: b.face * rnd(180, 520), vy: -rnd(380, 560), g: 900, r: 14, dmg: 11, spin: 8, color: "#5a3a22", life: 4, onLand: o => { splat(o.x, "#5a3a22", 10); puddle(o.x, "#6a4428", 100, 6, 4, { slip: true }); } }); yield .28 / b.rage; }
        yield .7;
      };
      const advertencia = function* () {
        b.faceP(); const dir = b.face; tell(b, "#ffd34d"); b.setPose("windup"); b.say("ADVERTÊNCIA FORMAL!", 1); yield .6 / b.rage;
        b.setPose("slam"); melee(b, 120, 260, 150, .3, 18); fx.slash(b.x + dir * 20, FLOOR - 90, dir, 170, -1.6, 1.0, "#ffd34d", .35, 70); A.sfx("heavy");
        for (let i = 0; i < 3 + b.phase; i++) proj({ kind: "page", x: b.x + dir * 60, y: FLOOR - 80, vx: dir * rnd(260, 520), vy: -rnd(100, 380), g: 700, r: 14, dmg: 10, color: "#e84b65", life: 3 });
        yield .7;
      };
      const emails = function* () {
        b.setPose("cast"); b.say(pick(["E-MAIL COM CÓPIA PRA DIRETORIA!", "RESPONDER A TODOS!"]), 1.3); tell(b); yield .4;
        const n = 7 + b.phase * 3;
        for (let i = 0; i < n; i++) { A.sfx("token"); const side = i % 2 ? 1 : -1, y = FLOOR - [30, 100, 60, 130][i % 4]; G.glyph({ txt: "✉", x: side > 0 ? W + 20 : -20, y, vx: -side * 460, vy: 0, r: 16, dmg: 11, color: "#4b7be8", life: 3 }); yield .38 / b.rage; }
        yield .5;
      };
      const reuniao = function* () {
        b.say("REUNIÃO SURPRESA!", 1); yield* b.jump(clamp(P.x, 100, W - 100), 200, .75);
        for (let i = 0; i < 10; i++) { const a = -Math.PI * i / 9; G.glyph({ txt: pick(["✉", "📎", "%"]), x: b.x, y: FLOOR - 50, vx: Math.cos(a) * 320, vy: Math.sin(a) * 320, r: 13, dmg: 10, color: "#ffd34d", life: 2.4 }); }
        puddle(b.x, "#6a4428", 130, 5, 4, { slip: true });
        yield .6;
      };
      const p = G.choose(b, [[cafe, 0, 2], [advertencia, 0, 1.8], [emails, 0, 1.6], [reuniao, 0, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 11 · CONSELHO DA PAPELARIA (ecos) ============ */
  B.push({
    face: "face-01", name: "Jullia", title: "A Melhor Amiga Arretada", color: "#3a5a8a", color2: "#9ac0ff", hp: 540, poise: 54, s: 1.25, prop: "scroll", pref: 260, speed: 170,
    style: { shape: "suit", coat: "#34425e", trim: "#8aa0c0", pants: "#1a2236", boot: "#0c1020", skin: "#d9b08c", leg: 32, torso: 42, head: 68, sw: 26, ww: 18, collar: "#e8eef8" },
    phases: [.66, .33], intro: "BORA PRA SERRINHA!!!", defeat: "ÔXE... VOU PRA SERRINHA... SOZINHA...", phaseSay: ["AGORA VOCÊ MEXEU COM A RAIZ!", "ARRETADA DA ROÇA, SIM SINHÔ!"], recover: "ÔXE, ME DERRUBOU?!",
    setup(b) { b.extra.ghosts = []; },
    grabSay: ["VEM CÁ, MEU FI!", "ÔXE, TÁ PENSANDO O QUÊ?"], throwSay: ["VAI PRA SERRINHA!", "ARRETADA, SIM SINHÔ!"],
    bodyHook(c, b, r, layer) {
      if (layer !== "back") return;
      for (const g of b.extra.ghosts) { g.life -= 1 / 60; G.drawRig(c, Object.assign({}, r, { x: g.x, dir: g.face, alpha: clamp(g.life * 2, 0, .45), tint: { c: "#8aa0ff", a: .5 }, flash: 0 })); }
      b.extra.ghosts = b.extra.ghosts.filter(g => g.life > 0);
    },
    *brain(b) {
      const slots = [140, 480, 820];
      const forro = function* () { // especial: as três Jullias dançam e atiram
        superFx(b, "FORRÓ DAS TRÊS JULLIAS!"); yield .6;
        for (let r = 0; r < 4; r++) {
          for (const s of slots) { b.extra.ghosts.push({ x: s, face: P.x < s ? -1 : 1, life: .8 }); const y = FLOOR - 160; for (let i = -1; i <= 1; i++) { const a = Math.atan2(P.y - 60 - y, P.x - s) + i * .28; proj({ kind: "paper", x: s, y, vx: Math.cos(a) * 340, vy: Math.sin(a) * 340, r: 13, dmg: 10, spin: 5, life: 3 }); } }
          A.sfx("shot"); yield .8;
        }
        yield .4;
      };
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
      const p = b.takeSuper() ? forro : G.choose(b, [[echoFan, 0, 2.2], [slides, 0, 1.6], [cafe, 0, 1.4], [votacao, 0, 1.8]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 12 · BANCA SUPREMA DO RABISCO (3 andares) ============ */
  B.push({
    face: "final-02", name: "Francisco", title: "Diretoria · O Piloto do Kart", color: "#2a3a7a", color2: "#ff7a1a", hp: 640, poise: 58, s: 1.3, prop: "paddle", pref: 300, speed: 190, rage0: 1.1, dmgMul: 1.1,
    style: { shape: "robe", coat: "#16203a", trim: "#c9a14a", skin: "#d9a07c", boot: "#0a0a18", leg: 30, torso: 44, head: 70, sw: 26, ww: 18, hem: 34, collar: "#c9a14a" },
    phases: [.66, .33], intro: "JOVEM RECÉM-CONTRATADO? POIS VAI SER RECÉM-DEMITIDO!", defeat: "BATI... NO GUARD-RAIL...", phaseSay: ["TURBO LIGADO!", "VOLTA FINAL!"], recover: "PNEU FURADO!",
    grabSay: ["PIT STOP!", "BI-BI! SAI DA PISTA!"], throwSay: ["ULTRAPASSADO!", "FICOU NO RETROVISOR!"],
    setup(b) { b.extra.kart = false; },
    update(b) { if (b.countering || b.stun > 0 || b.dead) b.extra.kart = false; if (b.extra.kart && Math.random() < .25) fx.dust(b.x - b.face * 60, FLOOR, 1, "#888", .6); },
    bodyHook(c, b, r, layer) {
      if (layer !== "front" || !b.extra.kart) return;
      const s = b.def.s, y = FLOOR - b.h, d = b.face, vib = Math.sin(b.t * 60) * 1.2;
      c.save(); c.translate(b.x, y + vib); c.scale(d * s, s);
      // escapamento
      if (Math.random() < .6) { c.fillStyle = "rgba(255,150,40,.8)"; c.beginPath(); c.arc(-62 - rnd(0, 14), -22, rnd(4, 9), 0, TAU); c.fill(); }
      c.fillStyle = "#c8222a"; c.strokeStyle = "#150f1c"; c.lineWidth = 3;
      c.beginPath(); c.moveTo(-58, -14); c.lineTo(-58, -40); c.lineTo(-20, -44); c.lineTo(10, -30); c.lineTo(52, -28); c.quadraticCurveTo(64, -24, 60, -12); c.closePath(); c.fill(); c.stroke();
      c.fillStyle = "#fff"; c.beginPath(); c.arc(20, -28, 9, 0, TAU); c.fill(); c.fillStyle = "#150f1c"; c.font = "900 12px sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("1", 20, -28);
      c.fillStyle = "#ffd34d"; c.fillRect(-56, -38, 30, 5);
      c.strokeStyle = "#222"; c.lineWidth = 4; c.beginPath(); c.moveTo(8, -40); c.lineTo(18, -58); c.stroke(); c.beginPath(); c.arc(18, -60, 7, 0, TAU); c.stroke();
      for (const wx of [-40, 40]) { c.save(); c.translate(wx, -10); c.rotate(b.t * 20 * d); c.fillStyle = "#1a1a1e"; c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); c.fillStyle = "#aaa"; c.fillRect(-2, -10, 4, 20); c.restore(); }
      c.restore();
    },
    *brain(b) {
      const KART = { lean: .15, armF: [-.15, 30], armB: [.1, 28], propAng: -.4, crouch: .95 };
      const monta = () => { b.extra.kart = true; b.setPose(KART, 20); A.sfx("kart"); };
      const passe = function* (dir, speed, ramp) {
        const z = haz({ follow: b, ox: 10, oy: 0, w: 150, h: 86, warn: 0, live: 9, dmg: 18, fx: "none", silent: true, cx: b.x, by: FLOOR });
        b.face = dir; let d = 0, nextOil = 200; const dist = Math.abs((dir > 0 ? W - 70 : 70) - b.x), x0 = b.x;
        while (d < dist) {
          const sp = speed * b.rage * DT; b.x = clamp(b.x + dir * sp, 70, W - 70); d += sp; b.moving = 1; b.phaseW += DT * 30;
          if (ramp) { const u = d / dist; b.h = Math.max(0, Math.sin(clamp((u - .3) / .4, 0, 1) * Math.PI) * 170); }
          if (d > nextOil && b.phase >= 1) { nextOil += 260; puddle(b.x - dir * 50, "#2a2a30", 90, 3.5, 0, { slip: true }); }
          if (Math.random() < .3) fx.line(b.x - dir * 70, FLOOR - rnd(10, 60), -dir * 60, "#fff");
          yield 0;
        }
        b.h = 0; endHaz(z); b.moving = 0;
        fx.spark(b.x, FLOOR - 10, "#ffd34d", 14, 1.2, dir > 0 ? Math.PI : 0); A.sfx("dash"); // derrapagem
      };
      const volta = function* () {
        b.faceP(); monta(); b.say("VRUUUM!", 1); tell(b, "#ff7a1a"); yield .55 / b.rage;
        const n = 2 + b.phase;
        for (let k = 0; k < n; k++) {
          const dir = b.x < W / 2 ? 1 : -1;
          if (k) { fx.text(b.x, FLOOR - 200, "!", "#ff7a1a", 40, .4); A.sfx("horn"); yield .38 / b.rage; }
          yield* passe(dir, 880, b.phase >= 1 && k === n - 1);
        }
        b.extra.kart = false; b.setPose("idle"); yield .5;
      };
      const pneus = function* () {
        b.faceP(); b.setPose("throw"); b.say("TROCA DE PNEU!", 1); tell(b); yield .35;
        for (let i = 0; i < 3 + b.phase; i++) { A.sfx("shot"); proj({ kind: "tire", x: ox(b), y: oy(b), vx: b.face * rnd(260, 480), vy: -rnd(300, 520), g: 1300, r: 20, dmg: 12, spin: 12 * b.face, bounce: 5, life: 5, step(o) { if ((o.x < 25 && o.vx < 0) || (o.x > W - 25 && o.vx > 0)) { o.vx = -o.vx; o.spin = -o.spin; } } }); yield .32 / b.rage; }
        yield .7;
      };
      const nitro = function* () {
        b.faceP(); monta(); b.say("NITRO!", .9); tell(b, "#4ad8ff"); yield .45 / b.rage;
        const dir = b.face, z = haz({ follow: b, ox: 10, oy: 0, w: 150, h: 86, warn: 0, live: 9, dmg: 19, fx: "none", silent: true, cx: b.x, by: FLOOR });
        let d = 0, next = 0; fx.flash(.15, "#4ad8ff");
        while (d < 620 && b.x > 75 && b.x < W - 75) { const sp = 1150 * b.rage * DT; b.x += dir * sp; d += sp; b.moving = 1; b.phaseW += DT * 34; if (d > next) { next += 70; haz({ cx: b.x - dir * 60, w: 60, h: 46, fx: "pillar", warn: .05, live: 1.3, dmg: 9, color: "#ff7a1a", silent: true }); } yield 0; }
        endHaz(z); b.moving = 0; b.extra.kart = false; b.setPose("idle"); yield .6;
      };
      const cones = function* () {
        b.setPose("cast"); b.say("OBRAS NA PISTA!", 1); tell(b); yield .4;
        for (let i = 0; i < 8 + b.phase * 3; i++) { proj({ kind: "cone", x: rnd(40, W - 40), y: -20, vx: 0, vy: 260, g: 500, r: 13, dmg: 10, spin: 3, life: 3.5 }); yield .13; }
        yield .5;
      };
      const largada = function* () { // especial: semáforo
        superFx(b, "LARGADA!"); yield .5; b.x = b.x < W / 2 ? 80 : W - 80; monta();
        for (const [txt, col] of [["3", "#ff3a3a"], ["2", "#ff3a3a"], ["1", "#ffd34d"]]) { fx.text(W / 2, 200, txt, col, 90, .55); A.sfx("horn"); yield .5; }
        fx.text(W / 2, 200, "VAI!", "#3cff7a", 90, .7); A.sfx("kart");
        for (let k = 0; k < 4; k++) { yield* passe(b.x < W / 2 ? 1 : -1, 1000, k % 2 === 1); if (k === 1) for (let i = 0; i < 6; i++) proj({ kind: "cone", x: rnd(40, W - 40), y: -20 - i * 40, vx: 0, vy: 260, g: 500, r: 13, dmg: 10, spin: 3, life: 3.5 }); yield .3; }
        b.extra.kart = false; b.setPose("idle"); yield .4;
      };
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
      const p = b.takeSuper() ? largada : G.choose(b, [[veredito, 0, 1.4], [cruz, 0, 1], [objecao, 0, 1], [nota, 0, .8], [volta, 0, 2.4], [pneus, 0, 1.6], [nitro, 0, 1.8], [cones, 0, 1.2]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 13 · CONSELHO DO CAPRICHO (martelo) ============ */
  B.push({
    face: "final-03", name: "Marcio", title: "Diretoria · O Poder da Matemática", color: "#8a2a3a", color2: "#ffcc66", hp: 740, poise: 62, s: 1.4, prop: "gavel", pref: 270, speed: 165, rage0: 1.1, dmgMul: 1.1,
    style: { shape: "bulk", coat: "#6a1f2a", trim: "#c9a14a", pants: "#2a1015", boot: "#0a0a10", skin: "#d9a07c", leg: 32, torso: 46, head: 66, sw: 34, ww: 23, cape: "#3a0e18" },
    phases: [.66, .33], intro: "ADORO BATER EM NOVATO NA EMPRESA...", defeat: "ERRO... DE... CÁLCULO...", phaseSay: ["ELEVADO AO QUADRADO!", "TENDE AO INFINITO!"], recover: "ERRO DE ARREDONDAMENTO!",
    grabSay: ["VOCÊ FOI ISOLADO!", "x = VOCÊ. RESOLVENDO..."], throwSay: ["DIVIDIDO POR DOIS!", "SUBTRAÍDO!"], missSay: "ERRO DE CÁLCULO?!",
    *brain(b) {
      const SIMB = ["π", "√", "∑", "÷", "x²", "∞", "±", "∫", "Δ", "%", "7", "3", "0", "9"];
      const equacao = function* () {
        b.setPose("cast"); b.say("RESOLVA ISSO!", 1); tell(b, "#ffcc66"); A.sfx("math"); yield .35;
        const n = 6 + b.phase * 3;
        for (let i = 0; i < n; i++) { const [vx, vy] = aimV(ox(b), oy(b), 360, rnd(-.5, .5)); G.glyph({ txt: pick(SIMB), x: ox(b), y: oy(b), vx, vy, r: 15, dmg: 10, spin: 4, color: pick(["#ffcc66", "#7fd8ff", "#ff9a9a"]), life: 3.2 }); yield .13 / b.rage; }
        yield .6;
      };
      const parabola = function* () {
        b.faceP(); b.setPose("point"); b.say("y = -x² + 10", 1.3); tell(b, "#7fd8ff"); yield .4;
        const dir = b.face, x0 = ox(b);
        for (let k = 0; k < 3 + b.phase; k++) {
          const span = rnd(300, 640), hgt = rnd(180, 320);
          for (let i = 0; i < 9; i++) G.glyph({ txt: i % 2 ? "x" : "y", x: x0, y: FLOOR - 40, vx: 0, vy: 0, r: 12, dmg: 10, color: "#7fd8ff", life: 4, delay: i * .06,
            step(o) { const u = Math.max(0, o.t - o.delay) / 1.4; o.x = x0 + dir * span * u; o.y = FLOOR - 40 - 4 * hgt * u * (1 - u); o.vx = o.vy = 0; if (u > 1.05) o.dead = true; } });
          A.sfx("zap"); yield .55 / b.rage;
        }
        yield .6;
      };
      const zero = function* () {
        b.setPose("windup"); b.say("DIVISÃO POR ZERO!", 1.4); tell(b, "#ff3a3a"); A.sfx("glitch"); b.armor = true; yield .6;
        const safe = ri(0, 4);
        for (let i = 0; i < 5; i++) { const x = 96 + i * 192; if (i === safe) { fx.text(x, FLOOR - 100, "÷1 SEGURO", "#7affc0", 18, 1.3); continue; } haz({ cx: x, w: 180, h: 540, fx: "pillar", warn: 1.15 / b.rage, live: .3, dmg: 18, color: "#ff3a3a", onLive: () => { fx.shake(10); fx.text(x, 200, "ERRO", "#ff6a6a", 26); } }); }
        yield 1.15 / b.rage + .1; fx.flash(.5, "#fff"); A.sfx("boom"); b.armor = false; yield .6;
      };
      const raiz = function* () {
        b.faceP(); tell(b, "#ffcc66"); const tx = clamp(P.x, 100, W - 100); b.say("RAIZ QUADRADA!", 1);
        yield* b.jump(tx, 240, .85);
        for (let i = 0; i < 4; i++) { wave(b.x - 36, -1, 260 + i * 80, { color: i % 2 ? "#ffcc66" : "#7fd8ff", rect: { w: 40, h: 30 + i * 6 } }); wave(b.x + 36, 1, 260 + i * 80, { color: i % 2 ? "#ffcc66" : "#7fd8ff", rect: { w: 40, h: 30 + i * 6 } }); }
        yield .8;
      };
      /* PROVA SURPRESA: acerte a resposta certa com a espada! */
      const prova = function* () {
        b.setPose("point"); const ops = [() => { const a = ri(3, 9), c = ri(3, 9); return [a + " × " + c, a * c]; }, () => { const a = ri(12, 49), c = ri(11, 49); return [a + " + " + c, a + c]; }, () => { const a = ri(4, 12); return [a + "²", a * a]; }, () => { const c = ri(3, 9), r = ri(3, 12); return [c * r + " ÷ " + c, r]; }];
        const [q, ans] = pick(ops)();
        const wrong = new Set(); while (wrong.size < 2) { const w = ans + pick([-10, -2, -1, 1, 2, 10, 3]); if (w !== ans && w >= 0) wrong.add(w); }
        const vals = [ans, ...wrong].sort(() => Math.random() - .5);
        b.say("PROVA SURPRESA: " + q + " = ?", 2.4); A.sfx("math"); G.banner(q + " = ?", "ACERTE A RESPOSTA CERTA COM A ESPADA!", "#ffcc66", 2);
        const st = { done: 0 };
        const xs = [200, 480, 760];
        vals.forEach((v, i) => G.minion({ tag: "resposta", x: xs[i], y: FLOOR - 70, w: 70, h: 60, hp: 1, hideHp: true, val: v, color: "#ffcc66", life: 6.5 / Math.max(1, b.rage * .9),
          draw(c, m) { c.save(); c.translate(m.x, m.y + Math.sin(m.t * 4 + i) * 6); c.fillStyle = "#fffbe8"; G.rr(c, -35, -28, 70, 56, 12); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.stroke(); c.fillStyle = "#150f1c"; c.font = "900 26px 'Trebuchet MS',sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(String(m.val), 0, 2); c.restore(); },
          onDie(m) {
            if (st.done) return; st.done = 1;
            for (const o of minionsOf("resposta")) o.dead = true;
            if (m.val === ans) { A.sfx("right"); fx.text(m.x, m.y - 60, "ACERTOU!", "#7affc0", 32, 1.2); b.say("IMPOSSÍVEL! NOTA 10?!", 1.4); b.stunNow(); }
            else { A.sfx("wrong"); fx.text(m.x, m.y - 60, "ERROU! ERA " + ans, "#ff6a6a", 28, 1.2); b.say("ZERO! REPROVADO!", 1.4); haz({ cx: P.x, w: 220, h: 400, warn: .35, live: .25, dmg: 18, color: "#ff3a3a", onLive: () => { fx.shake(14); A.sfx("boom"); } }); }
          },
          onExpire() { if (st.done) return; st.done = 1; for (const o of minionsOf("resposta")) o.dead = true; b.say("TEMPO ESGOTADO!", 1.2); A.sfx("wrong"); for (let k = 0; k < 3; k++) haz({ cx: clamp(P.x + (k - 1) * 150, 60, W - 60), w: 120, h: 520, fx: "pillar", warn: .5, live: .25, dmg: 16, color: "#ff3a3a" }); }
        }));
        let t = 0;
        while (!st.done && t < 7) { t += DT; if (Math.floor(t / 1.3) !== Math.floor((t - DT) / 1.3) && t > .8) { const [vx, vy] = aimV(ox(b), oy(b), 280, rnd(-.3, .3)); G.glyph({ txt: pick(SIMB), x: ox(b), y: oy(b), vx, vy, r: 14, dmg: 9, color: "#ffcc66", life: 3 }); A.sfx("shot"); } b.faceP(); yield 0; }
        yield .6;
      };
      const infinito = function* () { // especial
        superFx(b, "TENDE AO INFINITO!"); yield .6;
        for (let r = 0; r < 3; r++) {
          const n = 12, rot = r * .26; A.sfx("math");
          for (let i = 0; i < n; i++) { const a = i * TAU / n + rot; G.glyph({ txt: "∞", x: b.x, y: FLOOR - 140, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, r: 15, dmg: 11, color: "#ffcc66", life: 3.4 }); }
          yield .7;
        }
        yield* prova();
      };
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
      const p = b.takeSuper() ? infinito : G.choose(b, [[martelada, 0, 1], [aprovado, 0, 1], [minerva, 0, .8], [ordem, 1, 1], [equacao, 0, 1.8], [parabola, 0, 1.8], [zero, 0, 1.5], [raiz, 0, 1.4], [prova, 0, 1.6]]);
      yield* p(); yield* rest(b, .5);
    }
  });

  /* ============ 14 · CHEFÃO DO KIT SECRETO (esteira) ============ */
  B.push({
    face: "final-01", name: "Gilberto", title: "O Dono Geral da Empresa", color: "#1a3a4a", color2: "#e8c24d", hp: 980, poise: 92, s: 1.4, prop: "scroll", pref: 250, speed: 215, next: "grinch",
    rage0: 1.22, dmgMul: 1.28, heatMax: 3.7, throwDmg: 18,
    style: { shape: "suit", coat: "#101820", trim: "#e8c24d", pants: "#0a1014", boot: "#05080a", skin: "#d9b08c", leg: 32, torso: 44, head: 68, sw: 30, ww: 20, cape: "#0a1218", collar: "#e8c24d" },
    phases: [.7, .4], intro: "TÁ NA HORA DE CORTAR CUSTOS... MAS ANTES... VOU CORTAR VOCÊ!", defeat: "ISSO... NÃO ESTAVA... NA PAUTA...", phaseSay: ["HORA EXTRA!", "AGORA É PESSOAL!"], recover: "ISSO NÃO ESTAVA NA PAUTA!",
    grabSay: ["NA MINHA EMPRESA, NÃO!", "VEM CÁ, ESTAGIÁRIO!", "QUEM MANDA AQUI?"], throwSay: ["DEMITIDO!", "PEDE AS CONTAS!", "RH, RECOLHE ISSO!"],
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
      const corte = function* () {
        b.faceP(); b.setPose("windup"); b.armor = true; b.say("CORTE DE CUSTOS!", 1.2); tell(b, "#ff5a5a"); yield .55 / b.rage;
        for (let k = 0; k < 2 + b.phase; k++) {
          b.faceP(); b.setPose("slam"); const x = clamp(P.x, 100, W - 100);
          haz({ cx: x, w: 240, h: 420, warn: .5 / b.rage, live: .22, dmg: 20, color: "#e8c24d", onLive: () => { fx.shake(16); fx.flash(.15, "#fff"); A.sfx("boom"); wave(x - 70, -1, 420, { color: "#e8c24d", dmg: 12 }); wave(x + 70, 1, 420, { color: "#e8c24d", dmg: 12 }); } });
          yield .7 / b.rage;
        }
        b.armor = false; yield .5;
      };
      const vemCa = function* () { // agarrão de longe
        b.faceP(); b.setPose("guard"); b.say("VEM CÁ!", 1); b.tint = { c: "#ff2a3a", a: .3 }; fx.text(b.x, FLOOR - b.bh - 30, "!!", "#ff3a3a", 50, .5); A.sfx("warn"); yield .4 / b.rage;
        b.tint = null; b.setPose("charge"); const dir = b.face; let d = 0, got = false;
        while (d < 560 && b.x > 70 && b.x < W - 70) { const sp = 1000 * DT; b.x += dir * sp; d += sp; b.moving = 1; b.phaseW += DT * 30; if (Math.abs(P.x - (b.x + dir * 50)) < 70 && P.y > FLOOR - 230 && G.grabPlayer(b)) { got = true; break; } yield 0; }
        b.moving = 0;
        if (!got) { b.say("FUGIU DA REUNIÃO?!", 1); b.setPose("stagger"); yield .6; return; }
        b.setPose("taunt"); let ht = 0;
        while (ht < .9 && P.st === "grabbed") { ht += DT; G.grabPos = { x: clamp(b.x + b.face * 70, 40, W - 40), y: FLOOR - b.bh * .55 }; if (P.mash >= 8) { G.releasePlayer(-b.face); b.stunNow(); return; } yield 0; }
        if (P.st === "grabbed") { b.setPose("throw"); G.throwPlayer(b.face, 20, b.x); b.say(pick(b.def.throwSay), 1); }
        yield .6;
      };
      const poderDono = function* () { // especial
        superFx(b, "PODER DO DONO!"); b.armor = true; yield .6;
        for (let k = 0; k < 3; k++) {
          const tx = clamp(P.x, 100, W - 100); yield* b.jump(tx, 260, .7);
          quake(b, 16); wave(b.x - 36, -1, 460, { color: "#e8c24d" }); wave(b.x + 36, 1, 460, { color: "#e8c24d" });
          for (let i = 0; i < 6; i++) { const [vx, vy] = aimV(b.x, FLOOR - 120, 320, (i - 2.5) * .25); proj({ kind: "paper", x: b.x, y: FLOOR - 120, vx, vy, r: 14, dmg: 11, spin: 6, life: 3 }); }
          yield .35;
        }
        b.armor = false; yield .4;
      };
      const p = b.takeSuper() ? poderDono : G.choose(b, [[contratos, 0, 1.6], [demissao, 0, 1.8], [horaExtra, 0, 1.2], [atras, 0, 1.6], [corte, 0, 1.8], [vemCa, 0, 1.4]]);
      yield* p(); yield* rest(b, .35);
    }
  });

  /* ============ 15 · GRINCH DA EMPRESA (3 fases) ============ */
  B.push({
    face: "grinch", name: "Gilberto Grinch", title: "O Roubador do Natal", color: "#3a8a3a", color2: "#b8ff6a", hp: 1100, poise: 80, s: 1.5, prop: "staff", pref: 280, speed: 170,
    style: { shape: "bulk", coat: "#b32626", trim: "#f4efe3", pants: "#2a5a2a", boot: "#1a1a10", skin: "#8ed34c", leg: 32, torso: 46, head: 70, sw: 34, ww: 22, cape: "#7a1a1a", collar: "#f4efe3" },
    phases: [.72, .4], intro: "EU ODEIO O NATAL... MAS A INFELICIDADE DOS MEUS FUNCIONÁRIOS É O MEU MAIOR PRESENTE!", defeat: "MEU CORAÇÃO... CRESCEU... TRÊS TAMANHOS...", phaseSay: ["EU ODEIO REUNIÕES!", "O NATAL ESTÁ CANCELADO!"], recover: "MEU CORAÇÃO CRESCEU?!", noStagger: false,
    setup(b) { b.extra.pull = 0; },
    rage0: 1.15, dmgMul: 1.15, heatMax: 4, throwDmg: 18,
    grabSay: ["SEU PRESENTE É ESSE AQUI!", "PEGUEI O ÚLTIMO ENFEITE!"], throwSay: ["PRA FORA DA ÁRVORE!", "FELIZ NATAL... SÓ QUE NÃO!"],
    update(b) {
      if (b.extra.pull > 0) { b.extra.pull -= DT; if (P.st !== "dash" && P.st !== "dead" && P.st !== "grabbed" && G.mode === "fight") { P.x += sign(b.x - P.x) * 175 * DT; } if (Math.random() < .5) fx.spark(P.x + rnd(-100, 100), FLOOR - rnd(10, 90), "#b8ff6a", 1, .3, Math.atan2(0, b.x - P.x)); }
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
      const natalCancelado = function* () { // especial
        superFx(b, b.phase >= 2 ? "O NATAL ACABOU!" : "TRENÓ DO RANCOR!"); yield .6;
        yield* fogo(); if (b.phase >= 2) yield* chuvaFogo(); else yield* presentes();
      };
      const p = b.takeSuper() ? natalCancelado : G.choose(b, [[fogo, 0, 2], [presentes, 0, 1.8], [roubar, 0, 1.6], [furia, 0, 1.8], [chuvaFogo, 1, 2]]);
      yield* p(); yield* rest(b, .45);
    }
  });
  /* ============ 16 · FASE EXTRA: THIAGO DO TI (PJ — nunca está lá) ============ */
  const THIAGO_FALAS = ["SOU PJ. NÃO TENHO HORÁRIO.", "ABRE UM CHAMADO QUE EU VEJO SEGUNDA.", "TÔ EM OUTRO CLIENTE AGORA.", "EMITE A NOTA QUE EU APAREÇO.", "JÁ TENTOU DESLIGAR E LIGAR?", "SEU CHAMADO FOI ENCERRADO.", "SÓ EU SEI A SENHA DO WI-FI!", "ISSO AÍ É PROBLEMA DE USUÁRIO.", "TÔ DE HOME OFFICE... DE OUTRA EMPRESA.", "MEU CONTRATO NÃO COBRE ISSO."];
  const CODE = ["{ }", "</>", "0x1F", "sudo", "rm -rf", "404", "NULL", ";;", "#!", "ERR"];
  function drawPC(c, m) {
    const x = m.x + m.kx, y = m.y, fl = m.flash > 0;
    c.save(); c.translate(x, y);
    c.fillStyle = "#000"; c.globalAlpha = .3; c.beginPath(); c.ellipse(0, 36, 40, 7, 0, 0, TAU); c.fill(); c.globalAlpha = 1;
    c.fillStyle = fl ? "#fff" : "#c9c4b4"; G.rr(c, -38, -36, 76, 60, 6); c.fill(); c.strokeStyle = "#5a564c"; c.lineWidth = 3; c.stroke();
    c.fillStyle = "#06140a"; c.fillRect(-31, -30, 62, 44);
    c.font = "700 9px monospace"; c.textAlign = "left";
    for (let l = 0; l < 4; l++) { c.fillStyle = l === 3 && Math.sin(m.t * 8) > 0 ? "#bfffcf" : "#4aff8a"; c.fillText(CODE[(Math.floor(m.t * 3) + l + m.seed | 0) % CODE.length].slice(0, 6) + (l === 3 ? "_" : ""), -27, -20 + l * 10); }
    if (m.cd < .5) { c.fillStyle = "rgba(255,60,60," + (.5 - m.cd) + ")"; c.fillRect(-31, -30, 62, 44); }
    c.fillStyle = "#a8a394"; c.fillRect(-10, 24, 20, 8); c.fillRect(-22, 31, 44, 5);
    c.restore();
  }
  function drawDriver(c, m) {
    const x = m.x + m.kx, y = m.y + Math.sin(m.t * 3 + m.seed) * 6, fl = m.flash > 0;
    c.save(); c.translate(x, y); c.rotate(Math.sin(m.t * 2 + m.seed) * .15);
    c.shadowColor = "#4aff8a"; c.shadowBlur = 14;
    c.fillStyle = fl ? "#fff" : "#1a2a22"; G.rr(c, -26, -18, 52, 36, 5); c.fill(); c.shadowBlur = 0;
    c.fillStyle = "#e8c24d"; for (let i = 0; i < 6; i++) { c.fillRect(-22 + i * 8, -24, 4, 6); c.fillRect(-22 + i * 8, 18, 4, 6); }
    c.strokeStyle = "#4aff8a"; c.lineWidth = 2; G.rr(c, -26, -18, 52, 36, 5); c.stroke();
    c.font = "900 9px monospace"; c.fillStyle = "#4aff8a"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("DRIVER", 0, -4); c.fillText(".SYS", 0, 7);
    c.restore();
  }
  B.push({
    face: "thiago", card: "assets/thiago.svg", ghost: true, fly: true, noStagger: true, extraStage: true,
    name: "Thiago do TI", title: "Fase Extra · O PJ Invisível", color: "#0e3a22", color2: "#4aff8a", hp: 600, poise: 999, s: 1.2, prop: "pen", pref: 0, speed: 0, heatMax: 99,
    style: { shape: "suit", coat: "#0e3a22", trim: "#4aff8a", pants: "#0a1a10", boot: "#050a07", skin: "#c99a7a", leg: 32, torso: 42, head: 68, sw: 26, ww: 18 },
    phases: [.66, .33], intro: "VOCÊ VEIO PRA ME SUBSTITUIR?... QUEM PENSA QUE É? EU SOU O MAIOR DO TI... NUNCA VAI CHEGAR AOS MEUS PÉS...", defeat: "MEU... SERVIDOR... MEU... DRIVEBOX...",
    phaseSay: ["ATUALIZAÇÃO OBRIGATÓRIA!", "MODO DEUS DO TI ATIVADO!"], recover: "",
    setup(b) { b.x = 480; b.vis = false; b.extra.fin = false; b.extra.talk = 4; },
    update(b) {
      b.vis = false; b.x = 480; b.h = 0; b.heat = 0; b.poise = 0; b.stun = 0;
      if (G.mode !== "fight") return;
      if (b.extra.fin) { P.hp = Math.max(P.hp, 30); if (G.finale && G.finale.fail) P.inv = Math.max(P.inv, .3); } // o final não mata o Caio
      if (!b.extra.mission) { b.extra.mission = true; G.banner("MISSÃO", "SALVE O DRIVEBOX! IMPEÇA O SKYBOX!", "#4aff8a", 2.6); b.extra.mig = 0; }
      if (!b.extra.fin) { const n = G.minions.filter(m => m.tag === "alvo" && !m.dead).length; b.extra.mig = Math.min(90, (b.extra.mig || 0) + n * .55 * DT); }
      b.extra.talk -= DT; if (b.extra.talk <= 0 && !b.extra.fin) { b.extra.talk = rnd(5, 8); b.say(pick(THIAGO_FALAS), 2.2); }
      if (!b.extra.fin && b.hp / b.maxHp < .14) { b.extra.fin = true; b.interrupt(b.def.finale(b)); }
    },
    drawFx(c, b) {
      // a voz dele vem de um terminal (ele nunca aparece)
      if (b.bubble && !b.dead) {
        const s = "thiago@ti-pj:~$ " + b.bubble.s, a = Math.min(1, b.bubble.t * 3);
        c.save(); c.globalAlpha = a; c.font = "700 15px monospace";
        const w = Math.min(W - 40, c.measureText(s).width + 30), x = W / 2 - w / 2, y = 96;
        c.fillStyle = "rgba(2,10,6,.88)"; G.rr(c, x, y, w, 34, 6); c.fill(); c.strokeStyle = "#4aff8a"; c.lineWidth = 2; c.stroke();
        c.fillStyle = "#4aff8a"; c.textAlign = "left"; c.textBaseline = "middle"; c.fillText(s + (Math.sin(G.time * 10) > 0 ? "█" : ""), x + 14, y + 18);
        c.restore();
      }
      if (!G.finale && !b.dead && b.extra.mig !== undefined) { // medidor: as máquinas vivas migram o DRIVEBOX
        c.save(); const x = W / 2 - 150, y = 142, m = b.extra.mig / 100;
        c.fillStyle = "rgba(0,0,0,.6)"; G.rr(c, x - 8, y - 18, 316, 36, 8); c.fill();
        c.font = "900 11px monospace"; c.fillStyle = "#7fd8ff"; c.textAlign = "center"; c.fillText("MIGRAÇÃO DRIVEBOX → SKYBOX: " + Math.floor(b.extra.mig) + "%  (QUEBRE AS MÁQUINAS!)", W / 2, y - 5);
        c.fillStyle = "#123"; c.fillRect(x, y + 2, 300, 8); c.fillStyle = m > .7 ? "#ff6a4a" : "#7fd8ff"; c.fillRect(x, y + 2, 300 * m, 8); c.restore();
      }
      const F = G.finale; if (!F) return;
      // barra de migração DRIVEBOX -> SKYBOX
      if (F.prog !== undefined && !F.gil) {
        c.save(); const x = 230, y = 170, w = 500;
        c.fillStyle = "rgba(0,0,0,.8)"; G.rr(c, x - 14, y - 34, w + 28, 84, 10); c.fill(); c.strokeStyle = F.fail ? "#ff4a4a" : "#7fd8ff"; c.lineWidth = 3; c.stroke();
        c.font = "900 16px monospace"; c.textAlign = "center"; c.fillStyle = F.fail ? "#ff4a4a" : "#7fd8ff";
        c.fillText(F.fail ? "SKYBOX: ERRO CRÍTICO! SOBRECARGA TOTAL!" : F.prog >= 100 ? "MIGRAÇÃO CONCLUÍDA. ADEUS, DRIVEBOX. ☁" : "THIAGO MIGRANDO DRIVEBOX → SKYBOX... " + Math.floor(F.prog) + "%", W / 2, y - 12);
        c.fillStyle = "#132"; c.fillRect(x, y, w, 22); c.fillStyle = F.fail ? (Math.sin(G.time * 30) > 0 ? "#ff4a4a" : "#601010") : "#7fd8ff"; c.fillRect(x, y, w * Math.min(1, F.prog / 100), 22);
        c.restore();
      }
      // Sr. Gilberto chega para salvar o Caio
      if (F.gil) {
        const g = F.gil, d = G.BOSSES.find(o => o.name === "Gilberto");
        G.drawRig(c, { x: g.x, y: FLOOR - g.h, dir: g.dir, s: d.s, style: d.style, head: G.img[d.face], t: G.time, phase: g.walk, moving: g.moving, air: g.h > 4, lean: g.lean, crouch: 0, armF: g.armF, armB: g.armB, prop: { kind: d.prop, ang: g.prop, scale: 1 }, capeDrag: -.3 * g.moving });
        if (g.bubble) { g.bubble.t -= 1 / 60; if (g.bubble.t > 0) G.drawBubble(c, g.x, FLOOR - g.h - d.s * 150 - 40, g.bubble); }
      }
    },
    *finale(b) { // o Thiago CONSEGUE trocar o DRIVEBOX pelo SKYBOX... dá tudo errado... e o Sr. Gilberto salva o Caio.
      G.killMinions(); G.clearThreats();
      b.say("CHEGA! VOU MIGRAR TUDO PRO SKYBOX AGORA!", 2.4); A.sfx("glitch"); fx.flash(.5, "#7fd8ff");
      G.finale = { prog: Math.max(b.extra.mig || 0, 40) }; yield 1.2;
      while (G.finale.prog < 100) {
        G.finale.prog = Math.min(100, G.finale.prog + rnd(5, 11)); A.sfx("tick");
        G.glyph({ x: rnd(40, W - 40), y: -20, vx: 0, vy: 330, txt: pick(CODE), color: "#7fd8ff", dmg: 8, life: 3 });
        yield .45;
      }
      G.finale.sky = true; A.sfx("phase"); fx.flash(.6, "#bfe6ff");
      b.say("CONSEGUI!!! O SKYBOX É MEU! ADEUS, DRIVEBOX!", 2.2); yield 2;
      G.finale.fail = true; A.sfx("wrong"); fx.shake(18); fx.flash(.6, "#ff3030");
      b.say("PERA... POR QUE TÁ TUDO PEGANDO FOGO?! CADÊ O SUPORTE?!", 2.2); yield 1.4;
      // o Skybox explode numa onda de código em cima do Caio
      const dir = P.x < 480 ? -1 : 1, fromX = dir < 0 ? W + 30 : -30;
      fx.text(P.x, P.y - 160, "CUIDADO!!!", "#ff4a4a", 30, 1.2); A.sfx("warn");
      for (let i = 0; i < 18; i++) G.glyph({ x: fromX - dir * (i % 3) * 40, y: FLOOR - 20 - (i % 6) * 40, vx: dir * 520, vy: 0, txt: pick(CODE), color: "#ff4a4a", dmg: 0, life: 5, wall: true });
      yield .45;
      // Sr. Gilberto cai na frente do Caio e segura tudo
      const g = G.finale.gil = { x: clamp(P.x - dir * 90, 80, W - 80), h: 600, dir: -dir, walk: 0, moving: 0, lean: 0, armF: [.9, 22], armB: [.7, 18], prop: -1.1, bubble: null };
      A.sfx("roar"); G.banner("SR. GILBERTO", "O DONO CHEGOU", "#e8c24d", 1.6);
      while (g.h > 0) { g.h = Math.max(0, g.h - 2400 * DT); yield 0; }
      G.projs.length = 0; fx.shake(24); fx.dust(g.x, FLOOR, 18, "#cfe", 1.8); fx.ring(g.x, FLOOR, 200, "#e8c24d", .45, 10); fx.flash(.5, "#e8c24d"); A.sfx("boom");
      g.armF = [-1.2, 30]; g.armB = [-1.0, 28]; g.prop = -1.5;
      g.bubble = { s: "CAIO, DEIXA COMIGO.", t: 1.8, max: 1.8 }; yield 1.8;
      g.bubble = { s: "RESTAURANDO O DRIVEBOX... DO BACKUP DO DONO!", t: 1.8, max: 1.8 }; G.finale.sky = false; G.finale.fail = false; G.finale.prog = undefined; A.sfx("ok"); fx.flash(.4, "#4aff8a"); yield 1.6;
      g.dir = 480 > g.x ? 1 : -1; g.armF = [.9, 22]; g.armB = [.7, 18]; g.prop = -1.1;
      const tx = 480 - g.dir * 90; g.moving = 1;
      while (Math.abs(g.x - tx) > 8) { g.x += sign(tx - g.x) * 420 * DT; g.walk += DT * 12; yield 0; }
      g.moving = 0; g.armF = [-2.6, 30]; g.prop = -2.8; g.lean = -.3; yield .35;
      g.armF = [1.4, 34]; g.prop = 1.3; g.lean = .5; A.sfx("heavy");
      fx.flash(1, "#fff"); fx.shake(30); fx.ring(480, FLOOR - 140, 260, "#e8c24d", .5, 12); fx.spark(480, FLOOR - 140, "#e8c24d", 40, 2);
      G.finale.broken = true; yield .5;
      g.bubble = { s: "THIAGO, SEU CONTRATO PJ... ESTÁ RESCINDIDO!", t: 2.4, max: 2.4 }; b.say("NÃÃÃO! EU NUNCA TAVA AQUI MESMO!", 2); yield 1.4;
      G.hitBoss(b.hp + 99, { via: true, free: true, poise: 0, x: 480, y: FLOOR - 140 });
    },
    *brain(b) {
      const alvos = () => G.minions.filter(m => m.tag === "alvo" && !m.dead);
      const ferir = (m, frac, txt) => {
        fx.text(m.x, m.y - 60, txt, "#4aff8a", 20, 1.1); fx.bits(m.x, m.y, ["#4aff8a", "#c9c4b4", "#fff"], 20, 1.4, "star"); A.sfx("boom"); fx.shake(10);
        G.hitBoss(b.maxHp * frac, { via: true, free: true, poise: 0, x: m.x, y: m.y }); b.extra.mig = Math.max(0, (b.extra.mig || 0) - 7);
        b.say(pick(["MEU COMPUTADOR!!!", "ISSO CUSTOU CARO!", "VOU ABRIR UM CHAMADO CONTRA VOCÊ!", "MEU DRIVER!!", "QUEM VAI REINSTALAR ISSO?!"]), 1.6);
      };
      const pc = x => G.minion({
        tag: "alvo", x, y: FLOOR - 36, w: 80, h: 76, hp: 42, life: 999, face: -1, cd: rnd(1.4, 2.4), seed: ri(0, 9), color: "#4aff8a",
        update(m) { m.kx *= .8; m.cd -= DT; if (m.cd <= 0 && G.mode === "fight" && !b.extra.fin) { m.cd = (2.6 - b.phase * .4) / b.rage; for (let k = -1; k <= 1; k++) { const v = aimV(m.x, m.y - 20, 300, k * .2); G.glyph({ x: m.x, y: m.y - 20, vx: v[0], vy: v[1], txt: pick(CODE), color: "#4aff8a", dmg: 9, life: 3 }); } A.sfx("token"); } },
        onDie(m) { ferir(m, .1, "COMPUTADOR DESTRUÍDO!"); },
        draw(c, m) { drawPC(c, m); }
      });
      const driver = (x, y) => G.minion({
        tag: "alvo", x, y, w: 56, h: 46, hp: 22, life: 999, face: -1, cd: rnd(1, 2), seed: rnd(0, 9), ox: x, color: "#4aff8a",
        update(m) { m.kx *= .8; m.x = clamp(m.ox + Math.sin(m.t * .9 + m.seed) * 140, 50, W - 50); m.cd -= DT; if (m.cd <= 0 && G.mode === "fight" && !b.extra.fin) { m.cd = (2.2 - b.phase * .3) / b.rage; G.glyph({ x: m.x, y: m.y + 20, vx: 0, vy: 260, txt: pick(CODE), color: "#bfffcf", dmg: 9, life: 3 }); } },
        onDie(m) { ferir(m, .065, "DRIVER APAGADO!"); },
        draw(c, m) { drawDriver(c, m); }
      });
      const instalar = function* () {
        b.say(pick(["INSTALANDO DRIVERS...", "SUBINDO MAIS MÁQUINAS!", "BACKUP AUTOMÁTICO!"]), 1.6); A.sfx("glitch");
        const a = alvos(), npc = a.filter(m => m.w > 60).length, ndr = a.length - npc;
        const slots = [130, 330, 630, 830].filter(x => !a.some(m => m.w > 60 && Math.abs(m.x - x) < 60));
        for (let i = npc; i < 2 && slots.length; i++) { const x = slots.splice(ri(0, slots.length - 1), 1)[0]; fx.ring(x, FLOOR - 36, 70, "#4aff8a", .4, 5); pc(x); yield .25; }
        for (let i = ndr; i < 1 + (b.phase >= 1 ? 1 : 0); i++) { driver(rnd(200, 760), rnd(170, 240)); yield .25; }
        yield .5;
      };
      const rajada = function* () { // fileiras de código: pule ou abaixe
        b.say("RAJADA DE CÓDIGO!", 1.2); A.sfx("warn");
        for (let k = 0; k < 3 + b.phase; k++) {
          const fromL = (k % 2 === 0), alto = Math.random() < .5, y = alto ? FLOOR - 120 : FLOOR - 30;
          fx.text(fromL ? 60 : W - 60, y, "!", "#ff5a5a", 34, .5); yield .4 / b.rage;
          for (let i = 0; i < 5; i++) G.glyph({ x: fromL ? -20 - i * 46 : W + 20 + i * 46, y, vx: (fromL ? 1 : -1) * 430, vy: 0, txt: pick(CODE), color: "#4aff8a", dmg: 11, life: 4 });
          yield .55 / b.rage;
        }
        yield .5;
      };
      const chuva = function* () {
        b.say("CHUVA DE BUGS!", 1.2);
        const n = 5 + b.phase * 2;
        for (let i = 0; i < n; i++) { const x = clamp(P.x + rnd(-160, 160), 40, W - 40); haz({ cx: x, w: 54, h: 520, fx: "pillar", warn: .7 / b.rage, live: .2, dmg: 12, color: "#4aff8a", onLive: () => fx.shake(4) }); yield .28 / b.rage; }
        yield .6;
      };
      const firewall = function* () {
        b.say("FIREWALL ATIVADO!", 1.2); A.sfx("warn");
        haz({ cx: W / 2, w: W, h: 44, by: FLOOR, fx: "beam", warn: .7 / b.rage, live: .3, dmg: 14, color: "#ff6a3a" }); yield .9 / b.rage;
        if (b.phase >= 1) { haz({ cx: W / 2, w: W, h: 48, by: FLOOR - 120, fx: "beam", warn: .6 / b.rage, live: .3, dmg: 14, color: "#ff6a3a" }); yield .8; }
        yield .4;
      };
      const ping = function* () {
        b.say("PING! PING! PING!", 1);
        for (let k = 0; k < 3 + b.phase; k++) {
          const x = Math.random() < .5 ? 20 : W - 20, y = rnd(120, FLOOR - 60);
          for (let i = -1; i <= 1; i++) { const v = aimV(x, y, 360, i * .14); G.glyph({ x, y, vx: v[0], vy: v[1], txt: "PING", color: "#bfffcf", dmg: 9, life: 4 }); }
          A.sfx("token"); yield .5 / b.rage;
        }
        yield .4;
      };
      const telaAzul = function* () { // especial
        superFx(b, b.phase >= 2 ? "DDOS NO CASTELO!" : "TELA AZUL DA MORTE!"); fx.flash(.8, "#2a5aff"); yield .6;
        yield* rajada(); yield* chuva(); if (b.phase >= 2) yield* ping();
      };
      if (!alvos().length) { yield* instalar(); }
      const nA = alvos().length;
      const p = b.takeSuper() ? telaAzul : G.choose(b, [[instalar, 0, nA < 2 ? 3 : nA < 3 ? 1 : .2], [rajada, 0, 2], [chuva, 0, 1.6], [firewall, 0, 1.3], [ping, 0, 1.5]]);
      yield* p(); yield .5 / b.rage;
    }
  });
})();
