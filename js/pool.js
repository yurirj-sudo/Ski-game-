// Sinuca. sim: física pura das bolas (roda no Node, tests/). play: a partida na mesa da casa.
(() => {
  const K = SKI, R = .036, PW = 1.1, PD = .55, ROLL = .42, MOUTH = .1, HOLES = [-1, 0, 1].flatMap(x => [-1, 1].map(z => ({ x: x * (x ? 1.125 : 0), z: z * (x ? .575 : .595), r: x ? .082 : .07 })));
  // ---------- física ----------
  function rack(rnd = Math.random) {
    const b = [{ x: -.6, z: 0 }], d = R * 2.02; let i = 0; for (let row = 0; b.length < 9; row++) for (let k = 0; k <= row && b.length < 9; k++, i++) b.push({ x: .45 + row * d * .87 + (rnd() - .5) * .001, z: (k - row / 2) * d + (rnd() - .5) * .001 });
    return b.map((p, n) => ({ n, x: p.x, z: p.z, vx: 0, vz: 0, in: false }));
  }
  const moving = balls => balls.some(b => !b.in && (b.vx || b.vz));
  // Um passo curto (até 1/240 s). Devolve o que aconteceu: { hit, rail, pot: [números] }
  function tick(balls, dt) {
    const ev = { hit: 0, rail: 0, pot: [], first: null };
    for (const b of balls) {
      if (b.in || !(b.vx || b.vz)) continue; const v = Math.hypot(b.vx, b.vz), n = Math.max(0, v - (ROLL + v * .12) * dt); if (n < .012) b.vx = b.vz = 0; else { b.vx *= n / v; b.vz *= n / v; } b.x += b.vx * dt; b.z += b.vz * dt;
      const hole = HOLES.find(h => Math.hypot(b.x - h.x, b.z - h.z) < h.r); if (hole) { b.in = true; b.vx = b.vz = 0; b.hole = hole; ev.pot.push(b.n); continue; }
      const gap = HOLES.some(h => Math.abs(b.x - h.x) < MOUTH * .72 && Math.abs(b.z - h.z) < MOUTH); // na boca da caçapa não há tabela
      if (!gap) { if (Math.abs(b.x) > PW && b.x * b.vx > 0) { ev.rail = Math.max(ev.rail, Math.abs(b.vx)); b.x = Math.sign(b.x) * PW; b.vx *= -.78; b.vz *= .94; } if (Math.abs(b.z) > PD && b.z * b.vz > 0) { ev.rail = Math.max(ev.rail, Math.abs(b.vz)); b.z = Math.sign(b.z) * PD; b.vz *= -.78; b.vx *= .94; } }
      else { b.x = K.clamp(b.x, -PW - .06, PW + .06); b.z = K.clamp(b.z, -PD - .06, PD + .06); }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
      const a = balls[i], b = balls[j]; if (a.in || b.in) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= R * 2 || !d) continue;
      const nx = dx / d, nz = dz / d, over = (R * 2 - d) / 2 + 1e-5; a.x -= nx * over; a.z -= nz * over; b.x += nx * over; b.z += nz * over; const rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (rel <= 0) continue;
      const p = rel * .97; a.vx -= p * nx; a.vz -= p * nz; b.vx += p * nx; b.vz += p * nz; ev.hit = Math.max(ev.hit, rel); if (!i && ev.first === null) ev.first = b.n;
    }
    return ev;
  }
  const blocked = (balls, ax, az, bx, bz, skip) => balls.some(o => { if (o.in || skip.includes(o.n)) return false; const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = ((o.x - ax) * dx + (o.z - az) * dz) / l; if (t < 0 || t > l) return false; return Math.abs((o.x - ax) * dz - (o.z - az) * dx) / l < R * 2; });
  // Melhor tacada direta: bola que está livre, com o corte mais aberto. Sem nenhuma, bate na mais próxima
  function best(balls) {
    const w = balls[0], list = []; let near = null;
    for (const b of balls) {
      if (!b.n || b.in) continue; const d = Math.hypot(b.x - w.x, b.z - w.z); if (!near || d < near.d) near = { d, a: Math.atan2(b.z - w.z, b.x - w.x), v: 2.2, q: 0 };
      for (const h of HOLES) { const hx = h.x - b.x, hz = h.z - b.z, l = Math.hypot(hx, hz), gx = b.x - hx / l * R * 2, gz = b.z - hz / l * R * 2, cx = gx - w.x, cz = gz - w.z, c = Math.hypot(cx, cz) || 1, cut = (cx * hx + cz * hz) / (c * l); if (cut < .3 || blocked(balls, w.x, w.z, gx, gz, [0, b.n]) || blocked(balls, b.x, b.z, h.x, h.z, [0, b.n])) continue; list.push({ a: Math.atan2(cz, cx), v: Math.min(3.4, 1.1 + (l / cut + c * .6) * .75), q: cut / (.4 + l + c * .35) }); }
    }
    return list.sort((a, b) => b.q - a.q)[0] || near;
  }
  const sim = { rack, tick, moving, best, R, PW, PD, HOLES };
  K.pool = { sim, rack(table) { table.set = rack(() => .5); table.set.forEach((b, i) => table.balls[i].position.set(b.x, table.y, b.z)); } };
  if (typeof document === 'undefined') return;

  // ---------- partida ----------
  const T = THREE, $ = id => document.getElementById(id);
  K.pool.play = function ({ table, world, who, done }) {
    let balls = rack(), aim = 0, power = 0, mode = 'escolha', rival = null, turn = 'eu', score = { eu: 0, leo: 0 }, shots = 0, first = null, potted = [], think = 0, pull = 0, slow = 0, clock = 0; const G = table.G, box = $('pool'), strip = $('power'), knob = strip.firstElementChild, cam = { p: new T.Vector3(), l: new T.Vector3(), on: false };
    const line = (c, w) => { const o = new T.Mesh(new T.PlaneGeometry(1, w), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .8, depthWrite: false })); o.rotation.x = -Math.PI / 2; o.renderOrder = 3; const q = new T.Group(); q.add(o); q.o = o; G.add(q); return q; }, path = line('#ffffff', .008), after = line('#ffd23c', .009), ghost = new T.Mesh(new T.RingGeometry(R * .82, R, 26), new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .85, depthWrite: false })); ghost.rotation.x = -Math.PI / 2; G.add(ghost);
    const span = (q, x0, z0, x1, z1) => { const l = Math.hypot(x1 - x0, z1 - z0); q.position.set((x0 + x1) / 2, table.y - R + .006, (z0 + z1) / 2); q.rotation.y = -Math.atan2(z1 - z0, x1 - x0); q.o.scale.x = Math.max(.001, l); };
    const say = (a, b = '') => { $('poolText').innerHTML = `<b>${a}</b>${b}`; }, left = () => balls.filter(b => b.n && !b.in).length;
    const status = () => { if (rival) say(turn === 'eu' ? 'Sua vez' : 'Vez do Léo', `Você ${score.eu} x ${score.leo} Léo`); else say(`Faltam ${left()}`, `${shots} ${shots === 1 ? 'tacada' : 'tacadas'}`); };
    function show() { balls.forEach((b, i) => { const o = table.balls[i]; o.visible = !b.in; const dx = b.x - o.position.x, dz = b.z - o.position.z, d = Math.hypot(dx, dz); if (d > 1e-5 && d < .3) { ax.set(dz / d, 0, -dx / d); q1.setFromAxisAngle(ax, d / R); o.quaternion.premultiply(q1); } o.position.set(b.x, table.y, b.z); }); } const ax = new T.Vector3(), q1 = new T.Quaternion(), v = new T.Vector3();
    function choose() { mode = 'escolha'; $('poolMenu').hidden = false; strip.hidden = true; $('poolHint').hidden = true; say('Sinuca'); }
    function begin(vs) { balls = rack(); turn = 'eu'; score = { eu: 0, leo: 0 }; shots = 0; aim = 0; $('poolMenu').hidden = true; $('poolHint').hidden = false; if (vs && !rival) { const f = K.friends.leo, r = rival = K.makeRider(f.who, null, world.env, f.casa, { helmet: null, pack: false }); K.resident(world, 'leo', false); G.add(r.root); r.root.position.set(-.2, 0, 1.35); r.root.rotation.y = 0; } if (!vs && rival) { G.remove(rival.root); rival = null; } ready(); show(); }
    function ready() { mode = turn === 'eu' ? 'mira' : 'leo'; think = 1.4; power = 0; first = null; potted = []; strip.hidden = turn !== 'eu'; knob.style.transform = ''; const w = balls[0]; if (turn === 'eu' && shots) { const b = best(balls); if (b) { aim = b.a + (Math.random() - .5) * .25; } } if (w.in) { w.in = false; w.x = -.6; w.z = 0; while (balls.some(b => b.n && !b.in && Math.hypot(b.x - w.x, b.z - w.z) < R * 2.1)) w.z += R; } status(); }
    function shoot(a, speed) { const w = balls[0]; w.vx = Math.cos(a) * speed; w.vz = Math.sin(a) * speed; mode = 'rola'; slow = 0; strip.hidden = true; $('poolHint').hidden = true; if (turn === 'eu') shots++; K.sound.clack?.(speed / 4); }
    function settle() {
      const foul = potted.includes(0), good = potted.filter(n => n).length; if (rival) { score[turn] += good; if (foul) K.sound.miss(); const win = ['eu', 'leo'].find(k => score[k] >= 5) || (left() ? null : score.eu >= score.leo ? 'eu' : 'leo'); if (win) return over(win === 'eu'); if (foul || !good) turn = turn === 'eu' ? 'leo' : 'eu'; } else if (!left()) return over(true);
      ready(); if (foul) say('Branca na caçapa', rival ? 'Passou a vez' : 'Ela volta para a mesa');
    }
    function over(won) {
      mode = 'fim'; strip.hidden = true; const old = K.store.get('sinuca', 0); let text; if (rival) { text = won ? 'Você ganhou do Léo!' : 'O Léo ganhou desta vez'; if (won) K.wallet.earn(40); } else { text = `Limpou a mesa em ${shots} tacadas`; if (!old || shots < old) K.store.set('sinuca', shots); K.wallet.earn(20); }
      K.sound[won ? 'bonus' : 'miss'](); say(text, won ? `Prêmio de ${K.cash(rival ? 40 : 20)}` : ''); $('poolMenu').hidden = false;
    }
    const range = 4.6; let grip = null, hold = null;
    const down = e => { if (mode !== 'mira') return; e.preventDefault(); if (e.target.closest('#power')) { grip = { id: e.pointerId, y: e.clientY }; } else hold = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { box.setPointerCapture(e.pointerId); } catch {} };
    const move = e => { if (grip?.id === e.pointerId) { const h = strip.clientHeight - knob.clientHeight; power = K.clamp((e.clientY - grip.y) / h, 0, 1); knob.style.transform = `translateY(${power * h}px)`; } else if (hold?.id === e.pointerId) { const fine = e.shiftKey ? .15 : 1; aim += (e.clientX - hold.x) * .0034 * fine; hold.x = e.clientX; $('poolHint').hidden = true; } };
    const up = e => { if (grip?.id === e.pointerId) { grip = null; knob.style.transform = ''; if (power > .04 && mode === 'mira') shoot(aim, .25 + power ** 1.4 * range); power = 0; } if (hold?.id === e.pointerId) hold = null; };
    const key = e => { if (mode !== 'mira') return; if (e.code === 'ArrowLeft') aim -= .02; if (e.code === 'ArrowRight') aim += .02; if (e.code === 'Space' && !e.repeat) shoot(aim, 2.6); };
    const wires = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; for (const [n, f] of wires) box.addEventListener(n, f); addEventListener('keydown', key);
    $('poolSolo').onclick = () => begin(false); $('poolLeo').onclick = () => begin(true); $('poolExit').onclick = () => done(); box.hidden = false; $('poolLeo').hidden = !!table.noRival; choose(); show(); table.cue.visible = false;
    return {
      get state() { return { mode, turn, shots, score, left: left(), balls }; }, begin, shoot: (a, s) => shoot(a, s),
      step(dt, camera) {
        clock += dt; const w = balls[0];
        if (mode === 'rola') {
          let t = Math.min(dt, .05); while (t > 1e-6) { const h = Math.min(t, 1 / 480); t -= h; const e = tick(balls, h); if (e.hit > .04) K.sound.clack?.(e.hit / 3); if (e.rail > .1) K.sound.bump(e.rail * .15); if (e.pot.length) { potted.push(...e.pot); K.sound.bump(.8); if (e.pot.some(n => n)) { K.sound.gate(); } } if (first === null) first = e.first; }
          show(); if (!moving(balls) && (slow += dt) > .35) settle();
        }
        if (mode === 'leo') { think -= dt; const b = best(balls); if (b) aim += Math.atan2(Math.sin(b.a - aim), Math.cos(b.a - aim)) * (1 - Math.exp(-dt * 4)); pull = K.smooth(.6, .1, think) * .6; if (think <= 0 && b) shoot(b.a + (Math.random() - .5) * .045, b.v * (.9 + Math.random() * .25)); }
        if (rival) { const m = mode === 'leo' || (mode === 'rola' && turn === 'leo'); K.pose.stand(rival, clock, { arms: mode === 'fim' && score.leo > score.eu ? 'festa' : m ? 'frente' : 'cintura', nod: .15 }); }
        const on = mode === 'mira' || mode === 'leo', c = Math.cos(aim), s = Math.sin(aim); path.visible = ghost.visible = on; after.visible = false; table.cue.visible = on;
        if (on) {
          // Linha até a primeira bola ou tabela, e para onde a bola vai
          let l = 9, hit = null; if (c) l = Math.min(l, (Math.sign(c) * PW - w.x) / c); if (s) l = Math.min(l, (Math.sign(s) * PD - w.z) / s); for (const b of balls) { if (!b.n || b.in) continue; const dx = b.x - w.x, dz = b.z - w.z, t = dx * c + dz * s, off = Math.abs(dx * s - dz * c); if (t > 0 && off < R * 2) { const k = t - Math.sqrt(4 * R * R - off * off); if (k < l) { l = k; hit = b; } } }
          const x = w.x + c * l, z = w.z + s * l; span(path, w.x + c * R, w.z + s * R, x, z); ghost.position.set(x, table.y - R + .007, z); if (hit) { const nx = (hit.x - x) / (2 * R), nz = (hit.z - z) / (2 * R), k = .06 + .26 * (nx * c + nz * s); after.visible = mode === 'mira'; span(after, hit.x + nx * R, hit.z + nz * R, hit.x + nx * (R + k), hit.z + nz * (R + k)); }
          const p = mode === 'leo' ? pull : power, back = .74 + p * .28; table.cue.position.set(w.x - c * back, table.y + .055, w.z - s * back); table.cue.rotation.set(0, 0, 0); v.set(c, -.075, s).normalize(); table.cue.quaternion.setFromUnitVectors(ax.set(0, 1, 0), v);
        }
        // Câmera: atrás da branca na mira; mais alta e no centro enquanto as bolas correm
        const tall = camera.aspect < .8, roll = mode === 'rola' || mode === 'fim' || mode === 'escolha'; const tx = roll ? 0 : w.x + c * (tall ? .42 : .3), tz = roll ? 0 : w.z + s * (tall ? .42 : .3); cam.a ??= aim; if (!roll) cam.a += Math.atan2(Math.sin(aim - cam.a), Math.cos(aim - cam.a)) * (1 - Math.exp(-dt * 9)); const far = roll ? (tall ? 1.6 : 1.5) : (tall ? 1.02 : 1.0), h = roll ? 1.18 : .74;
        v.set(tx - Math.cos(cam.a) * far, table.y + h, tz - Math.sin(cam.a) * far); if (!cam.on) cam.p.copy(v); cam.p.lerp(v, 1 - Math.exp(-dt * (roll ? 2 : 6))); v.set(tx, table.y - .05, tz); if (!cam.on) cam.l.copy(v); cam.l.lerp(v, 1 - Math.exp(-dt * (roll ? 2.5 : 8))); cam.on = true;
        if (rival) rival.root.visible = Math.hypot(cam.p.x + .2, cam.p.z - 1.35) > 1.15; // não tapa a câmera
        G.updateMatrixWorld(); camera.position.copy(cam.p); G.localToWorld(camera.position); v.copy(cam.l); G.localToWorld(v); camera.up.set(0, 1, 0); camera.lookAt(v); camera.fov = tall ? 74 : 56; camera.near = .05; camera.updateProjectionMatrix();
      },
      end() { box.hidden = true; for (const [n, f] of wires) box.removeEventListener(n, f); removeEventListener('keydown', key); for (const o of [path, after, ghost]) { G.remove(o); (o.o || o).geometry.dispose(); (o.o || o).material.dispose(); } if (rival) G.remove(rival.root); K.resident(world, 'leo', true); table.cue.visible = false; K.pool.rack(table); table.balls.forEach(b => { b.visible = true; }); },
    };
  };
})();
