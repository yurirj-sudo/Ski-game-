// Tombo feio: pessoas param para ajudar, a ambulância leva o jogador e ele passa pelo hospital
// e segue para casa (js/home.js).
// Tudo é encenação: quem pula chega em casa recuperado; quem assiste até o fim chega de gesso e descansa.
(() => {
  const T = THREE, K = SKI, V = (x, y, z) => new T.Vector3(x, y, z), { clamp, smooth } = K, mix = (a, b, t) => a + (b - a) * t;
  const mat = (color, roughness = .7, metalness = 0, more = {}) => new T.MeshStandardMaterial({ color, roughness, metalness, ...more });
  const box = (x, y, z) => new T.BoxGeometry(x, y, z), tube = (r, h, s = 14, r2 = r) => new T.CylinderGeometry(r2, r, h, s);
  function add(parent, g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
  function soft(w, h, l, r) { // caixa de cantos arredondados, l no eixo z
    const s = new T.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
    const e = Math.min(r * .6, .05), g = new T.ExtrudeGeometry(s, { depth: l - e * 2, bevelSize: 0, bevelThickness: e, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -l / 2 + e); return g;
  }
  function drawn(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
  const sign = (text, bg, fg) => drawn(512, 96, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.font = 'italic 800 78px "Barlow Condensed","Arial Narrow",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, w / 2, h / 2 + 5); });

  const people = {
    ajuda1: { jacket: '#2f6b4a', yoke: '#1c3a2b', pants: '#2a2d35', helmet: '#d9dde2', skis: '#c9a23a' },
    ajuda2: { jacket: '#6a4b8c', yoke: '#3a2a50', pants: '#3b4250', helmet: '#1f2229', skis: '#b3202c', face: 'negro' },
    ajuda3: { face: 'asiatica', jacket: '#d3a12a', yoke: '#5a4414', pants: '#30343e', helmet: '#3b6ea8', skis: '#176a80' },
    socorrista: { jacket: '#e4581b', yoke: '#e9e4d8', pants: '#23314f', helmet: '#23314f', skis: '#fff', gloves: '#3f6fb0' },
    socorrista2: { jacket: '#e4581b', yoke: '#e9e4d8', pants: '#23314f', helmet: '#23314f', skis: '#fff', gloves: '#3f6fb0', face: 'loira' },
    medico: { face: 'asiatica', jacket: '#f2f5f7', yoke: '#f2f5f7', pants: '#2f7f86', helmet: '#2f7f86', skis: '#fff', gloves: '#c08a68', boots: '#e8ecef' },
    amigo: { jacket: '#2f6b4a', yoke: '#1c3a2b', pants: '#2a2d35', helmet: '#8c2f39', skis: '#fff' },
    pijama: { jacket: '#a9cbe0', yoke: '#a9cbe0', pants: '#a9cbe0', helmet: '#f4f4ee', skis: '#fff', gloves: '#c08a68' },
  };

  // ---------- posturas ----------
  const hang = (S, i, s, x, y, z) => S.hand[i].set(s * x, y, z);
  function base(r) { const S = r.S; S.free = false; S.bend.identity(); S.look.identity(); r.turnTo(S.q, 0); r.poles?.forEach(p => { if (p.parent === r.body) p.visible = false; }); return S; }
  // Passada tirada do deslocamento real: a captura de movimento avança conforme o corpo anda, então o pé apoiado não patina
  function gait(r, t) {
    const p = r.root.position, L = r.LEG * r.root.scale.x, G = K.gait, g = r.gait ||= { x: p.x, y: p.y, z: p.z, t, phase: Math.random(), v: 0, run: 0, amp: 1 }, dt = t - g.t; if (dt <= 0) return g;
    const d = Math.hypot(p.x - g.x, p.y - g.y, p.z - g.z), v = d > .6 ? 0 : d / dt; g.v += (v - g.v) * (1 - Math.exp(-dt * 9)); g.x = p.x; g.y = p.y; g.z = p.z; g.t = t;
    const legs = g.v / L; g.run = smooth(2.3, 3.2, legs); g.amp = mix(clamp(.52 + .42 * legs, .5, 1.22), clamp(.35 + .15 * legs, .6, 1.1), g.run); g.cycle = mix(G.walk.cycle, G.run.cycle, g.run) * L * g.amp; if (d < .6) g.phase += (r.back ? -d : d) / g.cycle; return g;
  }
  // Mistura as capturas de andar e correr na fase pedida. Cada linha: quadril, giros da pelve, da coluna e da cabeça; depois, por lado, pé, sola, joelho, mão e cotovelo
  const mocap = new Float64Array(47), QUADS = [3, 7, 11, 18, 34];
  function step01(phase, run) {
    const G = K.gait, N = G.walk.rows.length, q = ((phase % 1) + 1) % 1 * N, i = Math.floor(q), f = q - i, get = (c, k) => { const a = c.rows[i][k], b = c.rows[(i + 1) % N][k]; return a + (b - a) * f; };
    for (let k = 0; k < 47; k++) mocap[k] = run < .001 ? get(G.walk, k) : run > .999 ? get(G.run, k) : mix(get(G.walk, k), get(G.run, k), run);
    for (const k of QUADS) { const l = Math.hypot(mocap[k], mocap[k + 1], mocap[k + 2], mocap[k + 3]) || 1; for (let e = 0; e < 4; e++) mocap[k + e] /= l; } return mocap;
  }
  const qm = new T.Quaternion(), vm = V();
  // Parado, andando ou correndo, conforme o quanto r.root se move. arms: solto, acenar, telefone, frente (segurando algo), prancheta, muletas, festa
  function stand(r, t, { arms = 'solto', look = 0, nod = 0, floor = null, cast = false } = {}) {
    const S = base(r), u = r.u, g = gait(r, t), w = smooth(.05, .55, g.v), sway = 1 - w, seed = r.seed ??= Math.random() * 9, k = t + seed, TAU = Math.PI * 2, ph = g.phase, rest = Math.sin(k * .45) * sway;
    S.hip.set(rest * .022 * u, r.sole + r.LEG * (.985 - Math.abs(rest) * .006), 0);
    r.turnTo(S.q, -.02, 0, rest * .03); r.turnTo(S.bend, -.05 + Math.sin(k * 1.5) * .012, 0, -rest * .045); r.turnTo(S.look, .05 - nod, look + Math.sin(k * .37) * .1 * sway);
    const M = w > 0 ? step01(ph, g.run) : null, turn = (q, k, e = w) => q.slerp(qm.set(M[k + 1], M[k + 2], M[k + 3], M[k]), e), arm = (r.reach ??= r.bone.armL.position.distanceTo(r.bone.foreL.position) + r.bone.foreL.position.distanceTo(r.bone.handL.position)) || .53 * u;
    if (M) { S.hip.lerp(vm.set(M[0] * r.LEG, r.sole + M[1] * r.LEG * mix(1, .99, g.run), M[2] * r.LEG), w); turn(S.q, 3); turn(S.bend, 7); if (!look) turn(S.look, 11, w * .6); }
    let low = 0;
    [-1, 1].forEach((s, i) => {
      const o = 15 + i * 16;
      S.foot[i].set(s * .105 * u, r.sole, (i ? -.03 : 0) * u); S.knee[i].set(s * .1, 0, -1); r.turnTo(S.sole[i], 0, -s * .2);
      hang(S, i, s, .075 * u, (-.5 + Math.sin(k * 1.5) * .004) * u, -.05 * u); S.elbow[i].set(s * .45, -.25, 1);
      if (M) {
        const only = cast && i ? .4 : 1; S.foot[i].lerp(vm.set(M[o] * r.LEG, r.sole + M[o + 1] * r.LEG * mix(1, g.amp, .7) * mix(.86, 1, g.run) * only + (only < 1 ? .05 * u : 0), M[o + 2] * r.LEG * g.amp * only), w); if (only === 1) turn(S.sole[i], o + 3); S.knee[i].lerp(vm.set(M[o + 7], M[o + 8], M[o + 9]).multiplyScalar(8), w); if (S.knee[i].z > -.05) S.knee[i].z = -.05;
        S.hand[i].lerp(vm.set(M[o + 10] * arm + s * .025 * u, M[o + 11] * arm, M[o + 12] * arm * mix(.7, 1, g.amp)), w); S.elbow[i].lerp(vm.set(M[o + 13] + s * .02, M[o + 14], M[o + 15] + .03).multiplyScalar(8), w);
      }
      if (floor) { const h = floor(r, S.foot[i]); S.foot[i].y += h; low = Math.min(low, h); }
      if (arms === 'acenar') { hang(S, i, s, (i ? .16 + Math.sin(k * 6) * .17 : .06) * u, (i ? .47 : -.47) * u, -.1 * u); S.elbow[i].set(s, .1, .3); }
      if (arms === 'festa') { hang(S, i, s, (.1 + Math.sin(k * 5 + i) * .05) * u, (.4 + Math.abs(Math.sin(k * 5)) * .08) * u, -.12 * u); S.elbow[i].set(s, 0, .2); }
      if (arms === 'frente') hang(S, i, s, .02 * u, -.46 * u, -.2 * u);
      if (arms === 'prancheta') { hang(S, i, s, (i ? -.1 : -.12) * u, (i ? -.2 : -.25) * u, (-.3 + (i ? Math.sin(k * 5) * .012 : 0)) * u); S.elbow[i].set(s, -.6, .4); }
      if (arms === 'muletas') { hang(S, i, s, .1 * u, -.44 * u, (-.14 + Math.sin(ph * TAU * 2) * .12 * w) * u); S.elbow[i].set(s * .5, 0, 1); }
    });
    if (arms === 'telefone') { S.hand[1].set(-.03 * u, .12 * u, -.12 * u); S.elbow[1].set(.8, -.8, -.3); }
    if (arms === 'cintura') { S.hand[0].set(.03 * u, -.3 * u, -.02 * u); S.elbow[0].set(-1, 0, .5); }
    S.hip.y += low; r.solve(S);
  }
  // Um joelho no chão, mãos em reach (pontos no espaço do corpo)
  function kneel(r, t, { reach = null, down = 1, floor = null, lean = .5 } = {}) {
    const S = base(r), u = r.u, k = smooth(0, 1, down); let low = 0;
    S.hip.set(0, mix(r.sole + r.LEG * .985, .52 * u, k), .04 * k); r.turnTo(S.q, -lean * .55 * k); r.turnTo(S.bend, -lean * .75 * k + Math.sin(t * 2) * .015); r.turnTo(S.look, -.1 * k, Math.sin(t * .8) * .12);
    [-1, 1].forEach((s, i) => {
      const front = i === 0; S.foot[i].set(s * .1 * u, front ? r.sole : mix(r.sole, .13 * u, k), (front ? -.3 : .4) * k * u); S.knee[i].set(s * .2, front ? .5 : -.35 * k, -1); r.turnTo(S.sole[i], front ? 0 : -1.1 * k);
      if (floor) { const g = floor(r, S.foot[i]); S.foot[i].y += g; low = Math.min(low, g); }
      S.elbow[i].set(s, -.5, .5); hang(S, i, s, .05 * u, -.4 * u, -.16 * u);
    });
    S.hip.y += low;
    if (reach && k > .6) { S.free = true; S.hand.forEach((h, i) => h.set(reach[i][0] + Math.sin(t * 2.4 + i) * .015, reach[i][1], reach[i][2])); }
    r.solve(S);
  }
  function sit(r, t, { seat = .46, reach = null, look = 0, nod = .2 } = {}) {
    const S = base(r), u = r.u; S.hip.set(0, seat + .1, .02); r.turnTo(S.q, -.08); r.turnTo(S.bend, -.22 + Math.sin(t * 1.8) * .015); r.turnTo(S.look, -nod, look);
    [-1, 1].forEach((s, i) => { S.foot[i].set(s * .13 * u, r.sole, -.42 * u); S.knee[i].set(s * .15, .7, -1); r.turnTo(S.sole[i], 0, -s * .15); hang(S, i, s, -.02 * u, -.38 * u, -.3 * u); S.elbow[i].set(s, -.5, .5); });
    if (reach) { S.free = true; S.hand.forEach((h, i) => h.set(...reach[i])); } r.solve(S);
  }
  // Deitado de costas, cabeça para +z. broken: perna direita. raise: encosto erguido; up: altura da perna na tipoia
  function lie(r, t, { raise = 0, up = 0, hurt = 0, broken = true } = {}) {
    const S = base(r), u = r.u, breath = Math.sin(t * 2.2) * .012, ache = hurt * (Math.sin(t * 1.7) * .5 + .5); S.free = true;
    S.hip.set(0, .125 * u, 0); r.turnTo(S.q, Math.PI / 2 - raise * .35); r.turnTo(S.bend, -raise * .55 - ache * .13 + breath); r.turnTo(S.look, -.12 - raise * .05 - ache * .3, Math.sin(t * .9) * .2);
    [-1, 1].forEach((s, i) => {
      const bad = broken && i === 1; S.foot[i].set(s * (bad ? .17 : .11) * u, (.09 + (bad ? up : hurt * .02)) * u, -r.LEG * (bad ? (up ? .93 : hurt ? .9 : .985) : hurt ? .86 + Math.sin(t * 1.3) * .03 : .985));
      S.knee[i].set(bad && hurt ? .9 : s * .15, 1, 0); r.turnTo(S.sole[i], 1.35 - (bad ? .1 : 0), 0, bad && hurt ? -.75 : -s * .2);
      S.hand[i].set(s * .31 * u, (.09 + raise * .13) * u, (.1 - raise * .05) * u); S.elbow[i].set(s, .1, .3);
    });
    if (hurt) { S.hand[1].set(.17 * u, .25 * u, -.24 * u); S.hand[0].set(-.12 * u, .3 * u, .28 * u); S.elbow[1].set(1, .3, .4); S.elbow[0].set(-1, .3, 0); }
    r.solve(S);
  }
  // Tala laranja ou gesso branco presos à perna direita
  function legWrap(r, kind) {
    const g = new T.Group(), u = r.u, len = r.LEG * .5, tip = V(0, 0, 0); r.body.add(g);
    if (kind === 'gesso') {
      const m = mat('#f5f3ec', .95); add(g, new T.LatheGeometry([[.05, -.02], [.066, .02], [.07, .12], [.083, .26], [.088, .4], [.098, .5], [.104, .6], [.09, .61]].map(([x, y]) => new T.Vector2(x * u, y * u)), 20), m);
      add(g, new T.CapsuleGeometry(.056 * u, .13 * u, 5, 14), m, 0, -.02 * u, -.06 * u, 1.45); for (let i = 0; i < 6; i++) add(g, new T.TorusGeometry((.0715 + i * .0045) * u, .004 * u, 5, 20), m, 0, (.1 + i * .075) * u, 0, 1.5 + (i % 2) * .16);
      for (const [y, a, c] of [[.3, .5, '#c81e2c'], [.4, -.2, '#1f5fb0']]) add(g, new T.TorusGeometry(.016 * u, .0035 * u, 5, 14, 5), mat(c), Math.sin(a) * .088 * u, y * u, -Math.cos(a) * .088 * u, 0, -a);
    } else {
      const m = mat('#f07a1c', .7), b = mat('#22262e'); for (const s of [-1, 1]) add(g, soft(.022 * u, .1 * u, .62 * u, .01), m, s * .083 * u, .24 * u, 0, Math.PI / 2);
      for (const y of [.06, .22, .4, .5]) add(g, new T.TorusGeometry(.088 * u, .011 * u, 5, 20), b, 0, y * u, 0, Math.PI / 2);
    }
    return () => { const a = r.bone.footR.position, k = r.bone.shinR.position; g.position.copy(a); tip.subVectors(k, a).normalize(); g.quaternion.setFromUnitVectors(V(0, 1, 0), tip); g.rotateY(Math.PI); };
  }
  // ---------- parte 1: na pista ----------
  function slope({ world, course, run, who, gear, outfit }) {
    const scene = world.scene, env = world.env, mine = [], put = o => { scene.add(o); mine.push(o); return o; }, ground = world.ground;
    const things = d => [...course.obstacles, ...course.scenery].filter(o => Math.abs(o.d - d) < 40), all = things(run.d);
    const free = (x, d) => all.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.d - d) - o.r * o.size), 9), inner = Math.sign(course.center(run.d) - run.x) || 1;
    // Lugar limpo perto da batida, com espaço para a ambulância ao lado
    const LANE = 3.5, STOP = -7.6; let best = null; // a ambulância para acima do ferido, com as portas de trás viradas para ele
    for (let dd = -8; dd <= 8; dd += 2) for (let dx = -3; dx <= 21; dx += 2) for (const side of [-1, 1]) {
      const x = run.x + inner * dx, d = run.d + dd, off = Math.abs(x + side * 2.4 - course.center(d)) / course.width(d); let score = Math.min(3, free(x, d)) * 2 - Math.hypot(dx, dd) * .16 - Math.max(0, off - .75) * 8;
      for (const a of [-11, -8, -5, -1, 6, 14, 24]) score += Math.min(2.2, free(x + side * LANE, d + a)) * (a < 0 ? 1.7 : .8); score += Math.min(2, free(x + side * 1.6, d - .5)) * 2 + Math.min(3, free(x - side * 3.4, d + 5)) + Math.min(2, free(x - side * 2, d - 5)) * .7;
      if (!best || score > best.score) best = { x, d, side, score };
    }
    const { x: X, d: D, side } = best, at = (dx, dd) => V(X + dx * side, ground(X + dx * side, D + dd), -(D + dd));
    const tilt = (o, p) => { const d = -p.z, h = .9; o.rotation.order = 'YXZ'; return [Math.atan2(ground(p.x, d + h) - ground(p.x, d - h), 2 * h), Math.atan2(ground(p.x + h, d) - ground(p.x - h, d), 2 * h)]; };
    const floor = (r, f) => { const c = Math.cos(r.root.rotation.y), s = Math.sin(r.root.rotation.y), k = r.root.scale.x, p = r.root.position; return clamp((ground(p.x + (f.x * c + f.z * s) * k, -(p.z - f.x * s * k + f.z * c * k)) - p.y) / k, -.4, .4); };

    const { van: makeVan, stretcher, FLOOR, REAR } = K.ambulance, up = V(0, 1, 0), PI = Math.PI;
    // Ao trocar de tarefa, ninguém pula de lugar: o corpo anda a diferença e as mãos vão até o novo ponto
    const ease1 = (o, k, now, fast, slow) => { const m = o[k] ||= { raw: now.clone(), off: V(0, 0, 0) }; if (m.raw.distanceTo(now) > fast * step + .02) m.off.add(m.raw).sub(now); m.raw.copy(now); const l = m.off.length(); m.off.multiplyScalar(l > slow * step ? 1 - slow * step / l : 0); return now.add(m.off); };
    const settle = r => { if (r.medic) { ease1(r, 'path', r.root.position, 7, 1.9); r.root.updateMatrixWorld(true); } }, stand = (r, t, o) => { settle(r); K.pose.stand(r, t, o); }, kneel = (r, t, o) => { settle(r); K.pose.kneel(r, t, o); };
    const grasp = r => { const S = r.S; [0, 1].forEach(i => { if (!S.free) S.hand[i].add(r.bone[i ? 'armR' : 'armL'].position); ease1(r, 'grip' + i, S.hand[i], 7, 2.6); }); S.free = true; r.solve(S); };
    const hero = K.makeRider(who, gear, env, { ...outfit, back: null }, { pack: false }); put(hero.root); hero.root.position.copy(at(0, 0)); { const [a, b] = tilt(hero.root, hero.root.position); hero.root.rotation.set(a, 0, b); }
    // Esquis cruzados na neve, acima do ferido: é assim que se sinaliza um acidente na pista
    const mark = put(new T.Group()), k = hero.root.scale.x, uk = k * hero.u; mark.position.copy(at(-1.5, -3.4));
    hero.planks.forEach((p, i) => { const s = hero.planks.length > 1 ? (i ? 1 : -1) : .3, h = new T.Group(); h.rotation.z = s * .38; h.add(p); p.scale.multiplyScalar(k); p.position.set(0, .55 * k, 0); p.rotation.set(PI / 2, 0, 0); mark.add(h); });
    const helper = (o, more) => { const r = K.makeRider('adulto', null, env, people[o], { lite: true, pack: false, ...more }); put(r.root); return r; };
    let step = 1 / 60; const near = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (r, want, rate = 7) => { r.root.rotation.y = r.turned ? r.root.rotation.y + near(want - r.root.rotation.y) * (1 - Math.exp(-step * rate)) : want; r.turned = true; }, face = (r, x, z, rate) => { const p = r.root.position; turn(r, Math.atan2(p.x - x, p.z - z), rate); };
    // Cada pessoa: de onde vem, para onde vai, quando, e o que faz ao chegar
    const H = hero.root.position.clone(), cast = [
      { r: helper('ajuda1'), a: [-9, 2.5], b: [-.8, -.25], t: [.5, 4.0], do: 'kneel', away: [-3.4, -2.6], reach: [[-.16, .22, -.52], [.14, .22, -.52]] },
      { r: helper('ajuda2', { pack: true }), a: [3.4, -9], b: [.8, -1.0], t: [1.0, 4.7], do: 'kneel', away: [-2.9, -4.6], reach: [[-.14, .28, -.5], [.12, .24, -.55]] },
      { r: helper('ajuda3'), a: [-9, 6], b: [-2.6, 1.7], t: [2.0, 5.6], do: 'acenar', away: [-4.1, -1.0] },
    ];
    const medics = [helper('socorrista', { helmet: 'gorro' }), helper('socorrista2', { helmet: null })], van = makeVan(env), cot = stretcher(uk); medics.forEach(r => { r.medic = true; }); put(van.g); put(cot.g); cot.strap(0);
    const wrap = legWrap(hero, 'tala'), splint = hero.body.children[hero.body.children.length - 1], cam = new T.PerspectiveCamera(50, 1, .1, 2600), look = V(0, 0, 0), eye = V(0, 0, 0), aim = V(0, 0, 0); let siren = 0, riding = false, heard = {};
    const once = (id, f) => { if (!heard[id]) { heard[id] = 1; f(); } }, prog = (a, b, t) => clamp((t - a) / (b - a), 0, 1), ease = (a, b, t) => smooth(0, 1, prog(a, b, t)), thud = v => K.sound.bump(v);
    // Vai de a até b desacelerando no fim; olha para onde anda
    const go = (r, a, b, u, t, opt) => { const e = u + (1 - (1 - u) ** 2 - u) * .55, p = at(mix(a[0], b[0], e), mix(a[1], b[1], e)); r.root.position.copy(p); r.root.visible = true; if (u < .93) face(r, p.x + (b[0] - a[0]) * side, p.z - (b[1] - a[1])); else face(r, H.x, H.z); stand(r, t, { floor, ...opt }); };
    // Caminho por vários pontos, sempre na mesma velocidade
    const walk = (r, pts, u, t, opt) => { let len = 0; const L = pts.slice(1).map((p, i) => { const l = Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); len += l; return l; }); let s = (u + (u * u * (3 - 2 * u) - u) * .5) * len, i = 0; while (i < L.length - 1 && s > L[i]) s -= L[i++]; const f = clamp(s / (L[i] || 1), 0, 1), a = pts[i], b = pts[i + 1], p = at(mix(a[0], b[0], f), mix(a[1], b[1], f)); r.root.position.copy(p); r.root.visible = true; face(r, p.x + (b[0] - a[0]) * side, p.z - (b[1] - a[1]), 9); stand(r, t, { floor, ...opt }); };
    // Mãos presas a pontos do mundo; sink abaixa o quadril e curva as costas
    const local = V(0, 0, 0), hold = (r, pts, { sink = 0, bend = 0 } = {}) => {
      const S = r.S, u = r.u; if (sink) { S.hip.y -= sink * u; S.hip.z += sink * .35 * u; r.turnTo(S.q, -bend * .55); r.turnTo(S.bend, -bend * .6); r.turnTo(S.look, bend * .25); } r.solve(S); r.root.updateMatrixWorld(true);
      const was = [0, 1].map(i => S.hand[i].clone()); S.free = true; [0, 1].forEach(i => { const sh = r.bone[i ? 'armR' : 'armL'].position; if (!pts[i]) { S.hand[i].copy(sh).add(was[i]); return; } r.body.worldToLocal(local.copy(pts[i])); const far = local.distanceTo(sh), max = .56 * u; if (far > max) local.sub(sh).multiplyScalar(max / far).add(sh); S.hand[i].copy(local); S.elbow[i].set((i ? 1 : -1) * .8, -.7, .5); }); r.solve(S);
    };
    const inVan = (x, y, z) => van.g.localToWorld(V(x, y, z)), wp = (o, x = 0, y = 0, z = 0) => { o.updateWorldMatrix(true, false); return o.localToWorld(V(x, y, z)); };
    // ---------- maca ----------
    // Dentro da ambulância (z do veículo) ou na neve (caminho em S). A cabeceira aponta para cima da pista nos dois casos
    const IN = 1.38, OUT = REAR + 2.05, BED = .36, gate = STOP + REAR, qa = new T.Quaternion(), qb = new T.Quaternion(), qy = new T.Quaternion().setFromAxisAngle(up, PI), pa = V(0, 0, 0), pb = V(0, 0, 0), e0 = new T.Euler(0, 0, 0, 'YXZ');
    const start = [LANE, STOP + OUT], rest = [.74, 0];
    const onSnow = (u, back) => { const s = u, x = mix(start[0], rest[0], smooth(.08, .95, s)), d = mix(start[1], rest[1], s), h = .02, x1 = mix(start[0], rest[0], smooth(.08, .95, Math.min(1, s + h))), x0 = mix(start[0], rest[0], smooth(.08, .95, Math.max(0, s - h))), dd = (rest[1] - start[1]) * (Math.min(1, s + h) - Math.max(0, s - h)); return { p: at(x, d), yaw: Math.atan2((x1 - x0) * side, dd) * .92, x, d }; };
    function place(slide, u, lift = 0) { // slide: 0 dentro, 1 fora; u: 0 na ambulância, 1 ao lado do ferido
      const o = onSnow(u), h = .9, z = o.p.z, x = o.p.x; e0.set(Math.atan2(ground(x, -z + h) - ground(x, -z - h), 2 * h), -o.yaw, 0); qa.setFromEuler(e0); pa.copy(o.p);
      if (slide < 1) { const zz = mix(IN, OUT, slide), out = smooth(REAR - .5, REAR + 1.5, zz); pb.copy(inVan(0, FLOOR, zz)); qb.copy(van.g.quaternion).multiply(qy); pb.y = mix(pb.y, ground(pb.x, -pb.z), out); pa.copy(pb); qa.slerpQuaternions(qb, qa, out); }
      cot.g.position.copy(pa); cot.g.position.y += lift; cot.g.quaternion.copy(qa); cot.g.updateMatrixWorld(true);
    }
    const bar = (end, i) => wp(cot.deck, (i ? 1 : -1) * .3, .55, end * 1.2), step3 = V(0, 0, 0);
    // Quem carrega fica na ponta da maca, de frente para onde vai. end: -1 pés, +1 cabeceira
    function carry(r, t, end, ahead, sink = 0) { const p = wp(cot.g, 0, 0, end * 1.46), y = ground(p.x, -p.z); r.root.position.set(p.x, y, p.z); const f = wp(cot.g, 0, 0, end * 1.46 + (ahead ? 1 : -1)); turn(r, Math.atan2(p.x - f.x, p.z - f.z), 12); stand(r, t, { floor }); const flip = ahead ? 1 : 0; hold(r, [bar(end, flip), bar(end, 1 - flip)], { sink: .03 + sink, bend: sink * 1.6 }); }
    const T0 = { van: 4.4, stop: 9, exit: 9.3, rear: 12.9, doors: 14.5, pull: 14.9, out: 17.3, down: 20.7, splint: 21.5, lift: 25.1, bed: 26.9, belt: 27.9, up: 28.8, back: 32.5, load: 35.1, shut: 37.3, end: 42.2 }, C = [side, -side]; // C: lado (x do veículo) de cada socorrista
    return {
      scene, camera: cam, length: T0.end, times: T0,
      caption: t => t < 3.4 ? 'Tombo feio! Parece que a perna quebrou.' : t < 6.4 ? 'Quem passava parou para ajudar.' : t < T0.rear ? 'A ambulância chegou.' : t < T0.out ? 'Os socorristas abrem as portas e tiram a maca.' : t < T0.down ? 'Eles trazem a maca até você.' : t < T0.lift ? 'Primeiro, a tala para segurar a perna.' : t < T0.up ? 'Com cuidado, você vai para a maca.' : t < T0.shut ? 'De volta para a ambulância.' : 'Portas fechadas. Vamos para o hospital.',
      update(t, dt, aspect) {
        step = dt; const A = medics[0], B = medics[1];
        for (const c of cast) {
          const u = prog(c.t[0], c.t[1], t), aside = prog(11.2, 13.4, t); c.r.root.visible = t > c.t[0];
          if (u < 1) { go(c.r, c.a, c.b, u, t); continue; }
          if (aside > 0) { go(c.r, c.b, c.away, aside, t, { nod: .3, arms: c.do === 'acenar' && aside >= 1 && t > T0.shut + 1.6 ? 'acenar' : undefined }); if (aside >= 1) face(c.r, H.x, H.z); continue; }
          c.r.root.position.copy(at(...c.b)); face(c.r, H.x, H.z);
          if (c.do === 'kneel') kneel(c.r, t, { down: Math.min((t - c.t[1]) / .85, (11.2 - t) / .8), reach: c.reach, floor }); else { const wave = t < 9.6; if (wave) face(c.r, at(LANE, 20).x, at(LANE, 20).z); else if (t > T0.shut) face(c.r, van.g.position.x, van.g.position.z); stand(c.r, t, { arms: t < 6.4 ? 'telefone' : wave ? 'acenar' : t > T0.shut + 1.6 ? 'acenar' : 'cintura', nod: wave ? 0 : .2, floor }); }
        }
        // A ambulância sobe a pista, passa pelo ferido e para logo acima; no fim, vai embora
        const v = 1 - (1 - prog(T0.van, T0.stop, t)) ** 2, gone = Math.max(0, t - (T0.end - 1.5)), dd = mix(46, STOP, v) - gone * gone * 2.2, p = at(LANE, dd); van.g.visible = t > T0.van; van.g.position.copy(p); van.blink(t);
        const h = 1.9, slopeZ = Math.atan2(ground(p.x, -p.z - h) - ground(p.x, -p.z + h), 2 * h), slopeX = Math.atan2(ground(p.x + 1, -p.z) - ground(p.x - 1, -p.z), 2); van.g.rotation.order = 'YXZ'; van.g.rotation.set(slopeZ, PI, -slopeX);
        van.roll(dd); if (v < .995 && v > 0) van.g.position.y += Math.sin(t * 21) * .012; van.g.updateMatrixWorld(true);
        if ((v < 1 && v > 0 || gone) && Math.random() < dt * 40) for (const s of [-1, 1]) world.puff(p.x + s * .95, p.y, p.z - 2, s * .8, 1.6, -4 * (gone ? .6 : 1 - v) - 1, 3, 1.2, .5, .9);
        if (t > T0.van && t < 10 && t > siren) { siren = t + 1.1; K.sound.siren(clamp(v, .25, 1)); }

        // ---------- portas ----------
        const cabOpen = ease(T0.exit, T0.exit + .55, t) * (1 - ease(T0.exit + 1.35, T0.exit + 1.85, t)), swing = i => ease(T0.rear + i * .12, T0.doors - .25 + i * .12, t) * (1 - ease(T0.shut + (i ? .95 : 0), T0.shut + (i ? 1.8 : .85), t)), wide = [swing(0), swing(1)];
        van.cabs.forEach(q => q.open(cabOpen * 1.15)); const mine2 = i => van.doors.find(q => q.x === C[i]); [0, 1].forEach(i => mine2(i).open(wide[i] * 1.95)); van.look(wide[0] + wide[1] > .01);
        if (t > T0.exit) once('cab', () => thud(.15)); if (t > T0.exit + 1.8) once('cab2', () => thud(.6)); if (t > T0.rear + .1) once('rear', () => thud(.25)); if (t > T0.shut + .8) once('shut', () => thud(.7)); if (t > T0.shut + 1.75) once('shut2', () => thud(.9));
        const grip = i => wp(mine2(i).grip), beside = (i, x, z) => { const q = inVan(C[i] * x, 0, z); return [(q.x - X) * side, -q.z - D]; };
        // Puxa ou empurra a folha da porta: o corpo acompanha a maçaneta
        const swingDoor = (r, i, j = i) => { const g0 = wp(mine2(i).grip), a = wide[i] * 1.95, hx = C[i] * (.79 - Math.cos(a) * .79), hz = REAR + Math.sin(a) * .79, w = inVan(hx + C[i] * .4 * (1 - wide[i]) + C[i] * wide[i] * .1, 0, hz + .62); r.root.position.set(w.x, ground(w.x, -w.z), w.z); face(r, g0.x, g0.z, 9); stand(r, t, { floor }); const right = (g0.x - w.x) * Math.cos(r.root.rotation.y) - (g0.z - w.z) * Math.sin(r.root.rotation.y) > 0 ? 1 : 0; hold(r, right ? [null, g0] : [g0, null]); };

        // ---------- maca no espaço ----------
        const slide = t < T0.shut ? ease(T0.pull, T0.out, t) * (1 - ease(T0.back, T0.load, t)) : 0, way = ease(T0.out, T0.down - .5, t) * (1 - ease(T0.up + .5, T0.back, t)), low = ease(T0.down - .5, T0.down + .3, t) * (1 - ease(T0.up - .5, T0.up + .3, t)), zz = mix(IN, OUT, slide), legs = smooth(REAR - .3, REAR + 1.3, zz);
        cot.g.visible = van.g.visible; place(slide, way); cot.set(t < T0.pull ? BED : mix(mix(BED, .62, legs), .3, low)); if (slide <= 0 && t < T0.shut + 9) cot.set(BED);

        // ---------- socorristas ----------
        medics.forEach((r, i) => { r.root.visible = t > T0.exit + .2; r.back = false; });
        if (t > T0.exit && t < T0.rear) medics.forEach((r, i) => {
          // Desce da cabine segurando a porta, fecha e anda até as portas de trás
          const u = prog(T0.exit + .2, T0.exit + 1.2, t), cab = van.cabs.find(q => q.x === C[i]); if (u < 1) { const w = inVan(C[i] * mix(.55, 1.5, u), 0, -.92), f = inVan(C[i] * .55, FLOOR - .05, -.92), y = ground(w.x, -w.z), e = smooth(.35, .95, u); r.root.position.set(w.x, mix(f.y, y, e), w.z); const o = inVan(C[i] * 4, 0, -.8); face(r, o.x, o.z, 12); stand(r, t); hold(r, C[i] > 0 ? [wp(cab.knob), null] : [null, wp(cab.knob)], { sink: .1 * Math.sin(u * PI), bend: .2 * Math.sin(u * PI) }); }
          else { const u2 = prog(T0.exit + 1.2, T0.rear, t); walk(r, [beside(i, 1.5, -.92), beside(i, 1.75, .3), beside(i, 1.75, REAR + .3), beside(i, .5, REAR + .72)], u2, t); if (u2 < .16) hold(r, C[i] > 0 ? [wp(cab.knob), null] : [null, wp(cab.knob)]); }
        });
        else if (t >= T0.rear && t < T0.pull) medics.forEach((r, i) => swingDoor(r, i));
        else if (t >= T0.pull && t < T0.out) {
          // A puxa pelos pés da maca; B acompanha a lateral e pega a cabeceira
          const s = ease(T0.pull, T0.pull + 1.1, t), f = bar(-1, 0), foot = wp(cot.g, 0, 0, -1.46), y = ground(foot.x, -foot.z), from = inVan(C[0] * .95, 0, REAR + 1.2); const q = V(mix(from.x, foot.x, s), 0, mix(from.z, foot.z, s)); q.y = ground(q.x, -q.z); A.root.position.copy(q); face(A, cot.g.position.x, cot.g.position.z, 9); A.back = true; stand(A, t, { floor }); hold(A, s > .7 ? [bar(-1, 1), bar(-1, 0)] : [null, null], { sink: .05, bend: .22 });
          const e = ease(T0.pull + 1.2, T0.out, t), side0 = inVan(C[1] * 1.0, 0, REAR + 1.05), hd = wp(cot.g, 0, 0, 1.46), n = V(mix(side0.x, hd.x, e), 0, mix(side0.z, hd.z, smooth(.1, .7, e))); n.y = ground(n.x, -n.z); B.root.position.copy(n); face(B, cot.g.position.x, cot.g.position.z - (e > .5 ? .6 : 0), 8); stand(B, t, { floor }); const railZ = clamp(B.body.worldToLocal(V(0, 0, 0)).z, 0, 0), rail = wp(cot.deck, C[1] * .33 * -1, .74, .3); hold(B, e < .55 ? [rail, rail.clone().add(V(0, 0, -.25))] : [bar(1, 0), bar(1, 1)], { sink: .04, bend: .2 });
        }
        else if (t < T0.down + .3 && t >= T0.out) { const dip = low * .3 * (1 - ease(T0.down, T0.down + .3, t)); carry(A, t, -1, false, dip); carry(B, t, 1, false, dip); }
        else if (t < T0.lift && t > T0.out) {
          // Tala: A pega em cima da maca e prende na perna; B segura a cabeça
          const go2 = prog(T0.down + .3, T0.down + 1.4, t), ba = [-.62, .72], bb = [-.12, -1.42]; const a0 = onSnow(1), sA = [rest[0], 1.46], sB = [rest[0], -1.46];
          if (go2 < 1) { walk(A, [sA, [.1, 1.75], ba], go2, t); walk(B, [sB, bb], go2, t); } else { const d1 = Math.min(prog(T0.down + 1.4, T0.down + 2.1, t), prog(T0.lift, T0.lift - .55, t)); A.root.position.copy(at(...ba)); face(A, at(.1, .5).x, at(.1, .5).z); kneel(A, t, { down: d1, floor, lean: .75 }); if (d1 > .5) hold(A, [wp(splint, 0, .1 * hero.u, .06), wp(splint, 0, .42 * hero.u, .06)]); B.root.position.copy(at(...bb)); face(B, H.x, H.z - .4); kneel(B, t, { down: d1, floor, lean: .8 }); if (d1 > .5) hold(B, [wp(hero.head, -.13, 0, 0), wp(hero.head, .13, 0, 0)]); }
        }
        else if (t >= T0.lift && t < T0.up - .5) {
          // Levantam juntos pelos ombros e pelas pernas, um passo de lado, e deitam na maca
          const m = ease(T0.lift + .5, T0.bed - .2, t), x = mix(0, rest[0], m), s = ease(T0.lift, T0.lift + .45, t) * (1 - ease(T0.up - 1.1, T0.up - .5, t)), done = ease(T0.bed, T0.bed + .6, t); [[A, mix(1.2, 1.32, 1), 1], [B, -1.2 * Math.max(.86, uk), -1]].forEach(([r, d, e]) => { r.root.position.copy(at(x, d * (e > 0 ? Math.max(.8, uk) : 1))); face(r, r.root.position.x, r.root.position.z + e, 10); stand(r, t, { floor }); const L = hero.bone, q = e > 0 ? [wp(L.footL), wp(L.footR)] : [wp(L.armL), wp(L.armR)]; q.sort((a, b) => (r.body.worldToLocal(a.clone()).x) - (r.body.worldToLocal(b.clone()).x)); const belt = cot.belts[e > 0 ? 0 : 1], c = wp(cot.deck, .1, .62 + .24 * uk, belt.position.z); hold(r, done > .5 ? [c, c.clone().add(V(.12, 0, 0))] : q.map(o => o.add(V(0, -.05, 0))), { sink: .36 * s * (1 - .3 * Math.sin(m * PI)), bend: .95 * s }); });
        }
        else if (t >= T0.up - .5 && t < T0.back) { const dip = low * .3 * ease(T0.up - .5, T0.up - .2, t); carry(B, t, 1, true, dip); carry(A, t, -1, true, dip); }
        else if (t >= T0.back && t < T0.shut) {
          // B sobe primeiro e guia a cabeceira; A empurra pelos pés
          const u = prog(T0.back, T0.load, t), hd = wp(cot.g, 0, 0, 1.46), y0 = ground(hd.x, -hd.z), inn = van.g.worldToLocal(hd.clone()).z, on = smooth(REAR + .75, REAR + .3, inn) * .5 + smooth(REAR + .25, REAR - .25, inn) * .5, stay = ease(T0.load - .2, T0.load + .9, t), seat = inVan(-.62, FLOOR, 1.06), w = V(mix(hd.x, seat.x, stay), 0, mix(hd.z, seat.z, stay)), fl = inVan(0, FLOOR, clamp(inn, 0, REAR)); B.root.position.set(w.x, mix(y0, Math.max(y0, fl.y), on), w.z); const f = stay > .3 ? hero.root : null, aimz = f ? wp(hero.head) : hd.clone().add(V(0, 0, 1)); face(B, aimz.x, aimz.z, 9); stand(B, t); hold(B, stay > .15 ? [null, null] : [bar(1, 0), bar(1, 1)], { sink: .12 * on, bend: .3 * on });
          const foot = wp(cot.g, 0, 0, -1.46), away = ease(T0.load, T0.load + 1.1, t), g1 = inVan(C[0] * 1.1, 0, REAR + 1.5), n = V(mix(foot.x, g1.x, away), 0, mix(foot.z, g1.z, away)); const lim = inVan(0, 0, REAR + .62); if (away <= 0 || n.z > lim.z) n.z = Math.min(n.z, lim.z); n.y = ground(n.x, -n.z); A.root.position.copy(n); if (away < .2) face(A, cot.g.position.x, cot.g.position.z); else { const d0 = grip(0); face(A, d0.x, d0.z, 9); } stand(A, t, { floor }); hold(A, u < 1 ? [bar(-1, 0), bar(-1, 1)] : [null, null], { sink: .04, bend: .2 });
        }
        else if (t >= T0.shut) {
          // Uma porta, depois a outra; entra na cabine e vão embora. B fica lá dentro com você
          const seat = inVan(-.62, FLOOR, 1.06); B.root.position.copy(seat); { const q = wp(hero.head); face(B, q.x, q.z); } stand(B, t); hold(B, [null, null], { sink: .12, bend: .3 }); if (gone) B.root.visible = van.doors.some(q => q.D.rotation.y);
          if (t < T0.shut + .85) swingDoor(A, 0); else if (t < T0.shut + 1.85) { const u = ease(T0.shut + .85, T0.shut + 1.15, t), a = A.root.position.clone(); swingDoor(A, 1); if (u < 1) { A.root.position.lerpVectors(a, A.root.position, 1 - Math.exp(-dt * 9)); } } else { const u = prog(T0.shut + 1.85, T0.end - .9, t); walk(A, [beside(1, .5, REAR + .8), beside(1, 1.8, REAR + .3), beside(1, 1.75, .2)], u, t); if (gone > .4) A.root.visible = u < 1; }
        }

        if (t > T0.exit) medics.forEach(grasp);

        // ---------- você ----------
        const lifted = ease(T0.lift + .3, T0.lift + .8, t), across = ease(T0.lift + .5, T0.bed - .2, t), set = ease(T0.bed - .3, T0.bed, t);
        if (t >= T0.bed && !riding) { riding = true; cot.deck.add(hero.root); hero.root.position.set(0, .62, 0); hero.root.rotation.set(0, 0, 0); }
        if (!riding && t > T0.lift) { const w = wp(cot.deck, 0, .62, 0); hero.root.position.lerpVectors(H, w, across); hero.root.position.y = mix(H.y, w.y, Math.max(across, 0)) + Math.sin(PI * clamp(lifted * .5 + set * .5, 0, 1)) * .3; }
        cot.strap(ease(T0.bed + .5, T0.belt + .4, t)); lie(hero, t, { hurt: t > T0.splint + 2.4 ? .15 : 1 }); wrap();
        // A tala vem deitada na maca e só depois vai para a perna
        const fix = ease(T0.splint + .9, T0.splint + 2.2, t); splint.visible = t > T0.van && (fix > 0 || cot.g.visible);
        if (fix < 1) { hero.body.updateWorldMatrix(true, false); const q = splint.quaternion.clone(), at0 = splint.position.clone(), on = hero.body.worldToLocal(wp(cot.deck, 0, .7, .32)); splint.position.lerpVectors(on, at0, fix); splint.position.y += Math.sin(fix * PI) * .25; qb.setFromEuler(e0.set(PI / 2, 0, 0)); cot.deck.getWorldQuaternion(qa); hero.body.getWorldQuaternion(new T.Quaternion()).invert(); const inv = hero.body.getWorldQuaternion(new T.Quaternion()).invert(); splint.quaternion.copy(inv.multiply(qa).multiply(qb)).slerp(q, fix); }

        // ---------- câmera ----------
        const far = aspect < .8 ? 1.4 : 1, S = [[0, -2.7, -2.0, 1.6, 0, 0, .3], [3.8, -3.6, 4.4, 2.2, .8, -.4, .9], [7.6, -4.2, 5.2, 2.5, 1.9, -3.6, 1.0], [T0.exit - .2, -2.2, -4.4, 1.9, 3.1, -7.6, 1.2], [T0.rear - .6, .3, .6, 1.95, 3.4, -4.8, 1.25], [T0.pull, .2, 1.4, 2.0, 3.3, -3.8, 1.1], [T0.out + .4, -2.6, 3.6, 2.1, 1.6, -1.6, .8], [T0.down, -2.5, 2.7, 1.7, .2, -.1, .45], [T0.splint + .8, -1.9, 2.4, 1.35, .1, .3, .35], [T0.lift, -2.6, 2.7, 1.8, .4, 0, .5], [T0.up, -2.6, 3.0, 2.0, 1.1, -1.0, .8], [T0.back - 1, -.2, 1.6, 2.1, 3.2, -3.6, 1.1], [T0.shut, .3, 1.2, 2.1, 3.4, -4.9, 1.3], [T0.shut + 2, -2.2, 1.6, 2.4, 3.2, -6.2, 1.4]];
        let i = S.length - 1; while (S[i][0] > t) i--; const a = S[i], c = [a[1], a[2]], l = [a[4], a[5]], ex = l[0] + (c[0] - l[0]) * far, ed = l[1] + (c[1] - l[1]) * far; eye.copy(at(ex, ed)); eye.y += a[3] * (far > 1 ? 1.12 : 1); look.copy(at(...l)); look.y += a[6];
        const e = 1 - Math.exp(-dt * 2.1); if (t < .1) { cam.position.copy(eye); aim.copy(look); } cam.position.lerp(eye, e); aim.lerp(look, e); const gy = ground(cam.position.x, -cam.position.z) + .7; if (cam.position.y < gy) cam.position.y = gy; cam.up.set(0, 1, 0); cam.fov = aspect < .8 ? 60 : 47; cam.lookAt(aim);
        world.update(dt, t, cam, H);
      },
      dispose() { for (const o of mine) { scene.remove(o); clean(o); } },
    };
  }

  function room(bg, sky, floor, power, key, from) {
    const scene = new T.Scene(); scene.background = new T.Color(bg); scene.add(new T.HemisphereLight(sky, floor, power)); const l = new T.DirectionalLight('#fff6e8', key); l.position.set(...from); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); l.shadow.bias = -.0006; l.shadow.normalBias = .03; Object.assign(l.shadow.camera, { left: -4, right: 4, top: 4, bottom: -4, near: .1, far: 14 }); scene.add(l); return scene;
  }
  const wall = (scene, w, h, m, x, y, z, ry = 0, rx = 0) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.receiveShadow = true; scene.add(o); return o; };

  // ---------- parte 2: dentro da ambulância ----------
  function inside({ who, outfit, world }) {
    const env = world.env, scene = room('#aab4bb', '#eef3f6', '#7f8a93', .82, .9, [-.5, 1.85, -1.4]), cam = new T.PerspectiveCamera(62, 1, .05, 60), C = K.ambulance.cabin(env); scene.add(C.g); C.look?.(true);
    for (const z of [-.7, 1.0]) { const l = new T.PointLight('#fff6e6', 1.15, 4.5, 1.7); l.position.set(0, 1.8, z); scene.add(l); }
    const hero = K.makeRider(who, null, env, { ...outfit, back: null }), k = hero.u * hero.root.scale.x, cot = K.ambulance.stretcher(k); scene.add(cot.g); cot.deck.add(hero.root); hero.root.position.y = .62; cot.strap(1); const wrap = legWrap(hero, 'tala');
    // Manta sobre o peito, fio do monitor e soro ligados ao ferido
    const wool = mat('#3f6f9c', .98); add(cot.deck, soft(.56 * k, .3 * k, .62 * k, .1 * k), wool, 0, .62 + .1 * k, -.02); add(cot.deck, soft(.575 * k, .06 * k, .12 * k, .03 * k), mat('#e9eef2', .98), 0, .62 + .245 * k, .3 * k);
    C.hose([[.74, .98, .48], [.55, .93, .35], [.36, .93, .32], [.16 * k, .62 + .27 * k, .3 * k]], C.dark, .005); C.hose([[-.42, 1.6, .42], [-.44, 1.2, .4], [-.4, .92, .3], [-.31 * k, .62 + .1 * k, .12 * k]], C.clear, .005);
    const medics = [['socorrista2', null, .62], ['socorrista', 'gorro', -.36]].map(([id, helmet, z], i) => { const r = K.makeRider('adulto', null, env, people[id], { lite: true, helmet, pack: false }); scene.add(r.root); r.root.position.set(-.8, 0, z); r.root.rotation.y = -Math.PI / 2 + (i ? -.1 : .1); return r; });
    const flash = new T.PointLight('#ff3a24', 0, 3.4, 1.6); flash.position.set(.95, 1.5, -1.5); scene.add(flash); let siren = 0;
    return { scene, camera: cam, length: 9, caption: t => t < 4.5 ? 'Dentro da ambulância, a caminho do hospital.' : 'A tala segura a perna. Falta pouco.', update(t, dt, aspect) {
      C.view.offset.x = t * .22; C.screen.draw(t); const bump = Math.sin(t * 9) * .005 + Math.sin(t * 23) * .0025, sway = Math.sin(t * 1.4) * .02; C.drip.rotation.z = Math.sin(t * 2.6) * .08; flash.intensity = Math.floor(t * 6) % 4 === 0 ? 1.1 : 0; if (t > siren) { siren = t + 1.1; K.sound.siren(.2); K.sound.beep(); }
      const lean = smooth(1, 2.4, t) * (1 - smooth(5.6, 7, t)), knee = smooth(2.2, 3.6, t) * (1 - smooth(7.4, 8.6, t)); lie(hero, t, { raise: .28, hurt: 0 }); wrap();
      sit(medics[0], t, { seat: .47, reach: [[-.13, mix(.7, .95, lean), mix(-.38, -.58, lean)], [.2, mix(.7, .9, lean), mix(-.36, -.56, lean)]], look: mix(.35, Math.sin(t * .7) * .2, lean), nod: mix(.05, .35, lean) });
      sit(medics[1], t, { seat: .47, reach: [[-.14, mix(.66, .8, knee), mix(-.36, -.55, knee)], [.14, mix(.66, .8, knee), mix(-.36, -.57, knee)]], look: mix(-.3, 0, knee), nod: mix(.1, .4, knee) });
      const tall = aspect < .8, near = (1 - k) * 1.0; cam.fov = tall ? 72 : 62; cam.position.set((tall ? .2 : .34) + sway, 1.62 - near * .25 + bump, -1.95 + near + t * .035); cam.up.set(sway * .6, 1, 0); cam.lookAt(-.06, (tall ? .74 : .88) + bump * 2, .6);
    }, dispose() { clean(scene); } };
  }

  // ---------- parte 3: hospital ----------
  function hospital({ who }) {
    const scene = room('#e8eef0', '#ffffff', '#b7b0a4', 1.5, 1.7, [2.6, 3.2, -1.2]), cam = new T.PerspectiveCamera(50, 1, .05, 60), paint = mat('#dfe9e6', .95), steel = mat('#c9ced6', .3, .7), white = mat('#f4f6f7', .7), dark = mat('#2a303a', .6), wood = mat('#b98c5e', .7);
    wall(scene, 6, 6, mat('#c4cdd0', .5), 0, 0, 0, 0, -Math.PI / 2); wall(scene, 6, 2.8, paint, 0, 1.4, 1.75, Math.PI); wall(scene, 6, 2.8, paint, -2.3, 1.4, 0, Math.PI / 2); wall(scene, 6, 2.8, paint, 2.5, 1.4, 0, -Math.PI / 2); wall(scene, 6, 6, white, 0, 2.8, 0, 0, Math.PI / 2);
    add(scene, box(6, .9, .02), mat('#8fbab3', .9), 0, .45, 1.735); add(scene, box(6, .05, .05), wood, 0, .92, 1.72); add(scene, box(.02, .9, 6), mat('#8fbab3', .9), -2.285, .45, 0);
    // Janela com a montanha
    const view = drawn(512, 384, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6fa8e0'); g.addColorStop(1, '#dcebf7'); c.fillStyle = g; c.fillRect(0, 0, w, h); const hill = (col, pts) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); pts.forEach(p => c.lineTo(...p)); c.lineTo(w, h); c.fill(); }; hill('#aac2d8', [[0, 230], [90, 160], [160, 210], [260, 70], [350, 190], [420, 140], [512, 220]]); hill('#ffffff', [[205, 145], [260, 70], [312, 145], [286, 132], [262, 158], [236, 134]]); hill('#eef5fa', [[0, 300], [140, 262], [300, 300], [512, 250]]); for (let i = 0; i < 18; i++) { const x = (i * 97) % 512, s = 40 + (i * 23) % 40; c.fillStyle = '#2a5242'; c.beginPath(); c.moveTo(x, 330 - s); c.lineTo(x - s * .26, 336); c.lineTo(x + s * .26, 336); c.fill(); } });
    add(scene, box(1.72, 1.22, .05), white, -1.25, 1.72, 1.735); wall(scene, 1.58, 1.08, new T.MeshBasicMaterial({ map: view }), -1.25, 1.72, 1.7, Math.PI); add(scene, box(.04, 1.1, .03), white, -1.25, 1.72, 1.69);
    // Radiografia no painel de luz: tíbia e fíbula com a fratura
    const xray = drawn(256, 384, (c, w, h) => { c.fillStyle = '#0b1a26'; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(128, 190, 20, 128, 190, 200); g.addColorStop(0, 'rgba(110,160,190,.45)'); g.addColorStop(1, 'rgba(20,50,70,0)'); c.fillStyle = g; c.fillRect(30, 0, 196, h); c.lineCap = 'round'; c.shadowColor = '#bfe6ff'; c.shadowBlur = 10; const bone = (a, wd) => { c.strokeStyle = '#d9eef8'; c.lineWidth = wd; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[2], a[3]); c.stroke(); }; bone([112, 48, 114, 186], 30); bone([128, 206, 116, 336], 28); bone([166, 66, 164, 178], 11); bone([172, 194, 160, 334], 11); c.fillStyle = '#d9eef8'; for (const [x, y, a, b] of [[116, 40, 38, 20], [118, 344, 32, 18]]) { c.beginPath(); c.ellipse(x, y, a, b, 0, 0, 7); c.fill(); } c.shadowBlur = 0; c.strokeStyle = '#ff6a3c'; c.lineWidth = 5; c.beginPath(); c.ellipse(140, 194, 62, 38, 0, 0, 7); c.stroke(); });
    add(scene, soft(.66, .92, .06, .03), white, .95, 1.72, 1.72); wall(scene, .56, .82, new T.MeshBasicMaterial({ map: xray }), .95, 1.72, 1.68, Math.PI);
    // Cama com encosto erguido
    const hero = K.makeRider(who, null, null, people.pijama, { helmet: null, pack: false }), k = hero.root.scale.x, u = hero.u * k, raise = 1; scene.add(hero.root); hero.root.position.set(0, .66, -.2); hero.boots.forEach(b => b.g.visible = false); const wrap = legWrap(hero, 'gesso');
    add(scene, soft(.96, .14, 1.35, .05), white, 0, .585, -.72); const rest = new T.Group(); rest.position.set(0, .6, -.1); rest.rotation.x = -.72; scene.add(rest); add(rest, soft(.96, .13, .95, .05), white, 0, -.01, .46); add(rest, soft(.62, .13, .36, .06), mat('#fbfcfd', .95), 0, .1, .5 * u + .14);
    for (const s of [-1, 1]) { add(scene, tube(.02, 2.05), steel, s * .5, .48, -.35, Math.PI / 2); for (const z of [-1.3, .55]) { add(scene, tube(.022, .45), steel, s * .47, .25, z); add(scene, tube(.06, .035), dark, s * .47, .06, z, 0, 0, Math.PI / 2); } } add(scene, soft(1.0, .5, .05, .04), wood, 0, .72, -1.44);
    const quilt = mat('#4f8f9c', .95); add(scene, soft(.44 * u + .1, .17 * u + .03, 1.0 * u, .07), quilt, -.17 * u - .02, .73, -.2 - .5 * u); add(scene, soft(.62 * u, .2 * u, .34 * u, .08), quilt, 0, .75, -.24);
    // Tipoia que segura a perna
    add(scene, tube(.02, 2.0), steel, .13, 1.1, .82); add(scene, tube(.018, 2.1), steel, .13, 2.1, -.2, Math.PI / 2); const rope = add(scene, tube(.005, 1, 6), white), sling = add(scene, new T.TorusGeometry(.105 * u, .02 * u, 8, 22), mat('#8fbab3', .9));
    const screen = K.ambulance.heart(), stand1 = add(scene, tube(.018, 1.35), steel, -.85, .68, .75), mon = add(scene, soft(.44, .34, .1, .03), dark, -.85, 1.42, .75, 0, -.35); wall(mon, .38, .26, new T.MeshBasicMaterial({ map: screen.map }), 0, 0, -.053, Math.PI);
    add(scene, soft(.45, .6, .4, .03), wood, 1.0, .3, .75); add(scene, tube(.05, .16, 16, .06), mat('#5fa8b8', .3), 1.0, .68, .72); for (let i = 0; i < 6; i++) { const a = i * 1.05; add(scene, tube(.005, .24, 5), mat('#3d7a48'), 1 + Math.sin(a) * .04, .86, .72 + Math.cos(a) * .04, Math.cos(a) * .25, 0, -Math.sin(a) * .25); add(scene, new T.SphereGeometry(.04, 10, 8), mat(['#e8b93a', '#d8574a', '#f0f0ea'][i % 3], .9), 1 + Math.sin(a) * .08, .98, .72 + Math.cos(a) * .08); }
    const doctor = K.makeRider('adulto', null, null, people.medico, { lite: true, helmet: null, pack: false }); scene.add(doctor.root); doctor.root.position.set(1.12, 0, -.35); const clip = add(doctor.body, soft(.24, .015, .32, .006), wood, 0, 1.13, -.37, .5);
    const friend = K.makeRider('adulto', null, null, people.amigo, { lite: true, helmet: null, pack: false }); scene.add(friend.root); friend.root.position.set(-1.02, 0, -.15); friend.root.rotation.y = -1.45; add(scene, soft(.46, .06, .46, .02), wood, -1.06, .43, -.15); for (const s of [-1, 1]) for (const z of [-1, 1]) add(scene, tube(.018, .42), steel, -1.06 + s * .19, .21, -.15 + z * .19);
    let beep = 0; const foot = V(0, 0, 0);
    return { scene, camera: cam, length: 11, caption: t => t < 4 ? 'No hospital, a radiografia confirma: perna quebrada.' : t < 7.8 ? 'Gesso colocado. Nada de esqui por seis semanas.' : 'Alta! Agora é se recuperar na sua mansão.', update(t, dt, aspect) {
      screen.draw(t); if (t > beep) { beep = t + 1; K.sound.beep(); }
      lie(hero, t, { raise, up: .3 }); wrap(); foot.copy(hero.bone.footR.position).lerp(hero.bone.shinR.position, .3).multiplyScalar(k).add(hero.root.position); sling.position.copy(foot); rope.position.set(foot.x, (foot.y + 2.08) / 2 + .05, foot.z); rope.scale.y = 2.08 - foot.y - .1;
      doctor.root.rotation.y = mix(1.35, 1.15, smooth(3, 5, t)); stand(doctor, t, { arms: 'prancheta', look: Math.sin(t * .8) * .25, nod: .28 }); sit(friend, t, { seat: .44, look: Math.sin(t * .6) * .2 - .1, nod: .05, reach: t > 8 ? [[-.1, .95 + Math.sin(t * 9) * .03, -.4], [.12, .95 - Math.sin(t * 9) * .03, -.4]] : null });
      const tall = aspect < .8, a = mix(-.22, .16, smooth(0, 11, t)), R = tall ? 3.3 : 3.05; cam.fov = tall ? 56 : 50; cam.position.set(Math.sin(a) * R, 1.75, -.1 - Math.cos(a) * R * .95); cam.lookAt(tall ? 0 : .03, tall ? .82 : .98, .1);
    }, dispose() { clean(scene); } };
  }

  function clean(o) { o.traverse(m => { m.skeleton?.dispose(); m.geometry?.dispose(); for (const x of [m.material].flat()) if (x) { if (!x.map?.userData.keep) x.map?.dispose(); x.dispose(); } m.shadow?.dispose?.(); }); }

  // Sequência completa. onPart avisa a troca de cena (para o corte), onEnd devolve o jogador à pista
  // ---------- levantar depois de um tombo leve ----------
  const snap = r => { const S = r.S, c = a => a.map(v => v.clone()); return { hip: S.hip.clone(), q: S.q.clone(), bend: S.bend.clone(), look: S.look.clone(), hand: ['L', 'R'].map(s => r.bone['hand' + s].position.clone()), elbow: c(S.elbow), foot: ['L', 'R'].map(s => r.bone['foot' + s].position.clone()), knee: c(S.knee), sole: c(S.sole) }; };
  function blend(r, a, b, e) {
    const S = r.S; S.free = true; S.hip.lerpVectors(a.hip, b.hip, e); for (const k of ['q', 'bend', 'look']) S[k].slerpQuaternions(a[k], b[k], e);
    for (const k of ['hand', 'elbow', 'foot', 'knee']) S[k].forEach((v, i) => v.lerpVectors(a[k][i], b[k][i], e)); S.sole.forEach((v, i) => v.slerpQuaternions(a.sole[i], b.sole[i], e)); r.solve(S);
  }
  // g de 0 (de bruços na neve) a 1 (esquiando). calm: já está de pé, só calça. Quem move o equipamento é o jogo
  const Q0 = new T.Quaternion(), P0 = V(0, 0, 0);
  function rise(r, g, t, { spins = 1, side = 1, calm = false } = {}) {
    const B = r.body, u = r.u, low = () => kneel(r, t, { down: 1, lean: 1, reach: [[-.24 * u, .16 * u, -.5 * u], [.24 * u, .16 * u, -.5 * u]] }), tall = () => stand(r, t, { arms: 'frente', nod: .45 }), ride = () => r.update({ crouch: .3, turn: 0 }, 1, t);
    const reset = () => { B.position.set(0, 0, 0); B.rotation.set(0, 0, 0); }; let a, b, e;
    if (g < .3 && !calm) {
      r.tumble(1, spins, side); a = snap(r); const q = B.quaternion.clone(), p = B.position.clone(); reset(); low(); b = snap(r); e = smooth(.03, .3, g);
      blend(r, a, b, e); B.quaternion.slerpQuaternions(q, Q0, e); B.position.lerpVectors(p, P0, e); return;
    }
    reset();
    if (g < .44) { if (calm) { tall(); a = snap(r); low(); b = snap(r); blend(r, a, b, smooth(.3, .44, g)); } else low(); return; }
    if (g < .66) { low(); a = snap(r); tall(); blend(r, a, snap(r), smooth(.46, .64, g)); return; }
    tall(); a = snap(r); ride(); b = snap(r); blend(r, a, b, smooth(.84, 1, g));
    const S = r.S; [[0, .67, .77], [1, .76, .86]].forEach(([i, p, q]) => { const h = Math.sin(Math.PI * clamp((g - p) / (q - p), 0, 1)); S.foot[i].y += h * .16 * u; S.foot[i].z -= h * .05 * u; r.turnTo(S.sole[i], h * .35); }); if (g < .95) r.solve(S); // um pé de cada vez na fixação
  }

  K.people = people; K.kit = { V, mat, box, tube, add, soft, drawn, wall, mix, clean, legWrap, hang, base }; K.pose = { stand, sit, lie, kneel, rise };
  K.makeRescue = function (ctx, { onCaption, onPart, onEnd }) {
    const makers = [slope, inside, hospital, ], CUT = .45; let i = 0, t = 0, part = makers[0](ctx), said = '', over = false;
    const say = s => { if (s !== said) onCaption(said = s, i, makers.length); };
    return {
      get over() { return over; }, get part() { return i; }, get time() { return t; }, get scene() { return part.scene; }, get camera() { return part.camera; },
      step(dt, aspect) {
        if (over) return; t += dt;
        if (t > part.length) { if (i === makers.length - 1) { over = true; onEnd(); return; } part.dispose(); part = makers[++i](ctx); t = dt; onPart(i); }
        if (part.length - t < CUT) onPart(-1); say(part.caption(t)); part.camera.aspect = aspect; part.update(t, dt, aspect); part.camera.updateProjectionMatrix();
      },
      end() { over = true; part.dispose(); },
    };
  };
})();
