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
    const legs = g.v / L; g.run = smooth(2.3, 3.2, legs); g.amp = mix(clamp(.52 + .42 * legs, .5, 1.22), clamp(.35 + .15 * legs, .6, 1.1), g.run); g.cycle = mix(G.walk.cycle, G.run.cycle, g.run) * L * g.amp; if (d < .6) g.phase += d / g.cycle; return g;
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
  function stretcher(k = 1) { // colchão com topo em y = .62
    const g = new T.Group(), m = mat('#c9ced6', .35, .7); add(g, soft(.56, .1, 1.95, .04), mat('#28303f', .8), 0, .57, .02); add(g, soft(.4, .08, .28, .035), mat('#eef1f4', .9), 0, .65, .78);
    for (const s of [-1, 1]) { add(g, tube(.018, 2.5), m, s * .3, .52, 0, Math.PI / 2); for (const z of [-.7, .7]) { add(g, tube(.014, .55), m, s * .27, .27, z, .25 * Math.sign(z)); add(g, tube(.07, .04), mat('#20242c'), s * .27, .07, z * 1.1, 0, 0, Math.PI / 2); } }
    for (const z of [-.42, .3]) add(g, soft(.6 * k, .012, .06, .005), mat('#d23b2a'), 0, .62 + .235 * k, z * k);
    return g;
  }

  // Furgão de resgate com correntes nas rodas. Frente em -z; a porta lateral aberta fica no lado open (+1 = +x)
  function ambulance(env, open = 1) {
    const g = new T.Group(), paint = mat('#f6f7f8', .22, .05, { envMap: env, envMapIntensity: .9 }), glass = mat('#0f1820', .05, .55, { envMap: env, envMapIntensity: 1.2 }), black = mat('#17191e', .75), chrome = mat('#c3c9d1', .22, .9, { envMap: env }), seam = mat('#9aa1ab', .8), rubber = mat('#1d1f23', .95), lampOn = mat('#fff', .1, 0, { emissive: '#fff0c8', emissiveIntensity: 2.2 });
    const WH = [-1.78, 1.72], R = .39, s = new T.Shape(); s.moveTo(2.72, .5); s.lineTo(2.74, 2.35); s.quadraticCurveTo(2.73, 2.62, 2.45, 2.64); s.lineTo(-.5, 2.64); s.quadraticCurveTo(-.78, 2.62, -.95, 2.42); s.lineTo(-1.72, 1.52); s.quadraticCurveTo(-1.8, 1.44, -2.0, 1.4); s.lineTo(-2.45, 1.27); s.quadraticCurveTo(-2.72, 1.17, -2.76, .92); s.lineTo(-2.76, .5);
    for (const z of WH) { s.lineTo(z - .5, .5); s.absarc(z, .44, .49, Math.PI - .12, .12, true); s.lineTo(z + .5, .5); } s.lineTo(2.72, .5);
    const hull = new T.ExtrudeGeometry(s, { depth: 1.76, bevelSize: .09, bevelThickness: .11, bevelSegments: 5, curveSegments: 14 }); hull.translate(0, 0, -.88); hull.rotateY(-Math.PI / 2); add(g, hull, paint); add(g, box(1.7, .3, 5.0), black, 0, .52, 0); add(g, box(1.86, 1.0, 4.4), rubber, 0, .85, .1);
    const panel = (pts, m, x, thick = .015) => { const q = new T.ExtrudeGeometry(new T.Shape(pts.map(p => new T.Vector2(...p))), { depth: thick, bevelEnabled: false }); q.rotateY(-Math.PI / 2); return add(g, q, m, x > 0 ? x + thick : x, 0, 0); };
    add(g, soft(1.72, .03, 1.12, .012), glass, 0, 2.06, -1.41, -.863).castShadow = false; for (const x of [-.4, .35]) add(g, box(.02, .02, .75), black, x, 1.86, -1.63, -.863, .5 * Math.sign(x + .1)); add(g, box(1.8, .05, .1), black, 0, 1.6, -1.8);
    // Frente: grade, faróis, para-choque, placa e o nome espelhado para ler no retrovisor
    add(g, soft(1.1, .2, .06, .04), black, 0, .98, -2.84); for (let i = 0; i < 3; i++) add(g, box(1.02, .014, .02), chrome, 0, .92 + i * .055, -2.875); add(g, soft(1.98, .3, .3, .09), black, 0, .62, -2.76); add(g, box(.42, .12, .02), mat('#e8e8e4'), 0, .62, -2.92);
    const name = (w, h, m) => new T.Mesh(new T.PlaneGeometry(w, h), mat('#fff', .5, 0, { map: sign('AMBULÂNCIA', '#f6f7f8', '#cf2f22'), ...m })); const bonnet = name(1.15, .2, { side: T.BackSide }); bonnet.position.set(0, 1.4, -2.33); bonnet.rotation.set(-1.29, 0, 0); g.add(bonnet);
    // Faixas refletivas em xadrez
    const band = drawn(1024, 64, (c, w, h) => { for (let i = 0; i < 24; i++) for (let k = 0; k < 2; k++) { c.fillStyle = (i + k) % 2 ? '#d42a1f' : '#f3e24a'; c.fillRect(i * w / 24, k * h / 2, w / 24, h / 2); } });
    for (const x of [-1, 1]) {
      const X = x * .993; add(g, soft(.36, .2, .1, .05), lampOn, x * .72, 1.03, -2.8, 0, x * .25); add(g, soft(.12, .16, .2, .03), mat('#e8852a', .3), x * .95, 1.04, -2.66); const beam = new T.SpotLight('#fff1cc', 14, 22, .5, .7, 1.6); beam.position.set(x * .7, 1.05, -2.9); beam.target.position.set(x * .9, 0, -9); g.add(beam, beam.target);
      panel([[-.62, 2.36], [-.9, 2.3], [-1.55, 1.57], [-1.5, 1.52], [-.62, 1.52]], glass, X); panel([[-.55, 2.36], [-.5, 2.36], [-.5, 1.52], [-.55, 1.52]], black, X);
      const shut = open !== x; if (shut) panel([[.95, 2.32], [.0, 2.32], [.0, 1.68], [.95, 1.68]], glass, X); panel([[2.4, 2.32], [1.45, 2.32], [1.45, 1.95], [2.4, 1.95]], glass, X);
      for (const z of [-.46, -1.36, .98]) add(g, box(.008, 1.6, .014), seam, X, 1.5, z); add(g, box(.03, .04, .2), black, X, 1.38, -.6); if (shut) add(g, box(.03, .04, .2), black, X, 1.38, .1);
      for (const [z, len, out] of shut ? [[.55, 4, 1]] : [[-.76, 1.36, 1], [1.52, 1, 1.1], [2.3, .5, 1]]) { const strip = new T.Mesh(new T.PlaneGeometry(len, .25), mat('#fff', .35, 0, { map: band })); strip.position.set(x * out, 1.12, z); strip.rotation.y = x * Math.PI / 2; g.add(strip); }
      const label = name(shut ? 1.35 : .98, shut ? .26 : .19, {}); label.position.set(x * (shut ? 1.0 : 1.1), 1.66, shut ? 1.85 : 1.52); label.rotation.y = x * Math.PI / 2; g.add(label);
      add(g, soft(.09, .34, .2, .04), black, x * 1.17, 1.72, -1.42); add(g, box(.16, .04, .05), black, x * 1.06, 1.62, -1.4); add(g, box(.14, .05, 2.2), black, x * 1.02, .5, .0);
      add(g, soft(.13, .56, .06, .03), mat('#b01515', .25, 0, { emissive: '#c01010', emissiveIntensity: .9 }), x * .86, 1.4, 2.83); add(g, soft(.7, .6, .02, .05), glass, x * .42, 2.05, 2.825);
    }
    add(g, box(.012, 2.0, .02), seam, 0, 1.6, 2.835); add(g, soft(1.95, .2, .22, .06), black, 0, .56, 2.8); const rear = name(1.1, .2, {}); rear.position.set(0, 1.55, 2.84); g.add(rear);
    // Porta corrida aberta: por ela se vê o interior iluminado
    const cabin = drawn(256, 384, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#fffdf2'); q.addColorStop(.15, '#e4eaec'); q.addColorStop(1, '#6d7a84'); c.fillStyle = q; c.fillRect(0, 0, w, h); c.fillStyle = '#b9c4cb'; for (let i = 0; i < 3; i++) { c.fillRect(14 + i * 78, 52, 70, 76); c.fillStyle = '#93a2ac'; c.fillRect(20 + i * 78, 58, 58, 64); c.fillStyle = '#b9c4cb'; } c.fillStyle = '#d9622b'; c.fillRect(0, 150, w, 14); c.fillStyle = '#2f8f5a'; c.fillRect(196, 210, 34, 130); c.fillStyle = '#2a303a'; c.fillRect(24, 230, 120, 90); c.fillRect(24, 170, 34, 70); c.fillStyle = '#46e07a'; c.fillRect(92, 182, 44, 28); });
    const hole = new T.Mesh(new T.PlaneGeometry(.98, 1.68), new T.MeshBasicMaterial({ map: cabin })); hole.position.set(open * .998, 1.5, .47); hole.rotation.y = open * Math.PI / 2; g.add(hole); add(g, soft(.05, 1.78, 1.05, .02), paint, open * 1.07, 1.52, 1.52); add(g, soft(.02, .4, .8, .01), glass, open * 1.1, 2.12, 1.52); add(g, box(.05, .04, 2.2), chrome, open * 1.02, 2.42, 1.0); add(g, box(.3, .05, .95), black, open * 1.12, .55, .47); const inner = new T.PointLight('#fff2d8', 5, 5, 1.8); inner.position.set(open * 1.5, 2.0, .47); g.add(inner);
    // Teto: giroflex, climatizador e antena
    add(g, soft(1.5, .1, .34, .04), black, 0, 2.76, -.35); const lamps = [-1, 1].map(x => add(g, soft(.58, .15, .3, .06), mat('#8a0d0d', .15, 0, { emissive: '#ff1d12' }), x * .43, 2.87, -.35)); add(g, soft(.24, .13, .28, .05), mat('#f5f5f5', .3), 0, 2.86, -.35); add(g, soft(1.1, .2, .9, .08), paint, 0, 2.82, 1.4); add(g, tube(.008, .7, 5), black, .7, 3.05, .5, .25); for (const x of [-.6, .6]) lamps.push(add(g, soft(.2, .1, .04, .03), mat('#8a0d0d', .2, 0, { emissive: '#ff1d12' }), x, 1.2, -2.86));
    const glow = new T.PointLight('#ff3020', 0, 17, 1.6); glow.position.set(0, 3.3, -.35); g.add(glow);
    // Rodas com corrente: aros nas laterais e elos cruzando o pneu
    const link = mat('#b5bbc4', .32, .9, { envMap: env }), wheels = [];
    for (const x of [-1, 1]) for (const z of WH) {
      const w = new T.Group(); w.position.set(x * .86, .4, z); g.add(w); wheels.push(w); const tyre = new T.LatheGeometry([[.2, -.13], [.34, -.14], [R - .01, -.1], [R, 0], [R - .01, .1], [.34, .14], [.2, .13]].map(p => new T.Vector2(...p)), 28); tyre.rotateZ(Math.PI / 2); add(w, tyre, rubber); add(w, tube(.215, .2, 22), chrome, 0, 0, 0, 0, 0, Math.PI / 2); add(w, tube(.07, .29, 12), black, 0, 0, 0, 0, 0, Math.PI / 2);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(w, tube(.035, .22, 8), black, 0, Math.cos(a) * .14, Math.sin(a) * .14, 0, 0, Math.PI / 2); }
      for (const e of [-.145, .145]) add(w, new T.TorusGeometry(.33, .013, 5, 30), link, e, 0, 0, 0, Math.PI / 2); // aro
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; for (const e of [-1, 1]) { const q = new T.Group(); q.rotation.x = a; w.add(q); add(q, new T.TorusGeometry(.028, .01, 5, 8), link, e * .035, R + .012, 0, Math.PI / 2, 0, e * .5); add(q, box(.09, .02, .024), link, e * .09, R + .006, .02 * e, 0, e * .5); add(q, box(.02, .07, .02), link, e * .142, R - .03, .03 * e); } }
    }
    return { g, roll: m => wheels.forEach(w => { w.rotation.x = -m / R; }), blink: t => { const a = Math.floor(t * 6) % 4; lamps.forEach((l, i) => { l.material.emissiveIntensity = (a < 2) === (i % 2 === 0) && a % 2 === 0 ? 4 : .12; }); glow.intensity = a % 2 ? 5 : 26; } };
  }

  // ---------- parte 1: na pista ----------
  function slope({ world, course, run, who, gear, outfit }) {
    const scene = world.scene, env = world.env, mine = [], put = o => { scene.add(o); mine.push(o); return o; }, ground = world.ground;
    const things = d => [...course.obstacles, ...course.scenery].filter(o => Math.abs(o.d - d) < 40), all = things(run.d);
    const free = (x, d) => all.reduce((m, o) => Math.min(m, Math.hypot(o.x - x, o.d - d) - o.r * o.size), 9), inner = Math.sign(course.center(run.d) - run.x) || 1;
    // Lugar limpo perto da batida, com espaço para a ambulância ao lado
    let best = null;
    for (let dd = -8; dd <= 8; dd += 2) for (let dx = -3; dx <= 21; dx += 2) for (const side of [-1, 1]) {
      const x = run.x + inner * dx, d = run.d + dd, off = Math.abs(x + side * 3 - course.center(d)) / course.width(d); let score = Math.min(3, free(x, d)) * 2 - Math.hypot(dx, dd) * .16 - Math.max(0, off - .75) * 8;
      for (const a of [0, 7, 15, 24]) score += Math.min(2.4, free(x + side * 5, d + a)) * (a ? .8 : 1.6); score += Math.min(2, free(x + side * 2.6, d + .5)) * 3 + Math.min(2, free(x + side * 5, d - 2.5)); score += Math.min(3, free(x - side * 2.5, d - 6)) * 1.2;
      if (!best || score > best.score) best = { x, d, side, score };
    }
    const { x: X, d: D, side } = best, at = (dx, dd) => V(X + dx * side, ground(X + dx * side, D + dd), -(D + dd));
    const tilt = (o, p) => { const d = -p.z, h = .9; o.rotation.order = 'YXZ'; return [Math.atan2(ground(p.x, d + h) - ground(p.x, d - h), 2 * h), Math.atan2(ground(p.x + h, d) - ground(p.x - h, d), 2 * h)]; };
    const floor = (r, f) => { const c = Math.cos(r.root.rotation.y), s = Math.sin(r.root.rotation.y), k = r.root.scale.x, p = r.root.position; return clamp((ground(p.x + (f.x * c + f.z * s) * k, -(p.z - f.x * s * k + f.z * c * k)) - p.y) / k, -.4, .4); };

    const hero = K.makeRider(who, gear, env, outfit); put(hero.root); hero.root.position.copy(at(0, 0)); { const [a, b] = tilt(hero.root, hero.root.position); hero.root.rotation.set(a, 0, b); }
    // Esquis cruzados na neve, acima do ferido: é assim que se sinaliza um acidente na pista
    const mark = put(new T.Group()); mark.position.copy(at(-.5, -3.2)); const k = hero.root.scale.x;
    hero.planks.forEach((p, i) => { const s = hero.planks.length > 1 ? (i ? 1 : -1) : .3, h = new T.Group(); h.rotation.z = s * .38; h.add(p); p.scale.multiplyScalar(k); p.position.set(0, .55 * k, 0); p.rotation.set(Math.PI / 2, 0, 0); mark.add(h); });
    const helper = (o, more) => { const r = K.makeRider('adulto', null, env, people[o], { lite: true, pack: false, ...more }); put(r.root); return r; };
    let step = 1 / 60; const face = (r, x, z) => { const p = r.root.position, want = Math.atan2(p.x - x, p.z - z), now = r.root.rotation.y, d = Math.atan2(Math.sin(want - now), Math.cos(want - now)); r.root.rotation.y = r.turned ? now + d * (1 - Math.exp(-step * 7)) : want; r.turned = true; };
    // Cada pessoa: de onde vem, para onde vai, quando, e o que faz ao chegar
    const H = hero.root.position.clone(), cast = [
      { r: helper('ajuda1'), a: [-7, -9], b: [-.78, -.25], t: [.5, 4.0], do: 'kneel', away: [-1.0, 3.1], reach: [[-.16, .22, -.52], [.14, .22, -.52]] },
      { r: helper('ajuda2', { pack: true }), a: [5, -11], b: [.8, -1.0], t: [1.2, 4.9], do: 'kneel', away: [1.5, -2.1], reach: [[-.14, .28, -.5], [.12, .24, -.55]] },
      { r: helper('ajuda3'), a: [-9, 4], b: [-1.9, 1.9], t: [2.0, 5.6], do: 'acenar' },
    ];
    const medics = [helper('socorrista', { helmet: 'gorro' }), helper('socorrista2', { helmet: null })], van = ambulance(env, side); put(van.g); const cot = stretcher(k * hero.u); put(cot); cot.visible = false;
    const wrap = legWrap(hero, 'tala'), splint = hero.body.children[hero.body.children.length - 1]; splint.visible = false; let onCot = false, siren = 0;
    const stop = [5.0, .55], cam = new T.PerspectiveCamera(50, 1, .1, 2600), look = V(0, 0, 0), eye = V(0, 0, 0);
    // Vai de a até b desacelerando no fim; olha para onde anda
    const go = (r, a, b, u, t, opt) => { const e = u + (1 - (1 - u) ** 2 - u) * .55, p = at(mix(a[0], b[0], e), mix(a[1], b[1], e)); r.root.position.copy(p); r.root.visible = true; if (u < .93) face(r, p.x + (b[0] - a[0]) * side, p.z - (b[1] - a[1])); else face(r, H.x, H.z); stand(r, t, { floor, ...opt }); };
    return {
      scene, camera: cam, length: 19.5,
      caption: t => t < 3.4 ? 'Tombo feio! Parece que a perna quebrou.' : t < 6.4 ? 'Quem passava parou para ajudar.' : t < 13.8 ? 'A ambulância chegou.' : 'Perna imobilizada. Vamos para o hospital.',
      update(t, dt, aspect) {
        step = dt; for (const c of cast) {
          const u = clamp((t - c.t[0]) / (c.t[1] - c.t[0]), 0, 1), aside = c.do === 'acenar' ? 0 : clamp((t - 9.6) / 2.2, 0, 1); c.r.root.visible = t > c.t[0];
          if (u < 1) { go(c.r, c.a, c.b, u, t); continue; }
          if (aside > 0) { go(c.r, c.b, c.away, aside, t, { nod: .3 }); if (aside >= 1) face(c.r, H.x, H.z); continue; }
          c.r.root.position.copy(at(...c.b)); face(c.r, H.x, H.z);
          if (c.do === 'kneel') kneel(c.r, t, { down: (t - c.t[1]) / .85, reach: c.reach, floor }); else { if (t < 9.6) face(c.r, at(stop[0], 20).x, at(stop[0], 20).z); stand(c.r, t, { arms: t < 6.4 ? 'telefone' : t < 9.4 ? 'acenar' : 'cintura', nod: t > 9.6 ? .25 : 0, floor }); }
        }
        // Ambulância sobe a pista e para ao lado
        const v = 1 - (1 - clamp((t - 4.6) / 4.4, 0, 1)) ** 2, p = at(stop[0], mix(46, stop[1], v)); van.g.visible = t > 4.6; van.g.position.copy(p); van.blink(t);
        const h = 1.8, slopeZ = Math.atan2(ground(p.x, -p.z - h) - ground(p.x, -p.z + h), 2 * h), slopeX = Math.atan2(ground(p.x + 1, -p.z) - ground(p.x - 1, -p.z), 2); van.g.rotation.order = 'YXZ';
        van.g.rotation.set(slopeZ, Math.PI, -slopeX); // sobe a pista de frente
        van.roll((v - 1) * 45); if (v < .995) van.g.position.y += Math.sin(t * 21) * .012;
        if (v < 1 && v > 0 && Math.random() < dt * 40) for (const s of [-1, 1]) world.puff(p.x + s * .9, p.y, p.z - 1.7, s * .8, 1.6, -4 * (1 - v) - 1, 3, 1.2, .5, .9);
        if (t > 4.6 && t < 10 && t > siren) { siren = t + 1.1; K.sound.siren(clamp(v, .25, 1)); }
        // Socorristas descem, imobilizam a perna e levam na maca
        const lift = t >= 14, w = smooth(14.4, 18.8, t), m = clamp((t - 9.3) / 2.3, 0, 1);
        medics.forEach(r => r.root.visible = t > 9.3);
        if (!lift && t > 9.3) medics.forEach((r, i) => { const b = i ? [.85, .75] : [-.75, .5], a = i ? [3.7, .6] : [3.6, 2.4]; if (m < 1) go(r, a, b, m, t); else { r.root.position.copy(at(...b)); face(r, H.x, H.z - .55); kneel(r, t, { down: (t - 11.6) / .8, floor, reach: [[-.17, .22, -.5], [.17, .22, -.5]] }); } });
        splint.visible = t > 12.7; cot.visible = lift;
        if (lift) {
          if (!onCot) { onCot = true; cot.add(hero.root); hero.root.position.set(0, .62, 0); hero.root.rotation.set(0, 0, 0); }
          const c = at(mix(.4, 2.6, w), .55), dir = side > 0 ? -Math.PI / 2 : Math.PI / 2; cot.position.copy(c); cot.rotation.y = dir; // pés primeiro, em direção à porta
          medics.forEach((r, i) => { const z = i ? 1.42 : -1.42, x = c.x - side * z; r.root.position.set(x, ground(x, -c.z), c.z); r.root.rotation.y = dir; stand(r, t, { floor }); const S = r.S; S.free = true; S.hand.forEach((o, j) => o.set((j ? 1 : -1) * .3, .56 + c.y - r.root.position.y, i ? -.27 : .16)); r.solve(S); });
        }
        lie(hero, t, { hurt: lift ? 0 : t > 12.7 ? .25 : 1 }); wrap();
        // Câmera: começa perto, abre para a chegada da ambulância e volta para a maca
        const wide = smooth(4.2, 6.6, t) * (1 - smooth(9.6, 12, t) * .55), far = aspect < .8 ? 1.45 : 1, a = -.95 + t * .018, R = mix(3.6, 7.6, wide) * far, ex = Math.sin(a) * R, ed = -Math.cos(a) * R;
        eye.copy(at(ex, ed)); eye.y = Math.max(eye.y + mix(1.25, 2.3, wide), H.y + mix(1.7, 2.5, wide)); look.copy(at(mix(0, 1.7, wide) + (lift ? .9 : 0), mix(.1, 1.6, wide))); look.y += mix(.25, .9, wide);
        const e = 1 - Math.exp(-dt * 3); if (t < .1) { cam.position.copy(eye); this.aim = look.clone(); } cam.position.lerp(eye, e); this.aim.lerp(look, e); cam.up.set(0, 1, 0); cam.fov = aspect < .8 ? 58 : 46; cam.lookAt(this.aim);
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
    const env = world.env, scene = room('#cfd8de', '#fdfeff', '#a3adb6', 1.35, 1.1, [-.5, 1.9, -1.6]), cam = new T.PerspectiveCamera(62, 1, .05, 60), shiny = (c, rough = .35, m = 0, more) => mat(c, rough, m, { envMap: env, envMapIntensity: .45, ...more });
    const shell = shiny('#eef1f2', .32), door = shiny('#dfe4e7', .3), steel = shiny('#c9ced6', .2, .9), dark = mat('#23282f', .7), grey = mat('#8d98a2', .7), orange = shiny('#e0622a', .4), red = shiny('#c32a22', .45), clear = shiny('#dff1f5', .05, 0, { transparent: true, opacity: .32 });
    // Piso antiderrapante, paredes e teto com cantos arredondados
    const grip = drawn(256, 256, (c, w) => { c.fillStyle = '#59636d'; c.fillRect(0, 0, w, w); c.fillStyle = '#6d7883'; for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { c.save(); c.translate(x * 16 + 8, y * 16 + 8); c.rotate((x + y) % 2 ? .8 : -.8); c.fillRect(-5, -1.6, 10, 3.2); c.restore(); } }); grip.wrapS = grip.wrapT = T.RepeatWrapping; grip.repeat.set(3, 6);
    wall(scene, 2.3, 4.8, mat('#fff', .7, 0, { map: grip }), 0, 0, 0, 0, -Math.PI / 2);
    const arch = new T.Shape(); arch.moveTo(-1.14, 0); arch.lineTo(-1.14, 1.6); arch.quadraticCurveTo(-1.14, 2.02, -.72, 2.02); arch.lineTo(.72, 2.02); arch.quadraticCurveTo(1.14, 2.02, 1.14, 1.6); arch.lineTo(1.14, 0); arch.lineTo(1.24, 0); arch.lineTo(1.24, 2.14); arch.lineTo(-1.24, 2.14); arch.lineTo(-1.24, 0);
    const tubeShell = new T.ExtrudeGeometry(arch, { depth: 4.8, bevelEnabled: false, curveSegments: 10 }); tubeShell.translate(0, 0, -2.4); add(scene, tubeShell, shell).castShadow = false; wall(scene, 2.4, 2.1, shell, 0, 1.0, 2.0, Math.PI);
    for (const x of [-.34, .34]) add(scene, soft(.16, .02, 3.4, .008), mat('#fff', .4, 0, { emissive: '#f7fbff', emissiveIntensity: 1.5 }), x, 2.012, -.1).castShadow = false; for (const z of [-1.2, -.2, .8, 1.7]) add(scene, box(2.28, .008, .012), grey, 0, 2.016, z).castShadow = false; add(scene, soft(.3, .03, .3, .012), grey, 0, 2.01, 1.1); const lamp = new T.PointLight('#fff6e6', 2.6, 5, 1.6); lamp.position.set(0, 1.85, .2); scene.add(lamp);
    // Janelas com a paisagem correndo, moldura de borracha
    const view = drawn(1024, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fbce6'); g.addColorStop(.6, '#e6eff7'); c.fillStyle = g; c.fillRect(0, 0, w, h); const wave = (y, a, b, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 8) c.lineTo(x, y + Math.sin(x / w * 12.566) * a + Math.sin(x / w * 43.98) * b + Math.sin(x / w * 138.2) * b * .4); c.lineTo(w, h); c.fill(); }; wave(112, 30, 13, '#b4c9dd'); wave(150, 14, 9, '#d3e0ec'); c.filter = 'blur(1.6px)'; for (let i = 0; i < 46; i++) { const x = (i * 157.3) % 990 + 16, s = 40 + (i * 37) % 70, y = 214 + (i * 13) % 14; c.fillStyle = ['#1f3d31', '#29503f', '#35604c'][i % 3]; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x, y - s + k * s * .2); c.lineTo(x - s * (.1 + k * .055), y - s * .62 + k * s * .2); c.lineTo(x + s * (.1 + k * .055), y - s * .62 + k * s * .2); c.fill(); } c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.moveTo(x, y - s); c.lineTo(x - s * .07, y - s * .78); c.lineTo(x + s * .05, y - s * .8); c.fill(); } wave(226, 3, 2, '#f4f8fc'); });
    view.wrapS = T.RepeatWrapping; view.repeat.x = .3; const pane = new T.MeshBasicMaterial({ map: view }), windowOn = (s, z, w) => { add(scene, soft(.03, .52, w + .1, .014), dark, s * 1.135, 1.36, z).castShadow = false; wall(scene, w, .43, pane, s * 1.115, 1.36, z, -s * Math.PI / 2); };
    windowOn(1, -1.15, .95); windowOn(-1, -.75, 1.05); add(scene, soft(.86, .44, .03, .014), dark, 0, 1.5, 1.99); wall(scene, .78, .36, pane, 0, 1.5, 1.965, Math.PI);
    // Lado direito: armários com portas transparentes e material, bancada, gavetas
    add(scene, soft(.36, .5, 1.9, .03), door, .97, 1.66, .85); for (let i = 0; i < 4; i++) { const z = .13 + i * .48; add(scene, soft(.012, .4, .42, .005), clear, .782, 1.66, z).castShadow = false; add(scene, box(.014, .09, .016), steel, .772, 1.62, z + .17); for (let k = 0; k < 5; k++) add(scene, soft(.1, .06 + (i * 7 + k * 5) % 4 * .022, .058, .01), mat(['#f4f4f0', '#5f9fd0', '#e8b93a', '#d9584a', '#79b58a'][(i * 2 + k) % 5], .7), .83, 1.505, z - .15 + k * .073); add(scene, box(.1, .008, .42), steel, .84, 1.46, z); }
    add(scene, soft(.46, .86, 1.55, .035), door, .91, .43, 1.12); add(scene, soft(.5, .035, 1.6, .012), orange, .9, .875, 1.12); for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) { add(scene, soft(.012, .22, .46, .005), shell, .676, .3 + k * .3, .62 + i * .5); add(scene, box(.02, .018, .16), steel, .665, .37 + k * .3, .62 + i * .5); }
    // Oxigênio preso à parede, com régua de saída e mangueira
    add(scene, new T.CapsuleGeometry(.085, .62, 6, 18), shiny('#2f8f5a', .3, .25), 1.0, .5, .1); add(scene, tube(.03, .1, 10), steel, 1.0, .92, .1); for (const y of [.3, .68]) add(scene, box(.2, .03, .2), steel, 1.04, y, .1); add(scene, soft(.03, .1, .7, .012), steel, 1.12, 1.18, -.12); for (let i = 0; i < 3; i++) add(scene, tube(.026, .05, 12), mat(['#2f8f5a', '#e8b93a', '#f4f4f4'][i], .4), 1.09, 1.18, -.34 + i * .22, 0, 0, Math.PI / 2);
    const hero = K.makeRider(who, null, env, outfit), k = hero.u * hero.root.scale.x, cot = stretcher(k), hose = (pts, m, th = .007) => add(scene, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V(...p))), 30, th, 6), m); scene.add(hero.root, cot); hero.root.position.y = .62; const wrap = legWrap(hero, 'tala');
    // Monitor na bancada, bolsa vermelha, caixas de luva, cadeado de parede
    const screen = heart(), mon = add(scene, soft(.4, .3, .16, .035), shiny('#e8ecee', .4), .84, 1.055, .62, 0, Math.PI - .75), face = wall(mon, .29, .2, new T.MeshBasicMaterial({ map: screen.map }), -.025, .015, .082); add(mon, box(.3, .03, .06), dark, 0, .165, 0); for (let i = 0; i < 4; i++) add(mon, tube(.012, .012, 10), mat(['#d9584a', '#e8b93a', '#79b58a', '#5f9fd0'][i]), .155, .08 - i * .045, .085, Math.PI / 2); wall(mon, .29, .2, face.material, -.025, .015, -.082, Math.PI);
    add(scene, soft(.3, .22, .36, .06), red, .9, 1.0, 1.45); add(scene, soft(.31, .03, .06, .01), mat('#f3f3ee'), .9, 1.02, 1.45); add(scene, new T.TorusGeometry(.07, .012, 6, 16, Math.PI), dark, .9, 1.11, 1.45); hose([[.78, .98, .55], [.55, .95, .35], [.36, .93, .32], [.16 * k, .62 + .27 * k, .3 * k]], dark, .005);
    // Corrimão, soro com câmara de gotejo e tubo até o braço
    add(scene, tube(.014, 2.6), steel, -.42, 1.9, .1, Math.PI / 2); for (const z of [-1.1, .1, 1.3]) add(scene, tube(.01, .12, 8), steel, -.42, 1.95, z); const drip = new T.Group(); drip.position.set(-.42, 1.88, .42); scene.add(drip); add(drip, new T.TorusGeometry(.02, .004, 5, 12), steel); add(drip, soft(.13, .23, .045, .03), clear, 0, -.15, 0); add(drip, soft(.11, .13, .035, .025), shiny('#bfe3ee', .1, 0, { transparent: true, opacity: .55 }), 0, -.19, 0); add(drip, box(.08, .05, .003), mat('#fff'), 0, -.12, .024); add(drip, tube(.012, .06, 10), clear, 0, -.3, 0); hose([[-.42, 1.55, .42], [-.44, 1.2, .4], [-.4, .92, .3], [-.31 * k, .62 + .1 * k, .12 * k]], clear, .005);
    // Manta dobrada e poltrona do socorrista com cinto; mala e capacete no chão
    add(cot, soft(.56 * k, .3 * k, .72 * k, .1 * k), mat('#3f6f9c', .98), 0, .62 + .1 * k, -.02); add(cot, soft(.575 * k, .06 * k, .12 * k, .03 * k), mat('#e9eef2', .98), 0, .62 + .245 * k, .32 * k); for (const x of [-1, 1]) add(cot, tube(.012, .8, 8), steel, x * .31, .74, .1, Math.PI / 2);
    add(scene, soft(.46, .12, .5, .05), dark, -.86, .42, .62); add(scene, soft(.1, .62, .48, .045), dark, -1.07, .78, .62); add(scene, soft(.1, .2, .3, .045), dark, -1.07, 1.2, .62); add(scene, box(.3, .34, .3), grey, -.88, .18, .62); add(scene, box(.012, .56, .045), red, -1.01, .8, .45, 0, 0, .06); add(scene, soft(.38, .3, .56, .07), red, -.88, .16, -.45); add(scene, box(.02, .31, .06), mat('#f0f0ea'), -.69, .16, -.45);
    const medic = K.makeRider('adulto', null, env, people.socorrista2, { lite: true, helmet: null, pack: false }); scene.add(medic.root); medic.root.position.set(-.8, 0, .62); medic.root.rotation.y = -Math.PI / 2 + .1;
    const flash = new T.PointLight('#ff3a24', 0, 3.4, 1.6); flash.position.set(.95, 1.5, -1.5); scene.add(flash); let siren = 0;
    return { scene, camera: cam, length: 9, caption: t => t < 4.5 ? 'Dentro da ambulância, a caminho do hospital.' : 'A tala segura a perna. Falta pouco.', update(t, dt, aspect) {
      view.offset.x = t * .22; screen.draw(t); const bump = Math.sin(t * 9) * .005 + Math.sin(t * 23) * .0025, sway = Math.sin(t * 1.4) * .02; drip.rotation.z = Math.sin(t * 2.6) * .08; flash.intensity = Math.floor(t * 6) % 4 === 0 ? 1.4 : 0; if (t > siren) { siren = t + 1.1; K.sound.siren(.2); K.sound.beep(); }
      const lean = smooth(1, 2.4, t) * (1 - smooth(5.6, 7, t)); lie(hero, t, { raise: .28, hurt: 0 }); wrap(); sit(medic, t, { seat: .47, reach: [[-.13, mix(.7, .95, lean), mix(-.38, -.58, lean)], [.2, mix(.7, .9, lean), mix(-.36, -.56, lean)]], look: mix(.35, Math.sin(t * .7) * .2, lean), nod: mix(.05, .35, lean) });
      const tall = aspect < .8, near = (1 - k) * 1.2; cam.fov = tall ? 68 : 60; cam.position.set((tall ? .3 : .42) + sway, 1.55 - near * .25 + bump, -1.95 + near + t * .04); cam.up.set(sway * .6, 1, 0); cam.lookAt(-.06, (tall ? .78 : .9) + bump * 2, .6);
    }, dispose() { clean(scene); } };
  }
  // Monitor de batimentos, desenhado ao vivo
  function heart() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 176; const g = c.getContext('2d'), map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; const wave = p => p > .4 && p < .44 ? -.25 : p >= .44 && p < .48 ? 1 : p >= .48 && p < .52 ? -.4 : p > .62 && p < .74 ? Math.sin((p - .62) / .12 * Math.PI) * .25 : 0;
    return { map, draw(t) { g.fillStyle = '#071318'; g.fillRect(0, 0, 256, 176); g.strokeStyle = '#46e07a'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x < 256; x += 3) { const y = 70 - wave(((x / 128 + t) % 1 + 1) % 1) * 46; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); g.fillStyle = '#46e07a'; g.font = '700 40px Barlow,sans-serif'; g.fillText('78', 12, 162); g.fillStyle = '#6cc5f0'; g.fillText('98%', 150, 162); map.needsUpdate = true; } };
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
    const screen = heart(), stand1 = add(scene, tube(.018, 1.35), steel, -.85, .68, .75), mon = add(scene, soft(.44, .34, .1, .03), dark, -.85, 1.42, .75, 0, -.35); wall(mon, .38, .26, new T.MeshBasicMaterial({ map: screen.map }), 0, 0, -.053, Math.PI);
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

  K.people = people; K.kit = { V, mat, box, tube, add, soft, drawn, wall, mix, clean, legWrap, hang, base }; K.pose = { stand, sit, lie, kneel, ambulance, rise };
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
