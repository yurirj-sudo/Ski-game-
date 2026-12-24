// Moto de neve: o modelo, a direção (sem nada de tela, testada no Node) e o passeio pela montanha.
(() => {
  const K = SKI, { clamp, smooth } = K, mix = (a, b, t) => a + (b - a) * t;
  const TOP = 21, R = .85; // velocidade máxima em m/s e raio de colisão

  // s: { x, d, dir (0 = ladeira abaixo, positivo = direita), speed, air, vy }. input: { steer, gas } de -1 a 1. Devolve o que aconteceu no passo
  function drive(course, s, input, dt, top = TOP) {
    const events = [], gas = clamp(input.gas || 0, -1, 1), steer = clamp(input.steer || 0, -1, 1), sd = Math.sin(s.dir), cd = Math.cos(s.dir), flying = s.air > 0 && !s.onRamp;
    if (!flying) {
      const slope = course.grade(clamp(s.d, 0, course.length)) * cd; let a = slope * 2.2 - s.speed * .12;
      if (gas > 0) a += gas * 9.5 * Math.max(0, 1 - s.speed / top); else if (gas < 0) a += s.speed > .3 ? gas * 15 : s.speed > -3.5 ? gas * 4 : 0;
      if (!gas) { a -= clamp(s.speed, -1, 1) * 2.6; if (Math.abs(s.speed) < .4 && Math.abs(slope) < .5) { a = 0; s.speed *= Math.exp(-dt * 6); } }
      s.speed = clamp(s.speed + a * dt, -4, top * 1.25); s.wheel = mix(s.wheel || 0, steer, 1 - Math.exp(-dt * 7));
      s.dir += s.wheel * 1.75 * smooth(0, 5, Math.abs(s.speed)) * (1 - .4 * smooth(8, TOP, s.speed)) * Math.sign(s.speed || 1) * dt; s.dir = Math.atan2(Math.sin(s.dir), Math.cos(s.dir));
    }
    s.x += sd * s.speed * dt; s.d += cd * s.speed * dt;
    // Margens: a mata fechada dos lados, a casa em cima e a casa do fim da trilha
    const lim = course.width(s.d) + 14, off = s.x - course.center(s.d); if (Math.abs(off) > lim) { s.x = course.center(s.d) + Math.sign(off) * lim; s.speed *= Math.exp(-dt * 3); }
    const end = course.length + (course.place.trail ? 26 : 24); if (s.d < 2.2) { s.d = 2.2; s.speed *= Math.exp(-dt * 8); } if (s.d > end) { s.d = end; s.speed *= Math.exp(-dt * 8); }
    // Obstáculo: a moto encosta, escorrega para o lado e perde o embalo. Nunca entra nele
    if (s.air < 1) for (const o of course.near(s.d)) {
      const r = o.r * o.size + R, dx = s.x - o.x, dd = s.d - o.d, n = Math.hypot(dx, dd); if (n >= r) continue; const nx = n > 1e-4 ? dx / n : 1, nd = n > 1e-4 ? dd / n : 0, hit = -(sd * nx + cd * nd) * s.speed;
      s.x = o.x + nx * r; s.d = o.d + nd * r; if (hit > .5) { if (hit > 2.5) events.push({ type: 'bump', speed: hit }); s.speed *= Math.max(.05, 1 - hit / Math.max(1, Math.abs(s.speed)) * .9); }
    }
    // Rampas servem para saltar também
    const lift = K.rampLift(course, s.x, s.d); if (!flying && lift > 0 && lift >= s.air - .25) { s.onRamp = true; s.air = lift; s.vy = 0; } else if (s.onRamp) { s.onRamp = false; s.vy = 1.4 + Math.max(0, s.speed) * .17; events.push({ type: 'jump' }); }
    if (!s.onRamp && (s.air > 0 || s.vy > 0)) { s.vy -= 13.5 * dt; s.air += s.vy * dt; if (s.air <= 0) { s.air = s.vy = 0; events.push({ type: 'land' }); } }
    return events;
  }
  K.moto = { drive, TOP, size: who => mix(1, K.characters[who].height / 1.75, .55) }; if (typeof THREE === 'undefined') return;

  const T = THREE, { V, mat, box, tube, add, soft } = K.kit, rod = (g, a, b, r, m) => { const p = V(...a), q = V(...b), o = add(g, tube(r, p.distanceTo(q), 9), m); o.position.copy(p).lerp(q, .5); o.quaternion.setFromUnitVectors(V(0, 1, 0), q.sub(p).normalize()); return o; };
  // Perfil lateral [para a frente, altura] com espessura w, de bordas arredondadas
  function side(g, pts, w, m, x = 0, bevel = .035) { const s = new T.Shape(); s.moveTo(...pts[0]); s.splineThru(pts.slice(1).map(p => new T.Vector2(...p))); s.closePath(); const e = new T.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }); e.translate(0, 0, -w / 2 + bevel); const o = add(g, e, m, x, 0, 0, 0, Math.PI / 2, 0); return o; }
  const poly = (g, pts, w, m, x = 0, bevel = .02) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))), e = new T.ExtrudeGeometry(s, { depth: w - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }); e.translate(0, 0, -w / 2 + bevel); return add(g, e, m, x, 0, 0, 0, Math.PI / 2, 0); };

  K.makeMoto = function (env, color = '#d8262f', kit = null) {
    const root = new T.Group(), g = new T.Group(); root.add(g); const shine = (c, r = .28, metal = .1) => mat(c, r, metal, { envMap: env, envMapIntensity: .75 });
    const paint = shine(color), black = shine('#15171c', .42, .2), rubber = mat('#1b1c20', .92), steel = shine('#c3c8cf', .25, .9), seatM = mat('#22242b', .8), white = shine('#eef1f4', .35);
    // Esteira e túnel
    const belt = [[.12, .1], [.28, .3], [.16, .43], [-1.25, .43], [-1.43, .24], [-1.3, .06], [-.7, .03], [-.1, .04]]; poly(g, belt, .4, rubber, 0, .03);
    const lugs = new T.InstancedMesh(box(.42, .035, .05), rubber, 26); lugs.castShadow = true; g.add(lugs);
    const loop = belt.map((p, i) => { const q = belt[(i + 1) % belt.length]; return { p, q, l: Math.hypot(q[0] - p[0], q[1] - p[1]) }; }), total = loop.reduce((a, s) => a + s.l, 0), M = new T.Matrix4(), Q = new T.Quaternion(), P = V(), O = V(1, 1, 1), X = V(1, 0, 0); let turned = 0;
    const spin = d => { turned = (turned + d) % total; for (let i = 0; i < 26; i++) { let u = ((i / 26 * total - turned) % total + total) % total, k = 0; while (u > loop[k].l) { u -= loop[k].l; k = (k + 1) % loop.length; } const { p, q, l } = loop[k], t = u / l, du = (q[0] - p[0]) / l, dy = (q[1] - p[1]) / l; P.set(0, mix(p[1], q[1], t) - du * -.04 * -1, -mix(p[0], q[0], t) + dy * .04); Q.setFromAxisAngle(X, Math.atan2(dy, du)); lugs.setMatrixAt(i, M.compose(P, Q, O)); } lugs.instanceMatrix.needsUpdate = true; }; spin(0);
    for (const x of [-.215, .215]) { for (const [u, y, r] of [[-1.24, .24, .15], [.1, .25, .13], [-.85, .14, .08], [-.4, .14, .08]]) { const w = add(g, tube(r, .03, 20), black, x, y, -u); w.rotation.z = Math.PI / 2; const h = add(g, tube(r * .4, .036, 12), steel, x, y, -u); h.rotation.z = Math.PI / 2; } rod(g, [x, .1, 1.0], [x, .07, .1], .018, steel); }
    add(g, box(.5, .035, 1.5), black, 0, .475, .62); for (const x of [-.25, .25]) add(g, box(.02, .14, 1.45), paint, x, .42, .6); poly(g, [[-1.36, .47], [-1.62, .3], [-1.6, .27], [-1.34, .4]], .44, rubber, 0, .008);
    for (const x of [-.36, .36]) { add(g, box(.24, .03, 1.5), black, x, .255, .15); for (let i = 0; i < 9; i++) add(g, box(.2, .012, .03), steel, x, .277, .75 - i * .15); }
    // Carenagem
    side(g, [[-.12, .5], [-.02, .8], [.16, .93], [.45, .86], [.9, .64], [1.24, .47], [1.3, .38], [1.1, .3], [.4, .27], [0, .3]], .5, paint, 0, .07);
    for (const x of [-.29, .29]) { side(g, [[-.05, .42], [.06, .66], [.4, .7], [.86, .52], [1.12, .4], [1.02, .29], [.5, .26], [.05, .28]], .2, black, x, .05); side(g, [[.14, .6], [.4, .655], [.8, .52], [.96, .45], [.6, .5], [.3, .56]], .21, white, x * 1.02, .004); for (let i = 0; i < 3; i++) add(g, box(.012, .02, .16), steel, x * 1.36, .43 - i * .045, -.42 - i * .03, -.18); }
    const lens = mat('#ffffff', .1, 0, { emissive: '#fff3d6', emissiveIntensity: 1.7 }); for (const x of [-.13, .13]) add(g, soft(.19, .085, .06, .03), lens, x, .57, -1.12, -.5, x * 1.5, 0); add(g, soft(.44, .15, .05, .06), black, 0, .565, -1.1, -.5);
    const glass = mat('#20303c', .06, .1, { transparent: true, opacity: .55, envMap: env, envMapIntensity: 1, side: T.DoubleSide, depthWrite: false }), wind = new T.CylinderGeometry(.3, .37, .4, 22, 1, true, Math.PI * .68, Math.PI * .64), w = add(g, wind, glass, 0, 1.03, -.1, .5); w.castShadow = false;
    // Banco, bagageiro e luz de freio
    side(g, [[-.98, .5], [-1.0, .7], [-.86, .76], [-.66, .69], [-.2, .67], [.02, .73], [.06, .5]], .36, seatM, 0, .06); add(g, box(.37, .012, .5), paint, 0, .705, .42);
    for (const x of [-.19, .19]) { rod(g, [x, .5, .95], [x, .62, 1.3], .014, steel); rod(g, [x, .62, 1.3], [x, .62, .98], .014, steel); } for (const z of [1.02, 1.16, 1.3]) rod(g, [-.19, .62, z], [.19, .62, z], .014, steel); add(g, soft(.24, .06, .04, .02), mat('#ff3b30', .3, 0, { emissive: '#ff2b20', emissiveIntensity: 1.1 }), 0, .53, 1.38); rod(g, [-.14, .3, 1.5], [.14, .3, 1.5], .02, black);
    // Guidão e esquis, que viram juntos
    const bars = new T.Group(); bars.position.set(0, .86, -.12); bars.rotation.x = .35; g.add(bars); rod(bars, [0, -.1, 0], [0, .14, 0], .03, black); rod(bars, [-.2, .15, 0], [.2, .15, 0], .017, black); for (const s of [-1, 1]) { rod(bars, [s * .2, .15, 0], [s * .38, .13, .07], .017, black); rod(bars, [s * .28, .142, .035], [s * .41, .126, .085], .026, rubber); rod(bars, [s * .26, .15, -.03], [s * .39, .12, .01], .008, steel); } add(bars, soft(.16, .05, .1, .02), black, 0, .18, 0);
    const skis = [-1, 1].map(s => { const k = new T.Group(); k.position.set(s * .49, 0, -.82); g.add(k); poly(k, [[-.5, .035], [.42, .035], [.6, .1], [.68, .22], [.65, .235], [.55, .135], [.4, .075], [-.5, .075]], .15, paint, 0, .012); poly(k, [[-.4, .015], [.35, .015], [.35, .04], [-.4, .04]], .03, steel, 0, .004); rod(k, [0, .2, -.5], [0, .09, -.2], .012, black); rod(k, [0, .07, 0], [0, .34, .05], .028, black); rod(g, [s * .49, .32, -.77], [s * .2, .42, -.6], .018, steel); rod(g, [s * .49, .3, -.79], [s * .2, .32, -.9], .018, steel); rod(g, [s * .47, .33, -.76], [s * .22, .62, -.62], .03, black); rod(g, [s * .45, .36, -.75], [s * .3, .53, -.67], .042, paint); return k; });
    // Equipamento preso atrás do banco
    const cargo = new T.Group(); cargo.position.set(0, .66, 1.05); g.add(cargo);
    const load = (gear, L) => { cargo.clear(); if (gear === 'snowboard') { const b = K.carry.board(shine, black, L.board || '#3b2a7a', L.boardTop || '#ff7a2f', L.print); b.position.set(.7, .03, .1); b.rotation.set(0, 0, Math.PI / 2); cargo.add(b); } else for (const e of [-.06, .06]) { const b = K.carry.ski(shine, black, L.skis || '#d8dce2', L.stripe || '#20242e', 1.6, L.print); b.position.set(.8, .03, .1 + e); b.rotation.set(0, 0, Math.PI / 2); cargo.add(b); } };
    if (kit) load(...kit);
    return { root, g, bars, skis, spin, load, paint, steer(v) { bars.rotation.y = -v * .42; skis.forEach(k => { k.rotation.y = -v * .42; }); } };
  };

  // Passeio: posição, corpo de quem pilota, câmera, neve e motor
  K.rideMoto = function ({ world, course, who, moto, at, top = TOP, gear, look: wear = null, quiet = false }) {
    const size = K.moto.size(who), s = { x: at.x, d: at.d, dir: at.dir || 0, speed: at.speed || 0, air: 0, vy: 0, wheel: 0 }, dress = g => wear || K.wallet.look(who, g), hero = K.makeRider(who, null, world.env, dress(null), { pack: false, lite: quiet }), k = hero.root.scale.x, cam = V(), look = V(), goal = V(), grip = [V(), V()], inv = new T.Matrix4(); let clock = 0, yaw = s.dir, roll = 0, pitch = 0, bob = 0, puff = 0;
    moto.root.scale.setScalar(size); moto.load(gear, dress(gear)); const name = quiet ? moto.root.id : '', sound = quiet ? { bump() {}, jump() {}, motor() {} } : K.sound; world.scene.add(moto.root); moto.root.add(hero.root); hero.root.scale.setScalar(k / size); hero.root.position.set(0, .27, .3); hero.root.rotation.set(0, 0, 0);
    const G = world.ground;
    function place(dt, snap) {
      const e = r => snap ? 1 : 1 - Math.exp(-dt * r), c = Math.cos(s.dir), n = Math.sin(s.dir), f = 1.0 * size, w = .45 * size, y1 = G(s.x + n * f, s.d + c * f), y0 = G(s.x - n * f, s.d - c * f), yr = G(s.x + c * w, s.d - n * w), yl = G(s.x - c * w, s.d + n * w), up = s.air > .3;
      pitch += ((up ? clamp(s.vy * .05, -.35, .3) + pitch * .2 : Math.atan2(y1 - y0, 2 * f)) - pitch) * e(up ? 3 : 14); roll += (Math.atan2(yr - yl, 2 * w) - s.wheel * Math.min(.22, Math.abs(s.speed) * .012) - roll) * e(10); bob = Math.sin(clock * 34) * .004 + Math.sin(s.d * 1.7 + s.x) * Math.min(.018, Math.abs(s.speed) * .0012);
      const r = moto.root; r.position.set(s.x, Math.max(G(s.x, s.d), (y0 + y1) / 2) + s.air + bob, -s.d); r.rotation.order = 'YXZ'; r.rotation.set(pitch, -s.dir, roll);
    }
    function pose() { // mãos no guidão, corpo para dentro da curva
      hero.root.updateMatrixWorld(true); moto.bars.updateMatrixWorld(true); inv.copy(hero.root.matrixWorld).invert(); [-1, 1].forEach((q, i) => { grip[i].set(q * .33, .16, .05); moto.bars.localToWorld(grip[i]).applyMatrix4(inv); });
      K.pose.sit(hero, clock, { seat: .43 * size / k, nod: .05, look: -s.wheel * .35, reach: grip.map(v => [v.x, v.y, v.z]) }); const S = hero.S, u = hero.u; if (!S) return; S.free = true; hero.turnTo(S.bend, -.42 - Math.max(0, s.gas || 0) * .06, 0, -s.wheel * .12); [-1, 1].forEach((q, i) => { S.foot[i].set(q * .35 * size / k, hero.sole + .02 * u, -.5 * size / k); S.knee[i].set(q * .5, 1, -.8); S.elbow[i].set(q, -.35, .6); }); hero.solve(S);
    }
    function camera(c, dt, snap) {
      const e = r => snap ? 1 : 1 - Math.exp(-dt * r), da = Math.atan2(Math.sin(s.dir - yaw), Math.cos(s.dir - yaw)); yaw += da * e(3.2); const far = (c.aspect < .8 ? 6 : 5) + Math.abs(s.speed) * .06, p = moto.root.position; goal.set(p.x - Math.sin(yaw) * far, p.y + 2.35, p.z + Math.cos(yaw) * far); goal.y = Math.max(goal.y, G(goal.x, -goal.z) + 1.2);
      if (snap) cam.copy(goal); cam.x += (goal.x - cam.x) * e(9); cam.z += (goal.z - cam.z) * e(9); cam.y += (goal.y - cam.y) * e(6); cam.y = Math.max(cam.y, G(cam.x, -cam.z) + .8); look.set(p.x + Math.sin(yaw) * 5, p.y + 1.1 + Math.sin(pitch) * 3, p.z - Math.cos(yaw) * 5); c.position.copy(cam); c.up.set(0, 1, 0); c.lookAt(look); c.near = .2; c.fov = (c.aspect < .8 ? 68 : 56) + Math.min(12, Math.abs(s.speed) * .5); c.updateProjectionMatrix();
    }
    return {
      set top(v) { top = v; }, s, hero, moto,
      step(dt, input, c, snap) {
        clock += dt; s.gas = input.gas; const ev = snap ? [] : drive(course, s, input, dt, top); for (const e of ev) if (e.type === 'bump') { sound.bump(e.speed / 20); world.puff(s.x, G(s.x, s.d) + .3, -s.d, 0, 1.6, 0, 26, 2.4, .5, 1); } else if (e.type === 'land') { sound.bump(.6); world.puff(s.x, G(s.x, s.d), -s.d, 0, 1, 0, 34, 2.4, .6, 1.1); } else sound.jump();
        place(dt, snap); moto.steer(s.wheel); moto.spin(s.speed * dt); pose(); sound.motor(Math.abs(s.speed) / TOP, input.gas > 0 ? input.gas : 0);
        const down = s.air <= 0 && Math.abs(s.speed) > 1, cs = Math.cos(s.dir), sn = Math.sin(s.dir); world.track('moto' + name, s.x, s.d, .2 * size, down); for (const q of [-1, 1]) world.track('moto' + name + q, s.x + q * .49 * size * cs + sn * .8, s.d - q * .49 * size * sn + cs * .8, .05, down);
        puff += down ? Math.abs(s.speed) * dt * 2.4 : 0; while (puff > 1) { puff--; const b = 1.4 * size; world.puff(s.x - sn * b + (Math.random() - .5) * .4, G(s.x, s.d) + .1, -s.d + cs * b, -sn * s.speed * .12, .9 + s.speed * .05, cs * s.speed * .12, 1, .7, .5, .9, quiet ? null : K.style.trail(K.wallet.current('rastro').id, clock)); }
        if (c) camera(c, dt, snap); return ev;
      },
      // Desmonta: a moto fica parada onde está
      end() { moto.root.remove(hero.root); hero.root.traverse(m => { m.skeleton?.dispose(); for (const x of [m.material].flat()) x?.dispose?.(); }); sound.motor(0, -1); },
    };
  };
})();
