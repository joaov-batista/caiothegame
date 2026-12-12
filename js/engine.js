/* ENGINE — jogador, chefe base, projéteis, zonas de perigo, HUD e loop de luta */
(() => {
  "use strict";
  const { W, H, FLOOR, DT, clamp, lerp, rnd, sign, eo, overlap, fx, input, audio: A, POSES } = G;
  const TAU = Math.PI * 2;

  /* ================= JOGADOR ================= */
  const HERO = { shape: "armor", coat: "#3d6cb8", trim: "#f0c64a", pants: "#2c3556", boot: "#1b1626", cape: "#c8323c", skin: "#e9b58f", collar: "#f4efe3", leg: 30, torso: 38, head: 64, sw: 22, ww: 15 };
  const P = G.P = {};
  G.HERO = HERO;
  const SPEED = 290, JUMP = 800, JUMP2 = 700, GRAV = 2150, DASH_SPEED = 800;
  const ATK = {
    a1: { su: .05, act: .09, rec: .13, dmg: 6, hb: [52, -62, 92, 76], lunge: 150, ang: [-2.4, 1.1], sh: 2, poise: 6, snd: "slash" },
    a2: { su: .04, act: .09, rec: .14, dmg: 7, hb: [52, -60, 100, 82], lunge: 170, ang: [1.4, -1.9], sh: 3, poise: 7, snd: "slash2" },
    a3: { su: .11, act: .12, rec: .28, dmg: 14, hb: [60, -66, 130, 108], lunge: 300, ang: [-3.3, 1.4], sh: 9, poise: 16, snd: "heavy", heavy: true },
    air: { su: .03, act: .15, rec: .1, dmg: 7, hb: [38, -76, 118, 120], lunge: 0, ang: [-2.8, 3.2], sh: 3, poise: 7, snd: "slash" },
    low: { su: .06, act: .1, rec: .16, dmg: 8, hb: [64, -24, 140, 46], lunge: 120, ang: [.55, .15], sh: 4, poise: 12, snd: "heavy", crouch: .75 },
    lunge: { su: .02, act: .15, rec: .2, dmg: 11, hb: [64, -60, 150, 78], lunge: 520, ang: [-.15, -.15], sh: 6, poise: 12, snd: "heavy", reach: 38 }
  };
  /** melhorias da loja + lápis equipado (preenchido pela UI antes de cada luta) */
  G.loadout = { maxHp: 150, dmg: 1, def: 1, meter: 1, parry: 1, poise: 1, revive: 0, skin: null };
  const L = () => G.loadout;
  /** hp = porcentagem (0–100) da vida máxima */
  G.resetPlayer = function (hp, meter = 0) {
    const mx = Math.round(L().maxHp || 150);
    Object.assign(P, {
      x: 200, y: FLOOR, vx: 0, vy: 0, dir: 1, hp: Math.max(1, Math.round(mx * Math.min(100, hp ?? 100) / 100)), maxHp: mx, meter, revived: false,
      st: "free", stT: 0, combo: 0, comboT: 0, onGround: true, plat: null, jumps: 1, airDash: 1, dashCd: 0, dashT: 0,
      inv: 0, coyote: 0, dropT: 0, atk: null, flash: 0, slip: 0, squash: 0, hurtT: 0, phase: 0, t: 0, capeDrag: 0,
      jumpCut: false, specialT: 0, specialKind: 0, diveHit: false, pose: { armF: [.95, 22], armB: [.7, 18], propAng: -1.15, lean: 0, crouch: 0 },
      dmgTaken: 0, fell: 0, glow: 0, mash: 0, parryT: 0, lastAtk: -9
    });
  };
  G.resetPlayer();

  function floorSolidAt(x) {
    for (const h of G.hazs) if (h.hole && h.t >= h.warn && h.t < h.warn + h.live && Math.abs(x - h.cx) < h.w / 2 - 6) return false;
    return true;
  }
  function startAttack(kind) {
    const d = ATK[kind];
    P.st = "attack"; P.stT = 0; P.atk = { kind, d, t: 0, did: false, hit: false };
    armParry();
    P.vx = P.dir * 0;
    P.comboT = 0;
  }
  /** janela de parry: só vale para um ataque "limpo" (sem spam logo antes) */
  function armParry() {
    const fresh = P.t - (P.lastAtk ?? -9) > .45;
    P.lastAtk = P.t; P.parryT = fresh ? .17 * L().parry : 0;
  }
  function startDive() {
    armParry();
    P.st = "dive"; P.stT = 0; P.vy = 980; P.vx *= .3; P.comboT = 0;
    P.atk = { kind: "dive", d: { dmg: 10, poise: 12, heavy: true }, t: 0, hit: false };
    A.sfx("dive");
  }
  function pStartDash(dir) {
    P.st = "dash"; P.dashT = .2; P.stT = 0; P.dir = dir; P.inv = Math.max(P.inv, .24);
    P.vx = dir * DASH_SPEED; P.vy = 0;
    if (!P.onGround) P.airDash--;
    A.sfx("dash"); fx.dust(P.x, P.y, 5); fx.aberr = .6;
    for (let i = 0; i < 4; i++) fx.line(P.x - dir * 20 - (dir > 0 ? 0 : -0), P.y - 20 - i * 16, -dir * rnd(40, 90), "#bfe9ff");
  }
  function doJump() {
    if (P.onGround || P.coyote > 0) {
      P.vy = -JUMP; P.onGround = false; P.coyote = 0; P.plat = null; P.jumpCut = true; P.squash = -.6;
      A.sfx("jump"); fx.dust(P.x, P.y, 6);
    } else if (P.jumps > 0) {
      P.jumps--; P.vy = -JUMP2; P.jumpCut = false; P.squash = -.5;
      A.sfx("jump2"); fx.ring(P.x, P.y - 10, 44, "#bfe9ff", .3, 4); fx.bits(P.x, P.y - 4, ["#fff", "#bfe9ff"], 8, .4, "star");
    }
  }
  function playerHitCheck(rect) {
    const b = G.boss;
    const d = P.atk ? P.atk.d : null;
    let any = false;
    // lacaios (Claude, fantasmas, ilusões, respostas...)
    if (!P.atk.hitM) P.atk.hitM = new Set();
    for (const m of G.minions) {
      if (m.dead || m.intangible || P.atk.hitM.has(m) || !overlap(rect, G.minionBox(m))) continue;
      P.atk.hitM.add(m);
      if (G.hitMinion(m, Math.round(d.dmg * L().dmg), P.dir, d.heavy)) { any = true; P.meter = Math.min(100, P.meter + 3); }
    }
    if (b && !b.dead && b.hurt && !b.untouchable && !b.def.ghost && overlap(rect, b.hurt())) {
      if (!P.atk.hit || P.atk.multi) {
        P.atk.hit = true;
        const heavy = d.heavy;
        if (G.hitBoss(d.dmg * L().dmg, { dir: P.dir, heavy, poise: d.poise * L().poise, x: Math.min(Math.max(P.x + P.dir * 60, b.x - 30), b.x + 30), y: P.y - 70, kind: P.atk.kind })) {
          any = true;
          P.meter = Math.min(100, P.meter + (heavy ? 9 : 5));
          if (P.atk.kind === "air" || P.atk.kind === "dive") { P.vy = Math.min(P.vy, -240); }
        }
      }
    }
    // projéteis inimigos (rebater)
    for (const pr of G.projs) {
      if (pr.solid || pr.dead) continue;
      const pb = G.projBox(pr);
      if (overlap(rect, pb)) {
        pr.dead = true; fx.spark(pr.x, pr.y, pr.color || "#fff", 8, .8); fx.ring(pr.x, pr.y, 30, "#fff", .2, 3);
        A.sfx("deflect"); P.meter = Math.min(100, P.meter + 3); fx.stop(2); any = true;
        if (P.parryT > 0 && pr.dmg > 0) doParry(pr.x, pr.dmg); // rebateu no tempo certo = parry
        if (pr.pogo || P.atk.kind === "dive") { /* pogo */ }
      }
    }
    // zonas "pogo"
    for (const h of G.hazs) {
      if (h.pogo && h.t >= h.warn && overlap(rect, G.hazRect(h))) { any = true; h.pogoed = true; }
    }
    return any;
  }
  function pogo() {
    P.vy = -690; P.jumps = 1; P.airDash = 1; P.st = "free"; P.atk = null; P.squash = -.7; P.onGround = false;
    A.sfx("pogo"); fx.ring(P.x, P.y + 10, 56, "#ffe17d", .3, 5); fx.spark(P.x, P.y + 20, "#ffe17d", 12, .8, Math.PI / 2);
  }

  function updatePlayer() {
    const p = P, dt = DT;
    p.t += dt; p.stT += dt;
    p.inv = Math.max(0, p.inv - dt); p.dashCd = Math.max(0, p.dashCd - dt); p.flash = Math.max(0, p.flash - dt * 4);
    p.parryT = Math.max(0, (p.parryT || 0) - dt);
    p.comboT = Math.max(0, p.comboT - dt); p.slip = Math.max(0, p.slip - dt); p.dropT = Math.max(0, p.dropT - dt);
    p.squash += (0 - p.squash) * Math.min(1, dt * 12);
    p.glow = p.meter >= 100 ? 1 : p.meter >= 50 ? .5 : 0;
    let ax = input.axis();
    if (G.invertT > 0) ax = -ax; // ilusão mental da Andreia
    const wasGround = p.onGround;
    if (p.onGround) { p.coyote = .1; p.jumps = 1; p.airDash = 1; } else p.coyote = Math.max(0, p.coyote - dt);
    const A_ = G.arena;
    const fric = p.slip > 0 ? .13 : (A_.fric ?? 1);

    if (p.st === "dead") { p.vy += GRAV * dt; p.y += p.vy * dt; if (p.y > FLOOR) { p.y = FLOOR; p.vy = 0; } p.vx *= .92; p.x += p.vx * dt; return; }
    if (G.mode === "ko" && G.boss && G.boss.dead) { if (p.st === "attack" && p.atk) p.atk.t += dt; p.y = Math.min(FLOOR, p.y + 400 * dt); p.onGround = p.y >= FLOOR; buildPlayerRig(Math.abs(p.vx) > 10 ? 1 : 0); return; }
    // cinemáticas: o Caio fica travado (entrada da luta e a chegada do Sr. Gilberto)
    if (G.mode === "intro" || (G.finale && G.finale.gil)) {
      p.st = "free"; p.atk = null; p.vx *= .8; p.x += p.vx * dt; p.vy += GRAV * dt; p.y += p.vy * dt;
      if (p.y >= FLOOR) { p.y = FLOOR; p.vy = 0; p.onGround = true; }
      if (G.finale && G.finale.gil) p.dir = sign(G.finale.gil.x - p.x) || p.dir;
      buildPlayerRig(0); return;
    }

    switch (p.st) {
      case "free": {
        const air = !p.onGround;
        const acc = air ? 2300 : 3600 * fric, dec = air ? 500 : 3000 * fric;
        if (ax) { p.vx += ax * acc * dt; p.vx = clamp(p.vx, -SPEED, SPEED); p.dir = ax; }
        else p.vx -= sign(p.vx) * Math.min(Math.abs(p.vx), dec * dt);
        if (Math.abs(p.vx) > SPEED && fric >= 1) p.vx *= .9;
        if (input.pressed("jump")) {
          if (input.held("down") && p.onGround && p.plat) { p.dropT = .28; p.y += 2; p.onGround = false; p.plat = null; input.consume("jump"); }
          else if (p.onGround || p.coyote > 0 || p.jumps > 0) { doJump(); input.consume("jump"); }
        }
        if (p.jumpCut && p.vy < -250 && !input.held("jump")) { p.vy *= .55; p.jumpCut = false; }
        if (input.pressed("attack")) {
          input.consume("attack");
          if (!p.onGround) { if (input.held("down")) startDive(); else startAttack("air"); }
          else if (input.held("down")) startAttack("low");
          else { p.combo = p.comboT > 0 ? (p.combo + 1) % 3 : 0; startAttack(["a1", "a2", "a3"][p.combo]); }
        } else if (input.pressed("dash") && p.dashCd <= 0 && (p.onGround || p.airDash > 0)) { input.consume("dash"); pStartDash(ax || p.dir); }
        else if (input.pressed("special") && p.meter >= 50) { input.consume("special"); startSpecial(); }
        break;
      }
      case "attack": {
        const a = p.atk, d = a.d; a.t += dt;
        const { su, act, rec } = d;
        if (a.t < su + act) {
          p.vx = p.dir * d.lunge * (a.t > su ? 1 : .3);
          if (ax) p.dir = ax;
        } else p.vx *= .8;
        if (a.t >= su && !a.did) {
          a.did = true; A.sfx(d.snd);
          const R = d.reach ? 100 : 92;
          if (a.kind === "air") fx.slash(p.x, p.y - 76, p.dir, 78, -2.8, 3.4, "#ffe9a0", .26, 40);
          else if (a.kind === "low") fx.slash(p.x + p.dir * 10, p.y - 24, p.dir, 100, .7, -.1, "#bfe9ff", .22, 30);
          else if (a.kind === "lunge") fx.slash(p.x + p.dir * 40, p.y - 62, p.dir, 90, -.55, .4, "#bfe9ff", .2, 26);
          else fx.slash(p.x, p.y - 78, p.dir, R, d.ang[0] - .1, d.ang[1] + .1, a.kind === "a3" ? "#ffd34d" : "#fff0b0", a.kind === "a3" ? .32 : .22, a.kind === "a3" ? 56 : 38);
        }
        if (a.t >= su && a.t < su + act) {
          const hb = d.hb;
          const rect = [p.x + p.dir * hb[0] - hb[2] / 2, p.y + hb[1] - hb[3] / 2 + hb[3] / 2, hb[2], hb[3]];
          const r2 = [p.x + (p.dir > 0 ? hb[0] - hb[2] / 2 : -hb[0] - hb[2] / 2), p.y + hb[1] - hb[3] / 2, hb[2], hb[3]];
          if (playerHitCheck(r2) && a.kind === "air" && false) { }
        }
        if (!p.onGround) p.vy = Math.min(p.vy, 400); // flutua um pouco no golpe aéreo
        const end = su + act + rec;
        // cancel: próximo golpe / dash / pulo
        if (a.t >= su + act) {
          if (input.pressed("attack", 8)) {
            input.consume("attack");
            if (!p.onGround) { if (input.held("down")) startDive(); else startAttack("air"); }
            else if (input.held("down")) startAttack("low");
            else { p.combo = a.kind === "a1" ? 1 : a.kind === "a2" ? 2 : 0; startAttack(["a1", "a2", "a3"][p.combo]); }
          } else if (input.pressed("dash", 6) && p.dashCd <= 0 && (p.onGround || p.airDash > 0)) { input.consume("dash"); pStartDash(ax || p.dir); }
          else if (input.pressed("jump", 5) && (p.onGround || p.jumps > 0)) { p.st = "free"; doJump(); input.consume("jump"); }
          else if (input.pressed("special") && p.meter >= 50) { input.consume("special"); startSpecial(); }
          else if (a.t >= end) { p.st = "free"; p.comboT = a.kind[0] === "a" && a.kind !== "air" ? .38 : 0; if (a.kind === "a3") p.combo = 2; }
        }
        break;
      }
      case "dash": {
        p.dashT -= dt; p.vy = 0; p.vx = p.dir * DASH_SPEED;
        if (Math.floor(p.dashT * 60) % 2 === 0) fx.afterimage(p.rig);
        if (input.pressed("attack", 4)) { input.consume("attack"); p.vx = p.dir * 400; startAttack("lunge"); break; }
        if (p.dashT <= 0) { p.st = "free"; p.vx *= .35; p.dashCd = .45; }
        break;
      }
      case "dive": {
        p.vy = Math.min(1100, p.vy + 800 * dt); p.vx *= .96; if (ax) p.vx = lerp(p.vx, ax * 120, .1);
        p.atk.t += dt;
        const rect = [p.x - 34, p.y - 6, 68, 62];
        fx.parts.length < 400 && fx.spark(p.x, p.y - 30, "#fff0b0", 1, .3, -Math.PI / 2);
        if (playerHitCheck(rect)) { pogo(); fx.stop(4); }
        break;
      }
      case "special": {
        p.specialT -= dt; p.vx *= .8; p.inv = Math.max(p.inv, .1);
        if (p.specialT <= 0) { p.st = "free"; }
        break;
      }
      case "hurt": {
        p.hurtT -= dt; p.vx *= .93;
        if (p.hurtT <= 0) p.st = "free";
        break;
      }
      case "grabbed": { // preso na mão do chefe: martele botões para escapar
        p.vx = 0; p.vy = 0; p.onGround = false;
        p.grabT = (p.grabT || 0) + dt; // trava de segurança: nunca fica preso para sempre
        if (p.grabT > 2.5 || !G.boss || G.boss.dead || G.mode !== "fight") { G.releasePlayer(G.boss ? -G.boss.face : 1); break; }
        for (const k of ["attack", "jump", "dash", "special"]) if (input.pressed(k, 2)) {
          input.consume(k); p.mash++; p.squash = .4;
          fx.text(p.x + rnd(-30, 30), p.y - 120, "!", "#ffe17d", 26, .35); fx.shake(3); A.sfx("tick");
        }
        if (G.grabPos) { p.x = G.grabPos.x + Math.sin(p.t * 50) * 3; p.y = G.grabPos.y; }
        buildPlayerRig(0); return;
      }
      case "thrown": {
        p.hurtT -= dt; p.vx *= .995;
        if (p.hurtT <= 0 && p.onGround) { p.st = "free"; p.vx *= .3; }
        break;
      }
    }

    // física
    const prevY = p.y;
    if (p.st !== "dash") p.vy += GRAV * dt * (p.st === "special" ? .1 : 1);
    if (p.st === "special") p.vy *= .9;
    p.vy = Math.min(p.vy, 1250);
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (A_.belt && p.onGround) p.x += (A_.beltDir || 1) * 90 * dt;
    if (G.windT > 0 && p.st !== "dash") p.x += G.windV * dt;
    const lo = G.room ? G.room.x0 + 24 : 28, hi = G.room ? G.room.x1 - 24 : W - 28;
    if (p.st === "thrown" && (p.x <= lo || p.x >= hi) && Math.abs(p.vx) > 350) { // bateu na parede
      p.vx = -p.vx * .25; fx.shake(16); fx.stop(5); A.sfx("boom"); fx.dust(p.x, p.y - 60, 10, "#d8cfb8", 1.4);
      fx.text(clamp(p.x, 120, W - 120), p.y - 140, "PAREDE!", "#ff6a78", 30, .9);
      p.hp = Math.max(1, p.hp - 5); p.dmgTaken += 5;
    }
    p.x = clamp(p.x, lo, hi);
    p.onGround = false; p.plat = null;
    if (p.vy >= 0) {
      for (const pl of (G.room ? [] : A_.plats)) {
        if (p.dropT <= 0 && p.x + 12 > pl.x && p.x - 12 < pl.x + pl.w && prevY <= pl.y + 3 && p.y >= pl.y) { p.y = pl.y; p.onGround = true; p.plat = pl; break; }
      }
      if (!p.onGround && prevY <= FLOOR + 2 && p.y >= FLOOR && floorSolidAt(p.x)) { p.y = FLOOR; p.onGround = true; }
    }
    if (p.onGround) {
      if (!wasGround && p.vy > 300) {
        fx.dust(p.x, p.y, 6); p.squash = .6; A.sfx("land");
        if (p.st === "dive") {
          fx.shake(7); fx.ring(p.x, p.y, 90, "#fff0b0", .3, 6); fx.dust(p.x, p.y, 12, "#d8cfb8", 1.5); A.sfx("boom"); fx.stop(3);
          const b = G.boss;
          if (b && !b.dead && b.hurt && !b.untouchable && !b.def.ghost && Math.abs(b.x - p.x) < 110 && b.h < 30) { G.hitBoss(7, { dir: sign(b.x - p.x), poise: 10, x: b.x, y: FLOOR - 40, kind: "pound" }); }
          for (const pr of G.projs) if (!pr.solid && Math.abs(pr.x - p.x) < 110 && pr.y > FLOOR - 80) pr.dead = true;
          p.st = "free"; p.atk = null; p.stT = 0;
        }
      }
      p.vy = 0;
      if (p.st === "attack" && p.atk && p.atk.kind === "air") p.vy = 0;
    }
    if (p.st === "attack" && !p.onGround && p.atk.kind === "low") { p.st = "free"; }
    if (p.st === "attack" && p.atk && p.atk.kind === "air" && p.onGround && p.atk.t > .08) { /* aterrissou em ataque */ }
    // queda em buraco
    if (p.y > H + 70) {
      p.fell++;
      G.hurtPlayer(14, p.x, true);
      let nx = p.x; for (let k = 0; k < 40; k++) { nx = clamp(p.x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 40, 60, W - 60); if (floorSolidAt(nx)) break; }
      p.x = nx; p.y = FLOOR - 160; p.vy = 0; p.vx = 0; p.st = "free"; p.inv = 1.2;
    }
    // animação
    const moving = p.onGround && p.st === "free" ? Math.min(1, Math.abs(p.vx) / SPEED) : 0;
    p.phase += Math.abs(p.vx) * dt * .042;
    p.capeDrag = clamp(-p.vx / 420 * p.dir + (p.vy / 1400), -1, 1);
    buildPlayerRig(moving);
  }

  function startSpecial() {
    const p = P;
    if (p.meter >= 100) {
      p.meter = 0; p.st = "special"; p.specialT = 1.0; p.specialKind = 2; p.inv = 1.4; p.stT = 0;
      A.sfx("ult"); fx.flash(.7, "#fff7c2");
      G.say("CANETADA SUPREMA!", "#ffd34d");
      setTimeout(() => { /* disparo real em updateSpecial */ }, 0);
      p.ultFire = .55;
    } else {
      p.meter -= 50; p.st = "special"; p.specialT = .32; p.specialKind = 1; p.inv = Math.max(p.inv, .35); p.stT = 0;
      A.sfx("special"); fx.flash(.25, "#bfe9ff");
      setTimeout(() => { }, 0);
      p.waveFire = .16;
    }
  }
  G.friendly = [];
  function updateSpecials() {
    const p = P;
    if (p.waveFire > 0) { p.waveFire -= DT; if (p.waveFire <= 0) { G.friendly.push({ x: p.x + p.dir * 40, y: p.y - 70, vx: p.dir * 760, w: 70, h: 130, dir: p.dir, hit: new Set(), life: 1.6, dmg: 18, kind: "wave" }); fx.shake(6); A.sfx("heavy"); } }
    if (p.ultFire > 0) {
      p.ultFire -= 1 / 60 * (G.timeScale < 1 ? 1 : 1);
      if (p.ultFire <= 0) {
        fx.flash(1, "#fff"); fx.shake(26); A.sfx("boom"); fx.zoomT = 1; G.timeScale = 1;
        for (let i = 0; i < 3; i++) fx.slash(G.boss ? G.boss.x : p.x + p.dir * 200, FLOOR - 120 + i * 12, p.dir, 230 + i * 40, -2.9 + i * .25, 2.6 - i * .25, i === 1 ? "#ffd34d" : "#fff", .5, 80);
        G.friendly.push({ x: p.x, y: FLOOR - 110, vx: p.dir * 1100, w: 120, h: 330, dir: p.dir, hit: new Set(), life: 1.0, dmg: 40, kind: "ult" });
        G.projs.length = 0;
        for (const h of G.hazs) if (!h.hole && !h.keep) h.t = h.warn + h.live + 1;
        fx.bits(480, 260, ["#ffd34d", "#fff", "#bfe9ff"], 50, 1.8, "star");
        if (G.boss && !G.boss.dead) { G.boss.stunNow && G.boss.stunNow(.8); }
      }
    }
    for (let i = G.friendly.length - 1; i >= 0; i--) {
      const f = G.friendly[i]; f.life -= DT; f.x += f.vx * DT;
      const r = [f.x - f.w / 2, f.y - f.h / 2, f.w, f.h];
      for (const pr of G.projs) if (!pr.solid && !pr.dead && overlap(r, G.projBox(pr))) { pr.dead = true; fx.spark(pr.x, pr.y, "#fff", 6); }
      for (const m of G.minions) if (!m.dead && !m.intangible && !f.hit.has(m) && overlap(r, G.minionBox(m))) { f.hit.add(m); G.hitMinion(m, Math.round(f.dmg * L().dmg), f.dir, true); }
      const b = G.boss;
      if (b && !b.dead && b.hurt && !f.hit.has("b") && overlap(r, b.hurt())) {
        f.hit.add("b");
        G.hitBoss(f.dmg * L().dmg, { dir: f.dir, heavy: true, poise: f.kind === "ult" ? 99 : 20, x: b.x, y: b.y - 90, kind: f.kind, free: true });
      }
      if (Math.random() < .6) fx.spark(f.x, f.y + rnd(-f.h / 2, f.h / 2), f.kind === "ult" ? "#ffd34d" : "#bfe9ff", 1, .6);
      if (f.life <= 0 || f.x < -150 || f.x > W + 150) G.friendly.splice(i, 1);
    }
  }

  function buildPlayerRig(moving) {
    const p = P;
    let lean = moving * .16, armF = [.95, 22], armB = [.7, 18], prop = -1.15, crouch = 0, reach = 22;
    let tgt = null;
    if (p.st === "attack") {
      const a = p.atk, d = a.d, t = a.t;
      let ang;
      if (t < d.su) ang = lerp(.95, d.ang[0], eo(t / d.su));
      else if (t < d.su + d.act) ang = lerp(d.ang[0], d.ang[1], eo((t - d.su) / d.act));
      else ang = lerp(d.ang[1], .95, G.eio((t - d.su - d.act) / (d.rec * 1.6)));
      armF = [ang, d.reach || 26]; armB = [ang + .5, 20]; prop = ang - .12;
      lean = (t < d.su ? -.25 : (t < d.su + d.act ? .45 : .18)) * (a.kind === "low" ? 1.6 : 1);
      crouch = d.crouch || 0;
      p.pose.armF = armF; p.pose.armB = armB; p.pose.propAng = prop; p.pose.lean = lean; p.pose.crouch = crouch;
      if (a.kind === "air") { p.pose.lean = lean * .6; }
    } else {
      if (p.st === "dive") { armF = [1.5, 28]; armB = [1.35, 24]; prop = 1.5; lean = .1; }
      else if (p.st === "dash") { armF = [-.1, 30]; armB = [.1, 26]; prop = -.05; lean = .6; }
      else if (p.st === "hurt" || p.st === "thrown") { armF = [-1.9, 24]; armB = [-2.4, 24]; prop = -2.4; lean = -.5; }
      else if (p.st === "grabbed") { armF = [-2.2 + Math.sin(p.t * 40) * .5, 26]; armB = [-2.6 - Math.sin(p.t * 40) * .5, 26]; prop = -2.6; lean = -.3; }
      else if (p.st === "special") { armF = [-1.5, 30]; armB = [-1.2, 28]; prop = -1.5; lean = -.15; }
      else if (!p.onGround) { armF = [p.vy < 0 ? -.7 : .1, 26]; armB = [p.vy < 0 ? -1.3 : .4, 24]; prop = p.vy < 0 ? -1.0 : -.3; lean = .08; }
      else if (moving > .1) { armF = [.6 + Math.sin(p.phase) * .3, 24]; armB = [.5 - Math.sin(p.phase) * .5, 20]; prop = -.5 + Math.sin(p.phase) * .2; }
      else { armF = [.95 + Math.sin(p.t * 3) * .05, 22]; prop = -1.1 + Math.sin(p.t * 3) * .05; }
      const k = .4;
      const pp = p.pose;
      pp.armF = [lerp(pp.armF[0], armF[0], k), lerp(pp.armF[1], armF[1], k)];
      pp.armB = [lerp(pp.armB[0], armB[0], k), lerp(pp.armB[1], armB[1], k)];
      pp.propAng = lerp(pp.propAng, prop, k); pp.lean = lerp(pp.lean, lean, k); pp.crouch = lerp(pp.crouch, p.onGround && input.held("down") ? .5 : 0, .4);
    }
    const pp = p.pose;
    p.rig = {
      x: p.x, y: p.y, dir: p.dir, s: 1, style: HERO, head: G.img["hero-cutout"], t: p.t, phase: p.phase, moving,
      air: !p.onGround && p.st !== "attack" || (!p.onGround && p.st === "attack" && p.atk.kind !== "low"), vy: p.vy, lean: pp.lean, crouch: pp.crouch, armF: pp.armF, armB: pp.armB,
      prop: { kind: "sword", ang: pp.propAng, glow: p.glow, scale: (L().skin && L().skin.scale) || 1, skin: L().skin, t: p.t }, capeDrag: p.capeDrag, flash: p.flash,
      sx: 1 - p.squash * .1, sy: 1 + p.squash * .14, tilt: p.st === "hurt" ? -.3 : p.st === "thrown" ? -.6 + Math.sin(p.t * 30) * .3 : p.st === "grabbed" ? .35 : 0
    };
    if (p.inv > 0 && p.st !== "dash" && Math.floor(p.t * 24) % 2 === 0 && p.st !== "special") p.rig.alpha = .45;
  }

  function doParry(srcX, dmg) {
    const p = P;
    p.parryT = 0; p.inv = .45; G.parried = true;
    const heal = Math.round((4 + dmg * .35) * (L().parryHeal || 1) * P.maxHp / 100);
    p.hp = Math.min(p.maxHp, p.hp + heal); p.meter = Math.min(100, p.meter + 14);
    G.stats.parries = (G.stats.parries || 0) + 1;
    const x = (p.x + srcX) / 2, y = p.y - 70;
    fx.stop(9); fx.shake(8); fx.flash(.3, "#bfe9ff"); A.sfx("parry");
    fx.ring(x, y, 90, "#bfe9ff", .3, 7); fx.ring(x, y, 50, "#fff", .2, 4); fx.spark(x, y, "#fff", 18, 1.4);
    fx.text(p.x, p.y - 150, "PARRY!", "#7fd8ff", 34, .9); fx.text(p.x + 40, p.y - 115, "+" + heal + " VIDA", "#7dffa8", 20, .9);
    const b = G.boss;
    if (b && !b.dead && Math.abs(b.x - p.x) < 240) { b.heat = Math.max(0, b.heat - 1.5); if (b.poiseLock <= 0 && b.stun <= 0) { b.poise += 12; if (b.poise >= b.poiseMax && !b.armor && !b.noStagger) stagger(b, .8); } }
    if (G.onParry) G.onParry();
  }
  G.hurtPlayer = function (dmg, srcX, force) {
    const p = P;
    if (!force && (p.inv > 0 || p.st === "dead" || p.st === "special" || p.st === "grabbed" || G.mode !== "fight")) return false;
    if (G.mode !== "fight" && !force) return false;
    if (p.st === "dead") return false;
    // PARRY: atacar no instante certo bloqueia o golpe e recupera vida
    if (!force && p.parryT > 0 && (p.st === "attack" || p.st === "dive")) { doParry(srcX, dmg); return false; }
    dmg = Math.max(1, Math.round(dmg * (G.dmgMul || 1) * L().def));
    p.hp -= dmg; p.dmgTaken += dmg; p.inv = .8; p.flash = 1; p.combo = 0;
    if (G.tut) p.hp = Math.max(p.hp, 25);
    p.st = "hurt"; p.hurtT = .3; p.atk = null; p.vx = (p.x < srcX ? -1 : 1) * 300; p.vy = -330; p.onGround = false;
    p.meter = Math.min(100, p.meter + 6);
    fx.stop(5); fx.shake(14); fx.flash(.35, "#ff2a3a"); A.sfx("hurt");
    fx.spark(p.x, p.y - 60, "#ff5a6a", 14, 1);
    fx.text(p.x, p.y - 130, "-" + Math.round(dmg), "#ff6a78", 24);
    G.combo.n = 0; G.combo.t = 0;
    try { navigator.vibrate && navigator.vibrate(20); } catch (_) { }
    if (p.hp <= 0 && L().revive && !p.revived && !G.tut) { // SEGUNDO FÔLEGO
      p.revived = true; p.hp = Math.round(p.maxHp * .35); p.inv = 2.2; p.meter = Math.min(100, p.meter + 30);
      fx.flash(.7, "#7dffa8"); fx.shake(14); fx.ring(p.x, p.y - 60, 140, "#7dffa8", .5, 8); A.sfx("phase");
      fx.text(p.x, p.y - 160, "SEGUNDO FÔLEGO!", "#7dffa8", 32, 1.4); fx.text(p.x, p.y - 125, "UM CAFÉ SALVOU O CAIO", "#fff", 16, 1.4);
    }
    if (p.hp <= 0) { p.hp = 0; G.mode = "dead"; G.deadT = 0; G.deadDone = false; G.timeScale = .4; G.tsT = 1.2; A.sfx("lose"); A.stop(); p.st = "dead"; p.vy = -520; p.vx = (p.x < srcX ? -1 : 1) * 260; G.onPlayerDead && G.onPlayerDead(); }
    return true;
  };

  /* ================= PROJÉTEIS & ZONAS ================= */
  G.projs = []; G.hazs = [];
  G.proj = function (o) {
    const p = Object.assign({ x: 0, y: 0, vx: 0, vy: 0, r: 14, g: 0, kind: "orb", color: "#fff", dmg: 10, life: 4, rot: 0, spin: 0, t: 0, bounce: 0 }, o);
    G.projs.push(p); return p;
  };
  G.projBox = p => p.rect ? [p.x - p.rect.w / 2, p.y - p.rect.h, p.rect.w, p.rect.h] : [p.x - p.r, p.y - p.r, p.r * 2, p.r * 2];
  G.wave = function (x, dir, speed = 330, o = {}) {
    return G.proj(Object.assign({ kind: "wave", x, y: FLOOR, vx: dir * speed, rect: { w: 44, h: 38 }, dmg: 12, life: 3.4, color: "#ffd34d", solid: false, dir }, o));
  };
  G.haz = function (o) {
    const h = Object.assign({ cx: 480, by: FLOOR, w: 100, h: 120, warn: .7, live: .3, dmg: 12, fx: "slam", color: "#ff5a5a", t: 0, vx: 0 }, o);
    G.hazs.push(h); if (h.warn > .15 && !h.silent) A.sfx("tick"); return h;
  };
  G.hazRect = h => [h.cx - h.w / 2, h.by - h.h, h.w, h.h];
  G.clearThreats = () => { G.projs.length = 0; G.hazs.length = 0; };

  /* ---- vento (espirro, nitro...) e inversão mental ---- */
  G.windT = 0; G.windV = 0; G.invertT = 0;
  G.push = (v, dur) => { G.windV = v; G.windT = dur; };
  G.invert = dur => { G.invertT = dur; fx.flash(.4, "#b06aff"); A.sfx("glitch"); };

  /* ---- agarrão e arremesso (anti-spam) ---- */
  G.grabPlayer = function (b) {
    const p = P;
    if (p.st === "dead" || p.st === "dash" || p.st === "special" || G.mode !== "fight") return false;
    p.st = "grabbed"; p.grabT = 0; p.mash = 0; p.atk = null; p.vx = p.vy = 0; p.inv = 0; G.grabPos = { x: p.x, y: p.y };
    G.combo.n = 0; G.combo.t = 0;
    A.sfx("grab"); fx.stop(6); fx.shake(10); fx.flash(.25, "#ff2a3a");
    fx.text(p.x, p.y - 150, "AGARRADO! APERTE TUDO!", "#ffe17d", 22, 1);
    return true;
  };
  G.throwPlayer = function (dir, dmg, srcX) {
    const p = P;
    if (p.st !== "grabbed") return;
    p.st = "free"; G.grabPos = null;
    G.hurtPlayer(dmg, srcX, true);
    if (p.st === "dead") return;
    p.st = "thrown"; p.hurtT = .75; p.vx = dir * 1050; p.vy = -560; p.onGround = false; p.inv = 1.2;
    A.sfx("throw"); fx.shake(18);
    for (let i = 0; i < 6; i++) fx.line(p.x, p.y - 20 - i * 14, -dir * rnd(60, 120), "#fff");
  };
  G.releasePlayer = function (dir) {
    const p = P;
    if (p.st !== "grabbed") return;
    p.st = "free"; G.grabPos = null; p.vx = dir * 420; p.vy = -460; p.onGround = false; p.inv = .6; p.meter = Math.min(100, p.meter + 15);
    fx.text(p.x, p.y - 150, "ESCAPOU!", "#7dffa8", 28, 1); A.sfx("pogo"); fx.ring(p.x, p.y - 50, 80, "#7dffa8", .35, 6);
  };

  /* ---- lacaios: Claude, fantasmas, ilusões, alternativas de prova... ---- */
  G.minions = [];
  G.minion = function (o) {
    const m = Object.assign({ x: 480, y: FLOOR - 80, w: 50, h: 60, hp: 10, maxHp: 0, t: 0, face: -1, dead: false, flash: 0, kx: 0, touch: 0, alpha: 1, bubble: null }, o);
    if (!m.maxHp) m.maxHp = m.hp;
    m.say = (s, d = 1.6) => { m.bubble = { s, t: d, max: d }; };
    G.minions.push(m); return m;
  };
  G.minionBox = m => [m.x - m.w / 2, m.y - m.h / 2, m.w, m.h];
  G.hitMinion = function (m, dmg, dir = 1, heavy) {
    if (m.dead || m.intangible) return false;
    m.hp -= dmg; m.flash = .15; m.kx = dir * (heavy ? 6 : 3);
    G.combo.n++; G.combo.t = 2.2; G.combo.pop = 1; G.stats.hits++; G.stats.maxCombo = Math.max(G.stats.maxCombo || 0, G.combo.n);
    fx.stop(heavy ? 4 : 2); fx.shake(heavy ? 6 : 3); fx.spark(m.x, m.y, m.color || "#fff0b0", 9, 1, dir > 0 ? 0 : Math.PI);
    fx.text(m.x + rnd(-14, 14), m.y - m.h / 2 - 10, String(Math.round(dmg)), "#fff", 20); A.sfx(heavy ? "hitH" : "hit");
    if (m.onHit) m.onHit(m, dmg);
    if (m.hp <= 0 && !m.dead) { m.dead = true; fx.ring(m.x, m.y, 70, m.color || "#fff", .35, 6); fx.bits(m.x, m.y, [m.color || "#fff", "#fff"], 16, 1.2, "star"); if (m.onDie) m.onDie(m); }
    return true;
  };
  G.killMinions = (poof = true) => {
    for (const m of G.minions) if (!m.dead) { m.dead = true; if (poof) fx.bits(m.x, m.y, [m.color || "#fff", "#fff"], 10, 1, "star"); if (m.onGone) m.onGone(m); }
    G.minions.length = 0;
  };
  function updateMinions() {
    const p = P;
    for (let i = G.minions.length - 1; i >= 0; i--) {
      const m = G.minions[i];
      m.t += DT; m.flash = Math.max(0, m.flash - DT * 4);
      m.x += m.kx * 60 * DT; m.kx *= .85; m.x = clamp(m.x, 20, W - 20);
      if (m.bubble) { m.bubble.t -= DT; if (m.bubble.t <= 0) m.bubble = null; }
      if (!m.dead && m.update) m.update(m);
      if (!m.dead && m.touch > 0 && !m.intangible && G.mode === "fight" && overlap(G.minionBox(m), [p.x - 13, p.y - 68, 26, 68])) G.hurtPlayer(m.touch, m.x);
      if (!m.dead && m.life !== undefined) { m.life -= DT; if (m.life <= 0) { m.dead = true; if (m.onExpire) m.onExpire(m); } }
      if (m.dead) G.minions.splice(i, 1);
    }
  }
  function drawBubble(c, x, topY, bubble) {
    const u = bubble.t / bubble.max, a = Math.min(1, u * 5, (1 - u) * 8 + .2);
    c.save(); c.globalAlpha = a; c.font = "800 15px 'Trebuchet MS',sans-serif"; const tw = c.measureText(bubble.s).width + 24;
    const bx = clamp(x, tw / 2 + 8, W - tw / 2 - 8), by = Math.max(100, topY);
    c.fillStyle = "#fff"; G.rr(c, bx - tw / 2, by - 20, tw, 32, 12); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.stroke();
    const tx = clamp(x, bx - tw / 2 + 14, bx + tw / 2 - 14);
    c.beginPath(); c.moveTo(tx - 6, by + 11); c.lineTo(tx, by + 22); c.lineTo(tx + 6, by + 11); c.fillStyle = "#fff"; c.fill();
    c.fillStyle = "#150f1c"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(bubble.s, bx, by - 3); c.restore();
  }
  G.drawBubble = drawBubble;
  function drawMinions(c) {
    for (const m of G.minions) {
      c.save(); c.globalAlpha = m.alpha;
      if (m.draw) m.draw(c, m);
      if (m.flash > 0) { c.globalCompositeOperation = "lighter"; c.globalAlpha = m.flash * 3; c.fillStyle = "#fff"; c.beginPath(); c.ellipse(m.x, m.y, m.w * .6, m.h * .6, 0, 0, TAU); c.fill(); }
      c.restore();
      if (m.maxHp > 1 && m.hp < m.maxHp && !m.hideHp) { const w = Math.max(30, m.w); c.fillStyle = "#150f1c"; c.fillRect(m.x - w / 2 - 1, m.y - m.h / 2 - 16, w + 2, 7); c.fillStyle = m.color || "#ff6a78"; c.fillRect(m.x - w / 2, m.y - m.h / 2 - 15, w * clamp(m.hp / m.maxHp, 0, 1), 5); }
      if (m.bubble) drawBubble(c, m.x, m.y - m.h / 2 - 34, m.bubble);
    }
  }
  /** texto/código/número como projétil */
  G.glyph = (o) => G.proj(Object.assign({ kind: "glyph", r: 14, txt: "{ }", color: "#7fd8ff" }, o));

  function updateProjs() {
    const p = P;
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const o = G.projs[i];
      o.t += DT; o.life -= DT;
      if (o.step) o.step(o);
      if (o.home) { const a = Math.atan2(p.y - 60 - o.y, p.x - o.x), sp = Math.hypot(o.vx, o.vy), cur = Math.atan2(o.vy, o.vx); let d = a - cur; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; const n = cur + clamp(d, -o.home * DT, o.home * DT); o.vx = Math.cos(n) * sp; o.vy = Math.sin(n) * sp; }
      o.vy += o.g * DT; o.x += o.vx * DT; o.y += o.vy * DT; o.rot += o.spin * DT;
      if (o.trail && Math.random() < .5) fx.parts.push({ k: "blob", x: o.x, y: o.y, vx: 0, vy: 10, life: .3, max: .3, r: o.r * .5, col: o.trail });
      if (o.kind === "wave" && Math.random() < .5) fx.dust(o.x, FLOOR, 1, o.color, .5);
      if (!o.rect && o.floor !== false && o.y + o.r >= FLOOR && o.vy > 0 && o.g) {
        if (o.bounce > 0) { o.vy = -Math.abs(o.vy) * .72; o.bounce--; o.y = FLOOR - o.r; fx.dust(o.x, FLOOR, 3); }
        else { o.dead = true; o.y = FLOOR - o.r; if (o.onLand) o.onLand(o); }
      }
      if (!o.dead && !o.rect && o.y - o.r < -60 && o.vy < 0) o.dead = true;
      if (!o.dead && G.mode === "fight") {
        const pb = G.projBox(o), hb = [p.x - 13, p.y - 68, 26, 68];
        if (o.dmg > 0 && overlap(pb, hb)) { G.parried = false; if (G.hurtPlayer(o.dmg, o.x)) { if (!o.pierce) o.dead = true; if (o.onHit) o.onHit(o); } else if (G.parried) { o.dead = true; G.parried = false; } }
      }
      if (o.life <= 0 || o.x < -100 || o.x > W + 100 || o.y > H + 100) { if (!o.dead && o.onExpire) o.onExpire(o); o.dead = true; }
      if (o.dead) { if (o.onDie) o.onDie(o); G.projs.splice(i, 1); }
    }
  }
  function updateHazs() {
    const p = P;
    for (let i = G.hazs.length - 1; i >= 0; i--) {
      const h = G.hazs[i]; h.t += DT;
      if (h.follow) { h.cx = h.follow.x + h.follow.face * h.ox; if (h.oy !== undefined) h.by = FLOOR - h.follow.h + h.oy; }
      if (h.vx) h.cx += h.vx * DT;
      const live = h.t >= h.warn && h.t < h.warn + h.live;
      if (live && !h.started) { h.started = true; if (h.onLive) h.onLive(h); }
      if (live && G.mode === "fight") {
        const r = G.hazRect(h), hb = [p.x - 12, p.y - 66, 24, 66];
        if (h.slip && overlap(r, hb) && p.onGround) p.slip = .15;
        if (h.dmg > 0 && !h.hole && overlap(r, hb)) { if (G.hurtPlayer(h.dmg, h.cx)) h.hit = true; }
      }
      if (h.t >= h.warn + h.live) { if (h.onEnd) h.onEnd(h); G.hazs.splice(i, 1); }
    }
  }

  /* ================= CHEFE ================= */
  G.boss = null;
  G.makeBoss = function (def) {
    const HPM = 1.4; // chefes 40% mais resistentes
    const b = {
      def, x: 700, h: 0, face: -1, hp: Math.round(def.hp * HPM), maxHp: Math.round(def.hp * HPM), poise: 0, stun: 0, phase: 0, rage: def.rage0 || 1.05, inv: 0, flash: 0, t: 0, dead: false,
      heat: 0, countering: false, superQ: false, poiseMax: Math.round((def.poise || 40) * 2.1), poiseLock: 0, stunMax: 1,
      pose: Object.assign({}, POSES.idle, { armF: POSES.idle.armF.slice(), armB: POSES.idle.armB.slice() }), target: POSES.idle,
      gen: null, wt: .5, moving: 0, phaseW: 0, armor: false, alpha: 1, say: null, untouchable: false, kx: 0, vis: true, lit: 0, noStagger: !!def.noStagger,
      bw: def.bw || 80 * def.s, bh: def.bh || 150 * def.s, extra: {}, intro: true
    };
    b.y = FLOOR;
    b.hurt = () => [b.x - b.bw / 2, FLOOR - b.h - b.bh, b.bw, b.bh];
    b.setPose = (n, k = 14) => { b.target = POSES[n] || n; b.tk = k; };
    b.faceP = () => { b.face = P.x < b.x ? -1 : 1; };
    b.say = (s, d = 1.8) => { b.bubble = { s, t: d, max: d }; };
    b.t_ = 0;
    b.walk = function* (tx, spd = 170, stop = 6) {
      b.setPose("idle");
      while (Math.abs(b.x - tx) > stop) { const d = sign(tx - b.x); b.x += d * spd * b.rage * DT; b.face = d; b.moving = 1; yield 0; }
      b.moving = 0;
    };
    b.go = function* (tx, th, dur, ease = G.eio) {
      const x0 = b.x, h0 = b.h; dur = Math.max(.05, dur / b.rage); let t = 0;
      while (t < dur) { t += DT; const u = ease(t / dur); b.x = lerp(x0, tx, u); b.h = lerp(h0, th, u); yield 0; }
      b.x = tx; b.h = th;
    };
    b.jump = function* (tx, ht, dur, land = true) {
      const x0 = b.x; dur = dur / b.rage; let t = 0; b.face = sign(tx - x0) || b.face;
      b.setPose("crouch"); yield .12 / b.rage; b.setPose("cast");
      while (t < dur) { t += DT; const u = t / dur; b.x = lerp(x0, tx, G.eo(u) * .85 + u * .15); b.h = 4 * ht * u * (1 - u); yield 0; }
      b.x = tx; b.h = 0;
      if (land) { fx.shake(9); fx.dust(b.x, FLOOR, 10, "#d8cfb8", 1.3); fx.ring(b.x, FLOOR, 100, "#fff", .3, 5); A.sfx("boom"); }
    };
    b.shot = (n) => { A.sfx("shot"); };
    /** true uma única vez logo após trocar de fase: hora do golpe especial */
    b.takeSuper = () => { if (b.superQ) { b.superQ = false; return true; } return false; };
    /** interrompe o padrão atual e roda outro gerador agora */
    b.interrupt = (gen) => { if (P.st === "grabbed") G.releasePlayer(-b.face); b.countering = false; b.tint = null; b.gen = gen; b.wt = 0; b.moving = 0; b.armor = false; b.untouchable = false; b.alpha = 1; b.vis = true; G.hazs = G.hazs.filter(h => !(h.follow === b)); };
    b.stunNow = (d) => stagger(b, d);
    b.update = () => updateBoss(b);
    return b;
  };
  /* ---------- ANTI-SPAM: o chefe perde a paciência, agarra e arremessa ---------- */
  const GRAB_SAY = ["CHEGA!", "PARA DE SPAMMAR!", "VEM CÁ!", "TÁ ACHANDO QUE É BAGUNÇA?"];
  function heatMax(b) { return (b.def.heatMax || 4.3) - b.phase * .45; }
  function* grabCounter(b) {
    const def = b.def;
    b.countering = true; b.armor = true; b.heat = 0; b.poise *= .5;
    if (b.h > 0) yield* b.go(b.x, 0, .12);
    b.faceP(); b.setPose("guard", 40);
    b.say(def.grabSay ? G.pick(def.grabSay) : G.pick(GRAB_SAY), 1.5);
    fx.text(b.x, FLOOR - b.h - b.bh - 24, "!!", "#ff3a3a", 52, .45); A.sfx("warn"); b.lit = 1;
    b.tint = { c: "#ff2a3a", a: .35 };
    yield Math.max(.16, .26 / b.rage); // janela de reação: ESQUIVE!
    b.tint = null; b.setPose("charge", 40);
    const dir = b.face; let t = 0, got = false;
    while (t < .2) {
      t += DT; b.x = clamp(b.x + dir * 620 * DT, 60, W - 60); b.moving = 1;
      const hx = b.x + dir * b.bw * .55;
      if (Math.abs(P.x - hx) < 58 + b.bw * .3 && P.y > FLOOR - b.h - b.bh - 70 && G.grabPlayer(b)) { got = true; break; }
      yield 0;
    }
    b.moving = 0;
    if (!got) { // errou: janela de punição
      b.armor = false; b.setPose("stagger", 12); b.say(def.missSay || "ERREI?!", 1); fx.text(b.x, FLOOR - b.bh - 30, "BRECHA!", "#7dffa8", 24, .8);
      yield .75; b.countering = false; b.setPose("idle"); return;
    }
    // segurando: o jogador martela para escapar
    b.setPose("taunt", 18);
    const need = 8 + b.phase * 2, hold = .95;
    let ht = 0;
    while (ht < hold) {
      ht += DT;
      G.grabPos = { x: clamp(b.x + b.face * (b.bw * .45 + 22), 40, W - 40), y: FLOOR - b.h - b.bh * .55 };
      if (P.st !== "grabbed") break;
      if (P.mash >= need) { G.releasePlayer(-b.face); b.armor = false; b.stun = .01; b.countering = false; stagger(b, .55); return; }
      yield 0;
    }
    if (P.st === "grabbed") {
      b.setPose("throw", 30); yield .06;
      if (def.onThrow) def.onThrow(b);
      G.throwPlayer(b.face, (def.throwDmg || 14) + b.phase * 2, b.x);
      b.say(def.throwSay ? G.pick(def.throwSay) : "TCHAU!", 1);
    }
    yield .5; b.armor = false; b.countering = false; b.setPose("idle");
  }
  G.grabCounter = grabCounter;
  function triggerCounter(b) {
    b.heat = 0;
    const gen = b.def.counter ? b.def.counter(b) : grabCounter(b);
    b.interrupt(gen);
  }

  function stagger(b, dur) {
    if (b.dead || b.stun > 0.02) return;
    b.stun = b.stunMax = dur || 1.05; b.poise = 0; b.poiseLock = 3.5; b.heat = 0; b.gen = null; b.wt = 0; b.moving = 0; b.armor = false; b.untouchable = false; b.alpha = 1; b.countering = false; b.tint = null; b.vis = true;
    if (P.st === "grabbed") G.releasePlayer(-b.face);
    G.hazs = G.hazs.filter(h => !(h.follow === b));
    fx.text(b.x, FLOOR - b.h - b.bh - 20, "QUEBRADO!", "#ffe17d", 26); A.sfx("stagger"); fx.shake(8); fx.ring(b.x, FLOOR - b.h - b.bh * .6, 90, "#ffe17d", .4, 6);
    if (b.def.onStagger) b.def.onStagger(b);
  }
  G.hitBoss = function (dmg, o = {}) {
    const b = G.boss;
    if (!b || b.dead || b.intro || G.cine || (b.inv > 0 && !o.via) || (b.untouchable && !o.via) || (b.def.ghost && !o.via)) return false;
    const d = dmg * (b.stun > 0 ? 1.25 : 1) * (b.def.armorMul && b.armor ? b.def.armorMul : 1) * (b.dmgTakenMul || 1);
    b.hp -= d; b.flash = .14; if (b.poiseLock <= 0 && b.stun <= 0) b.poise += (o.poise ?? dmg);
    if (!b.armor && !b.noStagger) b.kx = (o.dir || 1) * (o.heavy ? 5 : 2);
    G.combo.n++; G.combo.t = 2.2; G.combo.pop = 1; G.stats.hits++; G.stats.maxCombo = Math.max(G.stats.maxCombo || 0, G.combo.n);
    const heavy = o.heavy || d >= 12;
    fx.stop(heavy ? 6 : 3); fx.shake(heavy ? 10 : 4);
    fx.spark(o.x ?? b.x, o.y ?? b.y - 90, heavy ? "#ffd34d" : "#fff0b0", heavy ? 16 : 9, 1, o.dir ? (o.dir > 0 ? 0 : Math.PI) : 0);
    fx.ring(o.x ?? b.x, o.y ?? b.y - 90, heavy ? 80 : 46, "#fff", .22, 4);
    fx.text((o.x ?? b.x) + rnd(-20, 20), (o.y ?? b.y - 90) - 30, String(Math.round(d)), heavy ? "#ffd34d" : "#fff", heavy ? 30 : 22);
    if (heavy) fx.flash(.12, "#fff");
    A.sfx(heavy ? "hitH" : "hit");
    G.stats.dmg += d;
    if (G.tut) { b.hp = Math.max(b.hp, b.maxHp * .8); G.tut.hits++; }
    if (b.def.onHurt) b.def.onHurt(b, d, o);
    // anti-spam: golpes seguidos enchem a "paciência" do chefe
    if (!o.free && b.stun <= 0 && !b.countering) b.heat += o.kind === "a3" || o.kind === "lunge" ? 1.2 : 1;
    // fases
    const ph = b.def.phases || [];
    if (b.hp > 0 && b.phase < ph.length && b.hp / b.maxHp <= ph[b.phase]) phaseUp(b);
    else if (b.hp > 0 && !b.armor && !b.noStagger && b.poise >= b.poiseMax && b.stun <= 0) stagger(b);
    else if (b.hp > 0 && b.stun <= 0 && !b.countering && b.inv <= 0 && b.heat >= heatMax(b) && G.mode === "fight") triggerCounter(b);
    if (b.hp <= 0) { b.hp = 0; killBoss(b); }
    return true;
  };
  function phaseUp(b) {
    b.phase++; b.rage += .22; b.inv = 1.9; b.gen = null; b.wt = 0; b.stun = 0; b.armor = false; b.untouchable = false; b.alpha = 1; b.moving = 0; b.poise = 0; b.h = 0;
    b.heat = 0; b.countering = false; b.superQ = true; b.tint = null; b.vis = true;
    if (P.st === "grabbed") G.releasePlayer(-b.face);
    G.hazs = G.hazs.filter(h => h.hole); G.projs.length = 0; G.killMinions();
    b.setPose("taunt", 10); A.sfx("phase"); fx.shake(18); fx.flash(.6, "#fff"); fx.ring(b.x, FLOOR - 90, 220, "#ffd34d", .6, 10);
    fx.bits(b.x, FLOOR - 100, ["#ffd34d", "#fff", b.def.color], 30, 1.6, "star");
    b.say(b.def.phaseSay ? b.def.phaseSay[b.phase - 1] : "AGORA É PRA VALER!", 2);
    G.banner("FASE " + (b.phase + 1), b.def.name, "#ff7a7a");
    const vg = Math.round(P.maxHp * .1); P.hp = Math.min(P.maxHp, P.hp + vg); P.meter = Math.min(100, P.meter + 15); fx.text(P.x, P.y - 140, "+" + vg + " VIGOR", "#7dffa8", 22);
    A.intensity = Math.min(2, b.phase); if (b.def.onPhase) b.def.onPhase(b);
  }
  function killBoss(b) {
    b.dead = true; b.gen = null; G.mode = "ko"; G.cine = null; G.koT = 0; G.hazs = G.hazs.filter(h => false); G.projs.length = 0; G.killMinions();
    if (P.st === "grabbed") G.releasePlayer(-b.face);
    G.invertT = 0; G.windT = 0; G.room = null; b.tint = null; b.vis = true; b.alpha = 1;
    G.timeScale = .4; G.tsT = 1.2; fx.flash(.9, "#fff"); fx.shake(26); A.sfx("ko"); A.stop();
    b.setPose("stagger", 8);
    G.banner("K.O.!", "", "#ffd34d", 1.6);
  }
  function updateBoss(b) {
    const def = b.def;
    b.t += DT; b.flash = Math.max(0, b.flash - DT * 4); b.inv = Math.max(0, b.inv - DT);
    if (b.bubble) { b.bubble.t -= DT; if (b.bubble.t <= 0) b.bubble = null; }
    b.x += b.kx * 60 * DT; b.kx *= .85; b.x = G.room ? clamp(b.x, G.room.x0 + 50, G.room.x1 - 50) : clamp(b.x, 60, W - 60);
    // pose
    const tg = b.target, k = Math.min(1, DT * (b.tk || 14));
    const ps = b.pose;
    ps.lean = lerp(ps.lean, tg.lean ?? 0, k); ps.crouch = lerp(ps.crouch, tg.crouch ?? 0, k); ps.propAng = lerp(ps.propAng, tg.propAng ?? 0, k);
    ps.armF[0] = lerp(ps.armF[0], tg.armF[0], k); ps.armF[1] = lerp(ps.armF[1], tg.armF[1], k);
    ps.armB[0] = lerp(ps.armB[0], tg.armB[0], k); ps.armB[1] = lerp(ps.armB[1], tg.armB[1], k);
    if (b.moving) b.phaseW += DT * 9 * b.rage;
    b.lit = Math.max(0, b.lit - DT);
    if (b.dead) { if (Math.random() < .4) fx.bits(b.x + rnd(-40, 40), FLOOR - b.h - rnd(20, 200), ["#fff", "#ffd34d", def.color], 3, 1, "star"); b.h = Math.max(0, b.h - 300 * DT); return; }
    if (b.intro) return;
    if (b.def.update) b.def.update(b);
    if (b.stun > 0) {
      b.stun -= DT; b.h = Math.max(0, b.h - 700 * DT); b.setPose("stagger", 10); b.moving = 0;
      if (b.stun <= 0) { b.setPose("idle"); b.wt = .5; b.say && b.def.recover && b.say(b.def.recover, 1.2); }
      return;
    }
    if (b.inv > 0) { return; }
    if (b.hp / b.maxHp < 1) b.poise = Math.max(0, b.poise - 7 * DT);
    b.heat = Math.max(0, b.heat - (b.def.heatDecay || 1.5) * DT);
    b.poiseLock = Math.max(0, b.poiseLock - DT);
    if (G.mode !== "fight") return;
    if (G.tut && !b.gen) { tutBoss(b); return; }
    b.wt -= DT;
    if (b.wt <= 0) {
      if (!b.gen) b.gen = def.brain(b);
      const r = b.gen.next();
      if (r.done) { b.gen = null; b.wt = .1; } else b.wt = r.value > 0 ? r.value : 0;
    }
  }
  /** escolhe um padrão sem repetir o anterior. lista: [fn, faseMin, peso] */
  G.choose = function (b, list) {
    const ok = list.filter(l => (l[1] || 0) <= b.phase);
    let pool = ok.filter(l => l[0] !== b.last);
    if (!pool.length) pool = ok;
    let tot = pool.reduce((s, l) => s + (l[2] || 1), 0), r = Math.random() * tot;
    for (const l of pool) { r -= (l[2] || 1); if (r <= 0) { b.last = l[0]; return l[0]; } }
    b.last = pool[0][0]; return pool[0][0];
  };

  /* ================= TUTORIAL INTERATIVO ================= */
  G.tut = null;
  const K = k => G.key(k);
  const TUT = [
    { k: () => [K("move")], t: () => [K("move") + " para andar."], m: ["Arraste o JOYSTICK (lado esquerdo) para andar."], done: s => s.walk > 260 },
    { k: () => [K("jump")], t: () => [K("jump") + " para pular.", "Aperte de novo no ar: PULO DUPLO."], m: ["▲ para pular (ou joystick pra cima).", "Toque de novo no ar: PULO DUPLO."], done: s => s.dbl },
    { k: () => [K("atk")], t: () => [K("atk") + " para atacar.", "Acerte 3 golpes seguidos: COMBO."], m: ["⚔ para atacar.", "Acerte 3 golpes seguidos: COMBO."], done: s => s.hits >= 3 },
    { k: () => [K("dash")], t: () => [K("dash") + " para ESQUIVAR.", "Durante a esquiva você fica invulnerável."], m: ["≫ para ESQUIVAR.", "Durante a esquiva você fica invulnerável."], done: s => s.dash },
    { k: () => [K("down"), "+", K("atk")], t: () => ["No ar: " + K("down") + " + " + K("atk") + " = golpe pra baixo.", "Ele quica no chefe e nos projéteis."], m: ["No ar: joystick ↓ + ⚔ = golpe pra baixo.", "Ele quica no chefe e nos projéteis."], done: s => s.dive },
    { k: () => [K("atk"), "NA HORA!"], t: () => ["PARRY: espere o papel chegar e aperte " + K("atk") + " BEM NA HORA.", "Bloqueia o golpe e RECUPERA VIDA. Não aperte antes!"], m: ["PARRY: espere o papel chegar e toque ⚔ BEM NA HORA.", "Bloqueia o golpe e RECUPERA VIDA. Não aperte antes!"], done: s => s.parries >= 2, boss: "parry" },
    { k: () => [K("dash"), "!!"], t: () => ["Bater sem parar esgota a PACIÊNCIA (barra vermelha):", "o chefe te AGARRA. Piscou vermelho? ESQUIVE (" + K("dash") + "). Preso? Aperte tudo!"], m: ["Bater sem parar esgota a PACIÊNCIA (barra vermelha):", "o chefe te AGARRA. Piscou vermelho? ESQUIVE (≫). Preso? Toque tudo!"], done: s => s.counterDone, boss: "counter" },
    { k: () => [K("sp")], t: () => [K("sp") + " = ESPECIAL quando a barra azul passa de 50%.", "Com 100%: ULTIMATE (Canetada Suprema)."], m: ["★ = ESPECIAL quando a barra azul passa de 50%.", "Com 100%: ULTIMATE (Canetada Suprema)."], done: s => s.special, give: 100 }
  ];
  G.startTutorial = function () { G.tut = { step: 0, walk: 0, hits: 0, parries: 0, dbl: false, dash: false, dive: false, special: false, counterDone: false, okT: 0, bt: 0, lastX: null, touch: !!G.isTouch }; };
  G.endTutorial = function (skipped) {
    if (!G.tut) return;
    G.tut = null; const b = G.boss;
    if (b && !b.dead) { b.hp = b.maxHp; b.heat = 0; b.poise = 0; b.interrupt(null); b.gen = null; b.wt = 1; }
    G.clearThreats(); P.hp = P.maxHp; P.meter = 20; G.stats = { hits: 0, dmg: 0, time: 0 };
    G.banner(skipped ? "LUTE!" : "TREINO CONCLUÍDO", skipped ? "" : "AGORA É PRA VALER!", "#ffd34d", 1.6); A.sfx("ok");
    if (G.onTutorialEnd) G.onTutorialEnd();
  };
  function tutUpdate() {
    const s = G.tut, st = TUT[s.step]; if (!st || G.mode !== "fight") return;
    if (s.lastX !== null && P.onGround) s.walk += Math.abs(P.x - s.lastX); s.lastX = P.x;
    if (!P.onGround && P.jumps === 0) s.dbl = true;
    if (P.st === "dash") s.dash = true;
    if (P.st === "dive") s.dive = true;
    if (P.st === "special") s.special = true;
    s.parries = G.stats.parries || 0;
    if (st.give && P.meter < st.give && !s.gave) { s.gave = true; P.meter = st.give; }
    if (s.okT > 0) { s.okT -= DT; if (s.okT <= 0) { s.step++; s.bt = 0; s.hits = 0; G.stats.parries = 0; s.parries = 0; if (s.step >= TUT.length) G.endTutorial(false); } return; }
    if (st.done(s)) { s.okT = .9; A.sfx("right"); fx.text(P.x, P.y - 150, "ISSO!", "#7dffa8", 30, .9); }
  }
  function tutBoss(b) {
    const s = G.tut, st = TUT[s.step]; b.faceP(); b.setPose("idle"); b.moving = 0;
    if (!st || s.okT > 0) return;
    s.bt += DT;
    if (st.boss === "parry" && s.bt > 1.9) {
      s.bt = 0; b.setPose("throw"); A.sfx("shot"); fx.text(b.x, FLOOR - b.bh - 20, "!", "#7fd8ff", 36, .4);
      const y = FLOOR - 50, x = b.x + b.face * 60; G.proj({ kind: "paper", x, y, vx: sign(P.x - x) * 260, vy: 0, r: 14, dmg: 6, spin: 6, life: 4 });
    }
    if (st.boss === "counter") {
      if (!s.armed && s.bt > 1.6) { s.armed = true; b.interrupt(grabCounter(b)); s.watch = true; }
      if (s.watch && !b.countering && s.armed && s.bt > 2.2) { s.counterDone = true; }
    }
  }
  function drawTut(c) {
    const s = G.tut, st = TUT[s.step]; if (!st || G.mode === "intro") return;
    const lines = s.touch ? st.m : st.t(), keys = st.k(), w = 640, h = 104, x = (W - w) / 2, y = H - h - 12;
    c.save();
    c.fillStyle = "rgba(10,8,24,.82)"; G.rr(c, x, y, w, h, 14); c.fill(); c.strokeStyle = s.okT > 0 ? "#7dffa8" : "#ffd34d"; c.lineWidth = 3; c.stroke();
    c.textAlign = "left"; c.textBaseline = "middle"; c.font = "900 12px 'Trebuchet MS',sans-serif"; c.fillStyle = "#ffd34d";
    c.fillText("TREINO " + (s.step + 1) + "/" + TUT.length + (s.touch ? "" : G.padOn ? "   ·   SHARE/SELECT pula o treino" : "   ·   ENTER pula o treino"), x + 16, y + 16);
    if (!s.touch) { // teclas desenhadas
      let kx = x + w - 16; c.font = "900 15px 'Trebuchet MS',sans-serif";
      for (let i = keys.length - 1; i >= 0; i--) { const lab = keys[i], kw = Math.max(30, c.measureText(lab).width + 16); kx -= kw; const plain = lab === "+"; if (!plain) { c.fillStyle = "#f4efe3"; G.rr(c, kx, y + 6, kw, 26, 6); c.fill(); c.fillStyle = "#b8b0a0"; c.fillRect(kx + 3, y + 28, kw - 6, 3); } c.fillStyle = plain ? "#fff" : "#150f1c"; c.textAlign = "center"; c.fillText(lab, kx + kw / 2, y + 19); kx -= 6; }
    }
    c.textAlign = "left"; c.font = "800 17px 'Trebuchet MS',sans-serif"; c.fillStyle = "#fff";
    lines.forEach((l, i) => c.fillText(l, x + 16, y + 50 + i * 26));
    if (s.okT > 0) { c.textAlign = "right"; c.font = "900 22px 'Trebuchet MS',sans-serif"; c.fillStyle = "#7dffa8"; c.fillText("✔", x + w - 18, y + h - 22); }
    c.restore();
  }

  /* ================= HUD / BANNERS ================= */
  G.combo = { n: 0, t: 0, pop: 0 };
  G.stats = { hits: 0, dmg: 0, time: 0 };
  let bannerQ = null;
  G.banner = function (big, small, col = "#fff", dur = 1.5) { bannerQ = { big, small, col, t: 0, dur }; };
  G.say = function (s, col = "#fff") { fx.text(P.x, P.y - 160, s, col, 26, 1.3); };
  function drawBanner(c) {
    if (!bannerQ) return;
    const b = bannerQ; b.t += 1 / 60 * (G.timeScale < 1 ? 1 : 1);
    const u = b.t / b.dur; if (u >= 1) { bannerQ = null; return; }
    const inn = G.eo(Math.min(1, u * 5)), out = u > .8 ? 1 - (u - .8) / .2 : 1;
    c.save(); c.globalAlpha = out;
    c.fillStyle = "rgba(0,0,0,.55)"; c.fillRect(0, 190, W, 100 * inn);
    c.translate(W / 2 + (1 - inn) * 400, 238); c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "900 64px 'Trebuchet MS',Impact,sans-serif"; c.lineWidth = 8; c.strokeStyle = "#150f1c"; c.lineJoin = "round"; c.strokeText(b.big, 0, 0); c.fillStyle = b.col; c.fillText(b.big, 0, 0);
    if (b.small) { c.font = "800 22px 'Trebuchet MS',sans-serif"; c.lineWidth = 5; c.strokeText(b.small, 0, 42); c.fillStyle = "#fff"; c.fillText(b.small, 0, 42); }
    c.restore();
  }
  function drawHUD(c) {
    const p = P, b = G.boss;
    // jogador
    c.save();
    c.fillStyle = "rgba(10,8,20,.7)"; G.rr(c, 12, 10, 310, 70, 14); c.fill();
    c.save(); c.beginPath(); c.arc(50, 46, 28, 0, TAU); c.clip(); c.fillStyle = "#3d6cb8"; c.fillRect(20, 16, 60, 60);
    const im = G.img["hero-cutout"]; if (im && im.naturalWidth) c.drawImage(im, 22, 20, 56, 56 * im.naturalHeight / im.naturalWidth);
    c.restore(); c.strokeStyle = "#f0c64a"; c.lineWidth = 3; c.beginPath(); c.arc(50, 46, 28, 0, TAU); c.stroke();
    const hpw = 232, f = clamp(p.hp / p.maxHp, 0, 1);
    c.fillStyle = "#2a1020"; G.rr(c, 86, 20, hpw, 20, 6); c.fill();
    const g = c.createLinearGradient(0, 0, hpw, 0); g.addColorStop(0, "#ff4a5e"); g.addColorStop(1, f < .3 ? "#ff2a2a" : "#ff9a5a");
    c.fillStyle = g; G.rr(c, 86, 20, Math.max(0, hpw * f), 20, 6); c.fill();
    c.fillStyle = "rgba(255,255,255,.28)"; c.fillRect(90, 23, Math.max(0, hpw * f - 8), 5);
    c.strokeStyle = "rgba(0,0,0,.5)"; c.lineWidth = 2; for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo(86 + hpw * i / 10, 20); c.lineTo(86 + hpw * i / 10, 40); c.stroke(); }
    c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; G.rr(c, 86, 20, hpw, 20, 6); c.stroke();
    // especial
    const mf = p.meter / 100;
    c.fillStyle = "#101a2a"; G.rr(c, 86, 48, hpw, 14, 5); c.fill();
    const mg = c.createLinearGradient(0, 0, hpw, 0); mg.addColorStop(0, "#4ad8ff"); mg.addColorStop(.5, "#7aa8ff"); mg.addColorStop(1, "#ffd34d");
    c.fillStyle = mg; G.rr(c, 86, 48, Math.max(0, hpw * mf), 14, 5); c.fill();
    c.fillStyle = "rgba(255,255,255,.7)"; c.fillRect(86 + hpw * .5 - 1, 46, 2, 18);
    if (p.meter >= 50) { c.globalAlpha = .4 + .4 * Math.sin(G.time * 10); c.strokeStyle = p.meter >= 100 ? "#ffd34d" : "#9fe8ff"; c.lineWidth = 3; G.rr(c, 85, 47, hpw + 2, 16, 6); c.stroke(); c.globalAlpha = 1; }
    c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; G.rr(c, 86, 48, hpw, 14, 5); c.stroke();
    c.font = "900 10px 'Trebuchet MS',sans-serif"; c.fillStyle = "#fff"; c.textAlign = "left"; c.textBaseline = "middle";
    c.fillText(p.meter >= 100 ? "ULTIMATE PRONTO · L" : p.meter >= 50 ? "ESPECIAL PRONTO · L" : "ESPECIAL " + Math.floor(p.meter) + "%", 92, 55.5);
    // dash
    c.fillStyle = p.dashCd > 0 ? "#3a4a5a" : "#7fd8ff"; c.fillRect(86, 68, hpw * (1 - p.dashCd / .45), 4);
    c.restore();
    // chefe
    if (b) {
      const bw = 420, x0 = (W - bw) / 2 + 60, y0 = 16, f = clamp(b.hp / b.maxHp, 0, 1);
      c.save();
      c.fillStyle = "rgba(10,8,20,.7)"; G.rr(c, x0 - 62, y0 - 6, bw + 76, 70, 14); c.fill();
      c.save(); c.beginPath(); c.arc(x0 - 26, y0 + 30, 28, 0, TAU); c.clip(); c.fillStyle = b.def.color; c.fillRect(x0 - 54, y0, 56, 60);
      const im2 = G.img[b.def.face]; if (im2 && im2.naturalWidth) c.drawImage(im2, x0 - 52, y0 + 2, 52, 52 * im2.naturalHeight / im2.naturalWidth);
      c.restore(); c.strokeStyle = "#ff6a78"; c.lineWidth = 3; c.beginPath(); c.arc(x0 - 26, y0 + 30, 28, 0, TAU); c.stroke();
      c.textAlign = "left"; c.textBaseline = "alphabetic"; c.font = "900 15px 'Trebuchet MS',sans-serif"; c.fillStyle = "#fff"; c.fillText(b.def.name.toUpperCase(), x0, y0 + 12);
      c.font = "700 11px 'Trebuchet MS',sans-serif"; c.fillStyle = "#ffd9a0"; c.textAlign = "right"; c.fillText("SALÃO " + String(G.salon + 1).padStart(2, "0") + " · " + b.def.title, x0 + bw, y0 + 12);
      c.fillStyle = "#2a1020"; G.rr(c, x0, y0 + 18, bw, 20, 7); c.fill();
      const g2 = c.createLinearGradient(0, 0, bw, 0); g2.addColorStop(0, b.def.color2 || "#ff5a5a"); g2.addColorStop(1, "#ffb25a");
      b.hpShow = (b.hpShow ?? f) + (f - (b.hpShow ?? f)) * .12;
      c.fillStyle = "#fff6"; G.rr(c, x0, y0 + 18, Math.max(0, bw * b.hpShow), 20, 7); c.fill();
      c.fillStyle = g2; G.rr(c, x0, y0 + 18, Math.max(0, bw * f), 20, 7); c.fill();
      c.fillStyle = "rgba(255,255,255,.25)"; c.fillRect(x0 + 4, y0 + 21, Math.max(0, bw * f - 8), 5);
      for (const ph of (b.def.phases || [])) { c.fillStyle = "#fff"; c.fillRect(x0 + bw * ph - 1.5, y0 + 16, 3, 24); }
      c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; G.rr(c, x0, y0 + 18, bw, 20, 7); c.stroke();
      // poise
      const pf = b.stun > 0 ? b.stun / b.stunMax : clamp(b.poise / b.poiseMax, 0, 1);
      if (b.poiseLock > 0 && b.stun <= 0) { c.fillStyle = "#3a3450"; c.fillRect(x0, y0 + 44, bw * clamp(b.poiseLock / 3.5, 0, 1), 6); }
      c.fillStyle = "#1a1530"; c.fillRect(x0, y0 + 44, bw, 6); c.fillStyle = b.stun > 0 ? "#ffe17d" : "#c9a14a"; c.fillRect(x0, y0 + 44, bw * pf, 6);
      // paciência (anti-spam): enche com golpes seguidos; cheia = agarrão
      const hf = clamp(b.heat / heatMax(b), 0, 1);
      if (hf > .05 || b.countering) {
        c.fillStyle = "#1a1530"; c.fillRect(x0, y0 + 52, bw * .5, 5);
        c.fillStyle = b.countering || hf > .75 ? (Math.floor(G.time * 12) % 2 ? "#ff2a3a" : "#fff") : "#ff6a4a"; c.fillRect(x0, y0 + 52, bw * .5 * (b.countering ? 1 : hf), 5);
        c.font = "900 9px 'Trebuchet MS',sans-serif"; c.textAlign = "left"; c.fillStyle = "#ffb0a0"; c.fillText(hf > .75 || b.countering ? "PACIÊNCIA ESGOTANDO!" : "PACIÊNCIA", x0 + bw * .5 + 6, y0 + 57);
      }
      c.restore();
    }
    // combo
    if (G.combo.t > 0 && G.combo.n > 1) {
      G.combo.t -= 1 / 60; const pop = Math.max(0, G.combo.pop);
      c.save(); c.translate(W - 30, 140); c.textAlign = "right"; c.font = `900 ${34 + pop * 14}px 'Trebuchet MS',Impact,sans-serif`; c.lineWidth = 6; c.strokeStyle = "#150f1c"; c.lineJoin = "round";
      c.strokeText(G.combo.n + " HITS", 0, 0); c.fillStyle = G.combo.n >= 10 ? "#ffd34d" : "#fff"; c.fillText(G.combo.n + " HITS", 0, 0); c.restore();
    }
    G.combo.pop = Math.max(0, G.combo.pop - .06);
  }

  /* ================= DESENHO DE ZONAS / PROJÉTEIS ================= */
  function drawHaz(c, h) {
    const warn = h.t < h.warn, u = clamp(h.t / Math.max(.001, h.warn), 0, 1);
    const r = G.hazRect(h), pul = .5 + .5 * Math.sin(h.t * 28);
    c.save();
    switch (h.fx) {
      case "beam": {
        const y = h.by - h.h / 2;
        if (warn) { c.globalAlpha = .35 + .4 * pul; c.strokeStyle = h.color; c.lineWidth = 3; c.setLineDash([14, 10]); c.beginPath(); c.moveTo(r[0], y); c.lineTo(r[0] + r[2], y); c.stroke(); c.setLineDash([]); c.globalAlpha = .12 * u; c.fillStyle = h.color; c.fillRect(r[0], r[1], r[2], r[3]); }
        else { c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(0, r[1], 0, r[1] + r[3]); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.5, h.color); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(r[0], r[1] - 10, r[2], r[3] + 20); c.fillStyle = "#fff"; c.fillRect(r[0], y - 4, r[2], 8); }
        break; }
      case "pillar": {
        if (warn) { c.globalAlpha = .18 + .3 * pul; c.fillStyle = h.color; c.fillRect(r[0], r[1], r[2], r[3]); c.globalAlpha = .7; c.fillRect(r[0], FLOOR - 8, r[2], 8); c.strokeStyle = h.color; c.lineWidth = 2; c.setLineDash([10, 8]); c.strokeRect(r[0], r[1], r[2], r[3]); }
        else { c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(r[0], 0, r[0] + r[2], 0); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.3, h.color); g.addColorStop(.5, "#fff"); g.addColorStop(.7, h.color); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(r[0] - 10, r[1], r[2] + 20, r[3]); }
        break; }
      case "circle": {
        const rad = h.w / 2, cy = h.by - 4;
        c.translate(h.cx, cy); c.scale(1, .22);
        if (warn) { c.globalAlpha = .55; c.strokeStyle = h.color; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.stroke(); c.globalAlpha = .25 + .2 * pul; c.fillStyle = h.color; c.beginPath(); c.arc(0, 0, rad * u, 0, TAU); c.fill(); c.globalAlpha = .6; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.moveTo(0, 0); c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } c.stroke(); }
        else { c.globalAlpha = .85; c.fillStyle = h.color; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.fill(); }
        c.setTransform(1, 0, 0, 1, 0, 0);
        break; }
      case "hole": {
        if (warn) { c.globalAlpha = .5 + .3 * pul; c.strokeStyle = h.color; c.lineWidth = 3; c.setLineDash([8, 6]); c.strokeRect(r[0], FLOOR, r[2], 24); c.fillStyle = h.color; c.globalAlpha = .18 * u; c.fillRect(r[0], FLOOR, r[2], H - FLOOR); }
        else { c.fillStyle = "#07040c"; c.fillRect(r[0], FLOOR, r[2], H - FLOOR); c.fillStyle = h.color; c.globalAlpha = .6; c.fillRect(r[0] - 3, FLOOR, 3, H - FLOOR); c.fillRect(r[0] + r[2], FLOOR, 3, H - FLOOR); const fade = clamp((h.warn + h.live - h.t) / .5, 0, 1); c.globalAlpha = 1 - fade; c.fillStyle = G.arena.floor.top; c.fillRect(r[0], FLOOR, r[2], 8); }
        break; }
      case "puddle": {
        const life = clamp((h.warn + h.live - h.t) / .6, 0, 1);
        c.globalAlpha = .9 * life; c.fillStyle = h.color; c.beginPath(); c.ellipse(h.cx, FLOOR + 2, h.w / 2, 11, 0, 0, TAU); c.fill();
        c.globalAlpha = .6 * life; c.fillStyle = "#fff"; c.beginPath(); c.ellipse(h.cx - h.w * .15, FLOOR, h.w * .15, 3, 0, 0, TAU); c.fill();
        break; }
      case "wall": {
        if (warn) { c.globalAlpha = .4 + .4 * pul; c.fillStyle = h.color; c.fillRect(r[0], r[1], r[2], r[3]); }
        else { c.fillStyle = h.color; c.fillRect(r[0], r[1], r[2], r[3]); c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.strokeRect(r[0], r[1], r[2], r[3]); c.fillStyle = "rgba(255,255,255,.4)"; for (let i = 0; i < 6; i++) c.fillRect(r[0] + 6, r[1] + 10 + i * (r[3] / 6), r[2] - 12, 3); }
        break; }
      case "none": break;
      case "block": { // objeto sólido caindo (visual)
        c.fillStyle = h.color; c.fillRect(r[0], r[1], r[2], r[3]); c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.strokeRect(r[0], r[1], r[2], r[3]); break; }
      default: { // slam
        if (warn) {
          c.globalAlpha = .22 + .25 * pul; c.fillStyle = h.color; c.fillRect(r[0], r[1], r[2], r[3]);
          c.globalAlpha = .8; c.fillRect(r[0], h.by - 10, r[2], 10 * u + 2);
          c.globalAlpha = .9; c.strokeStyle = h.color; c.lineWidth = 3; c.strokeRect(r[0], r[1], r[2], r[3]);
          c.fillStyle = "#fff"; c.globalAlpha = .6 + .4 * pul; c.beginPath(); c.moveTo(h.cx - 10, r[1] + 24 + pul * 6); c.lineTo(h.cx + 10, r[1] + 24 + pul * 6); c.lineTo(h.cx, r[1] + 40 + pul * 6); c.fill();
        } else {
          c.globalCompositeOperation = "lighter"; const g = c.createLinearGradient(r[0], 0, r[0] + r[2], 0); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(.25, h.color); g.addColorStop(.5, "#fff"); g.addColorStop(.75, h.color); g.addColorStop(1, "rgba(0,0,0,0)");
          c.fillStyle = g; c.fillRect(r[0] - 6, r[1], r[2] + 12, r[3]);
        }
      }
    }
    c.restore();
  }
  function drawProj(c, o) {
    c.save(); c.translate(o.x, o.y);
    const col = o.color;
    switch (o.kind) {
      case "wave": {
        const w = o.rect.w, hh = o.rect.h, d = sign(o.vx);
        c.fillStyle = o.color; c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.beginPath(); c.moveTo(-w / 2, 0); c.lineTo(-w / 2 + 6, -hh * .4); c.lineTo(d * 4 - w * .1, -hh); c.lineTo(w * .1 + d * 6, -hh * .55); c.lineTo(w / 2, 0); c.closePath(); c.fill(); c.stroke();
        c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.moveTo(-6, 0); c.lineTo(0, -hh * .7); c.lineTo(8, 0); c.fill(); break; }
      case "ink": { c.rotate(Math.atan2(o.vy, o.vx)); c.fillStyle = col; c.beginPath(); c.ellipse(0, 0, o.r * 1.3, o.r * .85, 0, 0, TAU); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; c.stroke(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(o.r * .3, -o.r * .3, o.r * .22, 0, TAU); c.fill(); break; }
      case "paper": case "page": { c.rotate(o.rot); c.fillStyle = "#f6f0dc"; c.fillRect(-12, -16, 24, 32); c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; c.strokeRect(-12, -16, 24, 32); c.strokeStyle = "#8a7a60"; c.lineWidth = 1.5; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(-8, -9 + i * 7); c.lineTo(8, -9 + i * 7); c.stroke(); } if (o.kind === "page") { c.fillStyle = col; c.fillRect(-12, -16, 24, 5); } break; }
      case "orb": { c.globalCompositeOperation = "lighter"; const g = c.createRadialGradient(0, 0, 0, 0, 0, o.r * 1.8); g.addColorStop(0, "#fff"); g.addColorStop(.35, col); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, o.r * 1.8, 0, TAU); c.fill(); break; }
      case "glitter": { c.rotate(o.rot); c.shadowColor = col; c.shadowBlur = 12; c.fillStyle = col; G.star(c, 0, 0, o.r * 1.5, o.r * .55, 4); c.fill(); c.fillStyle = "#fff"; G.star(c, 0, 0, o.r * .8, o.r * .3, 4); c.fill(); break; }
      case "pencil": case "pen": { c.rotate(o.rot); c.scale(.9, .9); G.drawProp(c, "pen", 0); break; }
      case "fire": { c.rotate(Math.atan2(o.vy, o.vx) + Math.PI / 2); c.shadowColor = "#8cff4a"; c.shadowBlur = 16; c.fillStyle = "#8ed34c"; c.beginPath(); c.moveTo(0, -o.r * 1.6); c.quadraticCurveTo(o.r * 1.1, 0, 0, o.r); c.quadraticCurveTo(-o.r * 1.1, 0, 0, -o.r * 1.6); c.fill(); c.fillStyle = "#eaff9b"; c.beginPath(); c.ellipse(0, 2, o.r * .4, o.r * .6, 0, 0, TAU); c.fill(); break; }
      case "folder": { c.rotate(o.rot); c.scale(.7, .7); G.drawProp(c, "folder", 0); break; }
      case "chalk": { c.rotate(o.rot); c.fillStyle = "#f3f1e6"; G.rr(c, -14, -5, 28, 10, 3); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 2; c.stroke(); break; }
      case "gift": { c.rotate(o.rot * .3); const blink = o.fuse && o.fuse - o.t < 1 && Math.floor(o.t * 10) % 2; c.fillStyle = blink ? "#fff" : "#2f9a4a"; c.fillRect(-16, -16, 32, 32); c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.strokeRect(-16, -16, 32, 32); c.fillStyle = "#d83a3a"; c.fillRect(-4, -16, 8, 32); c.fillRect(-16, -4, 32, 8); c.beginPath(); c.arc(-6, -20, 6, 0, TAU); c.arc(6, -20, 6, 0, TAU); c.fill(); break; }
      case "gavel": { c.rotate(o.rot); c.scale(.8, .8); G.drawProp(c, "gavel", 0); break; }
      case "staple": { c.fillStyle = "#cfd5dd"; c.strokeStyle = "#150f1c"; c.lineWidth = 2; c.fillRect(-11, -4, 22, 8); c.strokeRect(-11, -4, 22, 8); break; }
      case "slide": { c.rotate(o.rot * .1); c.fillStyle = "#fff"; c.fillRect(-30, -20, 60, 40); c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.strokeRect(-30, -20, 60, 40); c.fillStyle = col; for (let i = 0; i < 3; i++) c.fillRect(-22 + i * 16, 12 - (i + 1) * 7, 10, (i + 1) * 7); break; }
      case "cup": { c.rotate(o.rot); c.fillStyle = "#f4efe4"; c.beginPath(); c.moveTo(-10, -9); c.lineTo(10, -9); c.lineTo(7, 10); c.lineTo(-7, 10); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; c.stroke(); c.fillStyle = "#5a3a22"; c.fillRect(-9, -9, 18, 4); break; }
      case "crumb": { c.rotate(o.rot); c.fillStyle = col; c.fillRect(-7, -5, 14, 10); c.strokeStyle = "#150f1c"; c.lineWidth = 2; c.strokeRect(-7, -5, 14, 10); break; }
      case "eraser": { c.rotate(o.rot); c.scale(.9, .9); G.drawProp(c, "eraser", 0); break; }
      case "paint": { c.fillStyle = col; c.beginPath(); c.arc(0, 0, o.r, 0, TAU); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; c.stroke(); c.fillStyle = "rgba(255,255,255,.5)"; c.beginPath(); c.arc(-o.r * .3, -o.r * .3, o.r * .25, 0, TAU); c.fill(); break; }
      case "star": { c.rotate(o.rot); c.fillStyle = col; c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; G.star(c, 0, 0, o.r * 1.5, o.r * .6); c.fill(); c.stroke(); break; }
      case "ruler": { c.rotate(o.rot); c.scale(.8, .8); G.drawProp(c, "ruler", 0); break; }
      case "glyph": {
        c.rotate(o.rot * .25); c.font = `900 ${Math.round(o.r * 1.9)}px Consolas,'Courier New',monospace`; c.textAlign = "center"; c.textBaseline = "middle";
        c.shadowColor = col; c.shadowBlur = 10; c.lineWidth = 5; c.strokeStyle = "#0a0f1c"; c.lineJoin = "round"; c.strokeText(o.txt, 0, 0); c.fillStyle = col; c.fillText(o.txt, 0, 0); break; }
      case "tire": { c.rotate(o.rot); c.fillStyle = "#1a1a1e"; c.beginPath(); c.arc(0, 0, o.r, 0, TAU); c.fill(); c.strokeStyle = "#4a4a52"; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, o.r - 5, 0, TAU); c.stroke(); c.fillStyle = "#c9ccd4"; c.beginPath(); c.arc(0, 0, o.r * .38, 0, TAU); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 2; for (let i = 0; i < 5; i++) { const a = i * TAU / 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * o.r * .38, Math.sin(a) * o.r * .38); c.stroke(); } break; }
      case "cone": { c.rotate(o.rot * .2); c.fillStyle = "#ff7a1a"; c.beginPath(); c.moveTo(0, -o.r * 1.3); c.lineTo(o.r * .8, o.r); c.lineTo(-o.r * .8, o.r); c.closePath(); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 2.5; c.stroke(); c.fillStyle = "#fff"; c.fillRect(-o.r * .45, -o.r * .1, o.r * .9, o.r * .3); c.fillStyle = "#3a3a3a"; c.fillRect(-o.r, o.r - 3, o.r * 2, 6); break; }
      case "dust": { c.globalAlpha = .75; c.fillStyle = col; for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(Math.cos(i * 1.7 + o.t * 2) * o.r * .5, Math.sin(i * 2.3 + o.t * 2) * o.r * .4, o.r * (.6 + (i % 2) * .25), 0, TAU); c.fill(); } break; }
      case "bolt": { c.rotate(Math.atan2(o.vy, o.vx)); c.globalCompositeOperation = "lighter"; c.fillStyle = col; c.fillRect(-26, -4, 52, 8); c.fillStyle = "#fff"; c.fillRect(-22, -1.5, 44, 3); break; }
      default: { c.fillStyle = col; c.beginPath(); c.arc(0, 0, o.r, 0, TAU); c.fill(); }
    }
    c.restore();
  }

  function drawBossFigure(c, b) {
    const def = b.def;
    const r = {
      x: b.x, y: FLOOR - b.h, dir: b.face, s: def.s, style: def.style, head: G.img[def.face], t: b.t, phase: b.phaseW, moving: b.moving, air: b.h > 8,
      vy: 0, lean: b.pose.lean + (b.stun > 0 ? Math.sin(b.t * 25) * .05 : 0), crouch: b.pose.crouch, armF: b.pose.armF, armB: b.pose.armB, capeDrag: b.moving * -.4,
      prop: { kind: def.prop, ang: b.pose.propAng, scale: def.propScale || 1 }, flash: b.flash + (b.inv > 0 ? .25 * Math.abs(Math.sin(b.t * 20)) : 0), alpha: b.alpha, tilt: b.stun > 0 ? Math.sin(b.t * 14) * .18 : 0,
      noShadow: b.h > 40, lift: 0
    };
    if (b.tint) r.tint = b.tint;
    if (b.armor && b.phase >= 0 && !b.dead) r.tint = { c: "#ffd34d", a: .18 + .12 * Math.sin(b.t * 16) };
    if (b.h > 8) r.air = true;
    // sombra do chão para chefes voando
    if (b.h > 40) { c.save(); c.globalAlpha = .3 * b.alpha; c.fillStyle = "#000"; c.beginPath(); c.ellipse(b.x, FLOOR, Math.max(1, 50 * def.s * (1 - Math.min(1, b.h / 500))), 9, 0, 0, TAU); c.fill(); c.restore(); }
    if (b.vis !== false) {
      if (def.bodyHook) def.bodyHook(c, b, r, "back");
      G.drawRig(c, r);
      if (def.bodyHook) def.bodyHook(c, b, r, "front");
    }
    // estrelas de stagger
    if (b.stun > 0) { c.save(); const hy = FLOOR - b.h - b.bh - 6; for (let i = 0; i < 4; i++) { const a = b.t * 5 + i * 1.57; c.fillStyle = "#ffe17d"; G.star(c, b.x + Math.cos(a) * 40, hy + Math.sin(a) * 9, 9, 4); c.fill(); } c.restore(); }
    // balão de fala
    if (b.bubble && b.vis !== false) drawBubble(c, b.x, FLOOR - b.h - b.bh - 36, b.bubble);
  }

  /* ================= LOOP DE LUTA ================= */
  G.mode = "idle"; G.time = 0; G.timeScale = 1; G.tsT = 0; G.salon = 0;
  let tsAcc = 0;
  const DK = document.createElement("canvas"); const dkc = DK.getContext("2d");
  G.sizeDK = () => { DK.width = W; DK.height = H; };
  G.sizeDK();

  G.startFight = function (index, hpKeep) {
    const def = G.BOSSES[index];
    G.salon = index; G.arena = G.ARENAS[index]; G.arena.beltDir = 1;
    G.clearThreats(); fx.clear(); G.friendly.length = 0; G.killMinions(false);
    G.windT = 0; G.invertT = 0; G.grabPos = null; G.tut = null; G.cine = null; G.finale = null;
    G.dmgMul = (1.12 + index * .022) * (def.dmgMul || 1);
    G.room = null;
    G.resetPlayer(hpKeep ?? 100, 20);
    G.boss = G.makeBoss(def); G.boss.x = 700; G.boss.face = -1; G.boss.h = 700;
    if (def.setup) def.setup(G.boss);
    G.combo.n = 0; G.combo.t = 0; G.stats = { hits: 0, dmg: 0, time: 0 }; G.timeScale = 1; G.tsT = 0;
    G.mode = "intro"; G.introT = 0; G.time = 0; A.intensity = 0; G.koDone = false;
    A.music("boss" + index, G.arena.music);
  };

  function updateIntro() {
    const b = G.boss, t = G.introT += DT;
    // queda do chefe
    if (t < .9) { b.h = Math.max(0, 700 * (1 - G.ei(t / .9))); b.setPose("cast"); }
    else if (!b.landed) { b.landed = true; b.h = 0; fx.shake(20); fx.dust(b.x, FLOOR, 16, "#d8cfb8", 1.8); fx.ring(b.x, FLOOR, 160, "#fff", .4, 8); A.sfx("boom"); b.setPose("taunt"); }
    if (t > .95 && !b.nameShown) { b.nameShown = true; G.banner(b.def.name.toUpperCase(), b.def.title, "#ffd34d", 2.1); A.sfx("roar"); G.cine = { kind: "intro", t: 0, txt: b.def.intro, who: b.def.name, col: b.def.color2 || "#ff4a5a" }; }
    const C = G.cine;
    if (C && C.kind === "intro") {
      C.t += DT; const n = Math.floor(C.t * 34);
      if (n >= C.txt.length && !C.slam) { C.slam = true; fx.shake(16); fx.flash(.35, C.col); A.sfx("boom"); b.setPose("slam", 14); fx.ring(b.x, FLOOR - 90, 200, C.col, .4, 8); }
    }
    const introLen = C && C.kind === "intro" ? .95 + C.txt.length / 34 + 1.25 : 3.1;
    if (t > introLen || (t > 1.2 && input.pressed("skip", 1))) {
      G.cine = null;
      b.intro = false; G.mode = "fight"; b.setPose("idle"); b.wt = .6; G.banner("LUTE!", "", "#fff", .9); A.sfx("ok");
    }
  }

  /* ---- cinemática curta de fim de luta ---- */
  function koCine() {
    const b = G.boss; G.koT += DT;
    if (G.koT > .9 && !G.cine) { G.cine = { kind: "ko", t: 0, txt: (b.def.defeat || "..."), who: b.def.name, col: b.def.color2 || "#ffd34d" }; P.st = "free"; P.atk = null; }
    const C = G.cine; if (!C || C.kind !== "ko") return;
    C.t += DT; b.setPose("stagger", 6); b.faceP && b.faceP();
    if (C.t > .2 && C.t < 1.7) { // Caio caminha até o chefe
      const tx = clamp(b.x + (P.x < b.x ? -1 : 1) * 140, 60, W - 60), d = tx - P.x;
      P.dir = sign(b.x - P.x) || 1; P.vx = Math.abs(d) > 6 ? sign(d) * 260 : 0; P.x += P.vx * DT;
    } else P.vx = 0;
    if (C.t > 2.0 && !C.stamp) { // CANETADA!
      C.stamp = true; P.st = "attack"; P.stT = 0; P.atk = { kind: "a3", d: ATK.a3, t: 0, did: true, hit: true };
      fx.flash(.6, "#fff"); fx.shake(18); fx.stop(6); A.sfx("boom"); fx.ring(b.x, FLOOR - 100, 160, C.col, .4, 9); fx.spark(b.x, FLOOR - 100, "#ffd34d", 26, 1.6);
      b.kx = (b.x > P.x ? 1 : -1) * 6;
    }
    if (C.t > 2.4 && P.st === "attack") { P.st = "free"; P.atk = null; }
    const skip = C.t > .6 && input.pressed("skip", 1);
    if ((C.t > 3.7 || skip) && !G.koDone) { G.koDone = true; G.cine = null; P.st = "free"; P.atk = null; G.onBossDead && G.onBossDead(); }
  }
  function drawCine(c) {
    const C = G.cine; if (!C) return;
    const k = G.eo(Math.min(1, C.t * 3)), bar = 54 * k;
    c.save();
    c.fillStyle = "#000"; c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);
    const n = Math.min(C.txt.length, Math.floor(C.t * 34) - (C.kind === "ko" ? 4 : 0));
    if (n > 0) {
      const txt = C.txt.slice(0, n), slam = C.slam ? Math.max(0, 1 - (C.t - C.txt.length / 34) * 4) : 0;
      c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
      const big = C.kind === "intro" ? 30 : 26;
      c.font = `900 ${big}px 'Trebuchet MS',Impact,sans-serif`;
      // quebra de linha
      const words = txt.split(" "), lines = []; let cur = "";
      for (const w of words) { const t2 = cur ? cur + " " + w : w; if (c.measureText(t2).width > W - 140 && cur) { lines.push(cur); cur = w; } else cur = t2; }
      lines.push(cur);
      const y0 = (C.kind === "intro" ? 372 : 392) - (lines.length - 1) * (big + 6) / 2;
      c.save(); c.translate(W / 2, y0); c.scale(1 + slam * .25, 1 + slam * .25);
      c.font = "900 13px 'Trebuchet MS',sans-serif"; c.fillStyle = C.col; c.lineWidth = 4; c.strokeStyle = "#000";
      const tag = C.kind === "intro" ? C.who.toUpperCase() : C.who.toUpperCase() + " · ÚLTIMAS PALAVRAS";
      c.strokeText(tag, 0, -big - 4); c.fillText(tag, 0, -big - 4);
      c.font = `${C.kind === "ko" ? "italic " : ""}900 ${big}px 'Trebuchet MS',Impact,sans-serif`;
      lines.forEach((l, i) => { const y = i * (big + 6); c.lineWidth = 8; c.strokeStyle = "#000"; c.strokeText(l, 0, y); c.fillStyle = C.kind === "intro" ? "#fff" : "#f4efe3"; c.fillText(l, 0, y); });
      c.restore();
    }
    if (C.kind === "ko" && C.stamp) { // carimbo ASSINADO
      const u = Math.min(1, (C.t - 2) * 5), b = G.boss;
      c.save(); c.translate(clamp(b.x, 160, W - 160), FLOOR - 150); c.rotate(-.18); c.scale(2.2 - u * 1.2, 2.2 - u * 1.2); c.globalAlpha = u;
      c.strokeStyle = "#e0303a"; c.lineWidth = 6; G.rr(c, -120, -34, 240, 68, 8); c.stroke();
      c.font = "900 40px 'Trebuchet MS',Impact,sans-serif"; c.fillStyle = "#e0303a"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("ASSINADO!", 0, 2);
      c.restore();
    }
    if (C.t > 1.2) { c.font = "800 11px 'Trebuchet MS',sans-serif"; c.fillStyle = "rgba(255,255,255,.55)"; c.textAlign = "right"; c.fillText((G.padOn ? "SHARE" : "ENTER") + " pula ▶", W - 16, H - bar / 2); }
    c.restore();
  }

  G.fightStep = function () {
    input.tick();
    G.time += DT;
    if (fx.hitstop > 0) { fx.hitstop--; return; }
    if (G.tsT > 0) { G.tsT -= 1 / 60; if (G.tsT <= 0) { G.timeScale = 1; fx.zoomT = 1; } }
    tsAcc += G.timeScale;
    if (tsAcc < 1) return;
    tsAcc -= 1;
    const b = G.boss;
    if (G.mode === "intro") updateIntro();
    if (G.mode === "fight") G.stats.time += DT;
    if (b) b.update();
    if (G.windT > 0) { G.windT -= DT; if (Math.random() < .5) fx.line(G.windV > 0 ? rnd(0, W / 2) : rnd(W / 2, W), rnd(FLOOR - 200, FLOOR - 10), G.windV * .12, "rgba(230,220,190,.8)"); }
    if (G.invertT > 0 && G.mode === "fight") G.invertT -= DT;
    const m0 = P.meter;
    updatePlayer();
    updateSpecials();
    updateProjs(); updateHazs(); updateMinions();
    if (P.meter > m0 && L().meter !== 1) P.meter = Math.min(100, m0 + (P.meter - m0) * L().meter);
    if (G.tut) { tutUpdate(); if (input.pressed("skip", 2)) { input.consume("skip"); G.endTutorial(true); } }
    if (G.arena.update) G.arena.update(G.arena);
    if (G.mode === "dead") { G.deadT += DT; if (G.deadT > 1.5 && !G.deadDone) { G.deadDone = true; G.onLose && G.onLose(); } }
    if (G.mode === "ko") koCine();
    fx.update();
  };

  G.fightDraw = function (c) {
    const A_ = G.arena, b = G.boss, t = G.time;
    c.save();
    // câmera
    const sh = fx.shakeA;
    const zx = 1, cx = W / 2, cy = H / 2; // sem zoom de câmera
    c.translate(W / 2, H / 2); c.scale(zx, zx); c.translate(-(W / 2 + (cx - W / 2) * (zx - 1) / zx * 1), -(H / 2 + (cy - H / 2) * (zx - 1) / zx));
    if (sh > 0) c.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
    G.drawArenaBack(c, A_, t, (P.x - W / 2) / (W / 2));
    if (A_.drawBack) A_.drawBack(c, t);
    if (G.room) drawRoom(c, t);
    for (const h of G.hazs) if (h.fx === "hole" || h.fx === "puddle" || h.fx === "circle") drawHaz(c, h);
    fx.drawBack(c);
    if (b) drawBossFigure(c, b);
    drawMinions(c);
    if (b && b.def.drawFx) b.def.drawFx(c, b);
    if (P.rig) G.drawRig(c, P.rig);
    for (const h of G.hazs) if (!(h.fx === "hole" || h.fx === "puddle" || h.fx === "circle")) drawHaz(c, h);
    for (const o of G.projs) drawProj(c, o);
    for (const f of G.friendly) {
      c.save(); c.globalCompositeOperation = "lighter"; const g = c.createRadialGradient(f.x, f.y, 4, f.x, f.y, f.h * .7); g.addColorStop(0, "#fff"); g.addColorStop(.4, f.kind === "ult" ? "#ffd34d" : "#7fd8ff"); g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g; c.beginPath(); c.ellipse(f.x, f.y, f.w * (f.kind === "ult" ? 1.3 : 1), f.h * .6, 0, 0, TAU); c.fill(); c.restore();
    }
    fx.draw(c);
    if (A_.drawFront) A_.drawFront(c, t);
    c.restore();
    // overlays de tela cheia
    if (A_.dark) drawDarkness(c);
    G.drawArenaFront(c, A_, t);
    if (fx.flashA > 0) { c.fillStyle = fx.flashC; c.globalAlpha = fx.flashA; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
    if (P.hp / P.maxHp < .3 && P.st !== "dead") { c.fillStyle = `rgba(255,0,30,${.08 + .06 * Math.sin(t * 6)})`; c.fillRect(0, 0, W, H); }
    if (G.room) drawRoomText(c, t);
    if (G.invertT > 0) {
      const a = Math.min(1, G.invertT);
      const vg = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 600); vg.addColorStop(0, "rgba(120,40,200,0)"); vg.addColorStop(1, `rgba(120,40,200,${.55 * a})`); c.fillStyle = vg; c.fillRect(0, 0, W, H);
      c.save(); c.globalAlpha = a; c.translate(W / 2, 112); c.rotate(Math.sin(t * 7) * .04); c.scale(-1, 1); c.font = "900 24px 'Trebuchet MS',sans-serif"; c.textAlign = "center"; c.lineWidth = 5; c.strokeStyle = "#150f1c"; c.strokeText("CONTROLES INVERTIDOS " + G.invertT.toFixed(1), 0, 0); c.fillStyle = "#e0b0ff"; c.fillText("CONTROLES INVERTIDOS " + G.invertT.toFixed(1), 0, 0); c.restore();
    }
    if (P.st === "grabbed") {
      c.save(); c.textAlign = "center"; c.font = "900 30px 'Trebuchet MS',Impact,sans-serif"; c.lineWidth = 6; c.strokeStyle = "#150f1c"; const s = 1 + .08 * Math.sin(t * 30);
      c.translate(W / 2, 170); c.scale(s, s); c.strokeText("APERTE TUDO PRA ESCAPAR!", 0, 0); c.fillStyle = "#ffe17d"; c.fillText("APERTE TUDO PRA ESCAPAR!", 0, 0); c.restore();
    }
    if (!G.cine) drawHUD(c);
    if (G.tut) drawTut(c);
    drawCine(c);
    drawBanner(c);
  };

  /* ---- Sala de Atendimento (especial da Andreia): sala branca acolchoada ---- */
  function drawRoom(c, t) {
    const R = G.room; R.fade = Math.min(1, (R.fade || 0) + 1 / 25);
    const a = Math.min(R.fade, clamp(R.t / .6, 0, 1));
    c.save(); c.globalAlpha = a;
    const g = c.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#ececf3"); c.fillStyle = g; c.fillRect(0, 0, W, FLOOR + 2);
    c.strokeStyle = "rgba(160,160,190,.3)"; c.lineWidth = 2;
    for (let x = R.x0; x < R.x1 - 10; x += 52) for (let y = 16; y < FLOOR - 30; y += 52) { G.rr(c, x + 5, y + 5, 42, 42, 12); c.stroke(); }
    c.fillStyle = "#e2e2ea"; c.fillRect(0, FLOOR, W, H - FLOOR); c.fillStyle = "#fff"; c.fillRect(0, FLOOR, W, 4);
    // divã e relógio
    const dx = (R.x0 + R.x1) / 2;
    c.fillStyle = "#7a4ab8"; G.rr(c, dx - 95, FLOOR - 46, 190, 34, 10); c.fill(); G.rr(c, dx + 50, FLOOR - 84, 46, 50, 12); c.fill();
    c.fillStyle = "#5a2f8a"; c.fillRect(dx - 85, FLOOR - 14, 10, 14); c.fillRect(dx + 75, FLOOR - 14, 10, 14);
    c.fillStyle = "#fff"; c.strokeStyle = "#9a9ab0"; c.lineWidth = 4; c.beginPath(); c.arc(dx, 60, 26, 0, Math.PI * 2); c.fill(); c.stroke();
    c.strokeStyle = "#3a3a4a"; c.lineWidth = 3; c.beginPath(); c.moveTo(dx, 60); c.lineTo(dx + Math.cos(t * 2 - 1.57) * 18, 60 + Math.sin(t * 2 - 1.57) * 18); c.moveTo(dx, 60); c.lineTo(dx + Math.cos(t / 6) * 12, 60 + Math.sin(t / 6) * 12); c.stroke();
    // paredes que te prendem
    c.fillStyle = "#cfcfdc"; c.fillRect(0, 0, R.x0, H); c.fillRect(R.x1, 0, W - R.x1, H);
    for (const [x, d] of [[R.x0, 1], [R.x1, -1]]) { const wg = c.createLinearGradient(x, 0, x + d * 26, 0); wg.addColorStop(0, "#a8a8bc"); wg.addColorStop(1, "rgba(168,168,188,0)"); c.fillStyle = wg; c.fillRect(Math.min(x, x + d * 26), 0, 26, H); c.fillStyle = "#8a8aa0"; c.fillRect(x - 3, 0, 6, H); }
    c.restore();
  }
  function drawRoomText(c, t) {
    const R = G.room, a = clamp(R.t / .6, 0, 1);
    c.save(); c.globalAlpha = a; c.textAlign = "center"; c.textBaseline = "middle";
    c.font = "900 15px 'Trebuchet MS',sans-serif"; c.fillStyle = "#5a2f8a"; c.fillText("SALA DE ATENDIMENTO · " + Math.ceil(R.t) + "s", W / 2, 100);
    if (R.q) {
      const u = clamp(R.qT / 3, 0, 1), s = 1 + .04 * Math.sin(t * 5);
      c.globalAlpha = a * Math.min(1, (1 - u) * 6 + .3); c.translate(W / 2, 134); c.scale(s, s);
      c.font = "italic 900 24px 'Trebuchet MS',sans-serif"; c.lineWidth = 6; c.strokeStyle = "#fff"; c.lineJoin = "round";
      c.strokeText("“" + R.q + "”", 0, 0); c.fillStyle = "#6a3a9a"; c.fillText("“" + R.q + "”", 0, 0);
    }
    c.restore();
  }

  function drawDarkness(c) {
    const A_ = G.arena, b = G.boss;
    dkc.globalCompositeOperation = "source-over"; dkc.clearRect(0, 0, W, H);
    dkc.fillStyle = `rgba(3,6,14,${A_.darkA ?? .94})`; dkc.fillRect(0, 0, W, H);
    dkc.globalCompositeOperation = "destination-out";
    const hole = (x, y, r, a = 1) => { const g = dkc.createRadialGradient(x, y, r * .15, x, y, r); g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, "rgba(0,0,0,0)"); dkc.fillStyle = g; dkc.fillRect(x - r, y - r, r * 2, r * 2); };
    hole(P.x, P.y - 60, A_.dark * (A_.darkMul || 1));
    if (b && (b.lit > 0 || b.stun > 0 || b.intro)) hole(b.x, FLOOR - b.h - 70, 190, b.intro ? 1 : clamp(b.lit * 2 + (b.stun > 0 ? 1 : 0), 0, 1));
    for (const o of G.projs) hole(o.x, o.y, 90, .9);
    for (const h of G.hazs) if (h.fx !== "hole") hole(h.cx, h.by - h.h / 2, Math.max(h.w, 120), .7);
    for (const p of fx.parts) if (p.k === "spark") hole(p.x, p.y, 30, .5);
    c.drawImage(DK, 0, 0);
  }
  G.drawBossFigure = drawBossFigure;
})();
