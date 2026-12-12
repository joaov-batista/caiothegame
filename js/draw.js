/* DRAW — rig de personagens (esqueleto procedural), armas, partículas e efeitos */
(() => {
  "use strict";
  const { clamp, lerp, rnd, W, H, DT } = G;
  const TAU = Math.PI * 2;
  G.dpr = 1;

  /* ---------- imagens ---------- */
  G.img = {};
  const files = ["hero-cutout", "face-01", "face-02", "face-03", "face-04", "face-05", "face-06", "face-07", "face-09", "face-10", "face-11", "face-12", "final-01", "final-02", "final-03", "grinch"];
  G.loadImages = () => Promise.all(files.map(f => new Promise(res => {
    const im = new Image(); let tries = 0;
    const src = "assets/" + (f.includes(".") ? f : f + ".webp");
    im.onload = () => res();
    im.onerror = () => { if (++tries < 4) setTimeout(() => { im.src = src + "?r=" + tries; }, 250 * tries); else res(); };
    im.src = src;
    G.img[f.replace(".png", "")] = im;
  })));
  G.img["hero"] = null;

  /* ---------- helpers de path ---------- */
  function rr(c, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  G.rr = rr;
  const OL = "#150f1c";
  function ol(c, w = 2.4) { c.lineWidth = w; c.strokeStyle = OL; c.lineJoin = "round"; c.stroke(); }
  function ik(sx, sy, hx, hy, l1, l2, bend) {
    let dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || .01;
    const a = Math.atan2(dy, dx);
    const dd = clamp(d, Math.abs(l1 - l2) + .1, l1 + l2 - .1);
    const ca = clamp((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), -1, 1);
    const ang = Math.acos(ca) * bend;
    return [sx + Math.cos(a + ang) * l1, sy + Math.sin(a + ang) * l1, sx + Math.cos(a) * dd, sy + Math.sin(a) * dd];
  }
  function limb(c, sx, sy, ex, ey, hx, hy, w, col) {
    c.lineCap = "round"; c.lineJoin = "round";
    c.strokeStyle = OL; c.lineWidth = w + 4; c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(hx, hy); c.stroke();
    c.strokeStyle = col; c.lineWidth = w; c.stroke();
  }
  function star(c, x, y, o, i, n = 5, rot = -Math.PI / 2) {
    c.beginPath();
    for (let k = 0; k < n * 2; k++) { const r = k % 2 ? i : o, a = rot + Math.PI * k / n; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath();
  }
  G.star = star;

  /* ---------- ARMAS / PROPS (apontam para +x, origem na mão) ---------- */
  const PROPS = {
    sword(c, t, o) { // lápis-espada (a "skin" vem do lápis equipado na loja)
      const g = o.glow || 0, k = o.skin || {}, tt = o.t || 0;
      const body = k.body || "#f6c431", dark = k.dark || "#d99a16", eraser = k.eraser || "#ee8a9a", wood = k.wood || "#f1d3a1", tip = k.tip || "#2d2733", len = k.len || 54;
      if (g || k.glow) { c.shadowColor = k.glow || "#ffd34d"; c.shadowBlur = 10 + g * 14 + (k.glow ? 8 + 4 * Math.sin(tt * 6) : 0); }
      if (k.cap) { c.fillStyle = k.cap; rr(c, -19, -6.5, 16, 13, 3); c.fill(); ol(c, 2); }
      else { c.fillStyle = eraser; rr(c, -17, -5.5, 14, 11, 3); c.fill(); ol(c, 2); c.fillStyle = k.ferrule || "#aeb8c4"; c.fillRect(-4, -6, 7, 12); ol(c, 2); }
      if (k.rainbow) { const cols = ["#ff4a5a", "#ff9a3a", "#ffe14a", "#5adf6a", "#4aa8ff", "#a06aff"]; const sw = len / cols.length; cols.forEach((col, i) => { c.fillStyle = col; c.fillRect(3 + i * sw, -6, sw + .5, 12); }); }
      else { c.fillStyle = body; c.fillRect(3, -6, len, 12); c.fillStyle = dark; c.fillRect(3, 1.5, len, 4.5); }
      if (k.clip) { c.fillStyle = k.clip; c.fillRect(-2, -10, 26, 4); ol(c, 1.5); }
      c.fillStyle = "rgba(255,255,255,.5)"; c.fillRect(3, -4.5, len, 2);
      c.beginPath(); c.rect(3, -6, len, 12); ol(c, 2);
      const e = 3 + len;
      if (k.nib) { c.fillStyle = k.nib; c.beginPath(); c.moveTo(e, -6); c.lineTo(e + 26, 0); c.lineTo(e, 6); c.closePath(); c.fill(); ol(c, 2); c.strokeStyle = "#5a4010"; c.lineWidth = 1.5; c.beginPath(); c.moveTo(e + 4, 0); c.lineTo(e + 22, 0); c.stroke(); }
      else { c.fillStyle = wood; c.beginPath(); c.moveTo(e, -6); c.lineTo(e + 23, 0); c.lineTo(e, 6); c.closePath(); c.fill(); ol(c, 2);
        c.fillStyle = tip; c.beginPath(); c.moveTo(e + 15, -2.2); c.lineTo(e + 28, 0); c.lineTo(e + 15, 2.2); c.closePath(); c.fill(); }
      c.shadowBlur = 0;
    },
    stamp(c) {
      c.fillStyle = "#6b3f2b"; rr(c, -8, -6, 34, 12, 4); c.fill(); ol(c);
      c.fillStyle = "#8a5238"; c.beginPath(); c.arc(-6, 0, 9, 0, TAU); c.fill(); ol(c);
      c.fillStyle = "#3a2a2a"; c.fillRect(26, -22, 10, 44); ol(c);
      c.fillStyle = "#c93b3b"; rr(c, 36, -24, 14, 48, 3); c.fill(); ol(c);
      c.fillStyle = "rgba(255,255,255,.3)"; c.fillRect(38, -20, 3, 40);
    },
    brush(c) {
      c.fillStyle = "#7a4a2a"; rr(c, -14, -3.5, 62, 7, 3); c.fill(); ol(c, 2);
      c.fillStyle = "#c9ccd4"; c.fillRect(48, -5, 12, 10); ol(c, 2);
      c.fillStyle = "#231735"; c.beginPath(); c.moveTo(60, -6); c.quadraticCurveTo(86, -4, 92, 0); c.quadraticCurveTo(86, 4, 60, 6); c.closePath(); c.fill(); ol(c, 2);
    },
    chalk(c, t) {
      c.fillStyle = "#f3f1e6"; rr(c, -6, -7, 40, 14, 4); c.fill(); ol(c);
      c.fillStyle = "#ffd96b"; c.fillRect(8, -7, 6, 14);
      c.fillStyle = "rgba(255,255,255,.7)";
      for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(40 + Math.sin(t * 5 + i) * 6 + i * 3, Math.cos(t * 6 + i * 2) * 8, 1.8, 0, TAU); c.fill(); }
    },
    eraser(c) {
      c.fillStyle = "#5b7fa6"; rr(c, -8, -17, 46, 34, 5); c.fill(); ol(c);
      c.fillStyle = "#f09aa8"; rr(c, 12, -17, 26, 34, 5); c.fill(); ol(c);
      c.fillStyle = "rgba(255,255,255,.35)"; c.fillRect(16, -13, 18, 4);
    },
    wand(c, t) {
      c.fillStyle = "#e8c8ff"; rr(c, -12, -3, 56, 6, 3); c.fill(); ol(c, 2);
      c.save(); c.translate(52, 0); c.rotate(t * 2);
      c.shadowColor = "#ff7bf3"; c.shadowBlur = 14; c.fillStyle = "#ffd6fb"; star(c, 0, 0, 17, 7); c.fill(); ol(c, 2);
      c.restore(); c.shadowBlur = 0;
    },
    ruler(c) {
      c.fillStyle = "#e9d28a"; rr(c, -12, -7, 100, 14, 2); c.fill(); ol(c);
      c.strokeStyle = "#3a3340"; c.lineWidth = 1.5;
      for (let i = 0; i < 20; i++) { c.beginPath(); c.moveTo(-6 + i * 5, -7); c.lineTo(-6 + i * 5, i % 5 ? -2 : 2); c.stroke(); }
    },
    folder(c) {
      c.fillStyle = "#d6a94c"; rr(c, 0, -22, 52, 40, 4); c.fill(); ol(c);
      c.fillStyle = "#e8c06a"; rr(c, 0, -26, 22, 8, 3); c.fill(); ol(c, 2);
      c.fillStyle = "#fff"; c.fillRect(8, -14, 36, 3); c.fillRect(8, -8, 28, 3);
    },
    pen(c) {
      c.fillStyle = "#1c1c30"; rr(c, -14, -4, 58, 8, 4); c.fill(); ol(c, 2);
      c.fillStyle = "#c9a14a"; c.fillRect(8, -4, 4, 8);
      c.fillStyle = "#cfd3da"; c.beginPath(); c.moveTo(44, -4); c.lineTo(62, 0); c.lineTo(44, 4); c.closePath(); c.fill(); ol(c, 2);
    },
    book(c) {
      c.fillStyle = "#5a3322"; rr(c, 0, -26, 40, 52, 4); c.fill(); ol(c);
      c.fillStyle = "#f4ead0"; c.fillRect(4, -22, 32, 44);
      c.fillStyle = "#b53a3a"; c.fillRect(-2, -26, 8, 52); ol(c, 2);
      c.strokeStyle = "#8a7a60"; c.lineWidth = 1.5; for (let i = 0; i < 5; i++) { c.beginPath(); c.moveTo(12, -14 + i * 9); c.lineTo(32, -14 + i * 9); c.stroke(); }
    },
    palette(c) {
      c.fillStyle = "#d9a96a"; c.beginPath(); c.ellipse(14, 0, 28, 22, .2, 0, TAU); c.fill(); ol(c);
      const cols = ["#e84b65", "#4b7be8", "#f2c93c", "#3cc47c", "#a64be8"];
      cols.forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(-2 + i * 8, -10 + Math.sin(i * 1.6) * 10 + 8, 4.5, 0, TAU); c.fill(); });
      c.fillStyle = "#2d2733"; c.beginPath(); c.arc(6, 8, 4, 0, TAU); c.fill();
    },
    gavel(c) {
      c.fillStyle = "#6b3f2b"; rr(c, -14, -4, 64, 8, 3); c.fill(); ol(c, 2);
      c.fillStyle = "#3f2a22"; rr(c, 38, -24, 36, 48, 6); c.fill(); ol(c);
      c.fillStyle = "#c9a14a"; c.fillRect(44, -24, 6, 48); c.fillRect(62, -24, 6, 48);
    },
    scroll(c) {
      c.fillStyle = "#f1e6c4"; rr(c, 0, -20, 46, 40, 4); c.fill(); ol(c);
      c.fillStyle = "#d8c690"; c.beginPath(); c.ellipse(0, 0, 6, 20, 0, 0, TAU); c.fill(); ol(c, 2);
      c.strokeStyle = "#8a7a60"; c.lineWidth = 1.6; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(10, -12 + i * 8); c.lineTo(40, -12 + i * 8); c.stroke(); }
      c.fillStyle = "#c83a3a"; c.beginPath(); c.arc(34, 14, 6, 0, TAU); c.fill();
    },
    staff(c, t) { // cajado de fogo verde
      c.fillStyle = "#4a3326"; rr(c, -20, -3.5, 90, 7, 3); c.fill(); ol(c, 2);
      c.shadowColor = "#8cff4a"; c.shadowBlur = 18;
      const f = 1 + Math.sin(t * 14) * .15;
      c.fillStyle = "#8ed34c"; c.beginPath(); c.moveTo(70, -14 * f); c.quadraticCurveTo(92, -4, 84, 8); c.quadraticCurveTo(68, 20, 58, 6); c.quadraticCurveTo(54, -6, 70, -14 * f); c.fill();
      c.fillStyle = "#e9ff9b"; c.beginPath(); c.ellipse(70, 3, 6, 9, 0, 0, TAU); c.fill(); c.shadowBlur = 0;
    },
    paddle(c) { // placa de nota
      c.fillStyle = "#6b4a2a"; c.fillRect(0, -3, 34, 6); ol(c, 2);
      c.fillStyle = "#f4ead0"; rr(c, 30, -24, 40, 48, 5); c.fill(); ol(c);
      c.fillStyle = "#b53a3a"; c.font = "900 30px Georgia,serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("10", 50, 1);
    },
    none() { }
  };
  G.drawProp = (c, kind, t, o = {}) => (PROPS[kind] || PROPS.none)(c, t, o);

  /* ---------- RIG ---------- */
  const OFF = document.createElement("canvas"); const octx = OFF.getContext("2d");
  const OS = 760, OFX = 380, OFY = 640;
  function sizeOff() { OFF.width = OS * G.dpr; OFF.height = OS * G.dpr; }
  G.sizeOff = sizeOff;

  function rig(c, r) {
    const st = r.style, s = r.s || 1;
    const t = r.t || 0;
    const leg = st.leg ?? 34, tor = st.torso ?? 40, headH = (st.head ?? 66);
    const crouch = r.crouch || 0, lean = r.lean || 0;
    const moving = r.moving || 0, ph = r.phase || 0;
    const breath = Math.sin(t * 3.2) * 1.6;
    const bob = Math.abs(Math.sin(ph)) * 3 * moving;
    const hipY = -(leg * (1 - .42 * crouch)) - breath * .4 - bob + (r.lift || 0);
    const nx = Math.sin(lean) * tor, ny = hipY - Math.cos(lean) * tor + breath;
    const sw = (st.sw ?? 20), ww = (st.ww ?? 15);
    const coat = st.coat, trim = st.trim, pants = st.pants || "#2a2535", boot = st.boot || "#1c1626";
    const shape = st.shape || "armor";
    c.save();
    c.translate(r.x, r.y);
    c.scale((r.dir || 1) * s * (r.sx || 1), s * (r.sy || 1));
    if (r.alpha != null) c.globalAlpha = r.alpha;

    // sombra no chão
    if (!r.noShadow) { c.save(); c.scale(1, .25); c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.ellipse(0, 0, 30 + (st.sw || 20) * .6, 22, 0, 0, TAU); c.fill(); c.restore(); }

    const shF = [nx + 4, ny + 8], shB = [nx - 5, ny + 8];
    const arm = (a) => { // retorna mão
      const ang = a[0], reach = a[1];
      return [Math.cos(ang) * reach, Math.sin(ang) * reach];
    };
    const handF = arm(r.armF || [.9, 22]), handB = arm(r.armB || [.7, 20]);

    // capa (atrás)
    if (st.cape) {
      const drag = clamp((r.capeDrag || 0), -1, 1), fl = Math.sin(t * 7) * 3;
      const back = -14 - drag * 26 - Math.abs(r.vy || 0) * .01;
      c.fillStyle = st.cape; c.beginPath();
      c.moveTo(nx - 2, ny + 6);
      c.quadraticCurveTo(back * .9, ny + 22, back + fl, hipY + 38 + (r.vy > 0 ? -10 : 0));
      c.lineTo(back * .35 + 6, hipY + 44);
      c.quadraticCurveTo(-4, hipY + 22, nx + 6, ny + 8);
      c.closePath(); c.fill(); ol(c);
      c.fillStyle = "rgba(0,0,0,.2)"; c.beginPath(); c.moveTo(nx - 2, ny + 6); c.quadraticCurveTo(back * .6, ny + 28, back * .6, hipY + 34); c.lineTo(back * .2, hipY + 40); c.fill();
    }

    // braço de trás
    { const e = ik(shB[0], shB[1], shB[0] + handB[0], shB[1] + handB[1], 16, 16, 1);
      limb(c, shB[0], shB[1], e[0], e[1], e[2], e[3], 9, st.sleeveB || coat);
      c.fillStyle = st.skin || "#e9b58f"; c.beginPath(); c.arc(e[2], e[3], 5, 0, TAU); c.fill(); ol(c, 2); }

    // pernas / saia
    const robe = shape === "robe" || shape === "dress";
    let f1, f2;
    if (r.air) {
      const ex = r.vy > 0 ? 1 : 0;
      f1 = [10, -14 - ex * 4]; f2 = [-7, -8 + ex * 3];
    } else if (moving > 0.05) {
      f1 = [Math.sin(ph) * 17 * moving, -Math.max(0, -Math.cos(ph)) * 11 * moving];
      f2 = [Math.sin(ph + Math.PI) * 17 * moving, -Math.max(0, -Math.cos(ph + Math.PI)) * 11 * moving];
    } else { f1 = [8 + crouch * 8, 0]; f2 = [-8 - crouch * 8, 0]; }
    if (r.stance) { f1 = [r.stance[0], 0]; f2 = [r.stance[1], 0]; }
    const drawLeg = (f, col) => {
      const hx = f === f1 ? 4 : -4;
      const e = ik(hx, hipY + 2, f[0], f[1] - 4, 19, 19, -1);
      limb(c, hx, hipY + 2, e[0], e[1], e[2], e[3], 11, col);
      c.fillStyle = boot; rr(c, f[0] - 7, f[1] - 8, 17, 9, 4); c.fill(); ol(c, 2);
    };
    if (robe) {
      const sway = Math.sin(t * 2.5) * 2 + (r.capeDrag || 0) * -6;
      const hem = st.hem || 26;
      c.fillStyle = coat; c.beginPath();
      c.moveTo(-ww - 2, hipY - 4);
      c.quadraticCurveTo(-hem - 4, hipY * .45, -hem + sway, -2);
      c.quadraticCurveTo(0, 6, hem + sway, -2);
      c.quadraticCurveTo(hem + 4, hipY * .45, ww + 2, hipY - 4);
      c.closePath(); c.fill(); ol(c);
      c.strokeStyle = trim; c.lineWidth = 4; c.beginPath(); c.moveTo(-hem + 2 + sway, -5); c.quadraticCurveTo(0, 3, hem - 2 + sway, -5); c.stroke();
      c.fillStyle = "rgba(0,0,0,.14)"; c.beginPath(); c.moveTo(0, hipY); c.lineTo(hem * .5 + sway, -3); c.lineTo(-hem * .2, -3); c.fill();
      c.fillStyle = boot; rr(c, f1[0] - 5, -4, 14, 7, 3); c.fill(); rr(c, f2[0] - 9, -3, 14, 7, 3); c.fill();
    } else { drawLeg(f2, shade(pants, -12)); drawLeg(f1, pants); }

    // tronco
    c.fillStyle = coat; c.beginPath();
    c.moveTo(nx - sw / 2 - 2, ny + 6);
    c.quadraticCurveTo(nx - sw / 2 - 4, ny + 12, -ww - 1, hipY);
    c.lineTo(ww + 1, hipY);
    c.quadraticCurveTo(nx + sw / 2 + 4, ny + 12, nx + sw / 2 + 2, ny + 6);
    c.quadraticCurveTo(nx, ny - 2, nx - sw / 2 - 2, ny + 6);
    c.closePath(); c.fill(); ol(c, 2.6);
    c.save(); c.clip();
    c.fillStyle = "rgba(255,255,255,.12)"; c.fillRect(nx - 4, ny, 14, 60);
    c.fillStyle = "rgba(0,0,0,.16)"; c.fillRect(-ww - 4, hipY - 12, 2 * ww + 8, 16);
    if (shape === "suit") {
      c.fillStyle = "#f2efe8"; c.beginPath(); c.moveTo(nx - 6, ny + 4); c.lineTo(nx + 6, ny + 4); c.lineTo(nx * .5, hipY - 6); c.closePath(); c.fill();
      c.fillStyle = trim; c.beginPath(); c.moveTo(nx - 2, ny + 8); c.lineTo(nx + 2, ny + 8); c.lineTo(nx * .6 + 3, hipY - 10); c.lineTo(nx * .6 - 3, hipY - 10); c.closePath(); c.fill();
    } else if (shape === "armor" || shape === "bulk") {
      c.fillStyle = trim; c.fillRect(-ww - 4, hipY - 6, 2 * ww + 8, 6);
      c.fillStyle = "rgba(255,255,255,.18)"; c.beginPath(); c.ellipse(nx * .6 + 4, (ny + hipY) / 2 + 2, 9, 13, 0, 0, TAU); c.fill();
      c.fillStyle = trim; star(c, nx * .55 + 3, (ny + hipY) / 2 + 2, 6, 2.6); c.fill();
    } else if (robe) {
      c.fillStyle = trim; c.fillRect(nx * .5 - 3, ny + 6, 6, hipY - ny); c.fillRect(-ww - 4, hipY - 8, 2 * ww + 8, 7);
    } else if (shape === "dress") {
      c.fillStyle = trim; c.fillRect(-ww - 4, hipY - 9, 2 * ww + 8, 6);
    }
    c.restore();
    c.fillStyle = trim;
    if (shape === "armor" || shape === "bulk") { // ombreiras
      c.beginPath(); c.ellipse(shF[0] + 1, shF[1] - 3, 10, 8, -.3, 0, TAU); c.fill(); ol(c, 2);
      c.beginPath(); c.ellipse(shB[0], shB[1] - 3, 9, 7, .3, 0, TAU); c.fill(); ol(c, 2);
    }
    // gola
    if (st.collar) { c.fillStyle = st.collar; c.beginPath(); c.moveTo(nx - 11, ny + 4); c.lineTo(nx, ny - 6); c.lineTo(nx + 11, ny + 4); c.lineTo(nx, ny + 12); c.closePath(); c.fill(); ol(c, 2); }

    if (!robe) { /* perna da frente por cima do tronco já foi desenhada antes; ok */ }

    // cabeça
    const img = r.head;
    c.save(); c.translate(nx + lean * 8, ny + 7);
    c.rotate(lean * .45 + (r.tilt || 0));
    if (st.neck !== false) { c.fillStyle = st.skin || "#d9a07c"; c.fillRect(-5, -6, 10, 10); }
    if (img && img.naturalWidth) {
      const hh = headH * (r.headS || 1), w = hh * img.naturalWidth / img.naturalHeight;
      const hy = -hh + 12 + (r.headDrop || 0);
      if (r.headBlur) { c.globalAlpha *= .9; }
      c.drawImage(img, -w / 2, hy, w, hh);
    }
    c.restore();

    // braço da frente + prop
    { const sx = shF[0], sy = shF[1];
      const hx = sx + handF[0], hy = sy + handF[1];
      const e = ik(sx, sy, hx, hy, 16, 16, 1);
      limb(c, sx, sy, e[0], e[1], e[2], e[3], 10, st.sleeveF || coat);
      c.save(); c.translate(e[2], e[3]);
      if (r.prop && r.prop.kind) {
        c.rotate(r.prop.ang || 0);
        if (r.prop.scale) c.scale(r.prop.scale, r.prop.scale);
        G.drawProp(c, r.prop.kind, t, r.prop);
      }
      c.fillStyle = st.skin || "#e9b58f"; c.beginPath(); c.arc(0, 0, 5.6, 0, TAU); c.fill(); ol(c, 2);
      c.restore();
    }
    c.restore();
  }
  function shade(hex, d) {
    const n = parseInt(hex.slice(1), 16);
    const R = clamp((n >> 16) + d, 0, 255), Gg = clamp(((n >> 8) & 255) + d, 0, 255), B = clamp((n & 255) + d, 0, 255);
    return "#" + ((1 << 24) | (R << 16) | (Gg << 8) | B).toString(16).slice(1);
  }
  G.shade = shade;

  G.drawRig = function (c, r) {
    if ((r.flash > 0) || r.tint) {
      octx.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
      octx.clearRect(0, 0, OS, OS);
      rig(octx, Object.assign({}, r, { x: OFX, y: OFY, alpha: null, noShadow: true }));
      octx.globalCompositeOperation = "source-atop";
      if (r.tint) { octx.globalAlpha = r.tint.a; octx.fillStyle = r.tint.c; octx.fillRect(0, 0, OS, OS); octx.globalAlpha = 1; }
      if (r.flash > 0) { octx.fillStyle = `rgba(255,255,255,${clamp(r.flash, 0, 1) * .85})`; octx.fillRect(0, 0, OS, OS); }
      octx.globalCompositeOperation = "source-over";
      c.save();
      // sombra sem tint
      c.save(); c.translate(r.x, r.y); c.scale(1, .25); c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.ellipse(0, 0, 40 * (r.s || 1), 22 * (r.s || 1), 0, 0, TAU); c.fill(); c.restore();
      if (r.alpha != null) c.globalAlpha = r.alpha;
      c.drawImage(OFF, r.x - OFX, r.y - OFY, OS, OS);
      c.restore();
    } else rig(c, r);
  };

  /* ---------- POSES ---------- */
  G.POSES = {
    idle: { lean: .02, armF: [.95, 22], armB: [.7, 18], propAng: -1.15, crouch: 0 },
    guard: { lean: -.05, armF: [.2, 26], armB: [.3, 24], propAng: -.4, crouch: .1 },
    windup: { lean: -.28, armF: [-2.3, 28], armB: [-2.0, 20], propAng: -2.5, crouch: .1 },
    slam: { lean: .5, armF: [1.2, 30], armB: [1.0, 24], propAng: 1.2, crouch: .35 },
    cast: { lean: -.12, armF: [-1.35, 30], armB: [-1.7, 28], propAng: -1.5, crouch: 0 },
    point: { lean: .18, armF: [-.1, 32], armB: [.5, 20], propAng: -.05, crouch: .1 },
    throw: { lean: .35, armF: [-.4, 34], armB: [.9, 20], propAng: -.2, crouch: .15 },
    crouch: { lean: .45, armF: [.7, 24], armB: [.9, 20], propAng: .2, crouch: .8 },
    spin: { lean: .1, armF: [-.1, 32], armB: [3.0, 30], propAng: 0, crouch: .2 },
    hurt: { lean: -.55, armF: [-1.8, 26], armB: [-2.4, 26], propAng: -2.2, crouch: .3 },
    taunt: { lean: -.2, armF: [-1.9, 30], armB: [-2.3, 30], propAng: -1.9, crouch: 0 },
    stagger: { lean: -.7, armF: [2.2, 20], armB: [2.6, 20], propAng: 1.9, crouch: .5 },
    charge: { lean: .6, armF: [.1, 34], armB: [.6, 26], propAng: .05, crouch: .3 }
  };

  /* ---------- PARTÍCULAS E EFEITOS ---------- */
  const fx = G.fx = { parts: [], rings: [], texts: [], slashes: [], flashA: 0, flashC: "#fff", shakeA: 0, hitstop: 0, zoom: 1, zoomT: 1, zoomX: W / 2, zoomY: 300, trail: [], speed: [], aberr: 0 };
  fx.clear = () => { fx.parts.length = fx.rings.length = fx.texts.length = fx.slashes.length = fx.trail.length = fx.speed.length = 0; fx.flashA = fx.shakeA = fx.hitstop = 0; fx.zoomT = 1; fx.zoom = 1; fx.aberr = 0; };
  fx.shake = a => { fx.shakeA = Math.max(fx.shakeA, a); };
  fx.flash = (a, c = "#fff") => { fx.flashA = a; fx.flashC = c; };
  fx.stop = n => { fx.hitstop = Math.max(fx.hitstop, n); };
  fx.spark = (x, y, col = "#ffe17d", n = 10, sp = 1, dir = 0) => {
    for (let i = 0; i < n; i++) {
      const a = dir ? dir + rnd(-.9, .9) : rnd(0, TAU), v = rnd(120, 520) * sp;
      fx.parts.push({ k: "spark", x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rnd(.18, .42), max: .42, len: rnd(8, 22), col, g: 0 });
    }
  };
  fx.dust = (x, y, n = 6, col = "#d8cfb8", sp = 1) => {
    for (let i = 0; i < n; i++) fx.parts.push({ k: "dust", x: x + rnd(-8, 8), y, vx: rnd(-90, 90) * sp, vy: rnd(-70, -10), life: rnd(.3, .6), max: .6, r: rnd(4, 10), col, g: 0 });
  };
  fx.bits = (x, y, cols, n = 10, sp = 1, shape = "rect") => {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = rnd(80, 420) * sp;
      fx.parts.push({ k: shape, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: rnd(.6, 1.3), max: 1.3, r: rnd(3, 7), col: cols[i % cols.length], g: 900, rot: rnd(0, 6), vr: rnd(-12, 12) });
    }
  };
  fx.ring = (x, y, r = 80, col = "#fff", life = .35, w = 5) => fx.rings.push({ x, y, r: 6, R: r, life, max: life, col, w });
  fx.text = (x, y, s, col = "#fff", size = 20, life = .8) => fx.texts.push({ x, y, s, col, size, life, max: life, vy: -60 });
  fx.slash = (x, y, dir, R, a0, a1, col = "#fff7c2", life = .22, w = 34) => fx.slashes.push({ x, y, dir, R, a0, a1, col, life, max: life, w });
  fx.afterimage = (r) => fx.trail.push({ r: Object.assign({}, r), life: .22, max: .22 });
  fx.line = (x, y, w, col) => fx.speed.push({ x, y, w, life: .2, max: .2, col });

  fx.update = () => {
    const dt = DT;
    fx.shakeA = Math.max(0, fx.shakeA - 40 * dt);
    fx.flashA = Math.max(0, fx.flashA - 3.2 * dt);
    fx.aberr = Math.max(0, fx.aberr - 3 * dt);
    fx.zoom += (fx.zoomT - fx.zoom) * Math.min(1, dt * 7);
    for (let i = fx.parts.length - 1; i >= 0; i--) {
      const p = fx.parts[i]; p.life -= dt;
      if (p.life <= 0) { fx.parts.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.k === "spark") { p.vx *= .93; p.vy *= .93; } else if (p.k === "dust") { p.vx *= .94; p.vy *= .96; p.r += 20 * dt; }
      if (p.vr) p.rot += p.vr * dt;
    }
    for (const arr of [fx.rings, fx.texts, fx.slashes, fx.trail, fx.speed]) {
      for (let i = arr.length - 1; i >= 0; i--) { const o = arr[i]; o.life -= dt; if (o.life <= 0) arr.splice(i, 1); else if (o.R) o.r += (o.R - o.r) * Math.min(1, dt * 12); else if (o.vy) o.y += o.vy * dt; }
    }
  };
  fx.drawBack = (c) => { // rastro de dash
    for (const t of fx.trail) { c.save(); c.globalAlpha = t.life / t.max * .5; const r = Object.assign({}, t.r, { tint: { c: "#7fd8ff", a: .8 } }); G.drawRig(c, r); c.restore(); }
  };
  fx.draw = (c) => {
    c.save();
    c.globalCompositeOperation = "lighter";
    for (const s of fx.speed) { c.globalAlpha = s.life / s.max * .6; c.fillStyle = s.col || "#fff"; c.fillRect(s.x, s.y, s.w, 2); }
    for (const s of fx.slashes) {
      const p = 1 - s.life / s.max;
      const head = s.a0 + (s.a1 - s.a0) * G.eo(Math.min(1, p * 2.4));
      const tail = s.a0 + (s.a1 - s.a0) * clamp((p - .18) * 1.5, 0, 1);
      const steps = 16;
      c.globalAlpha = Math.max(0, 1 - p * p) * .95;
      for (let pass = 0; pass < 2; pass++) {
        c.fillStyle = pass ? "#fff" : s.col;
        const wd = s.w * (pass ? .35 : 1);
        c.beginPath();
        for (let i = 0; i <= steps; i++) {
          const a = tail + (head - tail) * i / steps, th = Math.sin(i / steps * Math.PI * .5 + .0) * wd * (i / steps * .4 + .6);
          const R = s.R - th * .5 + (pass ? 0 : 0);
          c.lineTo(s.x + Math.cos(a) * s.dir * (R + th * .5) * 1 - 0, s.y + Math.sin(a) * (R + th * .5));
        }
        for (let i = steps; i >= 0; i--) {
          const a = tail + (head - tail) * i / steps, th = Math.sin(i / steps * Math.PI * .5) * wd * (i / steps * .4 + .6);
          c.lineTo(s.x + Math.cos(a) * s.dir * (s.R - th * .5), s.y + Math.sin(a) * (s.R - th * .5));
        }
        c.closePath(); c.fill();
      }
    }
    for (const r of fx.rings) { c.globalAlpha = r.life / r.max; c.strokeStyle = r.col; c.lineWidth = r.w * (r.life / r.max) + 1; c.beginPath(); c.arc(r.x, r.y, r.r, 0, TAU); c.stroke(); }
    for (const p of fx.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.k === "spark") { c.globalAlpha = a; c.strokeStyle = p.col; c.lineWidth = 2.5; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .03 * p.len / 10, p.y - p.vy * .03 * p.len / 10); c.stroke(); }
    }
    c.globalCompositeOperation = "source-over";
    for (const p of fx.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.k === "dust") { c.globalAlpha = a * .5; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); }
      else if (p.k === "rect") { c.globalAlpha = Math.min(1, a * 2); c.fillStyle = p.col; c.save(); c.translate(p.x, p.y); c.rotate(p.rot); c.fillRect(-p.r, -p.r * .5, p.r * 2, p.r); c.restore(); }
      else if (p.k === "star") { c.globalAlpha = Math.min(1, a * 2); c.fillStyle = p.col; star(c, p.x, p.y, p.r * 1.6, p.r * .6); c.fill(); }
      else if (p.k === "blob") { c.globalAlpha = Math.min(1, a * 2); c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r * a + 1, 0, TAU); c.fill(); }
    }
    c.globalAlpha = 1;
    for (const t of fx.texts) {
      const a = clamp(t.life / t.max * 1.6, 0, 1), sc = 1 + (1 - clamp(t.life / t.max * 3, 0, 1)) * .0;
      c.globalAlpha = a; c.font = `900 ${t.size}px "Trebuchet MS",Impact,sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
      c.lineWidth = 5; c.strokeStyle = "#150f1c"; c.lineJoin = "round"; c.strokeText(t.s, t.x, t.y);
      c.fillStyle = t.col; c.fillText(t.s, t.x, t.y);
    }
    c.restore();
  };
})();
