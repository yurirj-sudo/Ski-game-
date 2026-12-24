// Tombo feio: pessoas param para ajudar, a ambulância leva o jogador e ele passa pelo hospital.
// Tudo é encenação: quem pula ou assiste até o fim volta para a pista inteiro.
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
    ajuda2: { jacket: '#6a4b8c', yoke: '#3a2a50', pants: '#3b4250', helmet: '#1f2229', skis: '#b3202c', skin: '#8a5a3c', hair: '#17110d' },
    ajuda3: { jacket: '#d3a12a', yoke: '#5a4414', pants: '#30343e', helmet: '#3b6ea8', skis: '#176a80' },
    socorrista: { jacket: '#e4581b', yoke: '#e9e4d8', pants: '#23314f', helmet: '#23314f', skis: '#fff', gloves: '#3f6fb0' },
    socorrista2: { jacket: '#e4581b', yoke: '#e9e4d8', pants: '#23314f', helmet: '#23314f', skis: '#fff', gloves: '#3f6fb0', skin: '#7a4e35', hair: '#15100c' },
    medico: { jacket: '#f2f5f7', yoke: '#f2f5f7', pants: '#2f7f86', helmet: '#2f7f86', skis: '#fff', gloves: '#c08a68', boots: '#e8ecef' },
    amigo: { jacket: '#2f6b4a', yoke: '#1c3a2b', pants: '#2a2d35', helmet: '#8c2f39', skis: '#fff' },
    pijama: { jacket: '#a9cbe0', yoke: '#a9cbe0', pants: '#a9cbe0', helmet: '#f4f4ee', skis: '#fff', gloves: '#c08a68' },
  };

  // ---------- posturas ----------
  const hang = (S, i, s, x, y, z) => S.hand[i].set(s * x, y, z);
  function base(r) { const S = r.S; S.free = false; S.bend.identity(); S.look.identity(); r.turnTo(S.q, 0); r.poles?.forEach(p => p.visible = false); return S; }
  // Parado ou andando. arms: solto, acenar, telefone, frente (segurando algo), braços cruzados perto do peito
  function stand(r, t, { walk = 0, arms = 'solto', look = 0, nod = 0, floor = null } = {}) {
    const S = base(r), u = r.u, w = Math.min(1, walk), a = t * 7.5;
    S.hip.set(0, r.sole + r.LEG * (.985 - w * .035) + Math.abs(Math.sin(a)) * .02 * w, 0); r.turnTo(S.q, -.03 - w * .1, Math.sin(a) * .1 * w); r.turnTo(S.bend, -.04 + Math.sin(t * 1.6) * .012, -Math.sin(a) * .2 * w); r.turnTo(S.look, -nod, look);
    let low = 0;
    [-1, 1].forEach((s, i) => {
      const p = a + (i ? Math.PI : 0), up = Math.max(0, Math.cos(p)) * w; S.foot[i].set(s * .095 * u, r.sole + up * .13 * u, -Math.sin(p) * .3 * w * u); S.knee[i].set(s * .15, 0, -1); r.turnTo(S.sole[i], -up * .3, -s * .16);
      if (floor) { const g = floor(r, S.foot[i]); S.foot[i].y += g; low = Math.min(low, g); }
      hang(S, i, s, .07 * u, -.51 * u, (Math.sin(p) * .22 * w - .06) * u); S.elbow[i].set(s * .5, -.2, 1);
      if (arms === 'acenar') { hang(S, i, s, (.2 + Math.sin(t * 7 + i * .5) * .14) * u, .47 * u, -.08 * u); S.elbow[i].set(s, .1, .2); }
      if (arms === 'frente') { hang(S, i, s, .02 * u, -.46 * u, -.2 * u); }
      if (arms === 'prancheta') { hang(S, i, s, -.1 * u, -.24 * u, -.3 * u); S.elbow[i].set(s, -.6, .4); }
    });
    if (arms === 'telefone') { S.hand[1].set(-.02 * u, .13 * u, -.1 * u); S.elbow[1].set(.8, -.8, -.3); }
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

  // Ambulância de montanha: furgão com esteiras. Frente em -z
  function ambulance(env) {
    const g = new T.Group(), white = mat('#f4f6f8', .28, .05, { envMap: env, envMapIntensity: .8 }), glass = mat('#16222f', .08, .6, { envMap: env }), black = mat('#1a1d23', .85), red = mat('#cf2f22', .4);
    const s = new T.Shape([[2.55, .75], [2.55, 2.62], [2.45, 2.75], [-1.0, 2.75], [-1.75, 1.72], [-2.5, 1.5], [-2.62, 1.3], [-2.62, .75]].map(p => new T.Vector2(...p)));
    const hull = new T.ExtrudeGeometry(s, { depth: 1.86, bevelSize: .07, bevelThickness: .07, bevelSegments: 3 }); hull.translate(0, 0, -.93); hull.rotateY(-Math.PI / 2); add(g, hull, white); // perfil no plano zy
    const wind = add(g, box(1.7, .03, 1.02), glass, 0, 2.27, -1.45, -.945); wind.castShadow = false;
    for (const x of [-1, 1]) {
      const side = x * 1.005; add(g, box(.02, .56, .8), glass, side, 2.05, -.75); add(g, box(.02, .5, .9), glass, side, 2.12, 1.75); add(g, box(.02, .2, 5.0), red, side, 1.42, -.02); add(g, box(.02, .05, 5.0), mat('#f2b61e', .4), side, 1.27, -.02);
      const label = new T.Mesh(new T.PlaneGeometry(1.5, .3), mat('#fff', .5, 0, { map: sign('AMBULÂNCIA', '#f4f6f8', '#cf2f22') })); label.position.set(x > 0 ? 1.1 : -1.02, 1.7, 1.5); label.rotation.y = x * Math.PI / 2; g.add(label);
      const track = new T.Shape(); track.absarc(1.95, .42, .4, -Math.PI / 2, Math.PI / 2); track.absarc(-1.95, .42, .4, Math.PI / 2, Math.PI * 1.5); const tg = new T.ExtrudeGeometry(track, { depth: .36, bevelEnabled: false }); tg.rotateY(-Math.PI / 2); add(g, tg, black, x * .82 + .18, 0, 0);
      for (let z = -1.95; z <= 1.96; z += .78) add(g, tube(.3, .05, 20), mat('#8b929c', .4, .6), x * 1.02, .42, z, 0, 0, Math.PI / 2);
      for (let z = -2; z <= 2; z += .25) add(g, box(.38, .05, .05), black, x * .82, .01, z);
      add(g, box(.34, .16, .05), mat('#fff', .2, 0, { emissive: '#fff3d0', emissiveIntensity: 1.6 }), x * .7, 1.18, -2.71); add(g, box(.14, .3, .04), mat('#a01515', .3, 0, { emissive: '#7a0c0c' }), x * .85, 1.3, 2.63);
    }
    // Porta lateral aberta (lado +x): vão iluminado e folha corrida para trás
    add(g, box(.03, 1.6, 1.05), mat('#53626d', .9, 0, { emissive: '#8d7a55', emissiveIntensity: .5 }), 1.012, 1.78, .35).castShadow = false; add(g, box(.05, 1.68, 1.1), white, 1.06, 1.8, 1.45); add(g, box(.03, .5, .75), glass, 1.09, 2.15, 1.45); add(g, box(.25, .06, 1.0), black, 1.12, .72, .35);
    add(g, soft(1.3, .13, .3, .05), mat('#2a2e36', .5), 0, 2.86, -.7);
    const lamps = [-1, 1].map(x => add(g, soft(.5, .15, .26, .06), mat('#a00', .2, 0, { emissive: '#ff2418' }), x * .36, 2.93, -.7)); const glow = new T.PointLight('#ff3a24', 0, 16, 1.6); glow.position.set(0, 3.3, -.7); g.add(glow);
    return { g, blink: t => { const a = Math.floor(t * 5) % 2; lamps.forEach((l, i) => l.material.emissiveIntensity = a === i ? 3 : .15); glow.intensity = Math.floor(t * 5) % 2 ? 26 : 8; } };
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
    const face = (r, x, z) => { const p = r.root.position; r.root.rotation.y = Math.atan2(p.x - x, p.z - z); };
    // Cada pessoa: de onde vem, para onde vai, quando, e o que faz ao chegar
    const H = hero.root.position.clone(), cast = [
      { r: helper('ajuda1'), a: [-7, -9], b: [-.78, -.25], t: [.6, 3.0], do: 'kneel', away: [-1.0, 3.1], reach: [[-.16, .22, -.52], [.14, .22, -.52]] },
      { r: helper('ajuda2', { pack: true }), a: [5, -11], b: [.8, -1.0], t: [1.6, 4.2], do: 'kneel', away: [1.5, -2.1], reach: [[-.14, .28, -.5], [.12, .24, -.55]] },
      { r: helper('ajuda3'), a: [-9, 4], b: [-1.9, 1.9], t: [2.4, 5.2], do: 'acenar' },
    ];
    const medics = [helper('socorrista', { helmet: false }), helper('socorrista2', { helmet: false })], van = ambulance(env); put(van.g); const cot = stretcher(k * hero.u); put(cot); cot.visible = false;
    const wrap = legWrap(hero, 'tala'), splint = hero.body.children[hero.body.children.length - 1]; splint.visible = false; let onCot = false, siren = 0;
    const stop = [5.2, .9], cam = new T.PerspectiveCamera(50, 1, .1, 2600), look = V(0, 0, 0), eye = V(0, 0, 0);
    const go = (r, a, b, u, t, opt) => { const p = at(mix(a[0], b[0], u), mix(a[1], b[1], u)); r.root.position.copy(p); r.root.visible = true; const q = at(b[0], b[1]); if (u < 1) face(r, q.x + (b[0] - a[0]) * side * .01, q.z - (b[1] - a[1]) * .01); stand(r, t, { walk: u < 1 ? 1 : 0, floor, ...opt }); };
    return {
      scene, camera: cam, length: 19.5,
      caption: t => t < 3.4 ? 'Tombo feio! Parece que a perna quebrou.' : t < 6.4 ? 'Quem passava parou para ajudar.' : t < 13.8 ? 'A ambulância chegou.' : 'Perna imobilizada. Vamos para o hospital.',
      update(t, dt, aspect) {
        for (const c of cast) {
          const u = clamp((t - c.t[0]) / (c.t[1] - c.t[0]), 0, 1), aside = c.do === 'acenar' ? 0 : smooth(9.6, 10.8, t); c.r.root.visible = t > c.t[0];
          if (u < 1) { go(c.r, c.a, c.b, u, t); continue; }
          if (aside > 0) { go(c.r, c.b, c.away, aside, t, { nod: .3 }); if (aside >= 1) face(c.r, H.x, H.z); continue; }
          c.r.root.position.copy(at(...c.b)); face(c.r, H.x, H.z);
          if (c.do === 'kneel') kneel(c.r, t, { down: (t - c.t[1]) / .6, reach: c.reach, floor }); else { if (t < 9.6) face(c.r, at(stop[0], 20).x, at(stop[0], 20).z); stand(c.r, t, { arms: t < 9.2 ? 'acenar' : 'solto', nod: t > 9.6 ? .3 : 0, floor }); }
        }
        // Ambulância sobe a pista e para ao lado
        const v = 1 - (1 - clamp((t - 4.6) / 4.4, 0, 1)) ** 2, p = at(stop[0], mix(46, stop[1], v)); van.g.visible = t > 4.6; van.g.position.copy(p); van.blink(t);
        const h = 1.8, slopeZ = Math.atan2(ground(p.x, -p.z - h) - ground(p.x, -p.z + h), 2 * h), slopeX = Math.atan2(ground(p.x + 1, -p.z) - ground(p.x - 1, -p.z), 2); van.g.rotation.order = 'YXZ';
        // O lado da porta (+x do carro) fica virado para o ferido: sobe de frente ou de ré conforme o lado
        const back = side > 0; van.g.rotation.set(back ? slopeZ : -slopeZ, back ? Math.PI : 0, (back ? -1 : 1) * slopeX);
        if (v < 1 && v > 0 && Math.random() < dt * 40) for (const s of [-1, 1]) world.puff(p.x + s, p.y, p.z, s * 1.5, 1.2, 1, 2, 1, .5, .9);
        if (t > 4.6 && t < 10 && t > siren) { siren = t + 1.1; K.sound.siren(clamp(v, .25, 1)); }
        // Socorristas descem, imobilizam a perna e levam na maca
        const lift = t >= 14, w = smooth(14.4, 18.8, t), m = clamp((t - 9.3) / 2.2, 0, 1);
        medics.forEach(r => r.root.visible = t > 9.3);
        if (!lift && t > 9.3) medics.forEach((r, i) => { const b = i ? [.85, .75] : [-.75, .5], a = [3.6, i ? .4 : 1.4]; if (m < 1) go(r, a, i ? b : [-.75, 1.7 - m * 1.2], m, t); else { r.root.position.copy(at(...b)); face(r, H.x, H.z - .55); kneel(r, t, { down: (t - 11.5) / .6, floor, reach: [[-.17, .22, -.5], [.17, .22, -.5]] }); } });
        splint.visible = t > 12.7; cot.visible = lift;
        if (lift) {
          if (!onCot) { onCot = true; cot.add(hero.root); hero.root.position.set(0, .62, 0); hero.root.rotation.set(0, 0, 0); }
          const c = at(mix(.4, 2.6, w), .55), dir = side > 0 ? -Math.PI / 2 : Math.PI / 2; cot.position.copy(c); cot.rotation.y = dir; // pés primeiro, em direção à porta
          medics.forEach((r, i) => { const z = i ? 1.42 : -1.42, x = c.x - side * z; r.root.position.set(x, ground(x, -c.z), c.z); r.root.rotation.y = dir; stand(r, t, { walk: w > 0 && w < 1 ? .8 : 0, floor }); const S = r.S; S.free = true; S.hand.forEach((o, j) => o.set((j ? 1 : -1) * .3, .56 + c.y - r.root.position.y, i ? -.27 : .16)); r.solve(S); });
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
  function inside({ who, outfit }) {
    const scene = room('#dfe7ec', '#ffffff', '#aeb8c2', 2.3, 1.5, [-.6, 2.4, -1.4]), cam = new T.PerspectiveCamera(62, 1, .05, 60), cream = mat('#eceff1', .6), grey = mat('#b9c2ca', .6), steel = mat('#c9ced6', .3, .7), dark = mat('#2a303a', .7);
    wall(scene, 2.3, 4.6, mat('#79848f', .8), 0, 0, 0, 0, -Math.PI / 2); wall(scene, 2.3, 4.6, cream, 0, 1.95, 0, 0, Math.PI / 2); wall(scene, 4.6, 1.95, cream, -1.15, .975, 0, Math.PI / 2); wall(scene, 4.6, 1.95, cream, 1.15, .975, 0, -Math.PI / 2); wall(scene, 2.3, 1.95, cream, 0, .975, 2.0, Math.PI);
    add(scene, box(.5, .03, 2.8), mat('#fff', .4, 0, { emissive: '#f4fbff', emissiveIntensity: 1.3 }), 0, 1.93, .3).castShadow = false;
    // Paisagem correndo nas janelas
    const view = drawn(1024, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fbce6'); g.addColorStop(.6, '#dbe9f5'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#b8cde0'; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 32) c.lineTo(x, 118 + Math.sin(x / w * 12.566) * 34 + Math.sin(x / w * 43.98) * 14); c.lineTo(w, h); c.fill(); c.fillStyle = '#f2f7fb'; c.fillRect(0, 190, w, 66); for (let i = 0; i < 26; i++) { const x = (i * 157) % 980 + 22, s = 50 + (i * 37) % 60; c.fillStyle = i % 3 ? '#23473a' : '#2f5a49'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x, 205 - s + k * s * .22); c.lineTo(x - s * (.14 + k * .07), 205 - s * .55 + k * s * .24); c.lineTo(x + s * (.14 + k * .07), 205 - s * .55 + k * s * .24); c.fill(); } } });
    view.wrapS = T.RepeatWrapping; view.repeat.x = .45; const pane = new T.MeshBasicMaterial({ map: view });
    for (const s of [-1, 1]) { wall(scene, 1.3, .5, pane, s * 1.14, 1.42, s < 0 ? -.35 : -.9, -s * Math.PI / 2); const f = add(scene, soft(.04, .6, 1.4, .02), dark, s * 1.165, 1.42, s < 0 ? -.35 : -.9); f.castShadow = false; }
    const cab = wall(scene, .9, .42, pane, 0, 1.5, 1.985, Math.PI); add(scene, soft(1.0, .52, .03, .04), dark, 0, 1.5, 2.012);
    for (const s of [-1, 1]) wall(scene, 4.6, .1, mat('#d9622b', .6), s * 1.145, .98, 0, -s * Math.PI / 2); wall(scene, 2.3, .1, mat('#d9622b', .6), 0, .98, 1.99, Math.PI);
    // Armários, cilindro, monitor, soro
    for (let i = 0; i < 3; i++) { add(scene, soft(.34, .36, .62, .03), grey, .97, 1.66, .1 + i * .66); add(scene, box(.012, .04, .2), dark, .795, 1.6, .1 + i * .66); } add(scene, soft(.42, .8, 1.2, .04), grey, .92, .4, 1.35);
    add(scene, new T.CapsuleGeometry(.09, .5, 6, 14), mat('#2f8f5a', .35, .2), .98, .42, .45); const screen = heart(), mon = add(scene, soft(.36, .28, .1, .03), dark, .8, .98, 1.25, 0, Math.PI - .5); wall(mon, .3, .21, new T.MeshBasicMaterial({ map: screen.map }), 0, 0, .052); wall(mon, .3, .21, mon.children[0].material, 0, 0, -.052, Math.PI);
    add(scene, tube(.012, 2.1), steel, -1.0, 1.86, 0, Math.PI / 2); const drip = new T.Group(); drip.position.set(-.55, 1.88, .5); scene.add(drip); add(drip, box(.5, .015, .015), steel, -.2, 0, 0); add(drip, soft(.13, .22, .04, .03), mat('#e6f3f7', .15, 0, { transparent: true, opacity: .75 }), 0, -.2, 0); add(drip, tube(.004, .75, 6), mat('#dfeef3'), 0, -.67, 0);
    const hero = K.makeRider(who, null, null, outfit), k = hero.u * hero.root.scale.x, cot = stretcher(k); scene.add(hero.root, cot); hero.root.position.y = .62; const wrap = legWrap(hero, 'tala');
    add(cot, soft(.56 * k, .3 * k, .78 * k, .1 * k), mat('#d8a531', .95), 0, .62 + .1 * k, .0);
    const medic = K.makeRider('adulto', null, null, people.socorrista2, { lite: true, helmet: false, pack: false }); scene.add(medic.root); medic.root.position.set(-.78, 0, .62); medic.root.rotation.y = -Math.PI / 2; add(scene, soft(.42, .44, .5, .04), dark, -.9, .22, .62);
    let siren = 0;
    return { scene, camera: cam, length: 8, caption: t => t < 4 ? 'Dentro da ambulância, a caminho do hospital.' : 'A tala segura a perna. Falta pouco.', update(t, dt, aspect) {
      view.offset.x = t * .34; screen.draw(t); const bump = Math.sin(t * 9) * .006 + Math.sin(t * 23) * .003, sway = Math.sin(t * 1.4) * .02; drip.rotation.z = Math.sin(t * 2.6) * .09; if (t > siren) { siren = t + 1.1; K.sound.siren(.22); K.sound.beep(); }
      lie(hero, t, { raise: .28, hurt: 0 }); wrap(); sit(medic, t, { seat: .44, reach: [[-.14, .92, -.52], [.2, .86, -.5]], look: Math.sin(t * .7) * .3, nod: .3 });
      const tall = aspect < .8; near = (1 - k) * 1.3; cam.fov = tall ? 66 : 58; cam.position.set((tall ? .42 : .62) + sway, 1.52 - near * .3 + bump, -1.85 + near + t * .035); cam.up.set(sway * .6, 1, 0); cam.lookAt(-.1, (tall ? .7 : .8) + bump * 2, .5);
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
    const hero = K.makeRider(who, null, null, people.pijama, { helmet: false, pack: false }), k = hero.root.scale.x, u = hero.u * k, raise = 1; scene.add(hero.root); hero.root.position.set(0, .66, -.2); hero.boots.forEach(b => b.g.visible = false); const wrap = legWrap(hero, 'gesso');
    add(scene, soft(.96, .14, 1.35, .05), white, 0, .585, -.72); const rest = new T.Group(); rest.position.set(0, .6, -.1); rest.rotation.x = -.72; scene.add(rest); add(rest, soft(.96, .13, .95, .05), white, 0, -.01, .46); add(rest, soft(.62, .13, .36, .06), mat('#fbfcfd', .95), 0, .1, .5 * u + .14);
    for (const s of [-1, 1]) { add(scene, tube(.02, 2.05), steel, s * .5, .48, -.35, Math.PI / 2); for (const z of [-1.3, .55]) { add(scene, tube(.022, .45), steel, s * .47, .25, z); add(scene, tube(.06, .035), dark, s * .47, .06, z, 0, 0, Math.PI / 2); } } add(scene, soft(1.0, .5, .05, .04), wood, 0, .72, -1.44);
    const quilt = mat('#4f8f9c', .95); add(scene, soft(.44 * u + .1, .17 * u + .03, 1.0 * u, .07), quilt, -.17 * u - .02, .73, -.2 - .5 * u); add(scene, soft(.62 * u, .2 * u, .34 * u, .08), quilt, 0, .75, -.24);
    // Tipoia que segura a perna
    add(scene, tube(.02, 2.0), steel, .13, 1.1, .82); add(scene, tube(.018, 2.1), steel, .13, 2.1, -.2, Math.PI / 2); const rope = add(scene, tube(.005, 1, 6), white), sling = add(scene, new T.TorusGeometry(.105 * u, .02 * u, 8, 22), mat('#8fbab3', .9));
    const screen = heart(), stand1 = add(scene, tube(.018, 1.35), steel, -.85, .68, .75), mon = add(scene, soft(.44, .34, .1, .03), dark, -.85, 1.42, .75, 0, -.35); wall(mon, .38, .26, new T.MeshBasicMaterial({ map: screen.map }), 0, 0, -.053, Math.PI);
    add(scene, soft(.45, .6, .4, .03), wood, 1.0, .3, .75); add(scene, tube(.05, .16, 16, .06), mat('#5fa8b8', .3), 1.0, .68, .72); for (let i = 0; i < 6; i++) { const a = i * 1.05; add(scene, tube(.005, .24, 5), mat('#3d7a48'), 1 + Math.sin(a) * .04, .86, .72 + Math.cos(a) * .04, Math.cos(a) * .25, 0, -Math.sin(a) * .25); add(scene, new T.SphereGeometry(.04, 10, 8), mat(['#e8b93a', '#d8574a', '#f0f0ea'][i % 3], .9), 1 + Math.sin(a) * .08, .98, .72 + Math.cos(a) * .08); }
    const doctor = K.makeRider('adulto', null, null, people.medico, { lite: true, helmet: false, pack: false }); scene.add(doctor.root); doctor.root.position.set(1.12, 0, -.35); const clip = add(doctor.body, soft(.24, .015, .32, .006), wood, 0, 1.13, -.37, .5);
    const friend = K.makeRider('adulto', null, null, people.amigo, { lite: true, helmet: false, pack: false }); scene.add(friend.root); friend.root.position.set(-1.02, 0, -.15); friend.root.rotation.y = -1.45; add(scene, soft(.46, .06, .46, .02), wood, -1.06, .43, -.15); for (const s of [-1, 1]) for (const z of [-1, 1]) add(scene, tube(.018, .42), steel, -1.06 + s * .19, .21, -.15 + z * .19);
    let beep = 0; const foot = V(0, 0, 0);
    return { scene, camera: cam, length: 11, caption: t => t < 4 ? 'No hospital, a radiografia confirma: perna quebrada.' : t < 7.8 ? 'Gesso colocado. Agora é descansar.' : 'Semanas depois, perna nova. De volta à pista!', update(t, dt, aspect) {
      screen.draw(t); if (t > beep) { beep = t + 1; K.sound.beep(); }
      lie(hero, t, { raise, up: .3 }); wrap(); foot.copy(hero.bone.footR.position).lerp(hero.bone.shinR.position, .3).multiplyScalar(k).add(hero.root.position); sling.position.copy(foot); rope.position.set(foot.x, (foot.y + 2.08) / 2 + .05, foot.z); rope.scale.y = 2.08 - foot.y - .1;
      doctor.root.rotation.y = mix(1.35, 1.15, smooth(3, 5, t)); stand(doctor, t, { arms: 'prancheta', look: Math.sin(t * .8) * .25, nod: .28 }); sit(friend, t, { seat: .44, look: Math.sin(t * .6) * .2 - .1, nod: .05, reach: t > 8 ? [[-.1, .95 + Math.sin(t * 9) * .03, -.4], [.12, .95 - Math.sin(t * 9) * .03, -.4]] : null });
      const tall = aspect < .8, a = mix(-.22, .16, smooth(0, 11, t)), R = tall ? 3.3 : 3.05; cam.fov = tall ? 56 : 50; cam.position.set(Math.sin(a) * R, 1.75, -.1 - Math.cos(a) * R * .95); cam.lookAt(tall ? 0 : .03, tall ? .82 : .98, .1);
    }, dispose() { clean(scene); } };
  }

  function clean(o) { o.traverse(m => { m.skeleton?.dispose(); m.geometry?.dispose(); for (const x of [m.material].flat()) if (x) { x.map?.dispose(); x.dispose(); } m.shadow?.dispose?.(); }); }

  // Sequência completa. onPart avisa a troca de cena (para o corte), onEnd devolve o jogador à pista
  K.makeRescue = function (ctx, { onCaption, onPart, onEnd }) {
    const makers = [slope, inside, hospital], CUT = .45; let i = 0, t = 0, part = makers[0](ctx), said = '', over = false;
    const say = s => { if (s !== said) onCaption(said = s, i, makers.length); };
    return {
      get part() { return i; }, get time() { return t; }, get scene() { return part.scene; }, get camera() { return part.camera; },
      step(dt, aspect) {
        if (over) return; t += dt;
        if (t > part.length) { if (i === makers.length - 1) { over = true; onEnd(); return; } part.dispose(); part = makers[++i](ctx); t = dt; onPart(i); }
        if (part.length - t < CUT) onPart(-1); say(part.caption(t)); part.camera.aspect = aspect; part.update(t, dt, aspect); part.camera.updateProjectionMatrix();
      },
      end() { over = true; part.dispose(); },
    };
  };
})();
