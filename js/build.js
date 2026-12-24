// Kit de construção das casas: paredes, vidros, pisos, escadas e móveis. Cada casa (js/houses.js) é uma planta feita com ele.
// x para a direita, z para o fundo; a frente olha para z negativo. Móvel tem a frente em +z local e gira com a (múltiplos de 90°).
(() => {
  const T = THREE, K = SKI, { V, mat, box, tube, add, soft, drawn, wall, mix, clean, legWrap, hang, base } = K.kit, { smooth, clamp } = K, TAU = Math.PI * 2, UP = .12;
  K.people.casa = { jacket: '#59636f', yoke: '#d8d2c6', pants: '#2f3541', helmet: '#333', skis: '#fff', gloves: '#c08a68' };

  // ---------- peças ----------
  const repeat = (t, size) => { t.userData.keep = true; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; t.userData.size = size; return t; };
  const blur = (c, x, y, r, a, b) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
  function woodTexture(tone, boards = 4, gap = .5, along = false) { // tábuas na vertical; along: na horizontal
    const rnd = K.random(boards * 7 + tone.length), base = new T.Color(tone); return repeat(drawn(512, 512, (c, W, H) => {
      if (along) { c.translate(W, 0); c.rotate(Math.PI / 2); } const b = W / boards;
      for (let i = 0; i < boards; i++) for (const cut of [0, 1]) {
        const y0 = cut * H / 2 + (i % 2) * 90 - 90, k = base.clone().multiplyScalar(.82 + rnd() * .36); for (const oy of [0, H]) { c.fillStyle = `#${k.getHexString()}`; c.fillRect(i * b, y0 + oy, b, H / 2); }
        for (let g = 0; g < 15; g++) { const x = i * b + rnd() * b; c.strokeStyle = rnd() < .6 ? 'rgba(30,14,4,.16)' : 'rgba(255,226,180,.10)'; c.lineWidth = .7 + rnd() * 2.2; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + rnd() * 9 - 4, H * .3, x + rnd() * 9 - 4, H * .7, x, H); c.stroke(); }
        c.fillStyle = `rgba(16,8,3,${gap})`; for (const oy of [0, H]) c.fillRect(i * b, y0 + oy, b, 2.5);
      }
      for (let i = 0; i < boards; i++) { c.fillStyle = `rgba(16,8,3,${gap})`; c.fillRect(i * b, 0, 3, H); c.fillStyle = 'rgba(255,235,200,.10)'; c.fillRect(i * b + 3, 0, 2, H); }
      for (let i = 0; i < 5; i++) blur(c, rnd() * W, rnd() * H, 9, 'rgba(38,18,6,.6)', 'rgba(38,18,6,0)');
    }), 1.3);
  }
  const weave = (a, b, size = .16) => repeat(drawn(64, 64, (c, W) => { c.fillStyle = a; c.fillRect(0, 0, W, W); c.fillStyle = b; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((x + y) % 2) c.fillRect(x * 8 + 1, y * 8 + 1, 6, 6); }), size);
  // Aplica a textura em tamanho real, conforme a direção de cada face
  function mapped(g, size) {
    if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const f = i - i % 3, ax = Math.abs(n.getX(f)), ay = Math.abs(n.getY(f)), az = Math.abs(n.getZ(f)), x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = ay > ax && ay > az ? [x, z] : ax > az ? [z, y] : [x, y]; uv.set([q[0] / size, q[1] / size], i * 2); }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
  }
  const slab = (parent, w, h, d, m, x, y, z, rx, ry, rz) => add(parent, mapped(box(w, h, d), m.map?.userData.size || 1), m, x, y, z, rx, ry, rz);
  const shape = (pts, depth, m, parent, x = 0, y = 0, z = 0, ry = 0, holes = []) => { const s = new T.Shape(pts.map(p => new T.Vector2(...p))); for (const h of holes) s.holes.push(new T.Path(h.map(p => new T.Vector2(...p)))); return add(parent, mapped(new T.ExtrudeGeometry(s, { depth, bevelEnabled: false }), m.map?.userData.size || 1), m, x, y, z, 0, ry); };
  const rod = (parent, a, b, r, m) => { const A = V(...a), B = V(...b), o = add(parent, tube(r, 1, 8), m); o.position.copy(A).lerp(B, .5); o.scale.y = A.distanceTo(B); o.quaternion.setFromUnitVectors(V(0, 1, 0), B.sub(A).normalize()); return o; };
  const many = (parent, g, m, list, tint) => { const o = new T.InstancedMesh(g, m, list.length), M = new T.Object3D(); list.forEach((l, i) => { M.position.set(l[0], l[1], l[2]); M.rotation.set(l[3] || 0, l[4] || 0, l[5] || 0); M.scale.set(...(l[6] || [1, 1, 1])); M.updateMatrix(); o.setMatrixAt(i, M.matrix); if (tint) o.setColorAt(i, new T.Color(tint(i))); }); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };

  // Muletas de antebraço: vão da mão ao chão, com a braçadeira no antebraço
  function crutches(r) {
    const grey = mat('#b9c1cb', .3, .7), black = mat('#1e2127', .8), u = r.u, one = [0, 1].map(() => { const g = new T.Group(); r.body.add(g); const pole = add(g, tube(.012 * u, 1, 10), grey), arm = add(g, tube(.011 * u, 1, 10), grey), cuff = add(g, new T.TorusGeometry(.05 * u, .011 * u, 6, 16, 4.6), black), tip = add(g, tube(.022 * u, .05 * u, 10), black), grip = add(g, tube(.018 * u, .12 * u, 10), black); return { pole, arm, cuff, tip, grip }; }), a = V(), b = V(), d = V(), UP = V(0, 1, 0);
    const span = (o, p, q) => { d.subVectors(q, p); o.position.copy(p).addScaledVector(d, .5); o.scale.y = d.length(); o.quaternion.setFromUnitVectors(UP, d.normalize()); };
    return () => ['L', 'R'].forEach((s, i) => { const hand = r.bone['hand' + s].position, fore = r.bone['fore' + s].position, c = one[i]; a.copy(hand); a.y -= .05 * u; b.set(a.x * 1.12, .02, a.z - .1 * u); span(c.pole, b, a); c.tip.position.copy(b); c.tip.quaternion.copy(c.pole.quaternion); c.grip.position.copy(a); c.grip.rotation.set(Math.PI / 2, 0, 0); d.lerpVectors(hand, fore, .85); const e = d.clone(); span(c.arm, a, e); c.cuff.position.copy(e); c.cuff.quaternion.copy(c.arm.quaternion); c.cuff.rotateX(Math.PI / 2); });
  }
  // Fogo: língua de chama animada por ruído, em três planos cruzados
  function fire(parent, x, y, z, w, h) {
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){float x=u.x*2.-1.;float k=n(vec2(x*3.,u.y*2.6-t*2.3))*.6+n(vec2(x*7.,u.y*5.-t*3.7))*.4;float top=(1.-x*x)*(.45+.55*n(vec2(x*2.2+9.,t*1.3)));float f=smoothstep(0.,.55,k+top*1.15-u.y*1.55-.45)*smoothstep(0.,.06,u.y)*(1.-smoothstep(.7,1.,abs(x)));gl_FragColor=vec4(mix(vec3(.9,.13,.01),vec3(1.,.72,.24),smoothstep(.25,.95,f)*(1.15-u.y*.6)),f);
      #include <colorspace_fragment>
      }` });
    for (const [a, s] of [[0, 1], [.7, .85], [-.7, .85]]) { const o = new T.Mesh(new T.PlaneGeometry(w * s, h * s), m); o.position.set(x, y + h * s / 2, z); o.rotation.y = Math.PI / 2 + a; parent.add(o); }
    return m.uniforms.t;
  }
  // Golden dormindo enrolado na frente do fogo
  function dog(parent, x, z, turn) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = turn; parent.add(g); const fur = drawn(128, 128, (c, W) => { c.fillStyle = '#c98e4c'; c.fillRect(0, 0, W, W); for (let i = 0; i < 900; i++) { const a = Math.sin(i * 9.7) * 43758 % 1, b = Math.sin(i * 5.3) * 23421 % 1; c.strokeStyle = i % 2 ? 'rgba(246,214,160,.35)' : 'rgba(110,62,22,.28)'; const X = Math.abs(a) * W, Y = Math.abs(b) * W; c.beginPath(); c.moveTo(X, Y); c.lineTo(X + 3, Y + 11); c.stroke(); } }), m = mat('#fff', 1, 0, { map: fur }), pale = mat('#e9c890', 1), nose = mat('#1b1512', .3), ell = (p, M, a, b, c, X, Y, Z, rx, ry, rz) => { const o = add(p, new T.SphereGeometry(1, 22, 16), M, X, Y, Z, rx, ry, rz); o.scale.set(a, b, c); return o; };
    add(g, tube(.56, .1, 28), mat('#6d5a48', 1), 0, .05, 0); add(g, new T.TorusGeometry(.5, .1, 10, 30), mat('#8a7560', 1), 0, .11, 0, Math.PI / 2); const chest = ell(g, m, .21, .17, .29, .12, .25, .05, 0, .5); ell(g, m, .22, .175, .23, -.13, .24, .13, 0, -.7); ell(g, m, .1, .1, .2, -.27, .18, -.05, 0, .3); for (const [X, Z, a] of [[.12, -.27, 1.2], [.2, -.22, 1.0]]) { const l = add(g, new T.CapsuleGeometry(.04, .22, 5, 12), m, X, .15, Z, Math.PI / 2, 0, a); l.scale.x = 1.1; } ell(g, pale, .055, .045, .065, -.02, .14, -.31);
    const head = new T.Group(); head.position.set(-.02, .25, -.2); head.rotation.set(.12, .9, .1); g.add(head); ell(head, m, .098, .092, .108, 0, .02, 0); ell(head, m, .057, .05, .085, 0, -.012, -.12); ell(head, pale, .046, .032, .07, 0, -.035, -.125); ell(head, nose, .022, .018, .018, 0, .006, -.2); for (const s of [-1, 1]) { ell(head, m, .032, .085, .055, s * .095, -.012, .015, 0, 0, s * .28); const lid = add(head, new T.TorusGeometry(.017, .0035, 5, 10, 2.6), nose, s * .046, .032, -.09, 0, -s * .3, Math.PI + .27); lid.castShadow = false; }
    const tail = add(g, new T.TubeGeometry(new T.CatmullRomCurve3([V(-.3, .17, .2), V(-.42, .15, .02), V(-.36, .15, -.2), V(-.2, .17, -.31)]), 18, .046, 8), m); return t => { chest.scale.y = .17 + Math.sin(t * 1.9) * .007; tail.rotation.y = Math.max(0, Math.sin(t * .7)) * Math.sin(t * 9) * .03; };
  }
  const frame = (parent, w, h, map, x, y, z, ry, wood) => { const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g); add(g, soft(w + .12, h + .12, .05, .015), wood); wall(g, w, h, mat('#fff', .6, 0, { map }), 0, 0, .028); return g; };
  const painting = k => drawn(384, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h), pal = [['#f2b27a', '#f8e3c4'], ['#6fa0cf', '#e4eef6'], ['#35507f', '#d99a86']][k % 3]; g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]); c.fillStyle = g; c.fillRect(0, 0, w, h); const ridge = (y, a, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let x = 0; x <= w; x += 6) c.lineTo(x, y - Math.abs(Math.sin(x * .013 + k) * a + Math.sin(x * .05 + k * 3) * a * .3)); c.lineTo(w, h); c.fill(); }; ridge(170, 110, '#8fa6c4'); ridge(206, 70, '#eef4fa'); ridge(236, 30, '#5b7a86'); c.strokeStyle = '#c33'; c.lineWidth = 5; c.beginPath(); c.moveTo(188, 206); c.lineTo(203, 190); c.lineTo(214, 206); c.stroke(); c.fillStyle = '#c33'; c.beginPath(); c.arc(204, 181, 6, 0, 7); c.fill(); });


  // Esqui e prancha soltos, para o armário e para carregar
  const ski = (hard, black, c, stripe, len = 1.72, print = null) => { const g = new T.Group(), s = new T.Shape(), side = [[0, 0], [0, .86], [.012, .92], [.04, .965], [.09, 1]]; side.forEach(([z, y], i) => s[i ? 'lineTo' : 'moveTo'](-z, y * len)); [...side].reverse().forEach(([z, y]) => s.lineTo(-z - .016, y * len - .002)); const e = new T.ExtrudeGeometry(s, { depth: .072, bevelSize: .004, bevelThickness: .008, bevelSegments: 2 }); e.translate(0, 0, -.036); e.rotateY(Math.PI / 2); add(g, e, hard(c)); if (print) g.add(K.style.decal(hard, K.style.print(print[0], c, print[1], print[2]), len * .84, .066, len * .43, .0205, true)); else add(g, box(.03, len * .8, .003), hard(stripe), 0, len * .43, .021); add(g, box(.055, .1, .045), black, 0, len * .44, .04); add(g, box(.055, .08, .045), black, 0, len * .62, .04); return g; }, board = (hard, black, c, top, print = null) => { const g = new T.Group(); add(g, soft(.3, 1.52, .03, .148), hard(c), 0, .76, 0); if (print) g.add(K.style.decal(hard, K.style.print(print[0], c, print[1], print[2]), 1.36, .25, .76, .0185, true)); else add(g, soft(.2, 1.1, .008, .09), hard(top), 0, .76, .018); for (const y of [.5, 1.02]) { add(g, box(.24, .07, .06), black, 0, y, .05); add(g, soft(.2, .1, .09, .03), black, 0, y + .1, .07); } return g; };

  // ---------- texturas guardadas entre visitas ----------
  const memo = new Map(), tex = (key, make) => { if (!memo.has(key)) { const t = make(); t.userData.keep = true; memo.set(key, t); } return memo.get(key); };
  const wood = (tone, boards = 5, gap = .3, along = false) => tex(['w', tone, boards, along].join(), () => woodTexture(tone, boards, gap, along));
  const cloth = (a, b, size = .12) => tex(['c', a, b].join(), () => weave(a, b, size));
  const concrete = tone => tex('k' + tone, () => { const rnd = K.random(9); return repeat(drawn(512, 512, (c, W, H) => { c.fillStyle = tone; c.fillRect(0, 0, W, H); for (let i = 0; i < 260; i++) blur(c, rnd() * W, rnd() * H, 12 + rnd() * 60, rnd() < .5 ? 'rgba(255,255,255,.05)' : 'rgba(40,44,50,.05)', 'rgba(0,0,0,0)'); c.fillStyle = 'rgba(40,44,50,.4)'; c.fillRect(0, 0, W, 3); c.fillRect(0, 0, 3, H); for (const x of [90, 422]) for (const y of [90, 422]) { c.fillStyle = 'rgba(40,44,50,.45)'; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill(); } }), 2.4); });
  const marble = (tone, vein) => tex('m' + tone + vein, () => { const rnd = K.random(21); return repeat(drawn(512, 512, (c, W, H) => { c.fillStyle = tone; c.fillRect(0, 0, W, H); for (let i = 0; i < 22; i++) { let x = rnd() * W, y = rnd() * H; c.strokeStyle = vein; c.globalAlpha = .1 + rnd() * .3; c.lineWidth = .6 + rnd() * 3; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 9; k++) { x += rnd() * 74 - 18; y += rnd() * 74 - 24; c.lineTo(x, y); } c.stroke(); } c.globalAlpha = 1; }), 1.8); });
  const bricks = (tone, line, w = 128, h = 48) => tex(['b', tone, w].join(), () => { const rnd = K.random(5), base = new T.Color(tone); return repeat(drawn(512, 512, (c, W, H) => { c.fillStyle = line; c.fillRect(0, 0, W, H); for (let r = 0, y = 0; y < H; r++, y += h) for (let x = r % 2 ? -w / 2 : 0; x < W; x += w) { c.fillStyle = '#' + base.clone().multiplyScalar(.78 + rnd() * .4).getHexString(); c.fillRect(x + 2, y + 2, w - 5, h - 5); } }), 1.1); });
  const stones = tone => tex('s' + tone, () => { const rnd = K.random(31), base = new T.Color(tone); return repeat(drawn(512, 512, (c, W, H) => { c.fillStyle = '#4a4640'; c.fillRect(0, 0, W, H); for (let r = 0, y = 0; y < H; r++, y += 64) { let x = -rnd() * 60; while (x < W) { const w = 60 + rnd() * 90; for (const ox of [0, W]) { c.fillStyle = '#' + base.clone().multiplyScalar(.7 + ((x * 7.3 + r * 31) % 10 + 10) % 10 / 16).getHexString(); c.beginPath(); c.roundRect(x + 3 - ox, y + 3, w - 6, 58, 14); c.roundRect(x + 3, y + 3, w - 6, 58, 14); c.fill(); } x += w; } } }), 1.6); });
  const tiles = (tone, line, n = 4) => tex(['t', tone, n].join(), () => repeat(drawn(256, 256, (c, W) => { c.fillStyle = tone; c.fillRect(0, 0, W, W); c.fillStyle = line; for (let i = 0; i < n; i++) { c.fillRect(0, i * W / n, W, 2); c.fillRect(i * W / n, 0, 2, W); } }), 1.2));

  // Junta tudo que é parado num punhado de malhas, uma por material: o celular desenha a casa inteira com pouca chamada
  function bake(g) {
    g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(), M = new T.Matrix4(), N = new T.Matrix3(), v = V(), sets = new Map(), gone = [];
    (function walk(o) { if (o.userData.live) return; if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.material.isShaderMaterial && o.visible) { const k = o.material.uuid + (o.castShadow ? 1 : 0); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); gone.push(o); } o.children.forEach(walk); })(g);
    for (const list of sets.values()) {
      let n = 0, m = 0; for (const o of list) { n += o.geometry.attributes.position.count; m += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
      const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(m); let a = 0, b = 0;
      for (const o of list) {
        const G = o.geometry, P = G.attributes.position, Q = G.attributes.normal, U = G.attributes.uv; M.multiplyMatrices(inv, o.matrixWorld); N.getNormalMatrix(M); const flip = M.determinant() < 0;
        for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(pos, (a + i) * 3); v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize().toArray(nor, (a + i) * 3); if (U) { uv[(a + i) * 2] = U.getX(i); uv[(a + i) * 2 + 1] = U.getY(i); } }
        const c = G.index ? G.index.count : P.count; for (let i = 0; i < c; i++) idx[b + i] = a + (G.index ? G.index.getX(flip ? c - 1 - i : i) : flip ? c - 1 - i : i); a += P.count; b += c;
      }
      const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setAttribute('normal', new T.BufferAttribute(nor, 3)); G.setAttribute('uv', new T.BufferAttribute(uv, 2)); G.setIndex(new T.BufferAttribute(idx, 1));
      const o = new T.Mesh(G, list[0].material); o.castShadow = list[0].castShadow; o.receiveShadow = true; g.add(o);
    }
    for (const o of gone) { o.geometry.dispose(); o.parent.remove(o); }
  }

  K.builder = function (world, { seed = 3, tops = [3.3, 3.0], slab: thick = .4 } = {}) {
    const env = world.env, rnd = K.random(seed), root = new T.Group(); root.position.y = UP; const mats = new Map(), live = [], stairs = [], spots = [], rooms = [], lows = [];
    const get = (key, make) => { if (!mats.has(key)) mats.set(key, make()); return mats.get(key); };
    const c = (color, rough = .7, metal = 0, more) => get([color, rough, metal, more && JSON.stringify(more)].join(), () => mat(color, rough, metal, rough < .5 ? { envMap: env, envMapIntensity: .6, ...more } : more)), map = (t, rough = .7, shine = 0) => get(t.uuid + rough + shine, () => mat('#fff', rough, 0, { map: t, ...(shine ? { envMap: env, envMapIntensity: shine } : {}) })), hard = k => c(k, .22, .1), glow = (k = '#ffe2b0', p = 1.1) => get('g' + k + p, () => mat('#2a2418', .5, 0, { emissive: k, emissiveIntensity: p }));
    const m = { plaster: c('#f0eeea', .95), black: c('#1b1d21', .45, .4), steel: c('#c9ced5', .22, .9), white: c('#fafaf8', .25), snow: c('#f5f9ff', .92), leaf: c('#3d6b48', .85), charcoal: c('#33373d', .8), pane: get('pane', () => mat('#d6e9f4', .03, 0, { transparent: true, opacity: .1, side: T.DoubleSide, depthWrite: false, envMap: env, envMapIntensity: .6 })), mirror: c('#cfd9e0', .03, 1), brass: c('#c9a25a', .3, .8) };
    const levels = tops.map((top, i) => ({ y: tops.slice(0, i).reduce((a, t) => a + t + thick, 0), top, walls: [], things: [], voids: [] })); let L = 0, g = root;
    const Y = () => levels[L].y, quiet = o => { o.castShadow = false; return o; };
    // Medidas no piso atual; textura no tamanho real
    const B = (w, h, d, M, x, y, z, ry = 0) => { const k = M.map ? slab(g, w, h, d, M, x, y + Y(), z, 0, ry) : add(g, box(w, h, d), M, x, y + Y(), z, 0, ry); return k; };
    const cut = (r, h) => { const [a, b, x, z] = r, [p, q, s, t] = h; if (p >= x || s <= a || q >= z || t <= b) return [r]; return [[a, b, x, Math.max(b, q)], [a, Math.min(z, t), x, z], [a, Math.max(b, q), Math.max(a, p), Math.min(z, t)], [Math.min(x, s), Math.max(b, q), x, Math.min(z, t)]].filter(k => k[2] - k[0] > .01 && k[3] - k[1] > .01); };
    const H = {
      T, world, env, rnd, root, c, map, hard, glow, m, levels, live, stairs, spots, rooms, quiet, B, wood, cloth, concrete, marble, bricks, stones, tiles, get L() { return L; }, get y() { return Y(); }, top: () => levels[L].top,
      level(i) { L = i; return H; },
      room(name, x, z) { rooms.push({ name, x, z, l: L }); },
      floor(x0, z0, x1, z1, M, holes = [], under = m.plaster) { let list = [[x0, z0, x1, z1]]; for (const h of holes) list = list.flatMap(r => cut(r, h)); for (const [a, b, e, f] of list) { B(e - a, L ? .1 : .2, f - b, M, (a + e) / 2, L ? -.05 : -.1, (b + f) / 2); if (L) B(e - a, thick - .1, f - b, under, (a + e) / 2, -.1 - (thick - .1) / 2, (b + f) / 2); } },
      ceiling(x0, z0, x1, z1, M = m.plaster, h = .3) { B(x1 - x0, h, z1 - z0, M, (x0 + x1) / 2, levels[L].top + h / 2, (z0 + z1) / 2); },
      solid(x0, z0, x1, z1, tall = false) { (tall ? levels[L].walls : levels[L].things).push([x0, z0, x1, z1]); }, thing(x0, z0, x1, z1, tall) { levels[L].things.push([x0, z0, x1, z1, tall ? 1 : 0]); },
      // open: vãos { at, w, h, y, kind }. kind: 'porta', 'janela' ou 'vao'
      wall(x0, z0, x1, z1, M = m.plaster, open = [], t = .16) {
        const alongX = Math.abs(z1 - z0) < .01, a = alongX ? Math.min(x0, x1) : Math.min(z0, z1), b = alongX ? Math.max(x0, x1) : Math.max(z0, z1), k = alongX ? z0 : x0, top = levels[L].top, W = levels[L].walls;
        const seg = (p, q, y0, y1, M2 = M, d = t) => { if (q - p < .01 || y1 - y0 < .01) return; alongX ? B(q - p, y1 - y0, d, M2, (p + q) / 2, (y0 + y1) / 2, k) : B(d, y1 - y0, q - p, M2, k, (y0 + y1) / 2, (p + q) / 2); }, bar = (p, q) => { if (q - p > .01) W.push(alongX ? [p, k - t / 2, q, k + t / 2] : [k - t / 2, p, k + t / 2, q]); };
        let at = a; for (const o of [...open].sort((p, q) => p.at - q.at)) {
          const p = o.at - o.w / 2, q = o.at + o.w / 2, y0 = o.y || 0, y1 = Math.min(top, y0 + (o.h || 2.3)), trim = o.trim || m.black; seg(at, p, 0, top); bar(at, p); seg(p, q, y1, top); seg(p, q, 0, y0); at = q;
          if (o.kind === 'janela') { bar(p, q); for (const e of [p, q]) seg(e - .025, e + .025, y0, y1, trim, t + .05); for (const y of [y0, y1]) seg(p, q, y - .025, y + .025, trim, t + .05); const n = Math.round(o.w / 1.5); for (let i = 1; i < n; i++) seg(p + i * o.w / n - .02, p + i * o.w / n + .02, y0, y1, trim, .06); quiet(wall(g, o.w, y1 - y0, m.pane, alongX ? o.at : k, Y() + (y0 + y1) / 2, alongX ? k : o.at, alongX ? 0 : Math.PI / 2)); }
          else { if (o.kind !== 'vao') { for (const e of [p, q]) seg(e - .03, e + .03, 0, y1, trim, t + .06); seg(p, q, y1 - .03, y1 + .03, trim, t + .06); } lows.push(alongX ? [p, k - .45, q, k + .45, L] : [k - .45, p, k + .45, q, L]); }
        }
        seg(at, b, 0, top); bar(at, b);
      },
      glass(x0, z0, x1, z1, frame = m.black, step = 2.3) { const X = Math.abs(z1 - z0) < .01, len = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / step)), top = levels[L].top; for (let i = 0; i <= n; i++) X ? B(.06, top, .12, frame, x0 + i * len / n, top / 2, z0) : B(.12, top, .06, frame, x0, top / 2, z0 + i * len / n); for (const y of [.04, top - .04]) X ? B(len, .08, .14, frame, (x0 + x1) / 2, y, z0) : B(.14, .08, len, frame, x0, y, (z0 + z1) / 2); const q = quiet(wall(g, len, top, m.pane, (x0 + x1) / 2, Y() + top / 2, (z0 + z1) / 2, X ? 0 : Math.PI / 2)); q.receiveShadow = false; levels[L].walls.push(X ? [x0, z0 - .1, x1, z0 + .1] : [x0 - .1, z0, x0 + .1, z1]); },
      // Guarda-corpo de vidro
      rail(x0, z0, x1, z1, y = 0, solid = true) { const X = Math.abs(z1 - z0) < .01, len = X ? x1 - x0 : z1 - z0; quiet(wall(g, len, .95, m.pane, (x0 + x1) / 2, Y() + y + .5, (z0 + z1) / 2, X ? 0 : Math.PI / 2)); X ? B(len, .05, .05, m.steel, (x0 + x1) / 2, y + 1.0, z0) : B(.05, .05, len, m.steel, x0, y + 1.0, (z0 + z1) / 2); if (solid) levels[L].things.push(X ? [x0, z0 - .06, x1, z0 + .06] : [x0 - .06, z0, x0 + .06, z1]); },
      void(x0, z0, x1, z1) { levels[L].voids.push([x0, z0, x1, z1]); },
      // Escada do piso atual para o de cima. axis 'x' ou 'z'; flip: sobe no sentido negativo
      stairs(x0, z0, x1, z1, axis, flip, M) {
        const lo = L, hi = L + 1, rise = levels[hi].y - levels[lo].y, len = axis === 'x' ? x1 - x0 : z1 - z0, w = axis === 'x' ? z1 - z0 : x1 - x0, n = Math.round(rise / .185), s = { x0, z0, x1, z1, axis, flip, from: lo, to: hi }; stairs.push(s);
        const put = (t, y, d, h, ww, M2, off = 0) => { const k = flip ? 1 - t : t; axis === 'x' ? B(d, h, ww, M2, x0 + k * len, y, (z0 + z1) / 2 + off) : B(ww, h, d, M2, (x0 + x1) / 2 + off, y, z0 + k * len); };
        for (let i = 0; i < n; i++) { const t = (i + .5) / n; put(t, (i + 1) * rise / n - .04, len / n + .03, .08, w, M); if (i % 1 === 0) put(t, (i + 1) * rise / n - .14, len / n * .5, .12, .16, m.black); }
        for (const e of [-1, 1]) { const off = e * (w / 2 - .02), pts = [[0, 0], [len, rise], [len, rise + .95], [0, .95]], sh = new T.Shape(pts.map(p => new T.Vector2(flip ? -p[0] : p[0], p[1]))), o = add(g, new T.ShapeGeometry(sh), m.pane, 0, Y(), 0); quiet(o); const sx = flip ? (axis === 'x' ? x1 : z1) : (axis === 'x' ? x0 : z0); if (axis === 'x') o.position.set(sx, Y(), (z0 + z1) / 2 + off); else { o.rotation.y = -Math.PI / 2; o.position.set((x0 + x1) / 2 + off, Y(), sx); } const A = axis === 'x' ? [sx, Y() + .98, (z0 + z1) / 2 + off] : [(x0 + x1) / 2 + off, Y() + .98, sx], E = [...A]; E[axis === 'x' ? 0 : 2] += flip ? -len : len; E[1] += rise; rod(g, A, E, .025, m.steel);
          const side = axis === 'x' ? [x0, (e < 0 ? z0 : z1) - .05, x1, (e < 0 ? z0 : z1) + .05] : [(e < 0 ? x0 : x1) - .05, z0, (e < 0 ? x0 : x1) + .05, z1]; levels[lo].things.push(side); levels[hi].things.push(side); }
        const part = (a, b) => { const [p, q] = flip ? [1 - b, 1 - a] : [a, b]; return axis === 'x' ? [x0 + p * len, z0, x0 + q * len, z1] : [x0, z0 + p * len, x1, z0 + q * len]; }; levels[lo].voids.push(part(.57, 1)); levels[hi].voids.push(part(0, .43));
        const end = part(0, 0); L = hi; if (axis === 'x') { H.rail(end[0], z0, end[0], z1); H.rail(x0, z0, x1, z0, 0, false); H.rail(x0, z1, x1, z1, 0, false); } else { H.rail(x0, end[1], x1, end[1]); H.rail(x0, z0, x0, z1, 0, false); H.rail(x1, z0, x1, z1, 0, false); } L = lo;
      },
      // Porta de correr de vidro que abre quando alguém chega perto
      slider(x, z, w = 3.4, frame = m.black) { const leaves = [-1, 1].map(s => { const q = new T.Group(); q.userData.live = true; q.position.set(x + s * w / 4, Y(), z + s * .05); g.add(q); for (const e of [-1, 1]) add(q, box(.06, 2.5, .05), frame, e * (w / 4 - .03), 1.27, 0); for (const y of [.05, 2.5]) add(q, box(w / 2, .07, .05), frame, 0, y, 0); quiet(wall(q, w / 2 - .06, 2.42, m.pane, 0, 1.27, 0)).receiveShadow = false; add(q, box(.03, .5, .06), m.steel, -s * (w / 4 - .13), 1.15, 0); return q; }); const y = Y(); const lv = L; live.push((t, dt, p, l) => { const near = l === lv && Math.hypot(p.x - x, p.z - z) < 2.6 ? 1 : 0; leaves.forEach((q, i) => { const s = i ? 1 : -1; q.position.x += (x + s * (w / 4 + near * w * .46) - q.position.x) * (1 - Math.exp(-dt * 5)); }); }); B(w, .1, .16, frame, x, 2.62, z); if (levels[L].top > 2.75) quiet(wall(g, w, levels[L].top - 2.67, m.pane, x, y + (levels[L].top + 2.67) / 2, z)); lows.push([x - w / 2, z - .45, x + w / 2, z + .45, L]); },
      // Entrada: varanda de madeira, degraus, luzes baixas e neve fofa
      entry(x0, x1, M, step) { B(x1 - x0, .14, 4.4, M, (x0 + x1) / 2, -.09, 1.9); for (let i = 0; i < 2; i++) B(4.2 - i * .1, .1, .5, step, 0, -.13 - i * .04, -.45 - i * .4); for (const x of [x0 + .5, -4, 4.2, x1 - .5]) { B(.1, .5, .1, m.black, x, .22, .05); quiet(B(.11, .08, .11, glow('#ffe0a8', 1.8), x, .42, .05)); } const n = Math.round((x1 - 4) / 1.5); H.mounds(Array.from({ length: n * 2 }, (_, i) => { const e = i % 2 ? 1 : -1, k = Math.floor(i / 2); return [e * (4.4 + k * 1.5), -1.1 + Math.sin(i * 2.1) * .25]; })); },
      // Telhado: reto com neve ou de duas águas (cumeeira ao longo de x)
      roof(x0, z0, x1, z1, y, M = m.black, h = .5) { const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; add(g, box(w, h, d), M, cx, y + h / 2, cz); add(g, soft(w - .4, .34, d - .4, .14), m.snow, cx, y + h + .14, cz); },
      gable(x0, z0, x1, z1, y, h, M, under) { const d = (z1 - z0) / 2, len = Math.hypot(d, h), a = Math.atan2(h, d), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; for (const s of [-1, 1]) { const q = new T.Group(); q.position.set(cx, y + h / 2, cz + s * d / 2); q.rotation.x = s * a; g.add(q); add(q, box(x1 - x0, .14, len + .3), under, 0, 0, 0); add(q, soft(x1 - x0 + .1, .32, len + .36, .12), m.snow, 0, .22, 0); } for (const x of [x0 + .5, x1 - .5]) { const sh = shape([[-d + .5, 0], [d - .5, 0], [0, h * (1 - .5 / d)]], .16, M, g, x, y, cz, Math.PI / 2); sh.position.x = x - .08; } },
      // Neve fofa em volta da casa
      mounds(list) { many(g, new T.IcosahedronGeometry(1, 3), m.snow, list.map(([x, z, k = 1], i) => [x, -.16, z, 0, i, 0, [1.1 * k, (.32 + Math.sin(i) * .08) * k, .75 * k]])); },
      spotsLight(list) { const o = many(g, tube(.07, .02, 14), glow('#fff0d2', 1.5), list.map(([x, z]) => [x, Y() + levels[L].top - .015, z])); o.castShadow = false; },
      // Móvel: grupo girado, com medidas locais. fn recebe as ferramentas
      item(x, z, a, fn) {
        const G = new T.Group(), y = Y(), l = L, ca = Math.cos(a), sa = Math.sin(a), w = (lx, lz) => [x + lx * ca + lz * sa, z - lx * sa + lz * ca]; G.position.set(x, y, z); G.rotation.y = a; g.add(G);
        const I = {
          G, H, w, a, l, B: (w0, h, d, M, X, Y0, Z, ry = 0) => M.map ? slab(G, w0, h, d, M, X, Y0, Z, 0, ry) : add(G, box(w0, h, d), M, X, Y0, Z, 0, ry), S: (w0, h, d, r, M, X, Y0, Z, rx = 0, ry = 0, rz = 0) => add(G, soft(w0, h, d, r), M, X, Y0, Z, rx, ry, rz), C: (r, h, M, X, Y0, Z, r2 = r, s = 22) => add(G, tube(r, h, s, r2), M, X, Y0, Z), O: (r, M, X, Y0, Z, sx = 1, sy = 1, sz = 1) => { const o = add(G, new T.SphereGeometry(r, 18, 13), M, X, Y0, Z); o.scale.set(sx, sy, sz); return o; }, R: (p, q, r, M) => rod(G, p, q, r, M), P: (w0, h, M, X, Y0, Z, ry = 0, rx = 0) => quiet(wall(G, w0, h, M, X, Y0, Z, ry, rx)),
          thing(x0, z0, x1, z1, tall) { const p = w(x0, z0), q = w(x1, z1); levels[l].things.push([Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), tall ? 1 : 0]); },
          spot(X, Z, name, act, { r = 1.5, at = null, free = true, when } = {}) { const p = w(X, Z), s = { x: p[0], z: p[1], l, r, name, do: act, free, when }; if (at) { const q = w(at[0], at[2]); s.at = [q[0], at[1], q[1]]; } spots.push(s); return s; },
          rest(o) { const p = w(o.x, o.z), q = w(...o.out); return { ...o, x: p[0], z: p[1], l, turn: a + Math.PI + (o.turn || 0), out: q, cam: [a + o.cam[0], o.cam[1], o.cam[2]] }; },
          moving() { const q = new T.Group(); q.userData.live = true; G.add(q); return q; }, live: f => live.push((t, dt, p, lv) => { if (lv === l && Math.hypot(p.x - x, p.z - z) < 16) f(t, dt, p); }),
        };
        fn(I); return I;
      },
      done(extra) {
        bake(root); const lamp = new T.PointLight('#ffe3bd', 6, 13, 1.1); lamp.position.set(0, 2, 8); root.add(lamp); const box0 = levels[0].walls.reduce((b, w) => [Math.min(b[0], w[0]), Math.min(b[1], w[1]), Math.max(b[2], w[2]), Math.max(b[3], w[3])], [0, 0, 0, 0]);
        return { g: root, up: UP, front: 4, start: [0, 7], hard, black: m.black, levels, stairs, spots, rooms, box: [box0[0] - 1.3, -13, box0[2] + 1.3, box0[3] + 1.5], lamp,
          low: (x, z, l) => lows.some(b => b[4] === l && x > b[0] && x < b[2] && z > b[1] && z < b[3]),
          update(t, dt, p, l = 0) { for (const f of live) f(t, dt, p, l); let best = null, bd = 1e9; for (const r of rooms) if (r.l === l) { const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < bd) { bd = d; best = r; } } const k = 1 - Math.exp(-dt * 4); lamp.position.x += ((best && p.z > 4 ? mix(best.x, p.x, .6) : p.x) - lamp.position.x) * k; lamp.position.z += ((best && p.z > 4 ? mix(best.z, p.z, .6) : 3) - lamp.position.z) * k; lamp.position.y += (levels[l].y + 2.15 - lamp.position.y) * k; lamp.intensity = 6; },
          dark() { lamp.intensity = 0; for (const f of live) f.off?.(); }, ...extra };
      },
    };
    return H;
  };
  K.carry = { ski, board, crutches };
  K.parts = { repeat, blur, mapped, slab, shape, rod, many, fire, dog, frame, painting, ski, board, tex };
})();
