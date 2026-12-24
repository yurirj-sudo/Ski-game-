// Andar a pé por uma casa: controle, câmera, caminho até onde o jogador tocou, descanso e recuperação da perna.
// A casa (js/houses.js) entrega a planta: levels (pisos, paredes, móveis), stairs, rooms e spots (coisas para fazer).
(() => {
  const T = THREE, K = SKI, { V, legWrap, hang, base, mix, clean } = K.kit, { smooth, clamp } = K, { stand, sit, lie, kneel } = K.pose, { ski, board, crutches } = K.carry, TAU = Math.PI * 2, WEEKS = 6, BODY = .24, CELL = .2;
  const near = a => Math.atan2(Math.sin(a), Math.cos(a)), val = (f, c) => typeof f === 'function' ? f(c) : f;

  // ---------- caminho ----------
  // Grade de cada piso com o que barra o corpo; escadas ligam um piso ao outro
  function makeNav(house) {
    const [X0, Z0, X1, Z1] = house.box, W = Math.ceil((X1 - X0) / CELL), H = Math.ceil((Z1 - Z0) / CELL), n = W * H, R = BODY + .03;
    const grids = house.levels.map(l => { const g = new Uint8Array(n); for (const b of [...l.walls, ...l.things, ...(l.voids || [])]) { const i0 = Math.max(0, Math.ceil((b[0] - R - X0) / CELL)), i1 = Math.min(W - 1, Math.floor((b[2] + R - X0) / CELL)), j0 = Math.max(0, Math.ceil((b[1] - R - Z0) / CELL)), j1 = Math.min(H - 1, Math.floor((b[3] + R - Z0) / CELL)); for (let j = j0; j <= j1; j++) g.fill(1, j * W + i0, j * W + i1 + 1); } return g; });
    const xz = c => [X0 + (c % n % W) * CELL, Z0 + Math.floor(c % n / W) * CELL], id = (x, z, l) => l * n + clamp(Math.round((z - Z0) / CELL), 0, H - 1) * W + clamp(Math.round((x - X0) / CELL), 0, W - 1);
    const open = c => !grids[Math.floor(c / n)][c % n];
    function nearest(x, z, l, reach = 14) { const c = id(x, z, l); if (open(c)) return c; const i = c % n % W, j = Math.floor(c % n / W); let best = -1, bd = 1e9; for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) { const ii = i + a, jj = j + b, d = a * a + b * b; if (ii < 0 || jj < 0 || ii >= W || jj >= H || d >= bd) continue; const k = l * n + jj * W + ii; if (open(k)) { best = k; bd = d; } } return best; }
    const clearLine = (a, b) => { const la = Math.floor(a / n); if (la !== Math.floor(b / n)) return false; const [ax, az] = xz(a), [bx, bz] = xz(b), m = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL * 1.6); for (let k = 1; k < m; k++) if (!open(id(mix(ax, bx, k / m), mix(az, bz, k / m), la))) return false; return true; };
    return function find(from, to) {
      const a = nearest(from.x, from.z, from.l), b = nearest(to.x, to.z, to.l, 30); if (a < 0 || b < 0) return null; const [bx, bz] = xz(b), lb = Math.floor(b / n);
      const guess = c => { const [x, z] = xz(c), l = Math.floor(c / n); if (l === lb) return Math.hypot(x - bx, z - bz); return Math.min(...house.stairs.map(s => { const mx = (s.x0 + s.x1) / 2, mz = (s.z0 + s.z1) / 2; return Math.hypot(x - mx, z - mz) + Math.hypot(bx - mx, bz - mz); }), 60) * .9; };
      const cost = new Map([[a, 0]]), back = new Map(), heap = [[guess(a), a]], done = new Set();
      const up = v => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, pop = () => { const t = heap[0], v = heap.pop(); if (heap.length) { heap[0] = v; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
      while (heap.length) {
        const c = pop()[1]; if (c === b) break; if (done.has(c)) continue; done.add(c); const l = Math.floor(c / n), i = c % n % W, j = Math.floor(c % n / W), g0 = cost.get(c), [x, z] = xz(c);
        const go = (k, d) => { if (!open(k)) return; const g = g0 + d; if (g < (cost.get(k) ?? 1e9)) { cost.set(k, g); back.set(k, c); up([g + guess(k), k]); } };
        for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { if (!p && !q || i + p < 0 || j + q < 0 || i + p >= W || j + q >= H) continue; if (p && q && (!open(c + p) || !open(c + q * W))) continue; go(c + p + q * W, p && q ? .283 : .2); }
        for (const s of house.stairs) if (x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && Math.abs(along(s, x, z) - .5) < .12) { if (l === s.from) go(c + (s.to - s.from) * n, 0); if (l === s.to) go(c - (s.to - s.from) * n, 0); }
      }
      if (!cost.has(b)) return null; const raw = [b]; while (raw.at(-1) !== a) raw.push(back.get(raw.at(-1))); raw.reverse();
      const out = []; let i = 0; while (i < raw.length - 1) { let j = Math.min(raw.length - 1, i + 60); while (j > i + 1 && !clearLine(raw[i], raw[j])) j--; const [x, z] = xz(raw[j]); out.push({ x, z }); i = j; } return out;
    };
  }
  // Quanto da escada já subiu, de 0 (embaixo) a 1 (em cima)
  const along = (s, x, z) => { const t = s.axis === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0); return clamp(s.flip ? 1 - t : t, 0, 1); };

  const dotMap = (() => { let t; return () => t ||= K.kit.drawn(64, 64, c => { c.strokeStyle = '#fff'; c.lineWidth = 7; c.beginPath(); c.arc(32, 32, 22, 0, 7); c.stroke(); c.fillStyle = '#ff5a1f'; c.beginPath(); c.arc(32, 32, 12, 0, 7); c.fill(); }); })();

  // Roupa de piscina de cada idade; a pele é a mesma de quem está em casa
  K.swimwear = who => ({ ...K.outfits[who], ...K.people.casa, face: undefined, swim: who === 'crianca' ? { top: '#1f7fd0', trim: '#ffffff', shorts: '#f5c518' } : { top: '#1c2a44', trim: '#ffffff', shorts: '#12904a' } });

  // hurt: chega de gesso e muletas. hooks: { onActions, onLeg, onNight, toast, shop, leave }
  K.makeVisit = function ({ world, house, who, hurt = false, gear: hands = null, at = null }, hooks) {
    const scene = world.scene, ground = world.ground, UP = house.up, FRONT = house.front, nav = makeNav(house); scene.add(house.g);
    const lvl = house.levels.map(l => ({ solid: [...l.walls, ...l.things, ...(l.voids || [])], tall: [...l.walls, ...l.things.filter(b => b[4])] }));
    const p = V(at?.[0] ?? house.start[0], 0, at?.[1] ?? house.start[1]), leg = { hurt, week: hurt ? 0 : WEEKS }, vel = V(); let l = at?.[2] || 0, yaw = at?.[3] || 0, face = yaw, tilt = .2, hero, cast, load = null, gear = hands, rest = null, busy = null, clock = 0, looked = -9, shown = null, dist = 3, path = null, after = null, stuck = 0, swim = null, soaked = false;
    const eye = V(), aim = V(), look = V(), hold = V(), tmp = V(), night = v => hooks.onNight(v);
    const ribs = o => { scene.remove(o.root); o.root.traverse(m => { m.skeleton?.dispose(); for (const x of [m.material].flat()) x?.dispose?.(); }); };
    function dress() {
      if (hero) ribs(hero); hero = K.makeRider(who, null, world.env, soaked ? K.swimwear(who) : gear ? K.wallet.look(who, gear) : K.wallet.home?.(who) || K.people.casa, { helmet: gear && !soaked ? true : null, pack: false }); scene.add(hero.root); cast = load = null;
      if (leg.hurt) { cast = legWrap(hero, 'gesso'); hero.boots[1].g.visible = false; }
      if (gear && !soaked) { const L = K.wallet.look(who, gear), u = hero.u; load = new T.Group(); hero.body.add(load); if (gear === 'snowboard') { const b = board(house.hard, house.black, L.board || '#3b2a7a', L.boardTop || '#ff7a2f', L.print); b.scale.setScalar(u * .95); b.position.y = -.72 * u; load.add(b); } else for (const s of [-.045, .045]) { const b = ski(house.hard, house.black, L.skis || '#d8dce2', L.stripe || '#20242e', 1.6, L.print); b.scale.setScalar(u * .95); b.position.set(s * u, -.62 * u, 0); load.add(b); } }
    }
    let poles = null; function setPoles(on) { if (on && !poles) { const before = hero.body.children.length; poles = crutches(hero); poles.parts = hero.body.children.slice(before); poles.of = hero; } if (poles && poles.of !== hero) { poles = null; return on && setPoles(true); } if (poles) { poles.parts.forEach(o => { o.visible = on; }); if (on) poles(); } }
    dress(); hero.root.rotation.y = face;

    // Bolinha laranja em cada coisa que dá para usar; tocar nela leva o jogador até lá
    const marks = house.spots.map(s => { if (!s.at) return null; const m = new T.Sprite(new T.SpriteMaterial({ map: dotMap(), transparent: true, depthWrite: false })); m.position.set(s.at[0], s.at[1] + UP + house.levels[s.l || 0].y, s.at[2]); m.scale.setScalar(.13); scene.add(m); return m; });
    const goal = new T.Mesh(new T.RingGeometry(.16, .23, 28), new T.MeshBasicMaterial({ color: '#ff5a1f', transparent: true, opacity: .9, depthWrite: false })); goal.rotation.x = -Math.PI / 2; goal.visible = false; scene.add(goal);

    // ---------- posturas de descanso e pequenas cenas ----------
    const seatK = () => hero.root.scale.x, u = () => hero.u;
    const lounge = (t, seat, up, stretch) => { const S = base(hero), k = seatK(), h = seat / k; S.hip.set(0, h + .1 * u(), .04 * u()); hero.turnTo(S.q, .2); hero.turnTo(S.bend, -.12 + Math.sin(t * 1.6) * .012); hero.turnTo(S.look, -.04, Math.sin(t * .5) * .15); [-1, 1].forEach((s, i) => { const raised = stretch || (up && i); S.foot[i].set(s * .11 * u(), raised ? (seat + (stretch ? .1 : .06)) / k : Math.max(hero.sole, h + .1 * u() - hero.LEG * .72), raised ? -hero.LEG * .96 : -.44 * u()); S.knee[i].set(s * .15, .9, raised ? 0 : -1); hero.turnTo(S.sole[i], raised ? 1.2 : 0, 0); S.hand[i].set(s * .25 * u(), h + .2 * u(), -.2 * u()); S.elbow[i].set(s, -.5, .4); }); S.free = true; hero.solve(S); };
    const POSES = { deitar: t => lie(hero, t, { raise: .35, hurt: 0, broken: leg.hurt }), sofa: (t, r) => lounge(t, r.seat, leg.hurt && !r.short, r.stretch), sentar: (t, r) => { const k = seatK(); if (r.music) { const n = Math.floor(t * 3); if (n !== r.note) { r.note = n; K.sound.note?.(n); } } sit(hero, t, { seat: r.seat / k, nod: r.music ? .15 : 0, look: Math.sin(t * .3) * .25, reach: r.music ? [-1, 1].map(s => [s * (.2 + Math.sin(t * .8 + s) * .1) / k, (.84 + Math.abs(Math.sin(t * 9 + s)) * .025) / k, -.5 / k]) : null }); },
      boiar: t => { lie(hero, t, { raise: .1, broken: false }); const S = hero.S; S.free = true; [-1, 1].forEach((s, i) => { S.hand[i].set(s * (.62 + Math.sin(t * .9) * .08) * u(), .12 * u(), .22 * u()); S.foot[i].y += Math.sin(t * 2.4 + i * 3) * .05 * u(); }); hero.solve(S); },
      luneta: t => { stand(hero, t, { arms: 'telefone' }); } };
    // ---------- nadar ----------
    // e = quanto o corpo está deitado (0 em pé batendo perna, 1 nadando); under = mergulho
    const rings = Array.from({ length: 7 }, () => { const m = new T.Mesh(new T.RingGeometry(.86, 1, 30), new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData.t = 9; scene.add(m); return m; }); let ringAt = 0;
    const ripple = (x, z, k = 1) => { const m = rings[ringAt++ % rings.length]; m.position.set(x, UP + swim.y + .025, z); m.userData.t = 0; m.userData.k = k; };
    const wear = on => { if (soaked === on) return; soaked = on; const f = hero.root.rotation.y; dress(); hero.root.rotation.y = f; K.sound.push(); };
    const foot = V(), hand = V();
    function swimPose(t, q) {
      const S = base(hero), U = u(), e = q.e, c = q.stroke, arm = .5 * U; S.free = true; S.hip.set(0, mix(-.56, -.13, e) * U, mix(0, .3, e) * U); hero.turnTo(S.q, -mix(.08, 1.47, e), 0, Math.sin(c) * .22 * e); hero.turnTo(S.bend, mix(-.05, .1, e)); hero.turnTo(S.look, mix(0, .72, e) * (1 - q.under * .6), Math.sin(c) * .25 * e);
      [-1, 1].forEach((s, i) => {
        const a = c + (i ? Math.PI : 0), rec = Math.sin(a); // crawl: um braço puxa por baixo enquanto o outro volta por cima
        S.hand[i].set(s * (.42 + Math.cos(t * 2.1) * .13) * U, (-.2 + Math.sin(t * 4.2) * .05) * U, (-.3 + Math.sin(t * 2.1) * .1) * U).lerp(hand.set(s * (.2 + .1 * Math.max(0, rec)) * U, (-.06 + rec * .34) * U, (-.24 - Math.cos(a) * .56) * U), e); S.elbow[i].set(s * 1, mix(-.4, .9, e), mix(.4, .1, e));
        const k = Math.sin(t * mix(3.4, 13, e) + i * Math.PI); S.foot[i].set(s * mix(.17 + k * .05, .09, e) * U, mix(-1.27, -.16 + k * .085, e) * U, (mix(k * .16, .3, e)) * U + e * hero.LEG * .97); S.knee[i].set(s * mix(.5, .1, e), mix(.4, -1, e), mix(-1, -.12, e)); hero.turnTo(S.sole[i], mix(-.5, -2.3, e), 0);
      }); hero.solve(S);
    }
    function swimStep(dt, stick, pushed) {
      const q = swim, fast = hooks.running?.() ? 1.9 : 1.15; let wx = 0, wz = 0; q.t += dt;
      if (pushed > .1) { q.goal = null; const a = yaw - Math.atan2(stick.x, stick.y); wx = -Math.sin(a) * fast * pushed; wz = -Math.cos(a) * fast * pushed; if (clock - looked > .7) yaw -= stick.x * dt * 1.3; } else if (q.goal) { const dx = q.goal[0] - p.x, dz = q.goal[1] - p.z, d = Math.hypot(dx, dz); if (d < .15) q.goal = null; else { const v = fast * Math.min(1, .3 + d); wx = dx / d * v; wz = dz / d * v; if (clock - looked > 1.2) yaw += near(Math.atan2(-dx, -dz) - yaw) * (1 - Math.exp(-dt * 1.4)); } }
      if (wx || wz) q.float = false; const g = 1 - Math.exp(-dt * (wx || wz ? 2.6 : 1.7)); vel.x += (wx - vel.x) * g; vel.z += (wz - vel.z) * g; p.x += vel.x * dt; p.z += vel.z * dt; const m = .42, x = clamp(p.x, q.x0 + m, q.x1 - m), z = clamp(p.z, q.z0 + m, q.z1 - m); if (x !== p.x) vel.x = 0; if (z !== p.z) vel.z = 0; p.x = x; p.z = z;
      const v = Math.hypot(vel.x, vel.z); if (v > .15) face += near(Math.atan2(-vel.x, -vel.z) - face) * (1 - Math.exp(-dt * 4)); if (q.dive > 0) q.dive -= dt; q.under += ((q.dive > 0 ? 1 : 0) - q.under) * (1 - Math.exp(-dt * 3.2)); q.e += (Math.max(smooth(.2, .75, v), q.under) - q.e) * (1 - Math.exp(-dt * 3.4)); const before = q.stroke; q.stroke += dt * (1.2 + v * 3.1) * (.15 + q.e);
      if (Math.floor(before / Math.PI) !== Math.floor(q.stroke / Math.PI) && q.e > .5 && q.under < .3) { K.sound.stroke?.(); ripple(p.x - Math.sin(face) * .5, p.z - Math.cos(face) * .5, .7); } if ((q.idle = (q.idle || 0) + dt) > 1.3 && v < .3) { q.idle = 0; ripple(p.x, p.z, .9); }
      hero.root.position.set(p.x, UP + q.y + Math.sin(clock * 1.7) * .018 - q.under * .62, p.z); hero.root.rotation.set(0, face, 0); if (q.float) { hero.root.position.y -= .2 * u(); POSES.boiar(clock, q); } else swimPose(clock, q);
    }
    const splash = k => { K.sound.splash?.(k); for (let i = 0; i < 3; i++) ripple(p.x + Math.sin(i * 2) * .15, p.z + Math.cos(i * 2) * .15, .8 + i * .45); world.puff(p.x, UP + swim.y + .1, p.z, 0, 1.6 * k, 0, Math.round(26 * k), 1.7, 1, .5); };
    function leavePool() { if (!swim) return; splash(.5); const o = swim.out; swim = null; p.set(o[0], 0, o[1]); vel.set(0, 0, 0); wear(false); }
    const stop = () => { path = after = null; goal.visible = false; };
    const ctx = {
      hooks, leg, get gear() { return gear; }, get hero() { return hero; }, toast: hooks.toast, pos: p,
      swim(pool) { if (leg.hurt) return hooks.toast('O gesso não pode molhar'); stop(); swim = { ...pool, t: 0, e: 0, under: 0, dive: 0, stroke: 0, goal: null, float: false }; wear(true); p.set(pool.from[0], 0, pool.from[1]); vel.set(0, 0, 0); face = Math.atan2(p.x - (pool.x0 + pool.x1) / 2, p.z - (pool.z0 + pool.z1) / 2); yaw = face; tilt = .42; splash(1); hooks.toast('Bora nadar!'); },
      settle(r) { stop(); if (r.swim && leg.hurt) return hooks.toast('O gesso não pode molhar'); if (r.swim) { wear(true); K.sound.splash?.(.6); } rest = r; rest.t = 0; l = r.l || 0; hero.root.position.set(r.x, r.y + UP + house.levels[l].y, r.z); hero.root.rotation.y = r.turn; yaw = r.cam[0]; tilt = r.cam[2]; dist = r.cam[1]; vel.set(0, 0, 0); K.sound.push(); },
      play(time, x, z, turn, pose, done) { stop(); busy = { t: 0, time, pose, done }; vel.set(0, 0, 0); if (x !== null) { p.x = x; p.z = z; } if (turn !== null) face = turn; },
      grab(kind) { if (leg.hurt) return hooks.toast('Primeiro a perna precisa sarar'); gear = gear === kind ? null : kind; dress(); hooks.toast(gear ? (gear === 'esqui' ? 'Esquis no ombro. Agora é só sair pela porta' : 'Prancha na mão. Agora é só sair pela porta') : 'Guardado no armário'); K.sound.cash(); },
      pet(x, z, turn) { ctx.play(2.6, x, z, turn, (t, q) => kneel(hero, t, { down: Math.min(1, q * 5, (1 - q) * 5), lean: .9, reach: [[-.12, .34 + Math.sin(t * 7) * .02, -.55], [.12, .36, -.55 + Math.sin(t * 7) * .05]] })); },
      sip(x, z, turn, cup, text = 'Que delícia!') { ctx.play(3.2, x, z, turn, (t, q) => { stand(hero, t, {}); const S = hero.S, e = smooth(.05, .3, q) * (1 - smooth(.8, 1, q)); S.hand[1].lerp(hold.set(-.13 * u(), (.12 + Math.sin(q * 9) * .03) * u(), -.24 * u()), e); S.elbow[1].set(.8, -.8, 0); hero.solve(S); if (cup) cup.visible = e < .4; }, () => { if (cup) cup.visible = true; hooks.toast(text); }); },
      // Esteira: as pernas correm sem sair do lugar
      run(at, turn, y, secs, out) { ctx.play(secs, at[0], at[1], turn, (t, q) => { hero.root.position.y += y; if (hero.gait) hero.gait.z -= (t - hero.gait.t) * 2.9 * smooth(0, .12, q) * (1 - smooth(.88, 1, q)); stand(hero, t, {}); }, () => { p.x = out[0]; p.z = out[1]; hooks.toast('Bom treino!'); }); },
      climb(at, turn, out) { ctx.play(8, at[0], at[1], turn, (t, q) => { const h = smooth(.05, .55, q) * (1 - smooth(.72, .97, q)) * 1.7, S = base(hero), c = h * 5; hero.root.position.y += h; S.hip.set(0, hero.sole + hero.LEG * .85, 0); hero.turnTo(S.bend, .08); hero.turnTo(S.look, .3); [-1, 1].forEach((s, i) => { const w = Math.sin(c + i * Math.PI); S.foot[i].set(s * .17 * u(), hero.sole + (.12 + w * .12) * u(), -.12 * u()); S.knee[i].set(s, .3, -.6); hang(S, i, s, .08 * u(), (.32 - w * .14) * u(), -.24 * u()); S.elbow[i].set(s, -.6, .3); }); hero.solve(S); }, () => { p.x = out[0]; p.z = out[1]; hooks.toast('Chegou ao topo!'); }); },
      view(at, turn) { ctx.settle({ x: at[0], y: 0, z: at[1], l, out: at, turn, kind: 'luneta', cam: [turn, .01, -.02], aim: 1.5 }); },
      cueShot(x, z, turn, tip, cue, shoot) { ctx.play(1.8, x, z, turn, (t, q) => {
        stand(hero, t, { nod: .3 }); const S = hero.S, b = smooth(0, .25, q) * (1 - smooth(.85, 1, q)), pull = Math.sin(clamp((q - .3) / .3, 0, 1) * Math.PI) * .16 - smooth(.6, .66, q) * .14; S.hip.z += .12 * b * u(); hero.turnTo(S.bend, -.75 * b); S.hand[0].lerp(hold.set(.1 * u(), -.34 * u(), -.42 * u()), b); S.hand[1].lerp(hold.set(.04 * u(), -.42 * u(), (.02 + pull) * u()), b); hero.solve(S);
        cue.visible = b > .4; cue.position.set(tip[0], tip[1], tip[2] + pull); cue.rotation.set(Math.PI / 2 - .1, 0, 0); if (q > .62 && !busy.hit) { busy.hit = true; shoot(); K.sound.bump(.4); } if (q >= 1) cue.visible = false;
      }); },
    };
    const riseUp = () => { if (rest.swim) wear(false); p.set(rest.out[0], 0, rest.out[1]); face = yaw = hero.root.rotation.y; rest = null; night(0); };
    const heal = () => { leg.week = WEEKS; if (!leg.hurt) return; leg.hurt = false; dress(); K.sound.bonus(); hooks.toast('Perna nova! O gesso saiu'); hooks.onLeg(null); };

    // ---------- o que dá para fazer aqui ----------
    const usable = s => !(s.free && gear) && (!s.when || s.when(ctx)), wallIn = (x, z, q) => lvl[q].tall.length && house.levels[q].walls.some(b => x > b[0] && x < b[2] && z > b[1] && z < b[3]);
    const clear = s => { for (let i = 1; i < 8; i++) if (wallIn(mix(p.x, s.x, i / 8), mix(p.z, s.z, i / 8), l)) return false; return true; }; // não oferece o que está do outro lado da parede
    function actions() {
      if (swim) return [{ name: 'Sair da piscina', main: true, do: leavePool }, { name: 'Mergulhar', do: () => { if (swim.dive <= 0) { swim.dive = 2.6; swim.float = false; splash(.7); } } }, { name: swim.float ? 'Nadar' : 'Boiar', do: () => { swim.float = !swim.float; swim.goal = null; } }];
      if (busy) return []; const as = s => ({ name: val(s.name, ctx), main: s.main, do: () => s.do(ctx) }); if (rest) return [{ name: { boiar: 'Sair da água', luneta: 'Parar de olhar' }[rest.kind] || 'Levantar', main: !leg.hurt, do: riseUp }, ...(rest.extra || []).map(as)];
      const out = gear && !leg.hurt && p.z < -.5 && !l ? [{ name: 'Calçar e descer', main: true, do: () => hooks.leave({ gear, x: p.x, d: -p.z }) }] : [];
      return [...out, ...house.spots.map(s => ({ s, d: Math.hypot(p.x - s.x, p.z - s.z) })).filter(({ s, d }) => (s.l || 0) === l && d < s.r && usable(s) && clear(s)).sort((a, b) => a.d - b.d).slice(0, 3).map(({ s }) => as(s))];
    }
    function go(x, z, level, then = null) { if (busy) return false; if (swim) leavePool(); if (rest) riseUp(); const r = nav({ x: p.x, z: p.z, l }, { x, z, l: level }); if (!r) return false; path = r; after = then; stuck = 0; const e = r.at(-1) || { x: p.x, z: p.z }; goal.visible = true; goal.position.set(e.x, floorAt(e.x, e.z, level) + .02, e.z); return true; }

    // ---------- corpo no espaço ----------
    const stairAt = (x, z, q) => house.stairs.find(s => (q === s.from || q === s.to) && x > s.x0 - .02 && x < s.x1 + .02 && z > s.z0 - .02 && z < s.z1 + .02);
    function floorAt(x, z, q) { const s = stairAt(x, z, q); if (s) return UP + mix(house.levels[s.from].y, house.levels[s.to].y, along(s, x, z)); if (q) return UP + house.levels[q].y; return z > .1 ? UP : mix(Math.max(-.02, ground(x, -z)), UP, smooth(-1.1, .1, z)); }
    function push() {
      const s = stairAt(p.x, p.z, l); if (s) l = along(s, p.x, p.z) > .5 ? s.to : s.from;
      for (let k = 0; k < 2; k++) for (const [x0, z0, x1, z1] of lvl[l].solid) { const cx = clamp(p.x, x0, x1), cz = clamp(p.z, z0, z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d >= BODY) continue; if (d > 1e-5) { p.x = cx + dx / d * BODY; p.z = cz + dz / d * BODY; } else { const o = [[p.x - x0, -1, 0], [x1 - p.x, 1, 0], [p.z - z0, 0, -1], [z1 - p.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; p.x += o[1] * (o[0] + BODY); p.z += o[2] * (o[0] + BODY); } }
      p.x = clamp(p.x, house.box[0], house.box[2]); p.z = clamp(p.z, house.box[1], house.box[3]);
    }
    function camera(cam, dt, snap) {
      const h = K.characters[who].height, r = rest, base0 = UP + house.levels[l].y, tx = r ? r.x : p.x, tz = r ? r.z : p.z, ty = r ? r.y + base0 + r.aim : swim ? UP + swim.y + .28 - swim.under * .3 : p.y + h * (.8 + tilt * .1), want = r ? r.cam[1] : (cam.aspect < .8 ? 3.5 : 3.2) * mix(.8, 1, smooth(1, 1.75, h)); aim.set(tx, ty, tz);
      const cy = Math.cos(tilt), dx = Math.sin(yaw) * cy, dz = Math.cos(yaw) * cy; let room = want; for (let i = 2; i <= 20; i++) { const q = want * i / 20, x = tx + dx * q, z = tz + dz * q; if (lvl[l].tall.some(b => x > b[0] - .16 && x < b[2] + .16 && z > b[1] - .16 && z < b[3] + .16)) { room = Math.max(.5, want * (i - 1) / 20); break; } }
      dist = snap ? room : dist + (room - dist) * (1 - Math.exp(-dt * (room < dist ? 14 : 2.5))); const inside = tz + dz * dist > .8 && house.levels[l].top; eye.set(tx + dx * dist, ty + Math.sin(tilt) * dist + (want - dist) * .26 + (r ? 0 : h * .12), tz + dz * dist);
      if (inside) eye.y = Math.min(eye.y, Math.max(base0 + house.levels[l].top - .16, p.y + h + .1)); eye.y = Math.max(eye.y, swim ? UP + swim.y + .55 : .35); if (house.low?.(eye.x, eye.z, l)) eye.y = Math.min(eye.y, base0 + 2.05);
      if (r?.kind === 'luneta') { cam.position.set(r.x - Math.sin(r.turn) * .9, base0 + 1.45, r.z - Math.cos(r.turn) * .9); cam.rotation.set(-tilt, yaw, 0, 'YXZ'); cam.fov = 17; cam.near = .08; cam.updateProjectionMatrix(); hero.root.visible = false; return; }
      if (snap) look.copy(aim); else look.lerp(aim, 1 - Math.exp(-dt * 16)); cam.position.copy(eye); cam.up.set(0, 1, 0); cam.lookAt(look); cam.fov = cam.aspect < .8 ? 70 : 60; cam.near = .08; cam.updateProjectionMatrix(); hero.root.visible = r || dist > .75;
    }
    hooks.onLeg(leg.hurt ? leg : null);
    return {
      get hero() { return hero; }, get pos() { return p; }, get level() { return l; }, set level(v) { l = v; }, get gear() { return gear; }, get yaw() { return yaw; }, get walking() { return !!path || !!swim?.goal; }, get resting() { return rest; }, leg, house, group: house.g, heal, dress, actions, go, ctx,
      rooms: house.rooms, goRoom(r) { return go(r.x, r.z, r.l || 0); },
      turn(dx, dy) { const k = rest?.kind === 'luneta' ? .25 : 1; yaw -= dx * k; tilt = clamp(tilt + dy * k, -.15, .8); looked = clock; },
      // Toque na tela (coordenadas de -1 a 1): numa bolinha vai lá e usa; no chão, só anda
      tap(nx, ny, cam) {
        if (swim) { tmp.set(nx, ny, .5).unproject(cam).sub(cam.position).normalize(); const k = tmp.y > -.04 ? 5 : (UP + swim.y - cam.position.y) / tmp.y; swim.goal = [clamp(cam.position.x + tmp.x * k, swim.x0 + .45, swim.x1 - .45), clamp(cam.position.z + tmp.z * k, swim.z0 + .45, swim.z1 - .45)]; return true; }
        let best = null, bd = .13; house.spots.forEach((s, i) => { const m = marks[i]; if (!m?.visible) return; tmp.copy(m.position).project(cam); if (tmp.z > 1) return; const d = Math.hypot((tmp.x - nx) * cam.aspect, tmp.y - ny); if (d < bd) { bd = d; best = s; } });
        if (best) return go(best.x, best.z, best.l || 0, () => { if (usable(best)) best.do(ctx); });
        tmp.set(nx, ny, .5).unproject(cam).sub(cam.position).normalize(); const y = floorAt(p.x, p.z, l); if (tmp.y > -.04) { const far = 7; return go(p.x + tmp.x * far, p.z + tmp.z * far, l); }
        const k = (y - cam.position.y) / tmp.y; return go(cam.position.x + tmp.x * k, cam.position.z + tmp.z * k, l);
      },
      // stick: {x, y} de -1 a 1, y para a frente
      step(dt, stick, cam, snap) {
        clock += dt; const pushed = Math.min(1, Math.hypot(stick.x, stick.y)), leg0 = hero.LEG * hero.root.scale.x, top = leg.hurt ? Math.min(1, leg0 * 1.5) : leg0 * (hooks.running?.() ? 3.5 : 1.95); // andar fica sempre abaixo do ponto em que o passo vira corrida
        if (rest) {
          rest.t += dt; if (pushed > .5 && rest.t > .6) riseUp();
          else if (leg.hurt) { const before = Math.floor(leg.week); leg.week = Math.min(WEEKS, leg.week + dt / 1.9); night(.5 - .5 * Math.cos(leg.week * TAU)); if (Math.floor(leg.week) !== before) hooks.onLeg(leg); if (leg.week >= WEEKS) { night(0); const r = rest; heal(); ctx.settle(r); } }
        }
        if (swim) swimStep(dt, stick, pushed);
        else if (rest) { POSES[rest.kind](clock, rest); hero.root.position.set(rest.x, rest.y + UP + house.levels[l].y, rest.z); hero.root.rotation.set(0, rest.turn, 0); }
        else if (busy) {
          busy.t += dt; const q = busy.t / busy.time; p.y = floorAt(p.x, p.z, l); hero.root.position.copy(p); hero.root.rotation.y += near(face - hero.root.rotation.y) * (1 - Math.exp(-dt * 10)); busy.pose(clock, Math.min(1, q)); if (q >= 1) { const f = busy.done; busy = null; f?.(); }
        } else {
          let wx = 0, wz = 0;
          if (pushed > .1) { stop(); const a = yaw - Math.atan2(stick.x, stick.y), v = top * mix(.45, 1, smooth(.1, .8, pushed)); wx = -Math.sin(a) * v; wz = -Math.cos(a) * v; if (clock - looked > .7) yaw -= stick.x * dt * (stick.y < -.5 ? .9 : 1.9); }
          else if (path) {
            while (path.length && Math.hypot(path[0].x - p.x, path[0].z - p.z) < (path.length > 1 ? .22 : .1)) path.shift();
            if (!path.length) { const f = after; stop(); f?.(); }
            else { const dx = path[0].x - p.x, dz = path[0].z - p.z, d = Math.hypot(dx, dz), left = d + (path.length > 1 ? 1 : 0), v = top * Math.min(1, .35 + left * .9); wx = dx / d * v; wz = dz / d * v; if (clock - looked > 1.2) yaw += near(Math.atan2(-dx, -dz) - yaw) * (1 - Math.exp(-dt * 1.8)); }
          }
          const e = 1 - Math.exp(-dt * (wx || wz ? 5 : 9)), ox = p.x, oz = p.z; vel.x += (wx - vel.x) * e; vel.z += (wz - vel.z) * e; const speed = Math.hypot(vel.x, vel.z);
          if (speed > .02) { p.x += vel.x * dt; p.z += vel.z * dt; push(); const real = Math.hypot(p.x - ox, p.z - oz) / dt; if (real > .25) face += near(Math.atan2(-vel.x, -vel.z) - face) * (1 - Math.exp(-dt * (leg.hurt ? 5 : speed > 2.2 ? 10 : 7))); if (path && real < speed * .25 && (stuck += dt) > .8) stop(); }
          p.y += (floorAt(p.x, p.z, l) - p.y) * (snap ? 1 : 1 - Math.exp(-dt * 16)); hero.root.position.copy(p); hero.root.rotation.set(0, face, 0);
          stand(hero, clock, leg.hurt ? { arms: 'muletas', cast: true, nod: .05 } : {});
          if (load) { const S = hero.S; if (gear === 'snowboard') { hang(S, 1, 1, .07 * u(), -.46 * u(), -.02 * u()); S.elbow[1].set(1, 0, .6); load.position.set(.31 * u(), .98 * u(), 0); load.rotation.set(0, Math.PI / 2, 1.5, 'YXZ'); } else { hang(S, 1, 1, 0, -.06 * u(), -.3 * u()); S.elbow[1].set(.7, -1, .1); load.position.set(.15 * u(), 1.53 * u(), .02 * u()); load.rotation.set(1.86, 0, 0); } hero.solve(S); }
        }
        for (const m of rings) { m.userData.t += dt; const a = m.userData.t / 1.5; m.visible = a < 1; if (a < 1) { m.scale.setScalar((.18 + a * .95) * m.userData.k); m.material.opacity = .5 * (1 - a); } }
        cast?.(); setPoles(leg.hurt && !rest && !busy); house.update(clock, dt, rest ? { x: rest.x, z: rest.z } : p, l); camera(cam, dt, snap); goal.scale.setScalar(1 + Math.sin(clock * 6) * .12);
        marks.forEach((m, i) => { if (!m) return; const s = house.spots[i], d = Math.hypot(p.x - s.x, p.z - s.z); m.visible = !rest && !busy && !swim && (s.l || 0) === l && d < 6.5 && usable(s) && clear(s); m.material.opacity = 1 - smooth(4.5, 6.5, d); m.scale.setScalar(m.position.distanceTo(cam.position) * (.052 + Math.sin(clock * 3 + i) * .004) * (cam.aspect < .8 ? 1.15 : 1)); });
        const list = actions(), key = list.map(a => a.name).join('|'); if (key !== shown) { shown = key; hooks.onActions(list); }
      },
      // Esconde o corpo e as bolinhas enquanto a mesa de sinuca toma a tela
      refresh() { shown = null; }, moveMark(s, at) { s.at = [at[0], at[1] - UP, at[2]]; const m = marks[house.spots.indexOf(s)]; m?.position.set(...at); },
      hide(body) { hero.root.visible = !body; for (const m of marks) if (m) m.visible = false; goal.visible = false; },
      get swimming() { return swim; }, sleep() { for (const m of rings) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } ribs(hero); for (const m of marks) if (m) { scene.remove(m); m.material.dispose(); } scene.remove(goal); house.dark(); night(0); },
    };
  };
})();
