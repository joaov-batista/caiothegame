/* UI — lobby animado, seleção de salões, fluxo da campanha, loop principal */
(() => {
  "use strict";
  const { W, H, FLOOR, DT, fx, audio: A, clamp, lerp, rnd, POSES } = G;
  const TAU = Math.PI * 2;
  const $ = id => document.getElementById(id);
  const cv = $("cv"), ctx = cv.getContext("2d", { alpha: false });
  const stage = $("stage");
  const SCREENS = ["sLoading", "sLobby", "sShop", "sSelect", "sHelp", "sPause", "sResult", "sTransform", "sEnding"];
  const show = (...ids) => { for (const s of SCREENS) $(s).classList.toggle("hidden", !ids.includes(s)); };

  /* ---------- save ---------- */
  let save = { cleared: [], best: {} };
  try { save = Object.assign(save, JSON.parse(localStorage.getItem("uc_save") || "{}")); } catch (_) { }
  const persist = () => { try { localStorage.setItem("uc_save", JSON.stringify(save)); } catch (_) { } };
  /* ---------- LOJA: melhorias + lápis ---------- */
  save.coins = save.coins || 0; save.up = save.up || {}; save.pens = save.pens || ["n2"]; save.pen = save.pen || "n2";
  const UPS = [
    { id: "vida", nome: "VIDA MÁXIMA", ic: "❤️", desc: n => "+20 de vida por nível · agora " + (150 + n * 20), max: 6, base: 100 },
    { id: "forca", nome: "FORÇA DO TRAÇO", ic: "✏️", desc: n => "+8% de dano por nível · agora +" + n * 8 + "%", max: 5, base: 140 },
    { id: "defesa", nome: "CRACHÁ BLINDADO", ic: "🛡️", desc: n => "-7% de dano recebido por nível · agora -" + Math.round((1 - Math.pow(.93, n)) * 100) + "%", max: 5, base: 140 },
    { id: "especial", nome: "INSPIRAÇÃO", ic: "⭐", desc: n => "+15% de carga do especial · agora +" + n * 15 + "%", max: 4, base: 120 },
    { id: "cafe", nome: "CAFEZINHO", ic: "☕", desc: n => "Cura entre salões · agora " + (50 + n * 15) + "% da vida", max: 3, base: 90 },
    { id: "folego", nome: "SEGUNDO FÔLEGO", ic: "♻️", desc: () => "Ao morrer, volta com 35% da vida (1x por luta)", max: 1, base: 800 }
  ];
  const upCost = (u, n) => Math.round(u.base * (1 + n * .75) / 10) * 10;
  const PENS = [
    { id: "n2", nome: "Lápis Nº 2", desc: "O clássico do Caio. Sem bônus.", preco: 0, skin: null, fx: {} },
    { id: "bic", nome: "Caneta BIC Azul", desc: "+25% de carga do especial", preco: 250, skin: { body: "#e8eef6", dark: "#c4cdd8", cap: "#2a5ad8", clip: "#2a5ad8", tip: "#2a5ad8", wood: "#d8dde4" }, fx: { meter: 1.25 } },
    { id: "marca", nome: "Marca-Texto Neon", desc: "Parry 50% mais fácil e cura 50% mais", preco: 400, skin: { body: "#d8ff3a", dark: "#a8d81a", cap: "#9ad81a", tip: "#e8ff6a", wood: "#f4ffb0", glow: "#d8ff3a" }, fx: { parry: 1.5, parryHeal: 1.5 } },
    { id: "lapiseira", nome: "Lapiseira 0.5", desc: "+15% de dano, -15 de vida", preco: 450, skin: { body: "#4a5260", dark: "#2a3038", eraser: "#f0f0f0", ferrule: "#c8ccd4", clip: "#c8ccd4", wood: "#c8ccd4", tip: "#1a1a1a" }, fx: { dmg: 1.15, hp: -15 } },
    { id: "giz", nome: "Giz de Cera Gigante", desc: "Maior · +8% dano · atordoa 40% mais rápido", preco: 600, skin: { body: "#e8303e", dark: "#b81a28", eraser: "#e8303e", ferrule: "#f4f0e0", wood: "#e8303e", tip: "#b81a28", len: 64, scale: 1.18 }, fx: { dmg: 1.08, poise: 1.4 } },
    { id: "arco", nome: "Lápis de Cor Arco-Íris", desc: "+10% de dano, +15% de especial", preco: 750, skin: { rainbow: true, glow: "#ff9aee" }, fx: { dmg: 1.1, meter: 1.15 } },
    { id: "ouro", nome: "Caneta-Tinteiro de Ouro", desc: "+12% dano · -12% dano recebido · +25 vida", preco: 1500, skin: { body: "#ffd34d", dark: "#c99a16", cap: "#1a1a1a", clip: "#ffd34d", nib: "#ffe68a", glow: "#ffd34d" }, fx: { dmg: 1.12, def: .88, hp: 25 } }
  ];
  function applyLoadout() {
    const u = save.up, pen = PENS.find(p => p.id === save.pen) || PENS[0], f = pen.fx;
    G.loadout = {
      maxHp: 150 + (u.vida || 0) * 20 + (f.hp || 0), dmg: (1 + (u.forca || 0) * .08) * (f.dmg || 1), def: Math.pow(.93, u.defesa || 0) * (f.def || 1),
      meter: (1 + (u.especial || 0) * .15) * (f.meter || 1), parry: f.parry || 1, parryHeal: f.parryHeal || 1, poise: f.poise || 1,
      revive: u.folego ? 1 : 0, skin: pen.skin
    };
  }
  const coinTxt = () => "📎 " + save.coins;
  function buildShop() {
    $("shopCoins").textContent = coinTxt();
    $("shopUps").innerHTML = ""; $("shopPens").innerHTML = "";
    for (const u of UPS) {
      const n = save.up[u.id] || 0, full = n >= u.max, c = upCost(u, n), can = !full && save.coins >= c;
      const el = document.createElement("div"); el.className = "up";
      el.innerHTML = `<div class="ic">${u.ic}</div><div class="tx"><b>${u.nome}</b><span>${u.desc(n)}</span><div class="pips">${Array.from({ length: u.max }, (_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</div></div><button class="btn ${can ? "" : "off"}">${full ? "MÁXIMO" : "📎 " + c}</button>`;
      el.querySelector("button").onclick = () => { if (!can) { A.sfx("wrong"); return; } save.coins -= c; save.up[u.id] = n + 1; persist(); applyLoadout(); A.sfx("right"); buildShop(); };
      $("shopUps").appendChild(el);
    }
    for (const p of PENS) {
      const own = save.pens.includes(p.id), eq = save.pen === p.id, can = own || save.coins >= p.preco;
      const el = document.createElement("div"); el.className = "pen" + (eq ? " eq" : "");
      el.innerHTML = `<canvas width="300" height="80"></canvas><b>${p.nome}</b><span>${p.desc}</span><button class="btn ${can || eq ? "" : "off"}">${eq ? "EQUIPADO ✔" : own ? "EQUIPAR" : "📎 " + p.preco}</button>`;
      const cv = el.querySelector("canvas"), c = cv.getContext("2d"); c.translate(40, 40); c.scale(2.1, 2.1); G.drawProp(c, "sword", 0, { skin: p.skin, t: performance.now() / 1000 });
      el.querySelector("button").onclick = () => {
        if (eq) return;
        if (!own) { if (save.coins < p.preco) { A.sfx("wrong"); return; } save.coins -= p.preco; save.pens.push(p.id); }
        save.pen = p.id; persist(); applyLoadout(); A.sfx("right"); buildShop();
      };
      $("shopPens").appendChild(el);
    }
  }
  /** clipes ganhos; retorna o valor para mostrar no resultado */
  function earn(n) { save.coins += n; persist(); return n; }
  const unlocked = () => Math.min(G.BOSSES.length - 1, (save.cleared.length ? Math.max(...save.cleared) + 1 : 0));
  const nextSalon = () => { const n = G.BOSSES.length; for (let i = 0; i < n; i++) if (!save.cleared.includes(i)) return i; return n - 1; };

  /* ---------- escala do palco ---------- */
  let k = 1;
  function resize() {
    const iw = window.innerWidth, ih = window.innerHeight;
    const s = Math.min(iw / W, ih / H);
    stage.style.transform = `scale(${s})`;
    stage.style.left = ((iw - W * s) / 2) + "px"; stage.style.top = ((ih - H * s) / 2) + "px";
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    k = Math.max(.75, Math.min(2, s * dpr));
    cv.width = Math.round(W * k); cv.height = Math.round(H * k);
    G.dpr = k; G.sizeOff();
  }
  window.addEventListener("resize", resize); resize();

  /* ---------- estado ---------- */
  let state = "loading";
  G.state = () => state;
  let entryHp = 100;

  /* ---------- LOBBY (cena) ---------- */
  let lt = 0, mouseX = .5;
  window.addEventListener("pointermove", e => { mouseX = e.clientX / window.innerWidth; });
  const hh = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  function drawLobby(c) {
    lt += 1 / 60;
    const t = lt, px = (mouseX - .5) * 2;
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#050a22"); g.addColorStop(.55, "#2a1a5a"); g.addColorStop(1, "#6a3a7a");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    // estrelas
    for (let i = 0; i < 90; i++) { c.globalAlpha = .3 + .7 * Math.abs(Math.sin(t * (1 + hh(i)) + i)); c.fillStyle = "#fff"; c.fillRect(hh(i) * W - px * 6, hh(i + 7) * 300, hh(i + 3) > .8 ? 2.4 : 1.4, hh(i + 3) > .8 ? 2.4 : 1.4); }
    c.globalAlpha = 1;
    // aurora
    c.globalCompositeOperation = "lighter";
    for (let b = 0; b < 3; b++) {
      c.beginPath(); c.moveTo(0, 0);
      for (let x = 0; x <= W; x += 20) c.lineTo(x - px * 14, 70 + b * 26 + Math.sin(x * .008 + t * .6 + b * 2) * 34);
      for (let x = W; x >= 0; x -= 20) c.lineTo(x - px * 14, 150 + b * 26 + Math.sin(x * .006 + t * .5 + b) * 52);
      c.closePath(); const ag = c.createLinearGradient(0, 40, 0, 220); const cols = ["rgba(80,255,170,", "rgba(150,110,255,", "rgba(80,200,255,"][b];
      ag.addColorStop(0, cols + "0)"); ag.addColorStop(.5, cols + ".22)"); ag.addColorStop(1, cols + "0)"); c.fillStyle = ag; c.fill();
    }
    c.globalCompositeOperation = "source-over";
    // lua
    const mx = 780 - px * 18, my = 120;
    let rg = c.createRadialGradient(mx, my, 10, mx, my, 190); rg.addColorStop(0, "rgba(255,250,220,.55)"); rg.addColorStop(1, "rgba(255,250,220,0)"); c.fillStyle = rg; c.fillRect(mx - 190, my - 190, 380, 380);
    c.fillStyle = "#fff8dc"; c.beginPath(); c.arc(mx, my, 48, 0, TAU); c.fill(); c.fillStyle = "#e8dcb4"; c.beginPath(); c.arc(mx - 14, my - 10, 10, 0, TAU); c.arc(mx + 16, my + 14, 7, 0, TAU); c.fill();
    // montanhas
    for (let L = 0; L < 3; L++) {
      c.fillStyle = ["#2a2a5a", "#1e1e46", "#14143a"][L]; c.beginPath(); c.moveTo(0, FLOOR);
      for (let x = -40; x <= W + 40; x += 40) c.lineTo(x - px * (8 + L * 12), 300 + L * 50 - hh(x / 40 + L * 11) * (110 - L * 20) - Math.abs(Math.sin(x * .012 + L)) * 30);
      c.lineTo(W, FLOOR); c.fill();
    }
    // castelo com 15 janelas
    const cx = W / 2 - px * 14, base = 396;
    c.fillStyle = "#0e0e2c";
    c.fillRect(cx - 120, base - 130, 240, 130);
    for (const [dx, hgt, w] of [[-150, 190, 50], [100, 190, 50], [-40, 260, 80], [-180, 120, 36], [144, 120, 36]]) {
      c.fillRect(cx + dx, base - hgt, w, hgt); c.beginPath(); c.moveTo(cx + dx - 6, base - hgt); c.lineTo(cx + dx + w / 2, base - hgt - 40); c.lineTo(cx + dx + w + 6, base - hgt); c.fill();
    }
    for (let i = 0; i < 15; i++) {
      const col = i % 5, row = Math.floor(i / 5), wx = cx - 112 + col * 48 + (row === 2 ? 0 : 0), wy = base - 38 - row * 48 - (row === 2 ? 0 : 0) + (row === 2 ? -92 + 92 : 0);
      const done = save.cleared.includes(i), next = i === nextSalon();
      c.fillStyle = done ? "#ffd34d" : next ? `rgba(255,${80 + 60 * Math.sin(t * 5)},80,1)` : "#2a2a5a";
      c.fillRect(wx, wy - (row === 2 ? 0 : 0), 14, 22);
      if (done || next) { c.globalAlpha = .3; c.fillStyle = done ? "#ffd34d" : "#ff5a5a"; c.fillRect(wx - 5, wy - 5, 24, 32); c.globalAlpha = 1; }
    }
    // pinheiros
    for (let i = 0; i < 12; i++) { const x = i * 90 + 20 - px * 22, s = .8 + hh(i) * .7; c.fillStyle = "#07122a"; c.beginPath(); c.moveTo(x, FLOOR - 4); c.lineTo(x + 26 * s, FLOOR - 4); c.lineTo(x + 13 * s, FLOOR - 70 * s); c.fill(); c.beginPath(); c.moveTo(x + 2, FLOOR - 40 * s); c.lineTo(x + 24 * s, FLOOR - 40 * s); c.lineTo(x + 13 * s, FLOOR - 90 * s); c.fill(); }
    // chão de neve
    g = c.createLinearGradient(0, 452, 0, H); g.addColorStop(0, "#f2f6ff"); g.addColorStop(1, "#7a8ac0"); c.fillStyle = g;
    c.beginPath(); c.moveTo(0, 470); for (let x = 0; x <= W; x += 30) c.lineTo(x, 458 + Math.sin(x * .02) * 6); c.lineTo(W, H); c.lineTo(0, H); c.fill();

    // herói e chefe
    const gy = 488;
    const hero = {
      x: 150 - px * 8, y: gy, dir: 1, s: 1.45, style: G.HERO, head: G.img["hero-cutout"], t, phase: 0, moving: 0, lean: .04 + Math.sin(t * 1.5) * .02, crouch: 0,
      armF: [.9 + Math.sin(t * 2) * .08, 24], armB: [.7, 18], capeDrag: Math.sin(t * .9) * .25, prop: { kind: "sword", ang: -1.0 + Math.sin(t * 2) * .06, glow: .6 + .4 * Math.sin(t * 4) }
    };
    const idx = nextSalon(), def = G.BOSSES[idx];
    const taunt = Math.sin(t * .9) > .6 ? POSES.taunt : POSES.idle;
    lobbyPose = lobbyPose || { lean: 0, crouch: 0, propAng: 0, armF: [0, 20], armB: [0, 20] };
    lobbyPose.lean = lerp(lobbyPose.lean, taunt.lean, .08); lobbyPose.crouch = lerp(lobbyPose.crouch, taunt.crouch, .08); lobbyPose.propAng = lerp(lobbyPose.propAng, taunt.propAng, .08);
    lobbyPose.armF = [lerp(lobbyPose.armF[0], taunt.armF[0], .08), lerp(lobbyPose.armF[1], taunt.armF[1], .08)]; lobbyPose.armB = [lerp(lobbyPose.armB[0], taunt.armB[0], .08), lerp(lobbyPose.armB[1], taunt.armB[1], .08)];
    const boss = { x: 810 - px * 8, y: gy - (def.fly ? 50 + Math.sin(t * 2) * 8 : 0), dir: -1, s: def.s * 1.0, style: def.style, head: G.img[def.face], t, phase: 0, moving: 0, lean: lobbyPose.lean, crouch: lobbyPose.crouch, armF: lobbyPose.armF, armB: lobbyPose.armB, prop: { kind: def.prop, ang: lobbyPose.propAng, scale: def.propScale || 1 }, capeDrag: .15 };
    // brilho atrás
    c.globalCompositeOperation = "lighter"; for (const [x, col] of [[hero.x, "rgba(120,170,255,.25)"], [boss.x, def.color2 ? def.color2.replace("#", "") && hexA(def.color2, .25) : "rgba(255,80,80,.25)"]]) { const rg2 = c.createRadialGradient(x, gy - 110, 10, x, gy - 110, 190); rg2.addColorStop(0, col); rg2.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = rg2; c.fillRect(x - 190, gy - 300, 380, 380); } c.globalCompositeOperation = "source-over";
    G.drawRig(c, hero);
    if (def.ghost) { // Thiago do TI: só um terminal (ele é PJ, nunca está lá)
      c.save(); c.translate(boss.x, gy - 90); c.fillStyle = "#0c1410"; G.rr(c, -70, -60, 140, 100, 10); c.fill(); c.strokeStyle = "#4aff8a"; c.lineWidth = 3; c.stroke();
      c.font = "700 12px monospace"; c.fillStyle = "#4aff8a"; c.textAlign = "center"; c.fillText("thiago@ti-pj", 0, -32); c.fillText("STATUS: AUSENTE", 0, -12); c.fillText(Math.sin(t * 6) > 0 ? "_" : " ", 0, 10);
      c.fillStyle = "#2a3a30"; c.fillRect(-12, 40, 24, 24); c.fillRect(-36, 62, 72, 8); c.restore();
    } else G.drawRig(c, boss);
    // faíscas de confronto
    if (Math.random() < .4) fx.spark(480 + rnd(-20, 20), gy - 120 + rnd(-30, 30), "#ffe17d", 1, .5);
    fx.update(); fx.draw(c);
    // neve
    c.fillStyle = "#fff";
    for (let i = 0; i < 80; i++) { const x = (hh(i) * W + Math.sin(t * .7 + i) * 24 + t * 12 * (hh(i + 9) - .3)) % W, y = (hh(i + 3) * H + t * (28 + hh(i + 5) * 40)) % H; c.globalAlpha = .4 + hh(i + 2) * .6; c.beginPath(); c.arc((x + W) % W, y, 1 + hh(i + 7) * 2, 0, TAU); c.fill(); }
    c.globalAlpha = 1;
    const vg = c.createRadialGradient(W / 2, H / 2, 280, W / 2, H / 2, 640); vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,.5)"); c.fillStyle = vg; c.fillRect(0, 0, W, H);
  }
  let lobbyPose = null;
  function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

  function refreshLobby() {
    $("lobbyCoins").textContent = coinTxt();
    const n = save.cleared.length, nx = nextSalon(), def = G.BOSSES[nx];
    $("lobbyInfo").innerHTML = `<b>${n >= G.BOSSES.length ? "CAMPANHA COMPLETA" : "PRÓXIMO SALÃO " + String(nx + 1).padStart(2, "0")}</b><span>${def.name}</span><small>${G.ARENAS[nx].name} · ${n}/${G.BOSSES.length} salões vencidos</small>`;
    $("bPlayTxt").textContent = n === 0 ? "JOGAR" : n >= G.BOSSES.length ? "JOGAR DE NOVO" : "CONTINUAR";
    $("bSound").textContent = A.on ? "♫" : "×";
  }
  function buildGrid() {
    const grid = $("grid"); grid.innerHTML = "";
    const un = unlocked(), nx = nextSalon();
    G.BOSSES.forEach((b, i) => {
      const ar = G.ARENAS[i], d = document.createElement("div");
      d.className = "card" + (i > un ? " lock" : "") + (i === nx && i <= un ? " next" : "");
      d.style.background = `linear-gradient(160deg, ${hexA(b.color, 1)}, ${ar.pal[0]})`;
      const best = save.best[i];
      d.innerHTML = `<span class="no">${String(i + 1).padStart(2, "0")}</span>${best ? `<span class="rk">${best.rank}</span>` : ""}<img src="${b.card || "assets/" + b.face + ".webp"}" alt=""><div class="nm">${b.name}</div><div class="ar">${ar.name}</div>`;
      if (i <= un) d.onclick = () => { A.sfx("ok"); startFight(i, 100); };
      grid.appendChild(d);
    });
    $("selProg").textContent = `★ ${save.cleared.length} / ${G.BOSSES.length}`;
  }

  /* ---------- fluxo ---------- */
  function toLobby() {
    state = "lobby"; G.mode = "idle"; G.tut = null; show("sLobby"); refreshLobby(); $("touch").classList.add("hidden"); $("bSkipTut").classList.add("hidden"); lobbyPose = null;
    A.init(); A.music("lobby", { bpm: 84, root: 130.8, scale: "major", prog: [0, 5, 3, 4], arp: [0, 2, 4, 2, 7, 4, 2, 4], mel: [4, -1, -1, -1, 2, -1, -1, -1, 0, -1, -1, -1, 2, -1, 4, -1, 7, -1, -1, -1, 4, -1, 2, -1, 4, -1, -1, -1, -1, -1, -1, -1], lead: "triangle", drums: false, bassWave: "triangle" });
    fx.clear();
  }
  function startFight(i, hp, tutorial) {
    A.init(); entryHp = hp ?? 100; G.entryIndex = i; applyLoadout();
    state = "fight"; show();
    G.isTouch = isTouch;
    G.startFight(i, entryHp);
    if (tutorial) G.startTutorial();
    $("bSkipTut").classList.toggle("hidden", !tutorial);
    if (isTouch) $("touch").classList.remove("hidden");
    G.input.clear();
  }
  G.onTutorialEnd = () => { save.tutDone = true; persist(); $("bSkipTut").classList.add("hidden"); };
  $("bSkipTut").addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); G.endTutorial(true); });
  G.onBossDead = function () {
    const i = G.salon, def = G.BOSSES[i];
    const st = G.stats, tm = st.time, dmg = G.P.dmgTaken;
    const par = def.hp / 9;
    const pts = 100 - dmg * .75 - Math.max(0, tm - par) * .6 + Math.min(10, (st.maxCombo || 0) * .4);
    const rank = pts >= 86 ? "S" : pts >= 68 ? "A" : pts >= 48 ? "B" : "C";
    const first = !save.cleared.includes(i);
    const gain = earn(Math.round((40 + i * 8 + ({ S: 60, A: 40, B: 20, C: 0 })[rank]) * (first ? 1.5 : 1)));
    if (!save.cleared.includes(i)) save.cleared.push(i);
    const prev = save.best[i];
    const order = "CBAS";
    if (!prev || order.indexOf(rank) > order.indexOf(prev.rank) || (order.indexOf(rank) === order.indexOf(prev.rank) && tm < prev.time)) save.best[i] = { rank, time: Math.round(tm) };
    persist();
    A.sfx("win"); A.stop();
    const nextHp = Math.min(100, Math.round(G.P.hp / G.P.maxHp * 100) + 50 + (save.up.cafe || 0) * 15);
    const ended = i >= G.BOSSES.length - 1;
    $("touch").classList.add("hidden");
    const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    const stats = `<div><b>${mm(tm)}</b><span>TEMPO</span></div><div><b>${Math.round(dmg)}</b><span>DANO TOMADO</span></div><div><b>${st.hits}</b><span>GOLPES</span></div><div><b>${st.maxCombo || 0}</b><span>MAIOR COMBO</span></div><div><b class="coin-gain">+${gain} 📎</b><span>CLIPES${first ? " (1ª VEZ ×1.5)" : ""}</span></div>`;
    if (ended) {
      $("eStats").innerHTML = stats; show("sEnding"); state = "result";
      const cf = $("confetti"); cf.innerHTML = ""; for (let n = 0; n < 60; n++) { const e = document.createElement("i"); e.style.left = Math.random() * 100 + "%"; e.style.background = ["#ffd34d", "#ff6a7a", "#7fd8ff", "#9aff8a", "#fff"][n % 5]; e.style.animationDuration = 2 + Math.random() * 3 + "s"; e.style.animationDelay = -Math.random() * 4 + "s"; cf.appendChild(e); }
      A.music("end", { bpm: 100, root: 130.8, scale: "major", prog: [0, 3, 4, 0], arp: [0, 2, 4, 7, 4, 2, 0, 2], lead: "triangle", drums: true });
      return;
    }
    $("rTitle").textContent = def.name + " caiu!"; $("rRank").textContent = rank; $("rStats").innerHTML = stats;
    $("rKicker").textContent = "SALÃO " + String(i + 1).padStart(2, "0") + " CONCLUÍDO";
    $("rNext").classList.remove("hidden"); $("rNext").textContent = i === 13 ? "ENFRENTAR O GRINCH ▶" : i === 14 ? "FASE EXTRA: SALVAR O DROPBOX ▶" : "PRÓXIMO SALÃO ▶";
    $("rNext").onclick = () => { A.sfx("ok"); if (i === 13) transformToGrinch(nextHp); else startFight(i + 1, nextHp); };
    $("rRetry").onclick = () => { A.sfx("ui"); startFight(i, entryHp); };
    show("sResult"); state = "result";
  };
  function transformToGrinch(hp) {
    show("sTransform"); state = "transform"; A.sfx("roar"); A.sfx("phase");
    setTimeout(() => startFight(14, hp), 2600);
  }
  G.onLose = function () {
    $("touch").classList.add("hidden");
    $("rKicker").textContent = "O CASTELO FICOU COM O KIT"; $("rTitle").textContent = "DERROTADO"; $("rRank").textContent = "☠";
    const mm = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    const b = G.boss, gain = G.tut ? 0 : earn(10 + Math.round((b ? 1 - b.hp / b.maxHp : 0) * 40)); $("rStats").innerHTML = `<div><b class="coin-gain">+${gain} 📎</b><span>CLIPES</span></div><div><b>${b ? Math.round(b.hp / b.maxHp * 100) : 0}%</b><span>VIDA DO CHEFE</span></div><div><b>${mm(G.stats.time)}</b><span>TEMPO</span></div><div><b>${G.stats.hits}</b><span>GOLPES</span></div><div><b>${G.stats.maxCombo || 0}</b><span>MAIOR COMBO</span></div>`;
    $("rNext").classList.add("hidden"); $("rRetry").onclick = () => { A.sfx("ui"); startFight(G.salon, entryHp); };
    show("sResult"); state = "result";
  };
  G.onPause = function () {
    if (state === "fight" && (G.mode === "fight" || G.mode === "intro")) { state = "paused"; show("sPause"); $("pSound").textContent = "SOM: " + (A.on ? "LIGADO" : "DESLIGADO"); }
    else if (state === "paused") resume();
  };
  function resume() { state = "fight"; show(); G.input.clear(); }

  /* ---------- botões ---------- */
  $("bPlay").onclick = () => { A.init(); A.sfx("ok"); const n = save.cleared.length; if (n >= G.BOSSES.length) startFight(0, 100); else if (n === 0 && !save.tutDone) startFight(0, 100, true); else startFight(nextSalon(), 100); };
  $("bTut").onclick = () => { A.init(); A.sfx("ok"); startFight(0, 100, true); };
  $("bShop").onclick = () => { A.init(); A.sfx("ui"); buildShop(); state = "shop"; show("sShop"); };
  $("shopBack").onclick = () => { A.sfx("ui"); toLobby(); };
  $("bSelect").onclick = () => { A.init(); A.sfx("ui"); buildGrid(); state = "select"; show("sSelect"); };
  $("bHelp").onclick = () => { A.init(); A.sfx("ui"); show("sHelp"); state = "help"; };
  $("helpBack").onclick = () => { A.sfx("ui"); toLobby(); };
  $("selBack").onclick = () => { A.sfx("ui"); toLobby(); };
  $("bSound").onclick = () => { A.init(); A.toggle(); refreshLobby(); if (A.on) A.sfx("ui"); };
  $("bFull").onclick = () => { const d = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else (d.requestFullscreen || d.webkitRequestFullscreen || (() => { })).call(d); };
  $("pResume").onclick = () => { A.sfx("ui"); resume(); };
  $("pRetry").onclick = () => { A.sfx("ui"); startFight(G.salon, entryHp); };
  $("pLobby").onclick = () => { A.sfx("ui"); toLobby(); };
  /* ---------- esquema de controle ---------- */
  const CTRL_NOMES = { classic: "CLÁSSICO (A/D · J K L)", mouse: "WASD + SHIFT + Q + MOUSE" };
  function refreshCtrl() {
    const t = "CONTROLES: " + CTRL_NOMES[G.scheme] + (G.padOn ? " · " + G.padName + " ✔" : "");
    $("bCtrl").innerHTML = "CONTROLES: " + (G.padOn ? "CONTROLE" : G.scheme === "mouse" ? "MOUSE" : "CLÁSSICO") + " <i>🎮</i>"; $("pCtrl").textContent = t;
    $("lobbyHint").textContent = G.padOn ? "Analógico mover · ✕ pular · □ atacar (na hora certa = PARRY) · ○ esquivar · △ especial"
      : G.scheme === "mouse" ? "A D mover · W/ESPAÇO pular · CLIQUE atacar (na hora certa = PARRY) · SHIFT/botão direito esquivar · Q especial"
      : "A D mover · W pular · J atacar (na hora certa = PARRY) · K esquivar · L especial · ↓ + J no ar = golpe pra baixo";
  }
  function cycleCtrl() { G.setScheme(G.scheme === "classic" ? "mouse" : "classic"); save.controls = G.scheme; persist(); refreshCtrl(); A.sfx("ui"); toast("Controles: " + CTRL_NOMES[G.scheme] + (G.scheme === "mouse" ? " — clique = atacar · botão direito/SHIFT = esquivar · Q = especial" : "")); }
  G.setScheme(save.controls || "classic"); refreshCtrl();
  $("bCtrl").onclick = cycleCtrl; $("pCtrl").onclick = cycleCtrl;
  G.onPad = name => { refreshCtrl(); toast(name + " conectado! ✕ pula · □ ataca · ○ esquiva · △ especial · OPTIONS pausa"); };
  $("pSound").onclick = () => { A.toggle(); $("pSound").textContent = "SOM: " + (A.on ? "LIGADO" : "DESLIGADO"); };
  $("rLobby").onclick = () => { A.sfx("ui"); toLobby(); };
  $("eLobby").onclick = () => { A.sfx("ui"); toLobby(); };
  $("tPause").addEventListener("pointerdown", e => { e.preventDefault(); G.onPause(); });
  let isTouch = "ontouchstart" in window || (window.matchMedia && matchMedia("(pointer:coarse)").matches);
  G.bindTouch();
  G.bindJoystick($("jZone"), $("jBase"), $("jKnob"));
  window.addEventListener("pointerdown", e => { if (e.pointerType === "touch" && !isTouch) { isTouch = true; if (state === "fight") $("touch").classList.remove("hidden"); } }, true);
  if (/[?&]touch=1/.test(location.search)) isTouch = true;

  /* ---------- instalar (PWA / Android) ---------- */
  let deferred = null;
  const standalone = window.matchMedia && (matchMedia("(display-mode: standalone)").matches || navigator.standalone);
  const mobileUA = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (!standalone && mobileUA) $("bInstall").classList.remove("hidden");
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; if (!standalone) $("bInstall").classList.remove("hidden"); });
  window.addEventListener("appinstalled", () => { $("bInstall").classList.add("hidden"); toast("Instalado! Procure o ícone na tela inicial."); });
  function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); setTimeout(() => el.classList.remove("show"), 4200); }
  $("bInstall").onclick = async () => {
    A.init(); A.sfx("ok");
    if (deferred) { deferred.prompt(); try { await deferred.userChoice; } catch (_) { } deferred = null; }
    else if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) toast("No iPhone: toque em Compartilhar e depois em Adicionar à Tela de Início.");
    else toast("No Android: abra o menu ⋮ do Chrome e toque em Instalar app.");
  };

  /* ---------- loop ---------- */
  let last = 0, acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.1, (now - last) / 1000 || 0); last = now; acc += dt;
    let steps = 0;
    while (acc >= DT && steps < 5) {
      acc -= DT; steps++;
      if (state === "fight") G.fightStep();
    }
    if (steps === 5) acc = 0;
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (state === "fight" || state === "paused" || state === "result" || state === "transform") { if (G.boss) G.fightDraw(ctx); else drawLobby(ctx); }
    else drawLobby(ctx);
  }

  /* ---------- boot ---------- */
  G.loadImages().then(() => {
    toLobby();
    requestAnimationFrame(frame);
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("service-worker.js").catch(() => { });
    // debug: ?salao=N inicia direto
    const q = new URLSearchParams(location.search).get("salao");
    if (q !== null) { startFight(clamp(parseInt(q) || 0, 0, G.BOSSES.length - 1), 100); }
  });
  // som precisa de gesto
  window.addEventListener("pointerdown", () => A.init(), { once: true });
  window.addEventListener("keydown", () => A.init(), { once: true });
})();
