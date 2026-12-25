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
    rock: { r: 0.95, h: 0.66 }, log: { r: 1.1, h: 0.55 }, snowman: { r: 0.55, h: 1.4 },
    pine: { r: 0.95, h: 9 }, // tronco e os galhos de baixo
    poste: { r: 0.4, h: 9 },
  };
  const CROWD = 18;
  const RAMP = { half: 2.6, length: 6, height: 1.35 };
  const GATE_PENALTY = 3, JUMP_BONUS = 1;
  // O mundo do jogo é maior e mais rápido que o real, para dar emoção; o velocímetro mostra a velocidade que se sente
  const KMH = 3.6 * 0.45;
  // Neve: PULL = força da ladeira, RUB = atrito. No plano quase não perde velocidade; na subida a ladeira puxa para trás
  const PULL = 12, RUB = 0.02;
  // Manobras no ar. time = segundos para completar; turn = giros em volta do corpo, flip = mortais (+ de costas)
  const TRICKS = {
    pegada: { name: 'Pegada', time: 0.36, pay: 15 }, aguia: { name: 'Águia', time: 0.4, pay: 15 },
    giro: { name: 'Giro 360', time: 0.5, pay: 25, turn: 1 }, costas: { name: 'Mortal de costas', time: 0.62, pay: 40, flip: 1 }, frente: { name: 'Mortal de frente', time: 0.62, pay: 40, flip: -1 },
    giro720: { name: 'Giro 720', time: 0.85, pay: 60, turn: 2 }, parafuso: { name: 'Parafuso', time: 0.95, pay: 80, turn: 1, flip: 1 },
  };
  const RISE = 3.4; // segundos para se levantar, buscar o equipamento e calçar
  const FREE = ['costas', 'giro720', 'pegada', 'parafuso', 'aguia', 'giro']; // sem direção: vai alternando o que couber no salto

  // d = metros percorridos ladeira abaixo; x = posição lateral
  // crowd: false = pista só do jogador; true = cheia de gente
  // join = { course, at }: continua um percurso que já existe. Até o metro "at" fica tudo igual; dali em diante a neve vira a trilha nova, sem emenda
  function makeCourse(place, crowd = null, join = null) {
    const rnd = random(place.seed), old = join?.course, from = join ? Math.round(join.at) : 0, L = from + place.path.reduce((a, t) => a + t[0], 0), first = rnd() * 6, phase = old ? old.phase : first;
    // Desenrola os trechos de metro em metro, suaviza as emendas e soma direção e declive
    const BEFORE = 90, N = Math.round(BEFORE + L + 280), tables = [1, 2, 3].map(k => {
      let v = new Float64Array(N), i = 0;
      const at = q => { const d = old ? Math.max(0, q - from) : q; let e = 0; for (const t of place.path) { e += t[0]; if (d < e) return t[k]; } return k === 1 ? 0 : k === 3 ? (place.trail ? 0 : 0.35) : place.path.at(-1)[k]; };
      for (; i < N; i++) v[i] = at(i - BEFORE);
      for (const half of [16, 14]) {
        const sum = new Float64Array(N + 1); for (i = 0; i < N; i++) sum[i + 1] = sum[i] + v[i];
        v = v.map((_, q) => { const a = Math.max(0, q - half), b = Math.min(N, q + half + 1); return (sum[b] - sum[a]) / (b - a); });
      }
      if (k === 3) v = v.map((g, q) => g * place.slope * (place.free && !old ? smooth(0, 18, q - BEFORE) : 1)); // no jogo livre, o terreno da casa é plano
      if (old) { const was = old.tables[k - 1]; v = v.map((g, q) => { const a = was[Math.min(q, was.length - 1)]; return a + (g - a) * smooth(0, 55, q - BEFORE - from); }); }
      return v;
    });
    const across = new Float64Array(N), drop = new Float64Array(N);
    for (let i = 1; i < N; i++) { across[i] = across[i - 1] + Math.tan(tables[0][i] * Math.PI / 180); drop[i] = drop[i - 1] + tables[2][i]; }
    const read = (t, d) => { const q = clamp(d + BEFORE, 0, N - 1.001), i = Math.floor(q), f = q - i; return t[i] * (1 - f) + t[i + 1] * f; };
    const x0 = across[BEFORE], y0 = drop[BEFORE];
    const center = d => read(across, d) - x0, width = d => read(tables[1], d);
    const mixed = (a, b, d) => old ? a + (b - a) * smooth(0, 55, d - from) : b, flat = d => mixed(old?.flat(d), 1 - smooth(L - 40, L, d), d), fall = d => mixed(old?.fall(d), place.drop, d);
    const height = (x, d) => {
      const off = x - center(d), side = Math.max(0, Math.abs(off) - width(d));
      const calm = smooth(0, 60, d) * flat(d);
      const rolls = calm * (Math.sin(d / 23 + off / 40 + phase) * 0.6 + Math.sin(d / 11 - off / 9) * 0.14);
      const cliff = off < 0 ? fall(d) : 0;
      const bank = side * side * 0.011 / (1 + side * 0.02) * (cliff ? 0 : 1) - cliff * side * smooth(0, 14, side) + smooth(0, 8, side) * (Math.sin(x / 5.3 + d / 9) * 0.45 + Math.sin(d / 6.1 - x / 8) * 0.35);
      return y0 - read(drop, d) + rolls + bank;
    };
    const bend = d => Math.atan((center(d + 3) - center(d - 3)) / 6); // direção da pista no ponto d
    const grade = d => (height(center(d), d - 2) - height(center(d), d + 2)) / 4; // declive no ponto d
    let steepest = 0;
    for (let d = 0; d < L; d += 5) steepest = Math.max(steepest, grade(d));

    const gates = [];
    let sideSign = rnd() < 0.5 ? -1 : 1;
    for (let d = from + 95; d < L - 40; d += place.gateSpacing) {
      const reach = Math.min(width(d) - place.gateHalf - 1.5, 9);
      gates.push({ d, x: center(d) + sideSign * reach * (0.35 + rnd() * 0.65), half: place.gateHalf, index: gates.length });
      sideSign *= rnd() < 0.8 ? -1 : 1;
    }

    // Linha que liga as bandeiras: fica sempre livre, então toda pista tem um caminho limpo
    const knots = [{ d: from, x: center(from) }, ...gates, { d: L, x: center(L) }];
    const line = d => {
      if (d < from) { const t = smooth(from - 60, from, d); return old.line(d) * (1 - t) + center(d) * t; }
      let i = 0;
      while (i < knots.length - 2 && knots[i + 1].d < d) i++;
      const a = knots[i], b = knots[i + 1];
      const t = smooth(0, 1, (d - a.d) / (b.d - a.d));
      return center(d) + (a.x - center(a.d)) * (1 - t) + (b.x - center(b.d)) * t;
    };

    const ramps = old ? old.ramps.filter(r => r.d < from - 20) : [];
    const order = gates.slice(0, -1).map((g, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    for (const i of order.slice(0, place.ramps)) {
      const d = gates[i].d + place.gateSpacing * 0.38;
      ramps.push({ d, x: line(d + 3) });
    }
    ramps.sort((a, b) => a.d - b.d);

    const obstacles = old ? old.obstacles.filter(o => o.d < from + 5 && (o.d < from - 14 || Math.abs(o.x - center(o.d)) > 5)) : [];
    for (const [kind, count] of Object.entries(place.obstacles)) {
      for (let made = 0, tries = 0; made < count && tries < 4000; tries++) {
        const d = from + 70 + rnd() * (L - from - 110), x = center(d) + (rnd() * 2 - 1) * (width(d) - 1);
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
    const scenery = old ? old.scenery.filter(o => o.d < from + 5) : [];
    const scatter = (kind, count) => {
      for (let i = 0; i < count; i++) {
        const d = from + (old ? 5 : -50) + rnd() * (L - from + (old ? 135 : 190)), s = rnd() < 0.5 ? -1 : 1;
        const x = center(d) + s * (width(d) + 2.5 + Math.pow(rnd(), 1.4) * 62);
        if (d < 30 && Math.abs(x) < 30) continue;
        if (place.trail && d > L - 25 && d < L + 75 && Math.abs(x - center(d)) < 40) continue; // terreno da casa
        if (s > 0 && Math.abs(x - center(d) - width(d) - 9) < 3.5) continue; // corredor do teleférico
        scenery.push({ kind, x, d, ...KINDS[kind], size: 0.8 + rnd() * 0.8, turn: rnd() * 6.28 });
        const o = scenery.at(-1); if (kind === 'rock' && o.turn > 5.2) o.size *= 1.7; // de vez em quando, um rochedo
      }
    };
    scatter('pine', place.forest);
    scatter('rock', place.sideRocks);

    const skiers = old ? old.skiers : [];
    const many = old ? 0 : crowd === null ? place.skiers : crowd ? CROWD : 0;
    for (let i = 0; i < many; i++)
      skiers.push({ d0: crowd ? (place.free ? 60 : 24) + i * 9 : 190 + i * (L - 420) / Math.max(1, many - 1), phase: rnd() * 6, speed: place.topSpeed * ((crowd ? 0.2 : 0.42) + rnd() * (crowd ? 0.22 : 0.12)), wide: crowd ? 0.35 + rnd() * 0.4 : 0.55 });

    // Torres do teleférico, ao lado da pista: também seguram quem bate
    const poles = []; if (!place.trail || from) for (let d = -20; d <= (from || L + 80); d += 50) poles.push({ kind: 'poste', x: center(d) + width(d) + 9, d, ...KINDS.poste, size: 1, turn: 0 });
    // Entre duas árvores sempre cabe uma pessoa: as que nasceram coladas demais saem, para ninguém ficar preso
    const buckets = new Map(), spare = new Set();
    for (const o of [...obstacles, ...poles, ...scenery]) {
      if (Math.abs(o.x - center(o.d)) > width(o.d) + 22) continue;
      const k = Math.floor(o.d / 10); let tight = false;
      if (o.kind !== 'poste') for (const i of [k - 1, k, k + 1]) for (const q of buckets.get(i) || []) if (Math.hypot(q.x - o.x, q.d - o.d) < q.r * q.size + o.r * o.size + 1.1) tight = true;
      if (tight) { spare.add(o); continue; }
      if (!buckets.has(k)) buckets.set(k, []);
      buckets.get(k).push(o);
    }
    for (const list of [obstacles, scenery]) for (let i = list.length - 1; i >= 0; i--) if (spare.has(list[i])) list.splice(i, 1);
    const near = d => { const k = Math.floor(d / 10); return [k - 1, k, k + 1].flatMap(i => buckets.get(i) || []); };

    return { place, length: L, width, center, height, grade, bend, steepest, line, gates: place.free ? [] : gates, ramps, obstacles, scenery, skiers, crowd: old ? old.crowd : !!crowd, near, from, phase, tables, flat, fall };
  }

  function rampLift(course, x, d) {
    for (const r of course.ramps)
      if (d >= r.d && d < r.d + RAMP.length && Math.abs(x - r.x) < RAMP.half) {
        const t = (d - r.d) / RAMP.length;
        return RAMP.height * t * t * (1.6 - 0.6 * t);
      }
    return 0;
  }

  function newRun(course, characterId, gearId = 'esqui', extra = {}) {
    const c = SKI.characters[characterId], g = SKI.gear[gearId];
    return {
      characterId, gearId,
      body: { radius: c.radius, turn: c.turn * g.turn * (extra.turn || 1), topSpeed: c.topSpeed * g.topSpeed * (extra.speed || 1), jump: c.jump * g.jump * (extra.jump || 1), grip: course.place.grip * g.grip, powder: g.powder },
      x: 0, d: 0, speed: 0, heading: 0, travel: 0,
      air: 0, vy: 0, airTime: 0, onRamp: false, fromRamp: false, straight: 0, tuck: false, brake: false, push: 0, trick: null, fall: null, combo: [], turnNext: 0, streak: 0, money: 0,
      time: 0, down: 0, safe: 0, nextGate: 0, passed: 0, missed: 0, jumps: 0, crashes: 0, finished: false,
      skiers: course.skiers.map(s => ({ ...s, d: s.d0, x: course.center(s.d0), t: 0, heading: 0 })),
    };
  }

  const rampPop = v => 2.6 + Math.min(v, 36) * 0.12;
  // Tombo: quanto mais rápido, mais longe voa. keep = parte da velocidade que sobra depois da pancada
  function throwOff(s, speed, dir, keep, wall = false) {
    const time = clamp(1.2 + speed * 0.05, 1.4, 3.2);
    s.fall = { speed: speed * keep, dir: wall ? dir : clamp(dir, -1.3, 1.3), t: 0, time, spins: Math.max(1, Math.round(speed / 14)), side: Math.random() < 0.5 ? -1 : 1 };
    s.down = time + RISE; s.air = Math.max(s.air, 0.25); s.vy = (1.2 + speed * 0.13) * (wall ? 0.4 : 1); s.trick = null; s.push = 0;
    if (wall) s.fall.spins = 1;
  }
  // Nada atravessa árvore, pedra, tronco, torre ou casa: quem encosta é empurrado para fora. each(o, nx, nd) recebe a direção da saída
  function solid(course, s, reach, each) {
    for (let pass = 0; pass < 3; pass++) {
      let touched = false;
      for (const o of course.near(s.d)) {
        if (s.air >= o.h * o.size) continue; const r = o.r * o.size + reach, dx = s.x - o.x, dd = s.d - o.d, n = Math.hypot(dx, dd); if (n >= r - 1e-6) continue;
        const nx = n > 1e-4 ? dx / n : 1, nd = n > 1e-4 ? dd / n : 0; touched = true; if (each(o, nx, nd) === false) return;
        s.x = o.x + nx * r; s.d = o.d + nd * r;
      }
      if (!touched) return;
    }
  }
  // Velocidade depois da pancada: perde quase tudo de frente, guarda o que ia de lado. Devolve [direção, quanto sobra]
  function rebound(dir, nx, nd, side, back) {
    const vx = Math.sin(dir), vd = Math.cos(dir), into = Math.max(0, -(vx * nx + vd * nd)), x = (vx + nx * into) * side + nx * into * back, d = (vd + nd * into) * side + nd * into * back;
    return [Math.atan2(x, d), Math.hypot(x, d)];
  }
  // Tempo que falta no ar, para saber o que ainda dá para fazer
  const airLeft = s => (s.vy + Math.sqrt(s.vy * s.vy + 27 * s.air)) / 13.5;
  function startTrick(s, input, events) {
    const left = airLeft(s), steer = input.steer || 0; let id;
    if (input.brake) id = 'frente';
    else if (Math.abs(steer) > 0.3) id = 'giro';
    else { for (let i = 0; i < FREE.length && !id; i++) { const n = FREE[s.turnNext++ % FREE.length]; if (TRICKS[n].time < left * 0.95) id = n; } if (!id) return; }
    const t = TRICKS[id]; s.trick = { id, t: 0, time: Math.max(t.time, Math.min(t.time * 1.35, left * 0.8)), side: steer < 0 ? -1 : 1 };
    events.push({ type: 'trick', id, name: t.name });
  }
  const total = s => Math.max(0, s.time + s.missed * GATE_PENALTY - s.jumps * JUMP_BONUS);

  // Avança a descida em dt segundos. input: { steer: -1..1, brake, jump }. Devolve os eventos do passo.
  function step(course, s, input, dt) {
    const events = [], p = course.place, c = s.body;
    if (!s.finished && s.d >= course.from) s.time += dt;
    s.safe = Math.max(0, s.safe - dt); s.touch = Math.max(0, (s.touch || 0) - dt);

    for (const k of s.skiers) {
      if (k.d - s.d < 170 && k.d < course.length + 25) { k.d += k.speed * dt; k.t += dt; }
      // Pista cheia: quem ficou para trás reaparece lá na frente, para nunca esvaziar
      if (course.crowd && k.d < s.d - 30 && s.d + 190 < course.length) { k.d = s.d + 95 + k.phase * 13; k.x = course.center(k.d); k.heading = 0; }
      let x = course.center(k.d) + Math.sin(k.t * 0.8 + k.phase) * course.width(k.d) * k.wide;
      for (const o of course.near(k.d + 5)) { const gap = x - o.x, room = o.r + 1.6; if (Math.abs(o.d - k.d - 5) < 9 && Math.abs(gap) < room) x = o.x + (gap < 0 ? -room : room); } // desvia de árvore e pedra
      k.heading += (clamp((x - k.x) / dt / k.speed, -0.8, 0.8) - k.heading) * Math.min(1, dt * 5);
      k.x = x;
    }

    if (s.down > 0) {
      s.down -= dt; const f = s.fall;
      if (f) { // arremessado: voa, quica e escorrega até parar
        f.t = Math.min(f.time, f.t + dt); const v = f.speed * (1 - f.t / f.time) ** 1.2, off = s.x + Math.sin(f.dir) * v * dt - course.center(s.d), edge = course.width(s.d) + 12;
        s.x = course.center(s.d) + clamp(off, -edge, edge); s.d = Math.min(course.length - 3, s.d + Math.cos(f.dir) * v * dt); s.speed = v;
        // Rolando também bate: para, desvia ou, se vinha voando por cima da pedra, passa sobre ela
        solid(course, s, c.radius + Math.min(0.3, f.t), (o, nx, nd) => {
          const into = -(Math.sin(f.dir) * nx + Math.cos(f.dir) * nd) * v; if (into <= 0.05 || o === f.over && s.vy > 0) return;
          const [dir, left] = rebound(f.dir, nx, nd, 0.7, 0.28); f.dir = dir; f.speed *= left; if (into > 1.5) events.push({ type: 'hit', kind: o.kind, speed: into, x: o.x, d: o.d, size: o.size });
        });
        s.vy -= 13.5 * dt; s.air += s.vy * dt;
        if (s.air <= 0) { s.air = 0; if (s.vy < -2.2 && f.t < f.time * 0.8) { s.vy *= -0.42; events.push({ type: 'bounce', speed: v }); } else s.vy = 0; }
      }
      if (s.down <= 0) { s.down = 0; s.air = s.vy = 0; s.fall = null; s.speed = 1.5; s.heading = s.travel = course.bend(s.d); s.safe = 1.8; events.push({ type: 'up' }); }
      return events;
    }

    const flying = s.air > 0 && !s.onRamp;
    const push = clamp(input.steer || 0, -1, 1), steer = s.finished || Math.abs(push) < 0.04 ? 0 : push;
    const bend = course.bend(s.d + s.speed * 0.42); // sem comando, os esquis acompanham a pista em vez de seguir reto para fora dela
    s.brake = s.finished ? s.d > course.length + (p.trail ? 0 : 12) : !!input.brake;
    s.straight = steer || s.brake ? 0 : s.straight + dt;
    s.tuck = s.straight > 0.6 && s.speed > 14;
    s.push = input.push && !s.finished && !flying && s.speed < 10 && !s.brake ? s.push + dt : 0;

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
      const G = p.pull || PULL, sin = g => g / Math.hypot(1, g), fall = sin(course.grade(s.d)) * Math.cos(s.travel - bend), top = p.topSpeed * c.topSpeed * (s.tuck ? 1.1 : 1);
      // Vento: segura na velocidade máxima da pista; no plano pesa pouco, para a velocidade se manter
      const wind = G * (sin(p.slope) - RUB) * (s.speed / top) ** 2 * (0.12 + 0.88 * smooth(0, 0.5, fall / p.slope));
      let a = G * fall - (s.speed > 0.05 || fall > 0 ? G * RUB : 0) - wind;
      if (s.push) a += Math.max(0, Math.sin(s.push * 7.5)) * 11 * (1 - s.speed / 10); // uma bastonada a cada 0,8 s
      a -= Math.abs(Math.sin(s.travel - bend)) * s.speed * 0.1;
      if (s.brake) a -= p.ice ? 9 : 13;
      if (side > 0) a -= s.speed * 0.42 * c.powder;
      s.speed = Math.max(0, s.speed + a * dt); // na subida pode parar de vez: aí é empurrar
    }

    s.x += Math.sin(s.travel) * s.speed * dt;
    s.d += Math.cos(s.travel) * s.speed * dt;
    const limit = course.width(s.d) + 15, off = s.x - course.center(s.d);
    if (Math.abs(off) > limit) { s.x = course.center(s.d) + Math.sign(off) * limit; s.heading *= 1 - 3 * dt; }
    // Encostou de leve (ou acabou de se levantar): escorrega em volta. De frente e com velocidade, é tombo
    let smash = null; const steep = s.safe ? 1e9 : 3.2;
    solid(course, s, c.radius, (o, nx, nd) => {
      const into = -(Math.sin(s.travel) * nx + Math.cos(s.travel) * nd) * s.speed; if (into > steep && !s.finished) { smash = { o, nx, nd }; return; }
      if (into <= 0) return; const q = Math.sin(s.travel) * nd - Math.cos(s.travel) * nx, edge = Math.abs(s.x - course.center(s.d)) > limit - 4 && Math.abs(nd) > 0.15, way = edge ? -Math.sign((s.x - course.center(s.d)) * nd) : s.touch > 0 ? s.way : Math.abs(q) > 0.02 ? Math.sign(q) : nx * nd < 0 ? 1 : -1, along = Math.atan2(nd * way, -nx * way);
      s.way = way; s.touch = 1.2; // continua contornando para o mesmo lado, mesmo com várias árvores juntas
      if (into > 2) events.push({ type: 'hit', kind: o.kind, speed: into, x: o.x, d: o.d, size: o.size });
      s.speed = Math.max(Math.abs(q) * s.speed, Math.min(s.speed, 1.6)); s.travel = s.heading = clamp(along, -1.5, 1.5);
    });

    // Salto: "air" é a altura em relação à neve
    const lift = rampLift(course, s.x, s.d);
    if (!flying && lift > 0 && lift >= s.air - 0.25) { s.onRamp = true; s.air = lift; s.vy = 0; }
    else if (s.onRamp) { s.onRamp = false; s.fromRamp = true; s.vy = rampPop(s.speed); s.airTime = 0; events.push({ type: 'takeoff', ramp: true }); }
    if (input.jump && !flying && !s.finished) {
      s.vy = c.jump + (s.onRamp ? rampPop(s.speed) * 0.5 : 0); s.fromRamp = s.onRamp; s.onRamp = false;
      s.air += 0.01; s.airTime = 0; events.push({ type: 'takeoff', ramp: s.fromRamp });
    }
    if (input.trick && !s.finished) {
      if (!flying && !s.onRamp) { s.vy = c.jump * 1.08; s.air += 0.01; s.airTime = 0; events.push({ type: 'takeoff', ramp: false }); } // do chão: salta já emendando a manobra
      if (s.air > 0 && !s.onRamp && !s.trick) startTrick(s, input, events);
    }
    if (s.trick && (s.trick.t += dt) >= s.trick.time) { s.combo.push(s.trick.id); s.trick = null; }
    if (!s.onRamp && (s.air > 0 || s.vy > 0)) {
      s.vy -= 13.5 * dt; s.air += s.vy * dt; s.airTime += dt;
      if (s.air <= 0) {
        s.air = 0; s.vy = 0;
        const bonus = s.fromRamp && s.airTime > 0.6 && !s.finished;
        if (bonus) s.jumps++;
        s.fromRamp = false;
        // Manobra pela metade: quase pronta ainda passa, senão é tombo
        const half = s.trick, missed = half && half.t < half.time * 0.8; if (half && !missed) s.combo.push(half.id);
        s.trick = null;
        const kinds = new Set(s.combo).size, pay = missed ? 0 : s.combo.reduce((m, id) => m + TRICKS[id].pay, 0) * (kinds > 1 ? kinds : 1), names = s.combo.map(id => TRICKS[id].name); s.combo = [];
        if (missed && !s.safe) { const speed = s.speed; throwOff(s, s.speed, s.travel, 0.45); s.crashes++; s.streak = 0; events.push({ type: 'crash', kind: 'trick', speed }); return events; }
        if (pay) s.money += pay; events.push({ type: 'land', bonus, pay, names });
      }
    }

    while (s.nextGate < course.gates.length && s.d >= course.gates[s.nextGate].d) {
      const g = course.gates[s.nextGate++], ok = Math.abs(s.x - g.x) < g.half;
      let pay = 0; if (ok) { s.passed++; s.streak++; s.speed += 0.5; pay = s.streak % 5 ? 5 : 20; s.money += pay; } else { s.missed++; s.streak = 0; }
      events.push({ type: ok ? 'gate' : 'miss', gate: g, pay, streak: s.streak });
    }
    if (!s.finished && s.d >= course.length) { s.finished = true; events.push({ type: 'finish' }); }

    if (!s.safe && !s.finished) {
      const hit = smash?.o || s.skiers.find(k => s.air < 1.5 && Math.hypot(k.x - s.x, k.d - s.d) < 0.5 + c.radius);
      if (hit) {
        const speed = s.speed, away = Math.sign(s.x - hit.x) || 1;
        if (smash && hit.h * hit.size > 0.95) { const [dir, left] = rebound(s.travel, smash.nx, smash.nd, 0.6, 0.22); throwOff(s, speed, dir, left, true); } // alto: a pancada segura
        else { throwOff(s, speed, s.travel + away * 0.12, 0.75); if (smash) s.fall.over = hit; } // baixo: tropeça e sai voando por cima
        s.onRamp = s.fromRamp = false; s.crashes++; s.trick = null; s.combo = []; s.streak = 0;
        events.push({ type: 'crash', kind: hit.kind || 'skier', speed, x: hit.x, d: hit.d, size: hit.size || 1 });
      }
    }
    return events;
  }

  const medal = (place, t) => ['ouro', 'prata', 'bronze'][place.medals.findIndex(m => t <= m)] || null;

  Object.assign(SKI, { rampLift, makeCourse, newRun, step, total, medal, clamp, smooth, random, RAMP, GATE_PENALTY, JUMP_BONUS, KMH, TRICKS, RISE, airLeft });
})();
