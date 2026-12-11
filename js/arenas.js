/* ARENAS — 15 salões, cada um com cenário, piso, plataformas e música próprios */
(() => {
  "use strict";
  const { W, H, FLOOR, rnd } = G;
  const TAU = Math.PI * 2;
  const h = i => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const vg = (c, y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  const glowDot = (c, x, y, r, col) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  const rr = (...a) => G.rr(...a);

  function sky(c, A) { c.fillStyle = vg(c, 0, FLOOR, A.pal[0], A.pal[1]); c.fillRect(0, 0, W, FLOOR + 4); }
  function snowfall(c, t, n = 60, col = "rgba(255,255,255,.8)", sp = 1) {
    c.fillStyle = col;
    for (let i = 0; i < n; i++) {
      const x = (h(i) * W + Math.sin(t * .7 + i) * 24 + t * 14 * sp * (h(i + 9) - .3)) % W, y = (h(i + 3) * H + t * (24 + h(i + 5) * 40) * sp) % H;
      c.globalAlpha = .35 + h(i + 2) * .6; c.beginPath(); c.arc((x + W) % W, y, 1 + h(i + 7) * 2, 0, TAU); c.fill();
    }
    c.globalAlpha = 1;
  }
  function pillars(c, px, col, n = 5, wd = 70, par = 30) {
    for (let i = 0; i < n; i++) { const x = (i + .5) * W / n - px * par; c.fillStyle = col; c.fillRect(x - wd / 2, 0, wd, FLOOR); c.fillStyle = "rgba(255,255,255,.05)"; c.fillRect(x - wd / 2, 0, 8, FLOOR); c.fillStyle = "rgba(0,0,0,.18)"; c.fillRect(x + wd / 2 - 12, 0, 12, FLOOR); }
  }
  function lamp(c, x, y, r, col) { glowDot(c, x, y, r, col); c.fillStyle = "#fff8d6"; c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); }
  function frame(c, x, y, w, h2, fill, gold = "#c9a14a") { c.fillStyle = gold; rr(c, x - 7, y - 7, w + 14, h2 + 14, 4); c.fill(); c.fillStyle = "#150f1c"; c.fillRect(x - 2, y - 2, w + 4, h2 + 4); c.fillStyle = fill; c.fillRect(x, y, w, h2); }

  const MOTIF = {
    cartorio(c, t, px, A) {
      pillars(c, px, "#7a5a44", 4, 80, 20);
      for (let i = 0; i < 3; i++) { // janelas altas
        const x = 160 + i * 320 - px * 26; c.fillStyle = "#f6e3b0"; rr(c, x - 50, 60, 100, 190, 50); c.fill();
        c.fillStyle = "rgba(255,244,200,.1)"; c.beginPath(); c.moveTo(x - 50, 160); c.lineTo(x + 50, 160); c.lineTo(x + 170, FLOOR); c.lineTo(x - 70, FLOOR); c.fill();
        c.strokeStyle = "#5c3d2c"; c.lineWidth = 5; c.beginPath(); c.moveTo(x, 60); c.lineTo(x, 250); c.moveTo(x - 50, 160); c.lineTo(x + 50, 160); c.stroke();
      }
      // balcão e guichês
      c.fillStyle = "#4a3126"; c.fillRect(0, FLOOR - 70, W, 70); c.fillStyle = "#6b4733"; c.fillRect(0, FLOOR - 74, W, 8);
      for (let i = 0; i < 5; i++) { const x = 90 + i * 200 - px * 14; c.fillStyle = "#2a1d18"; rr(c, x - 54, FLOOR - 160, 108, 86, 6); c.fill(); c.fillStyle = "#e9d7a8"; c.fillRect(x - 46, FLOOR - 152, 92, 56); c.fillStyle = "#4a3126"; c.font = "900 14px sans-serif"; c.textAlign = "center"; c.fillText("GUICHÊ " + (i + 1), x, FLOOR - 118); for (let k = 0; k < 3; k++) { c.fillStyle = "#fff"; c.fillRect(x - 40 + k * 10, FLOOR - 92 - k * 2, 50, 6); } }
      // lustre balançando
      const sw = Math.sin(t * 1.3) * 12; c.strokeStyle = "#2a1d18"; c.lineWidth = 3; c.beginPath(); c.moveTo(480, 0); c.lineTo(480 + sw, 70); c.stroke(); lamp(c, 480 + sw, 76, 130, "rgba(255,220,140,.45)");
    },
    atelie(c, t, px, A) {
      for (let i = 0; i < 4; i++) { // cavaletes com telas
        const x = 120 + i * 240 - px * 24, y = 170 + (i % 2) * 20;
        c.fillStyle = "#3a2848"; c.fillRect(x - 3, y + 90, 6, FLOOR - y - 90); c.fillRect(x - 40, FLOOR - 40, 80, 4);
        frame(c, x - 60, y, 120, 130, ["#6b2f7a", "#2f4f8a", "#8a2f4a", "#2f7a6b"][i], "#8a6a3a");
        c.save(); c.beginPath(); c.rect(x - 60, y, 120, 130); c.clip();
        for (let k = 0; k < 9; k++) { c.fillStyle = ["#ffd24d", "#ff6b9d", "#6be0ff", "#fff"][(i + k) % 4]; c.globalAlpha = .75; c.beginPath(); c.arc(x - 55 + h(i * 9 + k) * 110, y + h(i * 5 + k + 3) * 125, 6 + h(k + i) * 16, 0, TAU); c.fill(); }
        c.restore(); c.globalAlpha = 1;
      }
      for (let i = 0; i < 9; i++) { const x = (i + .5) * W / 9 + h(i) * 20, l = 30 + (t * 20 + h(i) * 200) % 120; c.fillStyle = "#1a0f2a"; c.fillRect(x - 3, 0, 6, l); c.beginPath(); c.arc(x, l, 6, 0, TAU); c.fill(); }
      glowDot(c, 480 - px * 30, 60, 280, "rgba(190,110,255,.25)");
    },
    giz(c, t, px, A) {
      c.fillStyle = "#1d3a30"; c.fillRect(30 - px * 10, 40, W - 60, 330); c.strokeStyle = "#8a6a3a"; c.lineWidth = 10; c.strokeRect(30 - px * 10, 40, W - 60, 330);
      c.strokeStyle = "rgba(255,255,255,.75)"; c.lineWidth = 3; c.lineCap = "round"; c.font = "700 26px 'Comic Sans MS',cursive"; c.fillStyle = "rgba(255,255,255,.75)"; c.textAlign = "left";
      c.fillText("E = m·c²", 80, 110); c.fillText("2 + 2 = 5?", 640, 130); c.fillText("a² + b² = c²", 90, 330); c.fillText("★ ESTUDE ★", 700, 330);
      for (let i = 0; i < 5; i++) { c.strokeRect(430 + i * 0, 150 + i * 36, 56, 36); c.fillText(String(i + 1), 450, 176 + i * 36); }
      c.beginPath(); c.arc(300, 240, 50, 0, TAU); c.moveTo(300, 190); c.lineTo(350, 240); c.lineTo(300, 290); c.lineTo(250, 240); c.closePath(); c.stroke();
      c.fillStyle = "#6b4a2a"; c.fillRect(30, 370, W - 60, 10); for (let i = 0; i < 8; i++) { c.fillStyle = "#f3f1e6"; c.fillRect(120 + i * 100, 364, 26, 6); }
      for (let i = 0; i < 18; i++) { c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect((h(i) * W + t * 10 * (h(i + 4) - .5) + W) % W, (h(i + 2) * 330 + t * 12) % 360 + 30, 2, 2); }
    },
    borracha(c, t, px, A) {
      c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 1; for (let i = 0; i < 24; i++) { c.beginPath(); c.moveTo(i * 44, 0); c.lineTo(i * 44, FLOOR); c.stroke(); } for (let i = 0; i < 11; i++) { c.beginPath(); c.moveTo(0, i * 44); c.lineTo(W, i * 44); c.stroke(); }
      const cols = [["#f4a9b8", "#6b8fb8"], ["#f7c6d0", "#7aa0c4"]];
      for (let i = 0; i < 6; i++) { const x = 20 + i * 165 - px * (20 + (i % 3) * 8), y = FLOOR - 120 - (i % 3) * 80, w = 130, hh = 70 + (i % 2) * 40; const k = cols[i % 2]; c.save(); c.translate(x + w / 2, y + hh / 2); c.rotate(((i % 3) - 1) * .06); c.fillStyle = k[0]; rr(c, -w / 2, -hh / 2, w, hh, 14); c.fill(); c.fillStyle = k[1]; rr(c, -w / 2, -hh / 2, w * .35, hh, 14); c.fill(); c.fillStyle = "rgba(255,255,255,.3)"; c.fillRect(-w / 2 + 10, -hh / 2 + 8, w - 20, 6); c.restore(); }
      for (let i = 0; i < 26; i++) { const x = (h(i) * W + Math.sin(t + i) * 10) % W, y = (h(i + 3) * H + t * (20 + h(i) * 30)) % H; c.fillStyle = "rgba(240,160,180,.6)"; c.fillRect(x, y, 4, 3); }
    },
    disco(c, t, px, A) {
      for (let i = 0; i < 7; i++) { const a = t * .5 + i * .9; const x = 480 + Math.sin(a) * 420, col = ["rgba(255,80,200,.18)", "rgba(80,200,255,.18)", "rgba(255,230,90,.16)"][i % 3]; c.fillStyle = col; c.beginPath(); c.moveTo(60 + i * 140, 0); c.lineTo(x - 60, FLOOR); c.lineTo(x + 60, FLOOR); c.lineTo(80 + i * 140, 0); c.fill(); }
      const bx = 480 - px * 30, by = 96; c.strokeStyle = "#999"; c.lineWidth = 2; c.beginPath(); c.moveTo(bx, 0); c.lineTo(bx, by - 46); c.stroke();
      c.fillStyle = "#c9c9d9"; c.beginPath(); c.arc(bx, by, 46, 0, TAU); c.fill();
      for (let i = 0; i < 40; i++) { const a = i * 2.4 + t * 1.5, rr2 = 46 * Math.sqrt(h(i)); const x = bx + Math.cos(a) * rr2 * .9, y = by + Math.sin(a * 1.7) * rr2 * .9; c.fillStyle = ["#ff6bd6", "#6be0ff", "#fff", "#ffe36b"][i % 4]; c.fillRect(x - 3, y - 3, 6, 6); }
      glowDot(c, bx, by, 200, "rgba(255,120,220,.3)");
      for (let i = 0; i < 40; i++) { const x = h(i) * W, y = h(i + 9) * 380; c.fillStyle = `rgba(255,255,255,${.3 + .5 * Math.abs(Math.sin(t * 2 + i))})`; G.star(c, x, y, 3, 1, 4); c.fill(); }
    },
    blueprint(c, t, px, A) {
      c.strokeStyle = "rgba(120,200,255,.14)"; c.lineWidth = 1;
      for (let i = 0; i < 25; i++) { c.beginPath(); c.moveTo(i * 40 - px * 8, 0); c.lineTo(i * 40 - px * 8, FLOOR); c.stroke(); }
      for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, i * 40); c.lineTo(W, i * 40); c.stroke(); }
      c.strokeStyle = "rgba(150,220,255,.5)"; c.lineWidth = 2;
      c.beginPath(); c.arc(220 - px * 20, 200, 90, 0, TAU); c.moveTo(220 - px * 20, 200); c.lineTo(310 - px * 20, 200); c.stroke();
      c.beginPath(); c.moveTo(560, 330); c.lineTo(760, 330); c.lineTo(660, 130); c.closePath(); c.stroke();
      c.setLineDash([8, 6]); c.beginPath(); c.moveTo(560, 360); c.lineTo(760, 360); c.moveTo(560, 350); c.lineTo(560, 370); c.moveTo(760, 350); c.lineTo(760, 370); c.stroke(); c.setLineDash([]);
      c.fillStyle = "rgba(150,220,255,.6)"; c.font = "700 14px monospace"; c.textAlign = "center"; c.fillText("200 mm", 660, 352); c.fillText("R = 90", 270 - px * 20, 190);
      const sy = (t * 90) % (FLOOR + 80) - 40; c.fillStyle = "rgba(120,220,255,.1)"; c.fillRect(0, sy, W, 40);
    },
    arquivo(c, t, px, A) {
      for (let i = 0; i < 9; i++) {
        const x = i * 112 - 20 - px * (12 + (i % 2) * 8), top = FLOOR - 250 + (i % 3) * 20; c.fillStyle = i % 2 ? "#59606a" : "#4c525c"; c.fillRect(x, top, 104, FLOOR - top);
        for (let k = 0; k < 4; k++) { const y = top + 10 + k * 56; c.fillStyle = "#6e7783"; c.fillRect(x + 6, y, 92, 48); c.strokeStyle = "#2a2f36"; c.lineWidth = 2; c.strokeRect(x + 6, y, 92, 48); c.fillStyle = "#d9d1b0"; c.fillRect(x + 28, y + 12, 48, 16); c.fillStyle = "#2a2f36"; c.fillRect(x + 44, y + 36, 16, 5); }
      }
      const fl = (Math.sin(t * 17) > .93 || Math.sin(t * 5.1) > .99) ? .4 : 1;
      for (let i = 0; i < 4; i++) { c.fillStyle = `rgba(230,255,250,${.85 * fl})`; c.fillRect(110 + i * 250, 16, 130, 8); glowDot(c, 175 + i * 250, 20, 110, `rgba(220,250,255,${.28 * fl})`); }
    },
    escuro(c, t, px, A) {
      glowDot(c, 780 - px * 20, 110, 220, "rgba(170,200,255,.25)"); c.fillStyle = "#dfe8ff"; c.beginPath(); c.arc(780 - px * 20, 110, 46, 0, TAU); c.fill(); c.fillStyle = "#b8c6ee"; c.beginPath(); c.arc(764 - px * 20, 100, 10, 0, TAU); c.arc(796 - px * 20, 124, 7, 0, TAU); c.fill();
      for (let i = 0; i < 7; i++) { const x = i * 150 - 20 - px * 16; c.fillStyle = "#101a24"; c.fillRect(x, 200, 130, FLOOR - 200); for (let k = 0; k < 4; k++) { c.fillStyle = "#1a2c3a"; c.fillRect(x + 6, 214 + k * 58, 118, 6); for (let j = 0; j < 9; j++) { c.fillStyle = ["#2a4a5a", "#4a2a5a", "#5a4a2a"][(i + j) % 3]; c.fillRect(x + 10 + j * 13, 176 + k * 58, 6, 38 + (j % 3) * 6); } } }
    },
    biblioteca(c, t, px, A) {
      for (let i = 0; i < 7; i++) {
        const x = i * 150 - 30 - px * (10 + (i % 2) * 8); c.fillStyle = "#3a2418"; c.fillRect(x, 20, 136, FLOOR - 20);
        for (let k = 0; k < 6; k++) { const y = 34 + k * 66; c.fillStyle = "#5a3a26"; c.fillRect(x, y + 56, 136, 8); let bx = x + 6; for (let j = 0; bx < x + 128; j++) { const bw = 8 + h(i * 99 + k * 17 + j) * 9, bh = 36 + h(i * 7 + k * 3 + j) * 18; c.fillStyle = ["#8a2f2f", "#2f5a8a", "#2f8a5a", "#8a6a2f", "#6a2f8a", "#c9b37a"][Math.floor(h(i * 31 + k * 13 + j) * 6)]; c.fillRect(bx, y + 56 - bh, bw - 1, bh); bx += bw; } }
      }
      c.strokeStyle = "#7a5a3a"; c.lineWidth = 8; c.beginPath(); c.moveTo(600 - px * 24, FLOOR); c.lineTo(660 - px * 24, 130); c.moveTo(640 - px * 24, FLOOR); c.lineTo(700 - px * 24, 130); c.stroke(); c.lineWidth = 4; for (let k = 0; k < 8; k++) { c.beginPath(); c.moveTo(606 + k * 8 - px * 24, FLOOR - k * 40); c.lineTo(644 + k * 8 - px * 24, FLOOR - k * 40); c.stroke(); }
      for (let i = 0; i < 5; i++) { const x = (h(i) * W + t * 12 * (h(i + 2) - .5)), y = (h(i + 4) * 330 + t * 8 * (1 + h(i))) % 400; c.save(); c.translate(x, y); c.rotate(Math.sin(t + i) * .6); c.fillStyle = "rgba(244,234,208,.55)"; c.fillRect(-9, -12, 18, 24); c.restore(); }
      for (let i = 0; i < 3; i++) lamp(c, 170 + i * 310, 70, 150, "rgba(255,200,110,.3)");
    },
    galeria(c, t, px, A) {
      c.fillStyle = "rgba(255,255,255,.06)"; for (let i = 0; i < 6; i++) c.fillRect(i * 170 - px * 10, 0, 3, FLOOR);
      const arts = [["#e84b65", "#f2c93c", "#4b7be8"], ["#3cc47c", "#a64be8", "#ffd6fb"], ["#ff9d4b", "#4bd0e8", "#e84b9d"]];
      for (let i = 0; i < 4; i++) {
        const x = 50 + i * 230 - px * 22, y = 90 + (i % 2) * 40, w = 140 + (i % 2) * 30, hh = 150; const a = arts[i % 3];
        c.fillStyle = "rgba(255,240,200,.12)"; c.beginPath(); c.moveTo(x + w / 2 - 12, 0); c.lineTo(x + w / 2 + 12, 0); c.lineTo(x + w + 60, y + hh + 90); c.lineTo(x - 60, y + hh + 90); c.fill();
        frame(c, x, y, w, hh, "#f4efe4");
        c.save(); c.beginPath(); c.rect(x, y, w, hh); c.clip();
        for (let k = 0; k < 6; k++) { c.fillStyle = a[k % 3]; c.globalAlpha = .85; if (k % 2) c.fillRect(x + h(i * 9 + k) * w * .7, y + h(i * 7 + k + 2) * hh * .7, 20 + h(k) * 60, 14 + h(k + 3) * 40); else { c.beginPath(); c.arc(x + h(i * 5 + k) * w, y + h(i * 3 + k) * hh, 14 + h(k + 1) * 30, 0, TAU); c.fill(); } }
        c.restore(); c.globalAlpha = 1;
      }
      for (let i = 0; i < 3; i++) { const x = 130 + i * 340 - px * 12; c.fillStyle = "#d8d2c4"; c.fillRect(x - 24, FLOOR - 74, 48, 74); c.fillStyle = "#f0ebe0"; c.fillRect(x - 30, FLOOR - 80, 60, 8); }
    },
    ti(c, t, px, A) { // Sala dos Servidores do Tião
      // chuva de código ao fundo
      c.font = "700 13px monospace"; c.textAlign = "center";
      for (let i = 0; i < 40; i++) {
        const x = (i * 24.5 - px * 10 + W) % W, sp = 40 + (i * 37 % 60), y0 = (t * sp + i * 97) % (FLOOR + 200) - 200;
        for (let k = 0; k < 8; k++) { c.fillStyle = k === 7 ? "rgba(190,255,200,.7)" : `rgba(60,255,120,${.04 + k * .03})`; c.fillText("01{}<>;$#"[(i * 7 + k + Math.floor(t * 4)) % 9], x, y0 + k * 16); }
      }
      // racks de servidores
      for (let r = 0; r < 6; r++) {
        const x = 30 + r * 160 - px * 18, y = FLOOR - 330;
        c.fillStyle = "#0c1418"; c.fillRect(x, y, 110, 330); c.strokeStyle = "#2a4a52"; c.lineWidth = 3; c.strokeRect(x, y, 110, 330);
        for (let u = 0; u < 13; u++) {
          const yy = y + 10 + u * 24; c.fillStyle = "#16242a"; c.fillRect(x + 8, yy, 94, 18);
          for (let l = 0; l < 4; l++) { const on = Math.sin(t * (3 + l + r) + u * 1.7 + l * 2.3) > 0; c.fillStyle = on ? (l === 3 && (u + r) % 5 === 0 ? "#ff4a4a" : "#4aff8a") : "#1e3a2a"; c.fillRect(x + 70 + l * 7, yy + 7, 4, 4); }
          c.fillStyle = "#24363e"; c.fillRect(x + 12, yy + 5, 40, 8);
        }
      }
      // cabos pendurados
      c.strokeStyle = "#1a2a30"; c.lineWidth = 6;
      for (let i = 0; i < 8; i++) { const x = i * 130 + 40 - px * 12; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 60, 70 + (i % 3) * 20, x + 125, 0); c.stroke(); }
      // servidor central (o "corpo" do Thiago — ele mesmo nunca aparece)
      { const x = W / 2 - px * 6, y = FLOOR - 250, br = G.finale && G.finale.broken;
        c.fillStyle = "#081008"; c.fillRect(x - 70, y, 140, 250); c.strokeStyle = br ? "#ff4a4a" : "#4aff8a"; c.lineWidth = 3; c.strokeRect(x - 70, y, 140, 250);
        for (let u = 0; u < 9; u++) { c.fillStyle = "#0f2016"; c.fillRect(x - 58, y + 14 + u * 25, 116, 18); c.fillStyle = br ? (Math.random() < .3 ? "#ff4a4a" : "#300") : (Math.sin(t * 6 + u) > 0 ? "#4aff8a" : "#174a2a"); c.fillRect(x + 40, y + 20 + u * 25, 8, 6); }
        c.font = "900 11px monospace"; c.fillStyle = br ? "#ff4a4a" : "#4aff8a"; c.textAlign = "center"; c.fillText(br ? "OFFLINE" : "SRV-THIAGO (PJ)", x, y - 8);
        if (br) { c.strokeStyle = "#ffdddd"; c.lineWidth = 2; c.beginPath(); c.moveTo(x - 50, y + 30); c.lineTo(x - 10, y + 90); c.lineTo(x - 30, y + 140); c.lineTo(x + 20, y + 200); c.stroke(); if (Math.random() < .3) G.fx.parts.push({ k: "blob", x: x + rnd(-40, 40), y: y + rnd(0, 40), vx: rnd(-10, 10), vy: -60, life: 1, max: 1, r: 14, col: "rgba(60,60,60,.5)" }); }
      }
      // logo DRIVEBOX
      c.save(); c.translate(W / 2 - px * 6, 54); c.fillStyle = "rgba(0,0,0,.55)"; G.rr(c, -120, -24, 240, 48, 10); c.fill();
      c.strokeStyle = "#4aff8a"; c.lineWidth = 2; G.rr(c, -120, -24, 240, 48, 10); c.stroke();
      c.font = "900 24px 'Trebuchet MS',sans-serif"; c.fillStyle = "#4aff8a"; c.textAlign = "center"; c.textBaseline = "middle";
      c.fillText((G.finale && G.finale.sky) ? "SKYBOX ▒▒▒" : "▣ DRIVEBOX", 0, 1); c.restore();
      c.textBaseline = "alphabetic";
    },
    rh(c, t, px, A) { // Sala do RH: escritório branco
      // faixa de rodapé e divisórias
      c.fillStyle = "#e9edf2"; c.fillRect(0, FLOOR - 120, W, 120); c.fillStyle = "#cfd6de"; c.fillRect(0, FLOOR - 124, W, 4);
      // janelas com persianas
      for (let i = 0; i < 3; i++) {
        const x = 70 + i * 320 - px * 18, y = 46, w = 200, hh = 150;
        c.fillStyle = "#c9d3dd"; rr(c, x - 6, y - 6, w + 12, hh + 12, 4); c.fill();
        c.fillStyle = vg(c, y, y + hh, "#bfe3ff", "#eaf6ff"); c.fillRect(x, y, w, hh);
        for (let k = 0; k < 4; k++) { const bx = x + 20 + k * 48, bh = 30 + h(i * 7 + k) * 60; c.fillStyle = "rgba(150,175,200,.55)"; c.fillRect(bx, y + hh - bh, 34, bh); }
        c.fillStyle = "rgba(255,255,255,.85)"; for (let k = 0; k < 10; k++) c.fillRect(x, y + 6 + k * 13, w, 6 + Math.sin(t * .8) * .5);
        c.fillStyle = "#aab6c2"; c.fillRect(x + w / 2 - 2, y, 4, hh);
      }
      // quadro: avaliação de desempenho
      const qx = 640 - px * 10; c.fillStyle = "#fff"; rr(c, qx, 220, 150, 100, 4); c.fill(); c.strokeStyle = "#9aa6b2"; c.lineWidth = 3; c.stroke();
      c.fillStyle = "#3a4656"; c.font = "800 11px 'Trebuchet MS',sans-serif"; c.textAlign = "center"; c.fillText("AVALIAÇÃO DE DESEMPENHO", qx + 75, 238);
      [.8, .55, .3, .12].forEach((v, k) => { c.fillStyle = ["#3cc47c", "#f2c93c", "#ff9d4b", "#e84b65"][k]; c.fillRect(qx + 20 + k * 30, 310 - v * 60, 20, v * 60); });
      // plaquinha
      const px2 = 260 - px * 10; c.fillStyle = "#3a6ac8"; rr(c, px2, 222, 150, 34, 6); c.fill(); c.fillStyle = "#fff"; c.font = "900 14px 'Trebuchet MS',sans-serif"; c.fillText("RH · GENTE & GESTÃO", px2 + 75, 244);
      // mesas com monitores (o Claude aberto na tela, claro)
      for (let i = 0; i < 4; i++) {
        const x = 110 + i * 250 - px * 26;
        c.fillStyle = "#f7f8fa"; c.fillRect(x - 70, FLOOR - 64, 140, 10); c.fillStyle = "#c3cad3"; c.fillRect(x - 64, FLOOR - 54, 8, 54); c.fillRect(x + 56, FLOOR - 54, 8, 54);
        c.fillStyle = "#2a3038"; rr(c, x - 34, FLOOR - 112, 68, 44, 4); c.fill(); c.fillRect(x - 4, FLOOR - 68, 8, 6);
        c.fillStyle = "#faf5ef"; c.fillRect(x - 30, FLOOR - 108, 60, 36);
        c.fillStyle = "#d97757"; c.fillRect(x - 10, FLOOR - 98, 20, 12); c.fillRect(x - 13, FLOOR - 94, 3, 4); c.fillRect(x + 10, FLOOR - 94, 3, 4); c.fillRect(x - 8, FLOOR - 86, 3, 4); c.fillRect(x + 5, FLOOR - 86, 3, 4);
        c.fillStyle = "#1a0c06"; c.fillRect(x - 5, FLOOR - 95, 2, 4); c.fillRect(x + 3, FLOOR - 95, 2, 4);
        if (i % 2 === 0) { c.fillStyle = "#fff"; c.fillRect(x + 36, FLOOR - 80, 14, 16); c.fillStyle = "#5a3a22"; c.fillRect(x + 38, FLOOR - 78, 10, 3); } // café
      }
      // planta e bebedouro
      const vx = 30 - px * 30; c.fillStyle = "#8a6a4a"; c.fillRect(vx - 14, FLOOR - 40, 28, 40); c.fillStyle = "#3cae5c"; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(vx + (k - 2) * 8, FLOOR - 60 - (k % 2) * 14, 8, 22, (k - 2) * .35, 0, TAU); c.fill(); }
      const bx2 = 930 - px * 30; c.fillStyle = "#d6dde4"; c.fillRect(bx2 - 18, FLOOR - 90, 36, 90); c.fillStyle = "rgba(120,190,255,.7)"; rr(c, bx2 - 15, FLOOR - 140, 30, 50, 8); c.fill();
      // luzes de teto
      for (let i = 0; i < 4; i++) { const x = 120 + i * 240; c.fillStyle = "#fff"; c.fillRect(x - 50, 0, 100, 8); glowDot(c, x, 8, 90, "rgba(255,255,255,.35)"); }
    },
    reuniao(c, t, px, A) {
      c.fillStyle = "#0e1a28"; c.fillRect(0, 40, W, 300);
      for (let i = 0; i < 18; i++) { const x = i * 56 - px * 14, hh = 70 + h(i) * 170; c.fillStyle = "#16263a"; c.fillRect(x, 340 - hh, 46, hh); for (let k = 0; k < 8; k++) if (h(i * 9 + k) > .45) { c.fillStyle = "rgba(255,220,130,.75)"; c.fillRect(x + 6 + (k % 3) * 13, 340 - hh + 8 + Math.floor(k / 3) * 18, 6, 8); } }
      snowfall(c, t, 40, "rgba(255,255,255,.7)");
      c.fillStyle = "#1c2a40"; for (let i = 0; i < 7; i++) c.fillRect(i * 160 - 4 - px * 6, 36, 10, 310); c.fillRect(0, 336, W, 10);
      c.fillStyle = "#f2f2f0"; rr(c, 330 - px * 14, 70, 300, 150, 6); c.fill(); c.fillStyle = "#2a3a50"; c.font = "800 16px sans-serif"; c.textAlign = "left"; c.fillText("PAUTA: O KIT", 346 - px * 14, 94);
      c.fillStyle = "#e84b65"; for (let i = 0; i < 5; i++) c.fillRect(350 - px * 14 + i * 50, 200 - (30 + h(i) * 70), 32, 30 + h(i) * 70);
      c.fillStyle = "#3b2f2a"; c.fillRect(0, FLOOR - 56, W, 14); c.fillStyle = "#5a463c"; c.fillRect(0, FLOOR - 62, W, 8);
    },
    tribunal(c, t, px, A) {
      pillars(c, px, "#1a2640", 6, 60, 20);
      c.fillStyle = "#101a30"; c.fillRect(0, 150, W, 10);
      for (let i = 0; i < 3; i++) { // bancas dos jurados
        const x = 190 + i * 290 - px * 14; c.fillStyle = "#3a2a1a"; rr(c, x - 90, 160, 180, 44, 4); c.fill(); c.fillStyle = "#c9a14a"; c.fillRect(x - 90, 160, 180, 6);
        c.fillStyle = "rgba(255,255,255,.09)"; c.fillRect(x - 40, 120, 80, 40);
      }
      c.strokeStyle = "#c9a14a"; c.lineWidth = 4; const cx = 480 - px * 10; c.beginPath(); c.moveTo(cx, 40); c.lineTo(cx, 96); c.moveTo(cx - 60, 62); c.lineTo(cx + 60, 62); c.stroke(); c.beginPath(); c.arc(cx - 60, 80, 20, 0, Math.PI); c.arc(cx + 60, 80, 20, 0, Math.PI); c.stroke();
      for (let i = 0; i < 6; i++) lamp(c, 80 + i * 160, 36, 90, "rgba(255,210,120,.25)");
    },
    martelo(c, t, px, A) {
      pillars(c, px, "#4a1a22", 5, 96, 26);
      c.fillStyle = "#c9a14a"; for (let i = 0; i < 5; i++) c.fillRect((i + .5) * W / 5 - px * 26 - 52, 30, 104, 10);
      const x = 480 - px * 18, s = Math.sin(t * .8) * .06; c.save(); c.translate(x, 10); c.rotate(s); c.strokeStyle = "#2a1015"; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, 80); c.stroke();
      c.fillStyle = "#2a1015"; rr(c, -90, 80, 180, 70, 14); c.fill(); c.fillStyle = "#c9a14a"; c.fillRect(-90, 96, 180, 8); c.fillRect(-90, 126, 180, 8); c.restore();
      for (let i = 0; i < 4; i++) { const bx = 110 + i * 250 - px * 12; c.fillStyle = "#8a1f2a"; c.beginPath(); c.moveTo(bx - 28, 60); c.lineTo(bx + 28, 60); c.lineTo(bx + 28, 250); c.lineTo(bx, 226); c.lineTo(bx - 28, 250); c.fill(); c.fillStyle = "#c9a14a"; G.star(c, bx, 120, 14, 6); c.fill(); }
    },
    escritorio(c, t, px, A) {
      c.fillStyle = "#0c1a20"; c.fillRect(0, 30, W, 330);
      for (let i = 0; i < 16; i++) { const x = i * 64 - px * 12, hh = 90 + h(i + 5) * 200; c.fillStyle = "#102a32"; c.fillRect(x, 360 - hh, 54, hh); for (let k = 0; k < 9; k++) if (h(i * 11 + k) > .5) { c.fillStyle = "rgba(255,230,150,.7)"; c.fillRect(x + 8 + (k % 3) * 14, 360 - hh + 10 + Math.floor(k / 3) * 20, 7, 9); } }
      snowfall(c, t, 70, "rgba(255,255,255,.8)", 1.4);
      c.fillStyle = "#c9a14a"; for (let i = 0; i < 6; i++) c.fillRect(i * 192 - 4 - px * 6, 30, 8, 330);
      c.fillStyle = "#2a1c14"; rr(c, 260 - px * 20, FLOOR - 118, 440, 54, 6); c.fill(); c.fillStyle = "#4a3224"; c.fillRect(260 - px * 20, FLOOR - 122, 440, 10);
      c.fillStyle = "#c9a14a"; rr(c, 440 - px * 20, FLOOR - 146, 80, 24, 4); c.fill(); c.fillStyle = "#2a1c14"; c.font = "900 11px sans-serif"; c.textAlign = "center"; c.fillText("DIRETORIA", 480 - px * 20, FLOOR - 129);
      glowDot(c, 480 - px * 20, FLOOR - 200, 170, "rgba(255,210,120,.15)");
      c.fillStyle = "#6b1f1f"; c.fillRect(0, FLOOR - 36, W, 36);
    },
    covil(c, t, px, A) {
      glowDot(c, 700 - px * 20, 110, 260, "rgba(140,255,90,.28)"); c.fillStyle = "#c8ff9e"; c.beginPath(); c.arc(700 - px * 20, 110, 54, 0, TAU); c.fill(); c.fillStyle = "#9ad66a"; c.beginPath(); c.arc(684 - px * 20, 98, 12, 0, TAU); c.arc(718 - px * 20, 130, 8, 0, TAU); c.fill();
      for (let L = 0; L < 3; L++) { c.fillStyle = ["#1a3a2a", "#12281e", "#0c1d16"][L]; c.beginPath(); c.moveTo(0, FLOOR); for (let x = -40; x <= W + 40; x += 60) { const y = 190 + L * 70 - h(x / 60 + L * 9) * (130 - L * 24) - Math.abs(Math.sin(x * .01 + L)) * 30; c.lineTo(x - px * (10 + L * 14), y); } c.lineTo(W, FLOOR); c.fill(); }
      c.fillStyle = "#b32626"; c.save(); c.translate(260 - px * 16, 140 + Math.sin(t * 1.2) * 6); c.scale(1, 1); c.beginPath(); c.moveTo(0, 20); c.quadraticCurveTo(30, 0, 70, 14); c.lineTo(70, 30); c.lineTo(0, 34); c.fill(); c.strokeStyle = "#e8c24d"; c.lineWidth = 3; c.beginPath(); c.moveTo(-6, 36); c.quadraticCurveTo(30, 42, 76, 34); c.stroke(); c.restore();
      snowfall(c, t, 90, "rgba(230,255,220,.85)", 1.3);
    }
  };

  const mk = (o) => Object.assign({ fric: 1, plats: [], floor: { top: "#555", mid: "#3a3a3a", edge: "#999", pat: "stone" }, music: { bpm: 120, root: 110, scale: "minor", prog: [0, 0, 3, 4], arp: [0, -1, 2, -1, 4, -1, 2, -1] } }, o);

  G.ARENAS = [
    mk({ name: "Balcão do Cartório", pal: ["#c9a478", "#6b4a36"], motif: "cartorio", floor: { top: "#9a6a48", mid: "#6a452e", edge: "#d2a070", pat: "wood" }, snow: 0, music: { bpm: 112, root: 110, scale: "minor", prog: [0, 0, 5, 4], arp: [0, -1, 2, -1, 4, -1, 2, -1] } }),
    mk({ name: "Ateliê de Nanquim", pal: ["#2a1646", "#4a2a6a"], motif: "atelie", floor: { top: "#2e1f48", mid: "#1c1230", edge: "#9a6be0", pat: "wood" }, plats: [{ x: 120, w: 150, y: 330 }, { x: 690, w: 150, y: 330 }], music: { bpm: 118, root: 123.47, scale: "harm", prog: [0, 5, 3, 4], arp: [0, 2, 4, 2, 0, 2, 4, 6] } }),
    mk({ name: "Sala do Giz", pal: ["#1a3a2e", "#102a20"], motif: "giz", floor: { top: "#8a6a3a", mid: "#5a4226", edge: "#d6b27a", pat: "wood" }, plats: [{ x: 380, w: 200, y: 322 }], music: { bpm: 122, root: 130.8, scale: "major", prog: [0, 3, 4, 0], arp: [0, 2, 4, 2, 4, 2, 0, -1], lead: "triangle" } }),
    mk({ name: "Corredor da Borracha", pal: ["#f4d8e0", "#bcd0e8"], motif: "borracha", floor: { top: "#e8a8b8", mid: "#c07888", edge: "#fff0f4", pat: "tiles" }, plats: [{ x: 90, w: 180, y: 335 }, { x: 690, w: 180, y: 335 }, { x: 390, w: 180, y: 250 }], music: { bpm: 126, root: 146.8, scale: "minor", prog: [0, 3, 0, 4], arp: [0, -1, 4, -1, 2, -1, 4, -1] } }),
    mk({ name: "Discoteca do Glitter", pal: ["#12061e", "#3a0c46"], motif: "disco", floor: { top: "#2a1038", mid: "#14081e", edge: "#ff6bd6", pat: "checker" }, plats: [{ x: 70, w: 160, y: 320 }, { x: 730, w: 160, y: 320 }, { x: 390, w: 180, y: 230 }], music: { bpm: 132, root: 130.8, scale: "minor", prog: [0, 5, 3, 4], arp: [0, 4, 7, 4, 0, 4, 7, 9], lead: "sawtooth" } }),
    mk({ name: "Sala Blueprint", pal: ["#0a2a4a", "#0e4a7a"], motif: "blueprint", floor: { top: "#13466e", mid: "#0a2a48", edge: "#7fd8ff", pat: "grid" }, plats: [{ x: 110, w: 170, y: 330 }, { x: 680, w: 170, y: 330 }], music: { bpm: 128, root: 138.6, scale: "phryg", prog: [0, 0, 1, 0], arp: [0, 3, 5, 3, 7, 5, 3, 0], lead: "square" } }),
    mk({ name: "Arquivo Morto", pal: ["#3a424e", "#252b35"], motif: "arquivo", floor: { top: "#4a525e", mid: "#2c323c", edge: "#9aa4b2", pat: "tiles" }, plats: [{ x: 90, w: 140, y: 335 }, { x: 730, w: 140, y: 335 }, { x: 410, w: 140, y: 270 }], music: { bpm: 124, root: 116.5, scale: "minor", prog: [0, 0, 2, 3], arp: [0, -1, 0, 3, -1, 3, 4, -1] } }),
    mk({ name: "Papelaria das Sombras", pal: ["#060c14", "#101c2c"], motif: "escuro", floor: { top: "#1c2c3c", mid: "#0e1824", edge: "#4a7aa0", pat: "stone" }, plats: [{ x: 120, w: 150, y: 335 }, { x: 690, w: 150, y: 335 }], dark: 290, darkA: .88, music: { bpm: 108, root: 98, scale: "phryg", prog: [0, 1, 0, 4], arp: [0, -1, -1, 2, -1, -1, 3, -1], lead: "triangle" } }),
    mk({ name: "Biblioteca Proibida", pal: ["#2a1a12", "#4a3020"], motif: "biblioteca", floor: { top: "#5a3a26", mid: "#3a2418", edge: "#c9955a", pat: "wood" }, plats: [{ x: 70, w: 160, y: 330 }, { x: 730, w: 160, y: 330 }, { x: 390, w: 180, y: 250 }], music: { bpm: 116, root: 110, scale: "harm", prog: [0, 3, 4, 0], arp: [0, 2, 4, 6, 4, 2, 0, -1], lead: "triangle" } }),
    mk({ name: "Sala do RH", pal: ["#f6f8fa", "#e3e8ee"], motif: "rh", floor: { top: "#e8ecf0", mid: "#b9c1ca", edge: "#ffffff", pat: "tiles" }, music: { bpm: 120, root: 146.8, scale: "major", prog: [0, 5, 3, 4], arp: [0, 2, 4, 7, 4, 2, 0, -1], lead: "triangle" } }),
    mk({ name: "Sala de Reunião Eterna", pal: ["#16243a", "#233a58"], motif: "reuniao", floor: { top: "#3a4658", mid: "#222c3c", edge: "#8aa0c0", pat: "tiles" }, plats: [{ x: 80, w: 160, y: 332 }, { x: 720, w: 160, y: 332 }], music: { bpm: 126, root: 123.47, scale: "minor", prog: [0, 3, 5, 4], arp: [0, 4, 7, 4, 3, 4, 7, 4] } }),
    mk({ name: "Tribunal do Rabisco", pal: ["#0a1030", "#1a2858"], motif: "tribunal", floor: { top: "#2a3458", mid: "#161c36", edge: "#c9a14a", pat: "checker" }, plats: [{ x: 60, w: 190, y: 330 }, { x: 710, w: 190, y: 330 }, { x: 385, w: 190, y: 250 }, { x: 150, w: 120, y: 210 }, { x: 690, w: 120, y: 210 }], music: { bpm: 130, root: 110, scale: "harm", prog: [0, 5, 3, 4], arp: [0, 2, 4, 7, 6, 4, 2, 0], lead: "sawtooth" } }),
    mk({ name: "Salão do Martelo", pal: ["#3a0e18", "#5a1a26"], motif: "martelo", floor: { top: "#4a2a2e", mid: "#2a1418", edge: "#c9a14a", pat: "stone" }, plats: [{ x: 100, w: 150, y: 335 }, { x: 710, w: 150, y: 335 }], music: { bpm: 100, root: 87.3, scale: "minor", prog: [0, 0, 5, 4], arp: [0, -1, -1, 0, -1, 3, -1, -1], bassWave: "square" } }),
    mk({ name: "Escritório da Diretoria", pal: ["#081820", "#10303c"], motif: "escritorio", floor: { top: "#1c3a46", mid: "#0e222c", edge: "#e8c24d", pat: "belt" }, plats: [{ x: 90, w: 150, y: 335 }, { x: 720, w: 150, y: 335 }, { x: 405, w: 150, y: 265 }], belt: 1, music: { bpm: 134, root: 130.8, scale: "phryg", prog: [0, 1, 0, 4], arp: [0, 3, 7, 3, 5, 3, 7, 10], lead: "sawtooth" } }),
    mk({ name: "Covil do Grinch", pal: ["#06180e", "#1a4a2a"], motif: "covil", floor: { top: "#3a5a46", mid: "#1c3226", edge: "#e8fff0", pat: "snow" }, plats: [{ x: 70, w: 160, y: 330 }, { x: 730, w: 160, y: 330 }, { x: 390, w: 180, y: 240 }], music: { bpm: 138, root: 110, scale: "phryg", prog: [0, 1, 0, 6], arp: [0, 4, 7, 4, 0, 4, 8, 4], lead: "sawtooth" } }),
    mk({ name: "Sala dos Servidores do TI", pal: ["#020806", "#06160e"], motif: "ti", floor: { top: "#14241c", mid: "#08120c", edge: "#4aff8a", pat: "grid" }, plats: [{ x: 90, w: 160, y: 335 }, { x: 710, w: 160, y: 335 }, { x: 395, w: 170, y: 255 }], music: { bpm: 150, root: 98, scale: "phryg", prog: [0, 1, 0, 5], arp: [0, 7, 3, 7, 1, 7, 3, 10], lead: "square", drums: true } })
  ];

  /* ---------- desenho do cenário ---------- */
  G.drawArenaBack = function (c, A, t, px) {
    sky(c, A);
    MOTIF[A.motif](c, t, px, A);
    // chão
    const f = A.floor;
    c.fillStyle = vg(c, FLOOR, H, f.top, f.mid); c.fillRect(0, FLOOR, W, H - FLOOR);
    c.fillStyle = f.edge; c.fillRect(0, FLOOR, W, 4);
    c.strokeStyle = "rgba(0,0,0,.25)"; c.lineWidth = 2;
    if (f.pat === "wood") { for (let i = 0; i < 6; i++) { const y = FLOOR + 14 + i * 14; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } for (let i = 0; i < 18; i++) { c.beginPath(); c.moveTo(i * 56 + (i % 2) * 20, FLOOR + 4 + (i % 3) * 28); c.lineTo(i * 56 + (i % 2) * 20, FLOOR + 32 + (i % 3) * 28); c.stroke(); } }
    else if (f.pat === "checker") { for (let i = 0; i < 24; i++) for (let k = 0; k < 3; k++) if ((i + k) % 2) { c.fillStyle = "rgba(255,255,255,.07)"; c.fillRect(i * 40, FLOOR + 4 + k * 28, 40, 28); } }
    else if (f.pat === "grid" || f.pat === "tiles") { for (let i = 0; i < 25; i++) { c.beginPath(); c.moveTo(i * 40, FLOOR); c.lineTo(i * 40, H); c.stroke(); } for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, FLOOR + 22 + i * 22); c.lineTo(W, FLOOR + 22 + i * 22); c.stroke(); } }
    else if (f.pat === "belt") { c.strokeStyle = "rgba(255,210,80,.6)"; c.lineWidth = 3; const off = ((t * 60 * (A.beltDir || 1)) % 40 + 40) % 40; for (let i = -1; i < 25; i++) { const x = i * 40 + off; c.beginPath(); c.moveTo(x, FLOOR + 8); c.lineTo(x + 14, FLOOR + 24); c.lineTo(x, FLOOR + 40); c.stroke(); } }
    else if (f.pat === "snow") { c.fillStyle = "rgba(255,255,255,.35)"; for (let i = 0; i < 20; i++) { c.beginPath(); c.ellipse(i * 52 + 20, FLOOR + 3, 26, 5, 0, 0, TAU); c.fill(); } }
    else { for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(i * 84, FLOOR + 26); c.lineTo(i * 84 + 84, FLOOR + 26); c.moveTo(i * 84 + (i % 2) * 42, FLOOR + 26); c.lineTo(i * 84 + (i % 2) * 42, H); c.stroke(); } }
    // plataformas
    for (const p of A.plats) {
      c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(p.x + 6, p.y + 14, p.w, 10);
      c.fillStyle = f.mid; rr(c, p.x, p.y, p.w, 18, 5); c.fill(); c.fillStyle = f.edge; rr(c, p.x, p.y, p.w, 6, 3); c.fill();
      c.strokeStyle = "#150f1c"; c.lineWidth = 2.4; rr(c, p.x, p.y, p.w, 18, 5); c.stroke();
    }
    if (A.snow) snowfall(c, t, A.snow);
  };
  G.drawArenaFront = function (c, A, t) {
    // vinheta
    const g = c.createRadialGradient(W / 2, H / 2, 260, W / 2, H / 2, 620); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.45)");
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
})();
