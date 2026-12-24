// Regras do jogo sem nada de tela: gera a pista e calcula a física. Roda também no Node (tests/).
(() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

  function random(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Tamanho de cada obstáculo: r = raio de colisão, h = altura (dá para pular se estiver acima dela)
  const KINDS = {
    rock: { r: 0.85, h: 0.75 }, log: { r: 1.1, h: 0.55 }, snowman: { r: 0.55, h: 1.4 },
    pine: { r: 0.5, h: 9 },
  };
  const RAMP = { half: 2.6, length: 6, height: 1.35 };
  const GATE_PENALTY = 3, JUMP_BONUS = 1;

  // d = metros percorridos ladeira abaixo; x = posição lateral
  function makeCourse(place) {
    const rnd = random(place.seed), L = place.path.reduce((a, t) => a + t[0], 0), phase = rnd() * 6;
    // Desenrola os trechos de metro em metro, suaviza as emendas e soma direção e declive
    const BEFORE = 90, N = Math.round(BEFORE + L + 280), tables = [1, 2, 3].map(k => {
      let v = new Float64Array(N), i = 0;
      const at = d => { let e = 0; for (const t of place.path) { e += t[0]; if (d < e) return t[k]; } return k === 1 ? 0 : k === 3 ? 0.35 : place.path.at(-1)[k]; };
      for (; i < N; i++) v[i] = at(i - BEFORE);
      for (const half of [16, 14]) {
        const sum = new Float64Array(N + 1); for (i = 0; i < N; i++) sum[i + 1] = sum[i] + v[i];
        v = v.map((_, q) => { const a = Math.max(0, q - half), b = Math.min(N, q + half + 1); return (sum[b] - sum[a]) / (b - a); });
      }
      return v;
    });
    const across = new Float64Array(N), drop = new Float64Array(N);
    for (let i = 1; i < N; i++) { across[i] = across[i - 1] + Math.tan(tables[0][i] * Math.PI / 180); drop[i] = drop[i - 1] + place.slope * tables[2][i]; }
    const read = (t, d) => { const q = clamp(d + BEFORE, 0, N - 1.001), i = Math.floor(q), f = q - i; return t[i] * (1 - f) + t[i + 1] * f; };
    const x0 = across[BEFORE], y0 = drop[BEFORE];
    const center = d => read(across, d) - x0, width = d => read(tables[1], d);
    const height = (x, d) => {
      const off = x - center(d), side = Math.max(0, Math.abs(off) - width(d));
      const calm = smooth(0, 60, d) * (1 - smooth(L - 40, L, d));
      const rolls = calm * (Math.sin(d / 23 + off / 40 + phase) * 0.6 + Math.sin(d / 11 - off / 9) * 0.14);
      const cliff = off < 0 ? place.drop : 0;
      const bank = side * side * 0.011 / (1 + side * 0.02) * (cliff ? 0 : 1) - cliff * side * smooth(0, 14, side) + smooth(0, 8, side) * (Math.sin(x / 5.3 + d / 9) * 0.45 + Math.sin(d / 6.1 - x / 8) * 0.35);
      return y0 - read(drop, d) + rolls + bank;
    };
    const bend = d => Math.atan((center(d + 3) - center(d - 3)) / 6); // direção da pista no ponto d
    const grade = d => (height(center(d), d - 2) - height(center(d), d + 2)) / 4; // declive no ponto d
    let steepest = 0;
    for (let d = 0; d < L; d += 5) steepest = Math.max(steepest, grade(d));

    const gates = [];
    let sideSign = rnd() < 0.5 ? -1 : 1;
    for (let d = 95; d < L - 40; d += place.gateSpacing) {
      const reach = Math.min(width(d) - place.gateHalf - 1.5, 9);
      gates.push({ d, x: center(d) + sideSign * reach * (0.35 + rnd() * 0.65), half: place.gateHalf, index: gates.length });
      sideSign *= rnd() < 0.8 ? -1 : 1;
    }

    // Linha que liga as bandeiras: fica sempre livre, então toda pista tem um caminho limpo
    const knots = [{ d: 0, x: 0 }, ...gates, { d: L, x: center(L) }];
    const line = d => {
      let i = 0;
      while (i < knots.length - 2 && knots[i + 1].d < d) i++;
      const a = knots[i], b = knots[i + 1];
      const t = smooth(0, 1, (d - a.d) / (b.d - a.d));
      return center(d) + (a.x - center(a.d)) * (1 - t) + (b.x - center(b.d)) * t;
    };

    const ramps = [];
    const order = gates.slice(0, -1).map((g, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const i of order.slice(0, place.ramps)) {
      const d = gates[i].d + place.gateSpacing * 0.38;
      ramps.push({ d, x: line(d + 3) });
    }
    ramps.sort((a, b) => a.d - b.d);

    const obstacles = [];
    for (const [kind, count] of Object.entries(place.obstacles)) {
      for (let made = 0, tries = 0; made < count && tries < 4000; tries++) {
        const d = 70 + rnd() * (L - 110), x = center(d) + (rnd() * 2 - 1) * (width(d) - 1);
        const k = KINDS[kind];
        if (Math.abs(x - line(d)) < 3.4 + k.r) continue;
        if (gates.some(g => Math.abs(g.d - d) < 9 && Math.abs(g.x - x) < g.half + 3)) continue;
        if (ramps.some(r => d > r.d - 10 && d < r.d + 58 && Math.abs(r.x - x) < 5)) continue;
        if (obstacles.some(o => Math.hypot(o.d - d, o.x - x) < 5)) continue;
        obstacles.push({ kind, x, d, ...k, size: 0.85 + rnd() * 0.35, turn: rnd() * 6.28 });
        made++;
      }
    }

    // Fora da pista: floresta e pedras. "scenery" longe demais para alcançar não colide.
    const scenery = [];
    const scatter = (kind, count) => {
      for (let i = 0; i < count; i++) {
        const d = -50 + rnd() * (L + 190), s = rnd() < 0.5 ? -1 : 1;
        const x = center(d) + s * (width(d) + 2.5 + Math.pow(rnd(), 1.4) * 62);
        if (d < 30 && Math.abs(x) < 30) continue;
        if (s > 0 && Math.abs(x - center(d) - width(d) - 9) < 3.5) continue; // corredor do teleférico
        scenery.push({ kind, x, d, ...KINDS[kind], size: 0.8 + rnd() * 0.8, turn: rnd() * 6.28 });
      }
    };
    scatter('pine', place.forest);
    scatter('rock', place.sideRocks);

    const skiers = [];
    for (let i = 0; i < place.skiers; i++)
      skiers.push({ d0: 190 + i * (L - 420) / Math.max(1, place.skiers - 1), phase: rnd() * 6, speed: place.topSpeed * (0.42 + rnd() * 0.12) });

    const buckets = new Map();
    for (const o of [...obstacles, ...scenery]) {
      if (Math.abs(o.x - center(o.d)) > width(o.d) + 22) continue;
      const k = Math.floor(o.d / 10);
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(o);
    }
    const near = d => { const k = Math.floor(d / 10); return [k - 1, k, k + 1].flatMap(i => buckets.get(i) || []); };

    return { place, length: L, width, center, height, grade, bend, steepest, line, gates, ramps, obstacles, scenery, skiers, near };
  }

  function rampLift(course, x, d) {
    for (const r of course.ramps)
      if (d >= r.d && d < r.d + RAMP.length && Math.abs(x - r.x) < RAMP.half) {
        const t = (d - r.d) / RAMP.length;
        return RAMP.height * t * t * (1.6 - 0.6 * t);
      }
    return 0;
  }

  function newRun(course, characterId, gearId = 'esqui') {
    const c = SKI.characters[characterId], g = SKI.gear[gearId];
    return {
      characterId, gearId,
      body: { radius: c.radius, turn: c.turn * g.turn, topSpeed: c.topSpeed * g.topSpeed, jump: c.jump * g.jump, grip: course.place.grip * g.grip, powder: g.powder },
      x: 0, d: 0, speed: 5, heading: 0, travel: 0,
      air: 0, vy: 0, airTime: 0, onRamp: false, fromRamp: false, straight: 0, tuck: false, brake: false,
      time: 0, down: 0, safe: 0, nextGate: 0, passed: 0, missed: 0, jumps: 0, crashes: 0, finished: false,
      skiers: course.skiers.map(s => ({ ...s, d: s.d0, x: course.center(s.d0), t: 0, heading: 0 })),
    };
  }

  const rampPop = v => 2.6 + Math.min(v, 36) * 0.12;
  const total = s => Math.max(0, s.time + s.missed * GATE_PENALTY - s.jumps * JUMP_BONUS);

  // Avança a descida em dt segundos. input: { steer: -1..1, brake, jump }. Devolve os eventos do passo.
  function step(course, s, input, dt) {
    const events = [], p = course.place, c = s.body;
    if (!s.finished) s.time += dt;
    s.safe = Math.max(0, s.safe - dt);

    for (const k of s.skiers) {
      if (k.d - s.d < 170 && k.d < course.length + 25) { k.d += k.speed * dt; k.t += dt; }
      const x = course.center(k.d) + Math.sin(k.t * 0.8 + k.phase) * course.width(k.d) * 0.55;
      k.heading += (clamp((x - k.x) / dt / k.speed, -0.8, 0.8) - k.heading) * Math.min(1, dt * 5);
      k.x = x;
    }

    if (s.down > 0) {
      s.down -= dt; s.air = Math.max(0, s.air - 5 * dt);
      if (s.down <= 0) { s.down = 0; s.speed = 9; s.heading = s.travel = course.bend(s.d); s.safe = 1.8; events.push({ type: 'up' }); }
      return events;
    }

    const flying = s.air > 0 && !s.onRamp;
    const push = clamp(input.steer || 0, -1, 1), steer = s.finished || Math.abs(push) < 0.04 ? 0 : push;
    const bend = course.bend(s.d + s.speed * 0.42); // sem comando, os esquis acompanham a pista em vez de seguir reto para fora dela
    s.brake = s.finished ? s.d > course.length + 12 : !!input.brake;
    s.straight = steer || s.brake ? 0 : s.straight + dt;
    s.tuck = s.straight > 0.35 && s.speed > 8;

    if (steer) s.heading += steer * c.turn * (flying ? 0.45 : 1) * dt;
    else {
      // ...e, na beirada, voltam de leve para dentro
      const off = (s.x - course.center(s.d)) / course.width(s.d), inward = Math.sign(off) * smooth(0.35, 1.05, Math.abs(off)) * 0.38;
      s.heading += (bend - inward - s.heading) * (1 - Math.exp(-6 * dt));
    }
    s.heading = clamp(s.heading, Math.max(-1.3, bend - 1), Math.min(1.3, bend + 1));
    if (!flying) s.travel += (s.heading - s.travel) * (1 - Math.exp(-c.grip * dt));

    const side = Math.abs(s.x - course.center(s.d)) - course.width(s.d);
    if (!flying) {
      const pull = 6 + 7 * p.slope, top = p.topSpeed * c.topSpeed * (s.tuck ? 1.1 : 1);
      const local = clamp(course.grade(s.d) / p.slope, 0.65, 1.45); // no paredão acelera, no patamar perde
      let a = pull * local * Math.cos(s.travel) - pull * (s.speed / top) ** 2;
      a -= Math.abs(Math.sin(s.travel - bend)) * s.speed * 0.1;
      if (s.brake) a -= p.ice ? 9 : 13;
      if (side > 0) a -= s.speed * 0.42 * c.powder;
      s.speed = Math.max(s.finished && s.d > course.length + 12 ? 0 : 2.5, s.speed + a * dt);
    }

    s.x += Math.sin(s.travel) * s.speed * dt;
    s.d += Math.cos(s.travel) * s.speed * dt;
    const limit = course.width(s.d) + 15, off = s.x - course.center(s.d);
    if (Math.abs(off) > limit) { s.x = course.center(s.d) + Math.sign(off) * limit; s.heading *= 1 - 3 * dt; }

    // Salto: "air" é a altura em relação à neve
    const lift = rampLift(course, s.x, s.d);
    if (!flying && lift > 0 && lift >= s.air - 0.25) { s.onRamp = true; s.air = lift; s.vy = 0; }
    else if (s.onRamp) { s.onRamp = false; s.fromRamp = true; s.vy = rampPop(s.speed); s.airTime = 0; events.push({ type: 'takeoff', ramp: true }); }
    if (input.jump && !flying && !s.finished) {
      s.vy = c.jump + (s.onRamp ? rampPop(s.speed) * 0.5 : 0); s.fromRamp = s.onRamp; s.onRamp = false;
      s.air += 0.01; s.airTime = 0; events.push({ type: 'takeoff', ramp: s.fromRamp });
    }
    if (!s.onRamp && (s.air > 0 || s.vy > 0)) {
      s.vy -= 13.5 * dt; s.air += s.vy * dt; s.airTime += dt;
      if (s.air <= 0) {
        s.air = 0; s.vy = 0;
        const bonus = s.fromRamp && s.airTime > 0.6 && !s.finished;
        if (bonus) s.jumps++;
        s.fromRamp = false;
        events.push({ type: 'land', bonus });
      }
    }

    while (s.nextGate < course.gates.length && s.d >= course.gates[s.nextGate].d) {
      const g = course.gates[s.nextGate++], ok = Math.abs(s.x - g.x) < g.half;
      if (ok) { s.passed++; s.speed += 0.8; } else s.missed++;
      events.push({ type: ok ? 'gate' : 'miss', gate: g });
    }
    if (!s.finished && s.d >= course.length) { s.finished = true; events.push({ type: 'finish' }); }

    if (!s.safe && !s.finished) {
      const hit = course.near(s.d).find(o => s.air < o.h * o.size && Math.hypot(o.x - s.x, o.d - s.d) < o.r * o.size + c.radius)
        || s.skiers.find(k => s.air < 1.5 && Math.hypot(k.x - s.x, k.d - s.d) < 0.5 + c.radius);
      if (hit) {
        const speed = s.speed; s.down = 1.5; s.speed = 0; s.vy = 0; s.onRamp = s.fromRamp = false; s.crashes++;
        events.push({ type: 'crash', kind: hit.kind || 'skier', speed });
      }
    }
    return events;
  }

  const medal = (place, t) => ['ouro', 'prata', 'bronze'][place.medals.findIndex(m => t <= m)] || null;

  Object.assign(SKI, { makeCourse, newRun, step, total, medal, clamp, smooth, random, RAMP, GATE_PENALTY, JUMP_BONUS });
})();
