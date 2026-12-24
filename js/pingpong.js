// Ping-pong. sim: a bola e as regras do ponto (roda no Node, tests/). play: a partida na mesa da casa.
// Medidas em metros, no espaço da mesa: x ao longo (o jogador fica em -x), y acima do tampo, z para a direita do jogador.
(() => {
  const K = SKI, { clamp } = K, G = 9.8, R = .02, L = 1.37, W = .7625, NET = .155, BOUNCE = .89, GRIP = .97, FLOOR = -.76, PLANE = 1.5, mix = (a, b, t) => a + (b - a) * t;
  // ---------- física ----------
  // Um passo curto. Devolve 'mesa', 'rede', 'chao' ou null
  function fly(b, dt) {
    const x = b.x, y = b.y; b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt - G * dt * dt / 2; b.vy -= G * dt;
    if (x * b.x <= 0 && x !== b.x && b.y < NET && b.y > -.02 && Math.abs(b.z) < W + .1) { b.x = x; b.vx *= -.12; b.vz *= .3; return 'rede'; }
    if (b.y < R && y >= R - .001 && b.vy < 0 && Math.abs(b.x) < L && Math.abs(b.z) < W) { b.y = R; b.vy *= -BOUNCE; b.vx *= GRIP; b.vz *= GRIP; return 'mesa'; }
    if (b.y < FLOOR + R && b.vy < 0) { b.y = FLOOR + R; b.vy *= -.6; b.vx *= .7; b.vz *= .7; return 'chao'; }
    return null;
  }
  // Batida que cai em (tx, tz) depois de T segundos; sobe o arco quando ele não passaria da rede
  function hit(b, tx, tz, T) {
    for (let k = 0; k < 40; k++, T += .02) { b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; b.vy = (R - b.y) / T + G * T / 2; const t = -b.x / b.vx; if (b.y + b.vy * t - G * t * t / 2 > NET + .05) break; }
    return T;
  }
  // Saque: quica do lado de quem saca e depois do outro
  function serve(b, tz, far = .75) {
    const s = Math.sign(b.x); let best = null;
    for (let T = .12; T < .5; T += .02) for (const x1 of [.55, .75, .95]) {
      const vx = -(Math.abs(b.x) - x1) / T, vy = (R - b.y) / T + G * T / 2, up = -(vy - G * T) * BOUNCE; if (up <= 0) continue; const v2 = vx * GRIP, tn = -x1 / v2, t2 = 2 * up / G, x2 = x1 + v2 * t2, h = R + up * tn - G * tn * tn / 2; if (h < NET + .04 || x2 > -.2 || x2 < -1.25) continue;
      const cost = Math.abs(x2 + far) + h * .5; if (!best || cost < best.cost) best = { cost, vx: vx * s, vy, T: T + t2 };
    }
    b.vx = best.vx; b.vy = best.vy; b.vz = (tz - b.z) / best.T;
  }
  // Onde a bola cruza o plano de quem recebe
  function predict(b, plane) { const q = { ...b }, s = Math.sign(plane); for (let t = 0; t < 2.5; t += 1 / 240) { fly(q, 1 / 240); if (q.x * s > Math.abs(plane)) return { t, y: q.y, z: q.z }; if (q.y < -.5) return null; } return null; }

  // ---------- partida ----------
  // mode: 'jogo' (até 7 pontos) ou 'troca' (quantas bolas seguidas). foe: { speed, slip }
  const FOES = { leo: { speed: 2.4, slip: .08, pace: .56, wit: .6 }, bia: { speed: 2, slip: .13, pace: .64, wit: .3 }, treino: { speed: 5, slip: 0, pace: .74, wit: 0 } }, REACH = .24;
  function makeMatch({ mode = 'jogo', foe = 'leo', rnd = Math.random } = {}) {
    const F = FOES[foe], M = { mode, ball: { x: -PLANE, y: .28, z: 0, vx: 0, vy: 0, vz: 0 }, me: { z: 0, y: .25, vz: 0, swing: 0 }, foe: { z: 0, y: .25, swing: 0 }, score: { eu: 0, foe: 0 }, rally: 0, server: 'eu', phase: 'saque', wait: 0, winner: null, last: null }; let turn = 'foe', bounces = 0, own = false, plan = null, netted = false;
    const other = who => who === 'eu' ? 'foe' : 'eu', side = who => who === 'eu' ? -1 : 1, b = M.ball;
    function ready() { M.phase = 'saque'; M.wait = 0; M.rally = 0; plan = null; Object.assign(b, { x: side(M.server) * PLANE, y: .3, vx: 0, vy: 0, vz: 0 }); }
    function toss(tz) { serve(b, clamp(tz, -.5, .5)); turn = other(M.server); bounces = 0; own = false; netted = false; M.phase = 'jogo'; M[M.server === 'eu' ? 'me' : 'foe'].swing = 1; if (turn === 'foe') think(0); }
    function think(power) { const p = predict(b, PLANE); plan = p && { z: p.z, y: p.y, err: rnd() < F.slip * (1 + power * 2.2 + M.rally * .05 + Math.abs(p.z - M.foe.z) * 1.3) ? (rnd() < .5 ? -1 : 1) * .36 : (rnd() - .5) * .12 }; }
    function point(who, why, ev) {
      M.phase = 'ponto'; M.wait = 0; M.last = { who, why }; ev.push({ type: 'ponto', who, why }); if (mode === 'troca') { M.winner = 'fim'; return; }
      M.score[who]++; if (M.score[who] >= 7) M.winner = who; else if ((M.score.eu + M.score.foe) % 2 === 0) M.server = other(M.server);
    }
    // inp: { z: raquete, power 0 a 1, serve }
    M.step = (dt, inp) => {
      const ev = [], me = M.me, foe = M.foe, z0 = me.z; me.z = clamp(inp.z, -1.05, 1.05); me.vz = mix(me.vz, (me.z - z0) / Math.max(dt, .001), Math.min(1, dt * 22)); me.swing = Math.max(0, me.swing - dt * 4); foe.swing = Math.max(0, foe.swing - dt * 4); M.wait += dt;
      if (M.phase === 'fim') return ev;
      if (M.phase === 'saque') {
        if (M.server === 'eu') { b.z = me.z; b.y = .3 + Math.sin(M.wait * 3) * .012; me.y = mix(me.y, .22, dt * 8); foe.z += clamp(-foe.z, -dt, dt); if (inp.serve) { toss(me.vz * .25 - me.z * .3); ev.push({ type: 'raquete', v: .5 }); } }
        else { b.z = foe.z; b.y = .3; foe.z += clamp(-.15 - foe.z, -dt, dt); if (M.wait > 1.3) { toss((rnd() - .5) * .8); ev.push({ type: 'raquete', v: .5 }); } }
        return ev;
      }
      if (M.phase === 'jogo' && turn === 'foe' && plan) { foe.z += clamp(plan.z + plan.err - foe.z, -F.speed * dt, F.speed * dt); foe.y += (plan.y - foe.y) * Math.min(1, dt * 9); } else foe.z += clamp(-foe.z * .6, -1, 1) * dt * 1.4;
      if (turn === 'eu' && M.phase === 'jogo') { const p = predict(b, -PLANE); if (p) me.y += (p.y - me.y) * Math.min(1, dt * 10); }
      for (let left = Math.min(dt, .05); left > 1e-6;) {
        const h = Math.min(left, 1 / 240), e = fly(b, h), hitter = other(turn); left -= h; if (e) ev.push({ type: e });
        if (M.phase !== 'jogo') continue;
        if (e === 'rede') netted = true;
        if (e === 'mesa') { if (Math.sign(b.x) === side(hitter)) { if (!own && !M.rally && hitter === M.server && !netted) own = true; else point(turn, netted ? 'rede' : 'fora', ev); } else if (++bounces === 2) point(hitter, 'quicou', ev); }
        else if (e === 'chao') point(bounces ? hitter : turn, bounces ? 'passou' : netted ? 'rede' : 'fora', ev);
        if (M.phase !== 'jogo' || bounces !== 1) continue; const s = side(turn), P = turn === 'eu' ? me : foe;
        if (b.x * s < PLANE - .02 || b.x * s > PLANE + .28 || Math.abs(b.z - P.z) > (turn === 'eu' ? REACH : .21)) continue;
        const dz = b.z - P.z; P.swing = 1; M.rally++; bounces = 0; netted = false; own = true; const fast = Math.min(.14, M.rally * .008); let power;
        if (turn === 'eu') { power = clamp(inp.power || 0, 0, 1); hit(b, mix(.85, 1.12, power), clamp(me.vz * .26 + dz * 1.5 - b.z * .15, -.8, .8), mix(.6, .36, power) - fast * .5); turn = 'foe'; think(power); }
        else { power = rnd() < .16 && mode !== 'troca' ? .7 : 0; hit(b, -mix(.8, 1.1, rnd()), rnd() < F.wit ? -Math.sign(me.z || .1) * mix(.25, .62, rnd()) : (rnd() - .5) * (mode === 'troca' ? Math.min(1.2, .4 + M.rally * .03) : 1.15), mix(F.pace, F.pace * .72, power) - fast); turn = 'eu'; }
        ev.push({ type: 'raquete', v: .4 + power * .6, who: hitter === 'eu' ? 'foe' : 'eu', power });
      }
      if (M.phase === 'ponto' && M.wait > 1.25) { if (M.winner) { M.phase = 'fim'; ev.push({ type: 'fim' }); } else ready(); }
      return ev;
    };
    ready(); return M;
  }
  // Em casa de amigo, quem mora ali sai do lugar para jogar
  K.resident = (world, id, show) => { const o = world.scene.getObjectByName('morador-' + id); if (o) o.visible = show; };
  K.ping = { sim: { fly, hit, serve, predict, makeMatch, L, W, NET, PLANE } };
  if (typeof document === 'undefined') return;

  // ---------- tela ----------
  const T = THREE, $ = id => document.getElementById(id), TOP = .78;
  const add = (g, geo, mat, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
  function bat(color, face = 1) { // cabo para baixo, face na direção x
    const g = new T.Group(), rubber = c => new T.MeshStandardMaterial({ color: c, roughness: .75 }), wood = new T.MeshStandardMaterial({ color: '#c08a52', roughness: .6 });
    for (const [s, c] of [[face, color], [-face, '#16171b']]) add(g, new T.CylinderGeometry(.084, .084, .005, 36), rubber(c), s * .0055).rotation.z = Math.PI / 2; add(g, new T.CylinderGeometry(.086, .086, .007, 36), wood).rotation.z = Math.PI / 2;
    add(g, new T.BoxGeometry(.012, .05, .05), wood, 0, -.085, 0); add(g, new T.CylinderGeometry(.0135, .016, .1, 14), wood, 0, -.145, 0); return g;
  }
  K.ping.play = function ({ table, world, done }) {
    const G0 = table.G, box = $('ping'), cam = { p: new T.Vector3(), l: new T.Vector3(), on: false }, v = new T.Vector3(), q = new T.Vector3(), ball = add(G0, new T.SphereGeometry(.024, 20, 14), new T.MeshStandardMaterial({ color: '#fff4dc', roughness: .4, emissive: '#ffb347', emissiveIntensity: .35 })), mine = bat('#d3222f', -1), theirs = bat('#1f56b0', -1);
    const spot = add(G0, new T.CircleGeometry(.03, 20), new T.MeshBasicMaterial({ color: '#04122e', transparent: true, opacity: .45, depthWrite: false })); spot.rotation.x = -Math.PI / 2; spot.castShadow = false; G0.add(mine, theirs);
    let M = null, rival = null, rivalId = 'leo', mode = 'escolha', clock = 0, aim = 0, power = 0, tap = false, hold = null, dir = 0, shown = '';
    const say = (a, b = '') => { const h = `<b>${a}</b>${b}`; if (h !== shown) $('pingText').innerHTML = shown = h; }, name = () => K.friends[rivalId].short;
    function choose() { mode = 'escolha'; $('pingMenu').hidden = false; $('pingHint').hidden = true; if (!M) say('Ping-pong'); }
    function setRival(id) { if (rival && rivalId === id) return; if (rival) { G0.remove(rival.root); rival.root.traverse(o => o.skeleton?.dispose()); } K.resident(world, rivalId, true); K.resident(world, id, false); rivalId = id; const f = K.friends[id]; rival = K.makeRider(f.who, null, world.env, f.casa, { helmet: null, pack: false }); rival.root.rotation.y = Math.PI / 2; G0.add(rival.root); }
    function begin(id, kind = 'jogo') { setRival(id); M = makeMatch({ mode: kind, foe: kind === 'troca' ? 'treino' : id }); mode = 'joga'; aim = 0; power = 0; tap = false; $('pingMenu').hidden = true; hint(); }
    const hint = () => { $('pingHint').textContent = 'Toque para sacar. Deslize para mover a raquete, e rápido para cima para cortar.'; $('pingHint').hidden = false; };
    function over() {
      mode = 'fim'; $('pingMenu').hidden = false; $('pingHint').hidden = true; if (M.mode === 'troca') { const old = K.store.get('pingpong', 0), n = M.rally; if (n > old) K.store.set('pingpong', n); if (n >= 10) K.wallet.earn(20); say(`${n} ${n === 1 ? 'batida' : 'batidas'} seguidas`, n > old && n ? 'Seu novo recorde!' : `Seu recorde é ${old}`); K.sound[n > old ? 'bonus' : 'miss'](); return; }
      const won = M.winner === 'eu'; if (won) K.wallet.earn(40); K.sound[won ? 'bonus' : 'miss'](); say(won ? 'Você ganhou!' : (rivalId === 'leo' ? 'O Léo' : 'A Bia') + ' ganhou desta vez', `${M.score.eu} x ${M.score.foe}` + (won ? `. Prêmio de ${K.cash(40)}` : ''));
    }
    const WHY = { eu: { rede: 'Ela parou na rede do outro lado', fora: 'A bola do outro lado foi para fora', quicou: 'Ponto seu!', passou: 'Ponto seu!' }, foe: { rede: 'Sua bola parou na rede', fora: 'Sua bola foi para fora', quicou: 'Quicou duas vezes', passou: 'A bola passou' } };
    const down = e => { if (mode !== 'joga' || e.target.closest('button')) return; e.preventDefault(); hold = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; if (M.phase === 'saque' && M.server === 'eu' && M.wait > .25) tap = true; try { box.setPointerCapture(e.pointerId); } catch {} };
    const move = e => { if (hold?.id !== e.pointerId) return; const now = performance.now(), span = Math.max(4, now - hold.t); aim = clamp(aim + (e.clientX - hold.x) / Math.min(innerWidth, 620) * 2.5, -1.05, 1.05); const up = (hold.y - e.clientY) / span; if (up > .35) power = Math.max(power, clamp((up - .35) / .9, .3, 1)); Object.assign(hold, { x: e.clientX, y: e.clientY, t: now }); };
    const up = e => { if (hold?.id === e.pointerId) hold = null; };
    const key = e => { if (mode !== 'joga') return; const on = e.type === 'keydown'; if (e.code === 'ArrowLeft') dir = on ? -1 : Math.max(0, dir); if (e.code === 'ArrowRight') dir = on ? 1 : Math.min(0, dir); if (on && !e.repeat && (e.code === 'Space' || e.code === 'ArrowUp')) { e.preventDefault(); if (M.phase === 'saque') tap = true; else power = 1; } };
    const wires = [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up]]; for (const [n, f] of wires) box.addEventListener(n, f); addEventListener('keydown', key); addEventListener('keyup', key);
    $('pingLeo').onclick = () => begin('leo'); $('pingBia').onclick = () => begin('bia'); $('pingSolo').onclick = () => begin(rivalId, 'troca'); $('pingExit').onclick = () => done(); box.hidden = false; setRival('leo'); choose();
    function poseRival(dt) {
      const f = M ? M.foe : { z: 0, y: .25, swing: 0 }, r = rival.root; r.position.x = 2.02; r.position.z += (f.z * .8 - .16 - r.position.z) * (1 - Math.exp(-dt * 8)); r.position.y = 0;
      K.pose.stand(rival, clock, { arms: mode === 'fim' && M.winner === 'foe' ? 'festa' : 'frente', nod: .1 }); if (mode === 'fim' && M.winner === 'foe') { theirs.visible = false; return; } theirs.visible = true;
      // A mão direita leva a raquete até a bola
      const S = rival.S, u = rival.u, sw = Math.sin(f.swing * Math.PI) * .22; r.updateMatrixWorld(true); q.set(1.6 - sw, TOP + clamp(f.y, .05, .55) - .13, f.z); G0.localToWorld(q); rival.body.worldToLocal(q); const sh = rival.bone.armR.position; S.hand[1].copy(q.sub(sh)); const far = S.hand[1].length(), max = .5 * u; if (far > max) S.hand[1].multiplyScalar(max / far); S.elbow[1].set(.8, -.7, .5); rival.solve(S); r.updateMatrixWorld(true);
      rival.bone.handR.getWorldPosition(v); G0.worldToLocal(v); theirs.position.copy(v).add(q.set(-.03, .13, 0)); theirs.rotation.set(0, 0, .12 + sw * 1.5);
    }
    return {
      get state() { return { mode, phase: M?.phase, score: M?.score, rally: M?.rally, server: M?.server, ball: M?.ball, me: M?.me, foe: M?.foe, last: M?.last }; }, begin, set(z) { aim = z; }, serve() { tap = true; }, smash() { power = 1; },
      step(dt, camera) {
        clock += dt; aim = clamp(aim + dir * dt * 2.2, -1.05, 1.05); power = Math.max(0, power - dt * 2.4);
        if (M && mode === 'joga') {
          for (const e of M.step(dt, { z: aim, power, serve: tap })) {
            if (e.type === 'raquete') { K.sound.tock(1, e.v); if (e.who === 'eu') { navigator.vibrate?.(8); if (e.power > .5) K.sound.whoosh?.(); power = 0; } if (M.rally > 1) $('pingHint').hidden = true; }
            else if (e.type === 'mesa') K.sound.tock(0, .5); else if (e.type === 'rede') K.sound.bump(.15); else if (e.type === 'chao') K.sound.tock(0, .15); else if (e.type === 'ponto' && M.mode === 'jogo') K.sound[e.who === 'eu' ? 'gate' : 'miss'](); else if (e.type === 'fim') over();
          } tap = false;
          if (mode === 'joga') { if (M.mode === 'troca') say(`${M.rally} ${M.rally === 1 ? 'batida' : 'batidas'}`, M.phase === 'saque' ? 'Toque para sacar' : `Recorde ${K.store.get('pingpong', 0)}`); else say(`Você ${M.score.eu} x ${M.score.foe} ${name()}`, M.phase === 'ponto' ? WHY[M.last.who][M.last.why] : M.phase === 'saque' ? (M.server === 'eu' ? 'Seu saque: toque na tela' : 'Saque ' + (rivalId === 'leo' ? 'do Léo' : 'da Bia')) : 'Quem fizer 7 ganha'); }
        }
        const b = M ? M.ball : { x: 0, y: -9, z: 0 }, m = M ? M.me : { z: 0, y: .2, swing: 0, vz: 0 }; ball.visible = !!M; ball.position.set(b.x, TOP + b.y, b.z); spot.visible = !!M && Math.abs(b.x) < L && Math.abs(b.z) < W && b.y > 0; spot.position.set(b.x, TOP + .006, b.z); spot.scale.setScalar(1 + b.y * 1.2);
        mine.visible = mode === 'joga'; const sw = Math.sin(m.swing * Math.PI); mine.position.set(-PLANE - .06 + sw * .2, TOP + clamp(m.y, .06, .5) + sw * .05, m.z + .012); mine.rotation.set(clamp(m.vz * .12, -.5, .5) + .25, sw * .35, -.18 - sw * .35);
        poseRival(dt);
        const tall = camera.aspect < .8, menu = mode !== 'joga'; v.set(tall ? -3.25 : -2.8, TOP + (tall ? 1.18 : .82), m.z * .42); q.set(tall ? .1 : .25, TOP + (tall ? .16 : .1), m.z * .16); if (menu) { v.set(-2.9, TOP + 1.05, 1.0); q.set(.7, TOP + (tall ? -.05 : .1), 0); } const k = cam.on ? 1 - Math.exp(-dt * (menu ? 2.5 : 7)) : 1; cam.p.lerp(v, k); cam.l.lerp(q, k); cam.on = true;
        G0.updateMatrixWorld(); camera.position.copy(cam.p); G0.localToWorld(camera.position); v.copy(cam.l); G0.localToWorld(v); camera.up.set(0, 1, 0); camera.lookAt(v); camera.fov = tall ? 68 : 52; camera.near = .05; camera.updateProjectionMatrix();
      },
      end() { K.resident(world, rivalId, true); box.hidden = true; for (const [n, f] of wires) box.removeEventListener(n, f); removeEventListener('keydown', key); removeEventListener('keyup', key); for (const o of [ball, spot, mine, theirs]) { G0.remove(o); o.traverse(c => { c.geometry?.dispose(); c.material?.dispose(); }); } if (rival) { G0.remove(rival.root); rival.root.traverse(o => o.skeleton?.dispose()); } },
    };
  };
})();
