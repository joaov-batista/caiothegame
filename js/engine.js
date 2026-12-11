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
  G.resetPlayer = function (hp, meter = 0) {
    Object.assign(P, {
      x: 200, y: FLOOR, vx: 0, vy: 0, dir: 1, hp: hp ?? 100, maxHp: 100, meter,
      st: "free", stT: 0, combo: 0, comboT: 0, onGround: true, plat: null, jumps: 1, airDash: 1, dashCd: 0, dashT: 0,
      inv: 0, coyote: 0, dropT: 0, atk: null, flash: 0, slip: 0, squash: 0, hurtT: 0, phase: 0, t: 0, capeDrag: 0,
      jumpCut: false, specialT: 0, specialKind: 0, diveHit: false, pose: { armF: [.95, 22], armB: [.7, 18], propAng: -1.15, lean: 0, crouch: 0 },
      dmgTaken: 0, fell: 0, glow: 0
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
    P.vx = P.dir * 0;
    P.comboT = 0;
  }
  function startDive() {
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
    if (b && !b.dead && b.hurt && !b.untouchable && overlap(rect, b.hurt())) {
      if (!P.atk.hit || P.atk.multi) {
        P.atk.hit = true;
        const heavy = d.heavy;
        if (G.hitBoss(d.dmg, { dir: P.dir, heavy, poise: d.poise, x: Math.min(Math.max(P.x + P.dir * 60, b.x - 30), b.x + 30), y: P.y - 70, kind: P.atk.kind })) {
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
    p.comboT = Math.max(0, p.comboT - dt); p.slip = Math.max(0, p.slip - dt); p.dropT = Math.max(0, p.dropT - dt);
    p.squash += (0 - p.squash) * Math.min(1, dt * 12);
    p.glow = p.meter >= 100 ? 1 : p.meter >= 50 ? .5 : 0;
    const ax = input.axis();
    const wasGround = p.onGround;
    if (p.onGround) { p.coyote = .1; p.jumps = 1; p.airDash = 1; } else p.coyote = Math.max(0, p.coyote - dt);
    const A_ = G.arena;
    const fric = p.slip > 0 ? .13 : (A_.fric ?? 1);

    if (p.st === "dead") { p.vy += GRAV * dt; p.y += p.vy * dt; if (p.y > FLOOR) { p.y = FLOOR; p.vy = 0; } p.vx *= .92; p.x += p.vx * dt; return; }
    if (G.mode === "intro" || G.mode === "ko" && G.boss && G.boss.dead) { p.vx *= .8; if (G.mode === "ko") return; }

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
    }

    // física
    const prevY = p.y;
    if (p.st !== "dash") p.vy += GRAV * dt * (p.st === "special" ? .1 : 1);
    if (p.st === "special") p.vy *= .9;
    p.vy = Math.min(p.vy, 1250);
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (A_.belt && p.onGround) p.x += (A_.beltDir || 1) * 90 * dt;
    p.x = clamp(p.x, 28, W - 28);
    p.onGround = false; p.plat = null;
    if (p.vy >= 0) {
      for (const pl of A_.plats) {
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
          if (b && !b.dead && b.hurt && !b.untouchable && Math.abs(b.x - p.x) < 110 && b.h < 30) { G.hitBoss(7, { dir: sign(b.x - p.x), poise: 10, x: b.x, y: FLOOR - 40, kind: "pound" }); }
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
      A.sfx("ult"); fx.flash(.7, "#fff7c2"); fx.zoomT = 1.18; fx.zoomX = p.x; fx.zoomY = p.y - 80; G.timeScale = .22; G.tsT = .55;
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
        if (G.boss && !G.boss.dead) { G.boss.stunNow && G.boss.stunNow(); }
      }
    }
    for (let i = G.friendly.length - 1; i >= 0; i--) {
      const f = G.friendly[i]; f.life -= DT; f.x += f.vx * DT;
      const r = [f.x - f.w / 2, f.y - f.h / 2, f.w, f.h];
      for (const pr of G.projs) if (!pr.solid && !pr.dead && overlap(r, G.projBox(pr))) { pr.dead = true; fx.spark(pr.x, pr.y, "#fff", 6); }
      const b = G.boss;
      if (b && !b.dead && b.hurt && !f.hit.has("b") && overlap(r, b.hurt())) {
        f.hit.add("b");
        G.hitBoss(f.dmg, { dir: f.dir, heavy: true, poise: f.kind === "ult" ? 99 : 20, x: b.x, y: b.y - 90, kind: f.kind, free: true });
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
      else if (p.st === "hurt") { armF = [-1.9, 24]; armB = [-2.4, 24]; prop = -2.4; lean = -.5; }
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
      prop: { kind: "sword", ang: pp.propAng, glow: p.glow, scale: 1 }, capeDrag: p.capeDrag, flash: p.flash,
      sx: 1 - p.squash * .1, sy: 1 + p.squash * .14, tilt: p.st === "hurt" ? -.3 : 0
    };
    if (p.inv > 0 && p.st !== "dash" && Math.floor(p.t * 24) % 2 === 0 && p.st !== "special") p.rig.alpha = .45;
  }

  G.hurtPlayer = function (dmg, srcX, force) {
    const p = P;
    if (!force && (p.inv > 0 || p.st === "dead" || p.st === "special" || G.mode !== "fight")) return false;
    if (G.mode !== "fight" && !force) return false;
    p.hp -= dmg; p.dmgTaken += dmg; p.inv = 1.1; p.flash = 1; p.combo = 0;
    p.st = "hurt"; p.hurtT = .3; p.atk = null; p.vx = (p.x < srcX ? -1 : 1) * 300; p.vy = -330; p.onGround = false;
    p.meter = Math.min(100, p.meter + 6);
    fx.stop(7); fx.shake(14); fx.flash(.35, "#ff2a3a"); A.sfx("hurt");
    fx.spark(p.x, p.y - 60, "#ff5a6a", 14, 1);
    fx.text(p.x, p.y - 130, "-" + Math.round(dmg), "#ff6a78", 24);
    G.combo.n = 0; G.combo.t = 0;
    try { navigator.vibrate && navigator.vibrate(20); } catch (_) { }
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
        if (o.dmg > 0 && overlap(pb, hb)) { if (G.hurtPlayer(o.dmg, o.x)) { if (!o.pierce) o.dead = true; if (o.onHit) o.onHit(o); } }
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
    const b = {
      def, x: 700, h: 0, face: -1, hp: def.hp, maxHp: def.hp, poise: 0, stun: 0, phase: 0, rage: 1, inv: 0, flash: 0, t: 0, dead: false,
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
    b.stunNow = () => stagger(b);
    b.update = () => updateBoss(b);
    return b;
  };
  function stagger(b) {
    if (b.dead || b.stun > 0) return;
    b.stun = 1.7; b.poise = 0; b.gen = null; b.wt = 0; b.moving = 0; b.armor = false; b.untouchable = false; b.alpha = 1;
    G.hazs = G.hazs.filter(h => !(h.follow === b));
    fx.text(b.x, FLOOR - b.h - b.bh - 20, "QUEBRADO!", "#ffe17d", 26); A.sfx("stagger"); fx.shake(8); fx.ring(b.x, FLOOR - b.h - b.bh * .6, 90, "#ffe17d", .4, 6);
    if (b.def.onStagger) b.def.onStagger(b);
  }
  G.hitBoss = function (dmg, o = {}) {
    const b = G.boss;
    if (!b || b.dead || b.inv > 0 || b.untouchable) return false;
    const d = dmg * (b.stun > 0 ? 1.5 : 1) * (b.def.armorMul && b.armor ? b.def.armorMul : 1);
    b.hp -= d; b.flash = .14; b.poise += (o.poise ?? dmg);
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
    // fases
    const ph = b.def.phases || [];
    if (b.hp > 0 && b.phase < ph.length && b.hp / b.maxHp <= ph[b.phase]) phaseUp(b);
    else if (b.hp > 0 && !b.armor && !b.noStagger && b.poise >= (b.def.poise || 40) && b.stun <= 0) stagger(b);
    if (b.hp <= 0) { b.hp = 0; killBoss(b); }
    return true;
  };
  function phaseUp(b) {
    b.phase++; b.rage += .12; b.inv = 1.9; b.gen = null; b.wt = 0; b.stun = 0; b.armor = false; b.untouchable = false; b.alpha = 1; b.moving = 0; b.poise = 0; b.h = 0;
    G.hazs = G.hazs.filter(h => h.hole); G.projs.length = 0;
    b.setPose("taunt", 10); A.sfx("phase"); fx.shake(18); fx.flash(.6, "#fff"); fx.ring(b.x, FLOOR - 90, 220, "#ffd34d", .6, 10);
    fx.bits(b.x, FLOOR - 100, ["#ffd34d", "#fff", b.def.color], 30, 1.6, "star");
    b.say(b.def.phaseSay ? b.def.phaseSay[b.phase - 1] : "AGORA É PRA VALER!", 2);
    G.banner("FASE " + (b.phase + 1), b.def.name, "#ff7a7a");
    P.hp = Math.min(P.maxHp, P.hp + 12); P.meter = Math.min(100, P.meter + 25); fx.text(P.x, P.y - 140, "+12 VIGOR", "#7dffa8", 22);
    A.intensity = Math.min(2, b.phase); if (b.def.onPhase) b.def.onPhase(b);
  }
  function killBoss(b) {
    b.dead = true; b.gen = null; G.mode = "ko"; G.koT = 0; G.hazs = G.hazs.filter(h => false); G.projs.length = 0;
    G.timeScale = .28; G.tsT = 1.7; fx.zoomT = 1.25; fx.zoomX = b.x; fx.zoomY = FLOOR - 100; fx.flash(.9, "#fff"); fx.shake(26); A.sfx("ko"); A.stop();
    b.setPose("stagger", 8);
    G.banner("K.O.!", "", "#ffd34d", 1.6);
  }
  function updateBoss(b) {
    const def = b.def;
    b.t += DT; b.flash = Math.max(0, b.flash - DT * 4); b.inv = Math.max(0, b.inv - DT);
    if (b.bubble) { b.bubble.t -= DT; if (b.bubble.t <= 0) b.bubble = null; }
    b.x += b.kx * 60 * DT; b.kx *= .85; b.x = clamp(b.x, 60, W - 60);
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
    if (b.hp / b.maxHp < 1) b.poise = Math.max(0, b.poise - 5 * DT);
    if (G.mode !== "fight") return;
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
      const pf = b.stun > 0 ? b.stun / 1.7 : clamp(b.poise / (b.def.poise || 40), 0, 1);
      c.fillStyle = "#1a1530"; c.fillRect(x0, y0 + 44, bw, 6); c.fillStyle = b.stun > 0 ? "#ffe17d" : "#c9a14a"; c.fillRect(x0, y0 + 44, bw * pf, 6);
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
    if (b.bubble) {
      const u = b.bubble.t / b.bubble.max, a = Math.min(1, u * 5, (1 - u) * 8 + .2);
      c.save(); c.globalAlpha = a; c.font = "800 15px 'Trebuchet MS',sans-serif"; const tw = c.measureText(b.bubble.s).width + 24;
      const bx = clamp(b.x, tw / 2 + 8, W - tw / 2 - 8), by = Math.max(100, FLOOR - b.h - b.bh - 36);
      c.fillStyle = "#fff"; G.rr(c, bx - tw / 2, by - 20, tw, 32, 12); c.fill(); c.strokeStyle = "#150f1c"; c.lineWidth = 3; c.stroke();
      c.beginPath(); c.moveTo(b.x - 6, by + 11); c.lineTo(b.x, by + 22); c.lineTo(b.x + 6, by + 11); c.fillStyle = "#fff"; c.fill();
      c.fillStyle = "#150f1c"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(b.bubble.s, bx, by - 3); c.restore();
    }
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
    G.clearThreats(); fx.clear(); G.friendly.length = 0;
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
    if (t > .95 && !b.nameShown) { b.nameShown = true; G.banner(b.def.name.toUpperCase(), b.def.title, "#ffd34d", 2.1); A.sfx("roar"); b.say(b.def.intro, 2.2); }
    if (t > 3.1 || (t > 1.6 && input.pressed("attack", 1))) {
      b.intro = false; G.mode = "fight"; b.setPose("idle"); b.wt = .6; G.banner("LUTE!", "", "#fff", .9); A.sfx("ok");
    }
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
    updatePlayer();
    updateSpecials();
    updateProjs(); updateHazs();
    if (G.arena.update) G.arena.update(G.arena);
    if (G.mode === "dead") { G.deadT += DT; if (G.deadT > 1.5 && !G.deadDone) { G.deadDone = true; G.onLose && G.onLose(); } }
    if (G.mode === "ko") { G.koT += DT; if (G.koT > 2.0 && !G.koDone) { G.koDone = true; G.onBossDead && G.onBossDead(); } }
    fx.update();
  };

  G.fightDraw = function (c) {
    const A_ = G.arena, b = G.boss, t = G.time;
    c.save();
    // câmera
    const sh = fx.shakeA;
    const zx = fx.zoom, cx = fx.zoomX, cy = fx.zoomY;
    c.translate(W / 2, H / 2); c.scale(zx, zx); c.translate(-(W / 2 + (cx - W / 2) * (zx - 1) / zx * 1), -(H / 2 + (cy - H / 2) * (zx - 1) / zx));
    if (sh > 0) c.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
    G.drawArenaBack(c, A_, t, (P.x - W / 2) / (W / 2));
    if (A_.drawBack) A_.drawBack(c, t);
    for (const h of G.hazs) if (h.fx === "hole" || h.fx === "puddle" || h.fx === "circle") drawHaz(c, h);
    fx.drawBack(c);
    if (b) drawBossFigure(c, b);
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
    drawHUD(c);
    drawBanner(c);
  };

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
