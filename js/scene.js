// Tudo que é 3D: neve, montanhas, objetos da pista e o personagem. Usa three.js (js/three.min.js).
(() => {
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z);
  const solid = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mat = (color, extra) => new T.MeshLambertMaterial({ color, ...extra });

  // Junta várias formas coloridas numa geometria só (desenho mais leve)
  function merge(parts) {
    const pos = [], nor = [], col = [], c = new T.Color();
    for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V(1, 1, 1)));
      pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array);
      c.set(color);
      for (let i = 0; i < g.attributes.position.count; i++) col.push(c.r, c.g, c.b);
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    return out;
  }
  const box = (x, y, z) => new T.BoxGeometry(x, y, z), cone = (r, h, s = 7) => new T.ConeGeometry(r, h, s);
  const cyl = (a, b, h, s = 7) => new T.CylinderGeometry(a, b, h, s), ball = (r, d = 1) => new T.IcosahedronGeometry(r, d);

  const SNOW = '#f4f8ff';
  const models = {
    pine: () => merge([[cyl(.13, .2, 1.2, 6), '#5b4234', 0, .6],
      [cone(1.55, 2.3), '#1f4a3d', 0, 1.9], [cone(1.05, 1), SNOW, 0, 2.62], [cone(1.25, 2), '#25574a', 0, 3.1, 0, 0, .5],
      [cone(.8, .85), SNOW, 0, 3.76, 0, 0, .5], [cone(.9, 1.8), '#2c6353', 0, 4.3, 0, 0, 1], [cone(.55, 1), SNOW, 0, 4.78, 0, 0, 1]]),
    rock: () => { const r = ball(.95, 1); r.scale(1.1, .85, 1); const s = ball(.78, 1); s.scale(1.05, .5, 1); return merge([[r, '#665f63', 0, .22], [s, SNOW, 0, .68, 0, 0, 1]]); },
    log: () => merge([[cyl(.27, .3, 2.3, 8), '#6e4a32', 0, .27, 0, 0, 0, Math.PI / 2], [box(2, .1, .34), SNOW, 0, .55], [cyl(.24, .24, .04, 8), '#d2a878', 1.17, .27, 0, 0, 0, Math.PI / 2], [cyl(.24, .24, .04, 8), '#d2a878', -1.17, .27, 0, 0, 0, Math.PI / 2]]),
    snowman: () => merge([[ball(.55, 2), SNOW, 0, .45], [ball(.4, 2), SNOW, 0, 1.12], [ball(.28, 2), SNOW, 0, 1.62], [cone(.06, .34, 6), '#f0741f', 0, 1.62, .4, Math.PI / 2],
      [ball(.045, 0), '#15181f', -.1, 1.72, .25], [ball(.045, 0), '#15181f', .1, 1.72, .25], [cyl(.3, .3, .1, 10), '#d9202e', 0, 1.42], [cyl(.2, .22, .3, 10), '#23304a', 0, 1.98], [cyl(.34, .34, .04, 10), '#23304a', 0, 1.84]]),
  };

  function valueNoise(seed) {
    const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed) * 43758.5453; return s - Math.floor(s); };
    const f = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
    return (x, y, z) => {
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z);
      const p = k => mix(mix(h(X, Y, Z + k), h(X + 1, Y, Z + k), u), mix(h(X, Y + 1, Z + k), h(X + 1, Y + 1, Z + k), u), v);
      return mix(p(0), p(1), w);
    };
  }

  function mountain({ x, z, r, h, base, seed, sharp = 1.2, haze, look }) {
    const n = valueNoise(seed), g = new T.ConeGeometry(1, 1, 30, 16, true).toNonIndexed(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const f = p.getY(i) + .5, a = Math.atan2(p.getZ(i), p.getX(i)), cx = Math.cos(a), cz = Math.sin(a);
      const ridge = Math.abs(n(cx * 2.2 + 9, cz * 2.2 + 9, f * 1.5) - .5) * 1.5 + n(cx * 6 + 9, cz * 6 + 9, f * 7) * .32;
      const rad = r * Math.pow(1 - f, sharp) * (.72 + ridge * .75);
      p.setXYZ(i, cx * rad + f * f * r * .1, f * h * (1 - .1 * n(cx * 4 + 5, cz * 4 + 5, 3) * (1 - f)), cz * rad);
    }
    g.computeVertexNormals();
    const c = [], N = g.attributes.normal, rock = new T.Color('#5f5a68'), snow = new T.Color('#ffffff'), fog = new T.Color(look.fog), k = new T.Color();
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / h, steep = N.getY(i);
      k.copy(steep < .36 - y * .05 + (n(i * .37, y * 9, 2) - .5) * .2 ? rock : snow).lerp(fog, SKI.clamp(haze + (1 - y) * .45, 0, 1));
      for (let j = 0; j < 3; j++) c.push(k.r, k.g, k.b);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, fog: false }));
    m.position.set(x, base, z);
    return m;
  }

  // Vale lá embaixo: floresta, rio e vilarejo, sumindo na névoa
  function valley(look) {
    const c = document.createElement('canvas'); c.width = c.height = 1024;
    const g = c.getContext('2d'), rnd = SKI.random(19);
    g.fillStyle = '#e4edf7'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 1500; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 500, x = 512 + Math.cos(a) * r, y = 512 + Math.sin(a) * r; if (Math.sin(x / 60) + Math.cos(y / 47) < .1) continue; g.fillStyle = rnd() < .5 ? '#2c5a50' : '#3b6b60'; g.beginPath(); g.ellipse(x, y, 3 + rnd() * 9, 2 + rnd() * 6, rnd() * 3, 0, 7); g.fill(); }
    g.strokeStyle = '#5e9cc4'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, 430); g.bezierCurveTo(300, 330, 420, 500, 560, 400); g.bezierCurveTo(700, 310, 820, 420, 1024, 330); g.stroke();
    for (let i = 0; i < 130; i++) { g.fillStyle = ['#a4552f', '#7d3f28', '#d8b27a'][i % 3]; g.fillRect(400 + rnd() * 190, 380 + rnd() * 90, 3, 3); }
    const f = g.createRadialGradient(512, 512, 60, 512, 512, 512); f.addColorStop(0, look.fog + '30'); f.addColorStop(.75, look.fog); f.addColorStop(1, look.fog);
    g.fillStyle = f; g.fillRect(0, 0, 1024, 1024);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    const m = new T.Mesh(new T.CircleGeometry(1500, 40), new T.MeshBasicMaterial({ map: t, fog: false })); m.rotation.x = -Math.PI / 2; m.position.z = -100;
    return m;
  }

  function sky(look) {
    const m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { a: { value: new T.Color(look.skyTop) }, b: { value: new T.Color(look.skyLow) }, f: { value: new T.Color(look.fog) } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 p;uniform vec3 a,b,f;void main(){float y=normalize(p).y;vec3 c=mix(b,a,smoothstep(0.,.5,y));c=mix(f,c,smoothstep(-.12,.06,y));gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}',
    });
    return new T.Mesh(new T.SphereGeometry(1800, 24, 16), m);
  }

  // Neve pisada: riscos finos no sentido da descida
  function snowTexture(groomed) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d'), rnd = SKI.random(5);
    g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256);
    if (groomed) for (let x = 0; x < 256; x += 16) { g.fillStyle = 'rgba(70,105,165,.085)'; g.fillRect(x, 0, 6, 256); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < .5 ? 'rgba(80,115,175,.05)' : 'rgba(255,255,255,.35)'; const s = 1 + rnd() * 3; g.fillRect(rnd() * 256, rnd() * 256, s, s); }
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }

  function terrain(course, look) {
    const group = new T.Group(), W = course.halfWidth, STEP = 3.5;
    const inner = Array.from({ length: 15 }, (_, i) => -W + i * W / 7);
    const outer = [0, 2, 4.5, 7.5, 11, 15, 20, 27, 36, 48, 64, 85].map(o => o + W);
    const strips = [[inner, true], [outer, false], [outer.map(o => -o).reverse(), false]];
    const normal = V(0, 1, 0);
    for (const [cols, groomed] of strips) {
      const map = snowTexture(groomed), m = new T.MeshLambertMaterial({ map, color: groomed ? (course.place.ice ? '#e6f0fb' : '#f8fbff') : '#ffffff' });
      for (let start = -70; start < course.length + 190; start += STEP * 20) {
        const pos = [], nor = [], uv = [], idx = [];
        for (let r = 0; r <= 20; r++) {
          const d = start + r * STEP, c = course.center(d);
          for (const o of cols) {
            const x = c + o, y = course.height(x, d);
            normal.set(-(course.height(x + .5, d) - course.height(x - .5, d)), 1, course.height(x, d + .5) - course.height(x, d - .5)).normalize();
            pos.push(x, y, -d); nor.push(normal.x, normal.y, normal.z); uv.push(o / 5, d / 9);
          }
        }
        for (let r = 0; r < 20; r++) for (let i = 0; i < cols.length - 1; i++) {
          const a = r * cols.length + i, b = a + cols.length;
          idx.push(a, a + 1, b, a + 1, b + 1, b);
        }
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        g.setIndex(idx);
        const mesh = new T.Mesh(g, m); mesh.receiveShadow = true; group.add(mesh);
      }
    }
    return group;
  }

  function sign(text, bg, fg, w, h, font = 90) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = fg; g.font = `800 ${font}px "Barlow Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 512, c.height / 2 + font * .05);
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, side: T.DoubleSide }));
  }

  // ---------- personagem ----------
  const limbGeo = new T.CylinderGeometry(1, .86, 1, 9), UP = V(0, 1, 0), tmp = V();
  function limb(r, material) { const m = new T.Mesh(limbGeo, material); m.castShadow = true; m.userData.r = r; return m; }
  function between(m, a, b) {
    tmp.subVectors(b, a); const len = tmp.length(), r = m.userData.r;
    m.position.addVectors(a, b).multiplyScalar(.5); m.scale.set(r, len + r * .7, r);
    m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(len || 1));
  }

  const outfits = {
    crianca: { jacket: '#ffc21a', pants: '#2456b8', hat: '#e2323f' },
    adulto: { jacket: '#e2323f', pants: '#1d2740', hat: '#f4f6fa' },
    outro: { jacket: '#5b8f3a', pants: '#3b3f4c', hat: '#8d4bb0' },
    outro2: { jacket: '#1f8fa3', pants: '#2b2f3c', hat: '#f08a24' },
  };

  // Desenhado com 1,75 m e reduzido para a criança, que ganha cabeça maior em proporção. Olha para -z.
  function makeRider(characterId, gearId, outfit = outfits[characterId]) {
    const kid = characterId === 'crianca', board = gearId === 'snowboard';
    const root = new T.Group(), body = new T.Group();
    root.add(body); root.scale.setScalar(SKI.characters[characterId].height / 1.75);
    const jacket = mat(outfit.jacket), pants = mat(outfit.pants), dark = mat('#20242e'), skin = mat('#c98d66'), hat = mat(outfit.hat), glass = mat('#2c3f66', { emissive: '#23407c' });
    const mesh = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

    const planks = [];
    if (board) {
      const g = new T.Group(); body.add(g);
      const deck = mesh(box(.3, .035, 1.15), mat('#7b3fd1'), 0, .03, 0, g);
      for (const s of [-1, 1]) { const tip = mesh(cyl(.15, .15, .035, 14), deck.material, 0, .045, s * .58, g); tip.rotation.x = -s * .12; mesh(box(.3, .04, .12), mat('#ffd23f'), 0, .034, s * .42, g); }
      planks.push(g);
    } else for (const s of [-1, 1]) {
      const g = new T.Group(); g.position.x = s * .15; body.add(g);
      const color = mat(kid ? '#12a0d8' : '#f4f6fa');
      mesh(box(.1, .03, 1.65), color, 0, .025, -.08, g);
      const tip = mesh(box(.1, .03, .22), color, 0, .06, -.98, g); tip.rotation.x = .38;
      mesh(box(.1, .034, .3), mat('#ff5a1f'), 0, .027, -.62, g);
      planks.push(g);
    }

    const upper = new T.Group(); body.add(upper); // tronco, girado de lado no snowboard
    const torso = mesh(new T.CapsuleGeometry(.185, .3, 4, 12), jacket, 0, .28, 0, upper); torso.scale.z = .8;
    mesh(cyl(.175, .185, .1, 12), pants, 0, 0, 0, upper);
    mesh(cyl(.187, .187, .07, 12), mat('#ffffff'), 0, .3, 0, upper).scale.z = .82;
    if (!kid) mesh(box(.24, .32, .13), dark, 0, .3, .19, upper);
    const head = new T.Group(); head.position.y = .68; upper.add(head); head.scale.setScalar(kid ? 1.42 : 1.08);
    mesh(new T.SphereGeometry(.125, 16, 12), skin, 0, .02, 0, head);
    mesh(new T.SphereGeometry(.143, 16, 10, 0, 6.3, 0, 1.55), hat, 0, .04, .012, head);
    mesh(box(.2, .075, .06), glass, 0, .035, -.105, head);
    mesh(cyl(.146, .146, .035, 16), dark, 0, .04, .005, head);
    if (kid) mesh(ball(.055, 1), mat('#ffffff'), 0, .2, .012, head);
    mesh(cyl(.1, .115, .09, 12), kid ? hat : dark, 0, -.1, 0, head);

    const legs = [-1, 1].map(s => ({ s, thigh: limb(.095, pants), shin: limb(.08, pants), boot: mesh(box(.12, .17, .27), dark) }));
    const arms = [-1, 1].map(s => ({ s, up: limb(.065, jacket), low: limb(.055, jacket), hand: mesh(ball(.065, 1), dark), pole: board ? null : limb(.012, dark) }));
    for (const l of legs) body.add(l.thigh, l.shin);
    for (const a of arms) { body.add(a.up, a.low); if (a.pole) body.add(a.pole); }

    // crouch 0..1, turn -1..1, brake 0..1, air 0..1
    const pose = { crouch: .3, turn: 0, brake: 0, air: 0 };
    const hip = V(), foot = V(), knee = V(), hipSide = V(), sh = V(), el = V(), ha = V(), tipP = V();
    function update(target, dt, t) {
      const k = Math.min(1, dt * 9);
      for (const n in pose) pose[n] += ((target[n] || 0) - pose[n]) * k;
      const { crouch, turn, brake, air } = pose, twist = board ? -1.15 : 0;
      const hipY = .84 - crouch * .26 - air * .1 - Math.abs(turn) * .06 + Math.sin(t * 9) * .008;
      hip.set(turn * .13, hipY, board ? 0 : .06 + crouch * .12);
      upper.position.copy(hip);
      upper.rotation.set(0, 0, 0);
      upper.rotation.order = 'YXZ';
      upper.rotation.y = twist; upper.rotation.x = -(.22 + crouch * (board ? .35 : .75)); upper.rotation.z = turn * (board ? 0 : .16);
      head.rotation.set((.12 + crouch * .55), board ? 1.0 : -turn * .3, 0);
      body.rotation.z = -turn * .42;
      if (board) planks[0].rotation.y = -brake * 1.25;
      else { planks[0].rotation.y = -brake * .42; planks[1].rotation.y = brake * .42; planks[0].position.x = -.15 - brake * .14; planks[1].position.x = .15 + brake * .14; }
      for (const l of legs) {
        if (board) foot.set(0, .13, l.s * .27).applyAxisAngle(UP, -brake * 1.25); else foot.set(l.s * (.15 + brake * .14), .13, 0);
        l.boot.position.copy(foot); l.boot.rotation.y = board ? -1.4 - brake * 1.25 : 0;
        hipSide.set(l.s * .09, 0, 0).applyAxisAngle(UP, twist).add(hip);
        knee.addVectors(foot, hipSide).multiplyScalar(.5);
        if (board) { knee.x += .1 + crouch * .16; knee.z += l.s * .05; } else knee.z -= .1 + crouch * .2;
        between(l.shin, foot, knee); between(l.thigh, knee, hipSide);
      }
      upper.updateMatrix();
      for (const a of arms) {
        sh.set(a.s * .21, .46, 0).applyMatrix4(upper.matrix);
        if (board) { el.set(a.s * .42, .33 + air * .15, 0).applyMatrix4(upper.matrix); ha.set(a.s * .62, .3 + air * .38 + a.s * turn * .1, -.08).applyMatrix4(upper.matrix); }
        else {
          el.copy(sh).add(tmp.set(a.s * (.15 - crouch * .06 + air * .12), -.17 + air * .16, -.12 - crouch * .06));
          ha.copy(el).add(tmp.set(-a.s * crouch * .08 + a.s * air * .12, .02 + air * .16, -.22));
        }
        between(a.up, sh, el); between(a.low, el, ha); a.hand.position.copy(ha);
        if (a.pole) { tipP.copy(ha).add(tmp.set(a.s * (.05 + air * .2), -.5 + crouch * .42, .72 - (1 - crouch) * .25)); between(a.pole, ha, tipP); }
      }
    }
    update(pose, 1, 0);
    return { root, body, update };
  }

  // ---------- mundo de uma pista ----------
  function makeWorld(course) {
    const p = course.place, look = p.look, scene = new T.Scene();
    const ground = (x, d) => course.height(x, d), at = (o, x, d, up = 0) => o.position.set(x, ground(x, d) + up, -d);
    scene.fog = new T.Fog(look.fog, look.near, look.far);
    scene.add(new T.HemisphereLight(look.ambient, look.ground, look.ambientPower * 1.22));
    const sun = new T.DirectionalLight(look.sun, look.sunPower), dir = V(...look.sunDir).normalize();
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .05;
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 170 });
    scene.add(sun, sun.target);

    const backdrop = new T.Group(); scene.add(backdrop);
    const floor = valley(look); backdrop.add(sky(look), floor); const bottom = ground(course.center(course.length), course.length) - 45;
    for (const m of [
      { x: 330, z: -1050, r: 420, h: 560, base: -330, seed: 3, sharp: 1.15, haze: .12 },
      { x: -420, z: -1150, r: 520, h: 430, base: -330, seed: 8, haze: .3 }, { x: -60, z: -1350, r: 520, h: 400, base: -330, seed: 21, haze: .42 },
      { x: 850, z: -900, r: 480, h: 420, base: -330, seed: 14, haze: .3 }, { x: -900, z: -700, r: 460, h: 440, base: -330, seed: 31, haze: .25 },
      { x: 1150, z: -150, r: 480, h: 400, base: -330, seed: 41, haze: .3 }, { x: -1150, z: 0, r: 480, h: 420, base: -330, seed: 45, haze: .3 },
    ]) backdrop.add(mountain({ ...m, look }));

    scene.add(terrain(course, look));

    // Árvores, pedras etc. em blocos de 120 m: só o que está perto é desenhado
    const groups = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), RIGHT = V(1, 0, 0), S = V(), P = V();
    for (const o of [...course.obstacles, ...course.scenery]) {
      const k = o.kind + '|' + Math.floor(o.d / 120);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(o);
    }
    const geo = {}, chunks = [];
    for (const [k, list] of groups) {
      const kind = k.split('|')[0]; geo[kind] ||= models[kind]();
      const im = new T.InstancedMesh(geo[kind], solid, list.length);
      list.forEach((o, i) => {
        P.set(o.x, ground(o.x, o.d) - .06, -o.d); S.setScalar(o.size);
        const lying = kind === 'rock' || kind === 'log', tilt = Math.atan((ground(o.x, o.d + 1) - ground(o.x, o.d - 1)) / 2);
        if (!lying) P.y -= Math.abs(tilt) * .3 * o.size;
        Q.setFromAxisAngle(UP, kind === 'log' || kind === 'snowman' ? (o.turn - 3.14) * .15 : o.turn);
        if (lying) Q.premultiply(Q2.setFromAxisAngle(RIGHT, tilt)); // pedras e troncos deitam na ladeira
        im.setMatrixAt(i, M.compose(P, Q, S));
      });
      im.castShadow = true; im.frustumCulled = false; scene.add(im);
      chunks.push({ im, from: Math.floor(o0(list) / 120) * 120 });
    }
    function o0(list) { return list[0].d; }

    // Bandeiras: a que vem a seguir é a que conta
    const flagColors = ['#e2323f', '#1467cf'], gates = course.gates.map((g, i) => {
      const group = new T.Group(), cloth = new T.MeshLambertMaterial({ color: flagColors[i % 2], side: T.DoubleSide, emissive: flagColors[i % 2], emissiveIntensity: .35 });
      for (const s of [-1, 1]) {
        const pole = new T.Mesh(cyl(.05, .05, 2.3, 6), cloth), flag = new T.Mesh(box(1.05, .7, .03), cloth);
        at(pole, g.x + s * g.half, g.d, 1.1); at(flag, g.x + s * (g.half + .53), g.d, 1.85);
        pole.castShadow = flag.castShadow = true; group.add(pole, flag);
      }
      scene.add(group);
      return { group, cloth };
    });

    // Rampas
    const R = SKI.RAMP, rs = new T.Shape(); rs.moveTo(0, -.4);
    for (let i = 0; i <= 10; i++) { const t = i / 10; rs.lineTo(t * R.length, R.height * t * t * (1.6 - .6 * t)); }
    rs.lineTo(R.length, -.6);
    const rampGeo = new T.ExtrudeGeometry(rs, { depth: R.half * 2, bevelEnabled: false }); rampGeo.rotateY(Math.PI / 2);
    for (const r of course.ramps) {
      const ramp = new T.Mesh(rampGeo, mat('#bcd8f5')); at(ramp, r.x - R.half, r.d);
      ramp.rotation.x = Math.atan((ground(r.x, r.d + R.length) - ground(r.x, r.d)) / R.length);
      ramp.castShadow = ramp.receiveShadow = true; scene.add(ramp);
      for (const s of [-1, 1]) { const e = new T.Mesh(box(.14, .14, R.length + .5), mat('#ff5a1f', { emissive: '#ff5a1f', emissiveIntensity: .3 })); e.position.set(R.half + s * R.half, R.height * .48 + .08, -R.length / 2); e.rotation.x = Math.atan(R.height / R.length); ramp.add(e); }
    }

    // Estacas na borda, na cor da pista
    const stakes = [], color = SKI.colors[p.color].hex;
    for (let d = 0; d < course.length; d += 22) for (const s of [-1, 1]) stakes.push([course.center(d) + s * course.halfWidth, d]);
    const stake = new T.InstancedMesh(merge([[cyl(.05, .05, 1.5, 6), '#ffffff', 0, .7], [cyl(.24, .24, .06, 14), color, 0, 1.55, 0, Math.PI / 2]]), solid, stakes.length);
    stakes.forEach(([x, d], i) => stake.setMatrixAt(i, M.makeTranslation(x, ground(x, d), -d))); stake.frustumCulled = false; scene.add(stake);

    // Teleférico ao lado da pista
    const liftX = d => course.center(d) + course.halfWidth + 9, towers = [];
    for (let d = -20; d <= course.length + 80; d += 50) towers.push(V(liftX(d), ground(liftX(d), d) + 9.5, -d));
    const tower = new T.InstancedMesh(merge([[cyl(.2, .32, 10, 8), '#7d8794', 0, -4.9], [box(4.4, .28, .3), '#7d8794', 0, .1]]), solid, towers.length);
    towers.forEach((t, i) => tower.setMatrixAt(i, M.makeTranslation(t.x, t.y, t.z))); tower.castShadow = true; tower.frustumCulled = false; scene.add(tower);
    for (const s of [-2, 2]) scene.add(new T.Line(new T.BufferGeometry().setFromPoints(towers.map(t => V(t.x + s, t.y, t.z))), new T.LineBasicMaterial({ color: '#2a303c' })));
    const chairs = new T.InstancedMesh(merge([[cyl(.04, .04, 2, 5), '#30363f', 0, -1], [box(1.7, .1, .5), '#ff5a1f', 0, -2.1], [box(1.7, .6, .08), '#ff5a1f', 0, -1.8, .26]]), solid, 60);
    chairs.frustumCulled = false; scene.add(chairs);
    const cableAt = (u, out) => { const i = Math.min(towers.length - 2, Math.floor(u)); return out.lerpVectors(towers[i], towers[i + 1], u - i); };

    // Largada e chegada
    for (const [d, text, bg] of [[6, 'LARGADA', color], [course.length, 'CHEGADA', '#e2323f']]) {
      const half = course.halfWidth * .72, c = course.center(d), top = ground(c, d) + 6;
      for (const s of [-1, 1]) { const x = c + s * half, h = top - ground(x, d) + 1, post = new T.Mesh(cyl(.22, .22, h, 8), mat('#f4f6fa')); post.position.set(x, top - h / 2 + .5, -d); post.castShadow = true; scene.add(post); }
      const b = sign(text, bg, '#ffffff', half * 2, 1.9, Math.min(110, 1024 * 1.9 / (half * 2) * .8)); b.position.set(c, top, -d); scene.add(b);
    }

    // Outros esquiadores
    const others = course.skiers.map((s, i) => { const r = makeRider(i % 3 === 2 ? 'crianca' : 'adulto', i % 2 ? 'snowboard' : 'esqui', outfits[i % 2 ? 'outro' : 'outro2']); scene.add(r.root); return r; });

    // Marcas na neve
    const MARKS = 420, marks = new Float32Array(MARKS * 18), markGeo = new T.BufferGeometry();
    markGeo.setAttribute('position', new T.BufferAttribute(marks, 3));
    const markMesh = new T.Mesh(markGeo, new T.MeshBasicMaterial({ color: '#7f9ac6', transparent: true, opacity: .5, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: T.DoubleSide, depthWrite: false }));
    markMesh.frustumCulled = false; scene.add(markMesh);
    let markAt = 0; const last = new Map();
    function track(id, x, d, width, on) {
      const a = last.get(id);
      if (!on) { last.delete(id); return; }
      if (a && Math.hypot(a.x - x, a.d - d) < .7) return;
      if (a) {
        const dx = x - a.x, dd = d - a.d, l = Math.hypot(dx, dd), nx = dd / l * width, nd = -dx / l * width, q = [];
        for (const [px, pd] of [[a.x - nx, a.d - nd], [a.x + nx, a.d + nd], [x - nx, d - nd], [a.x + nx, a.d + nd], [x + nx, d + nd], [x - nx, d - nd]]) q.push(px, ground(px, pd) + .03, -pd);
        marks.set(q, markAt * 18); markAt = (markAt + 1) % MARKS; markGeo.attributes.position.needsUpdate = true;
      }
      last.set(id, { x, d });
    }

    // Neve levantada pelo esqui e neve caindo
    const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 2, 16, 16, 15); r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); return new T.CanvasTexture(c); })();
    const points = (n, size, opacity) => {
      const g = new T.BufferGeometry(), a = new Float32Array(n * 3).fill(-9999); g.setAttribute('position', new T.BufferAttribute(a, 3));
      const o = new T.Points(g, new T.PointsMaterial({ map: dot, size, transparent: true, opacity, depthWrite: false, color: '#ffffff' })); o.frustumCulled = false; scene.add(o); return { a, g };
    };
    const SPRAY = 500, spray = points(SPRAY, .2, .85), vel = new Float32Array(SPRAY * 4); let sprayAt = 0;
    function puff(x, y, z, vx, vy, vz, n = 1, spread = 1) {
      while (n-- > 0) {
        const i = sprayAt; sprayAt = (sprayAt + 1) % SPRAY; const r = () => (Math.random() - .5) * spread;
        spray.a.set([x + r() * .4, y + .08, z + r() * .4], i * 3); vel.set([vx + r() * 2, vy + Math.random() * spread, vz + r() * 2, .45 + Math.random() * .5], i * 4);
      }
    }
    const flakes = look.flakes ? points(look.flakes, .16, .9) : null, seeds = flakes && Array.from({ length: look.flakes * 3 }, Math.random);

    const chairPos = V();
    function update(dt, t, camera, focus) {
      backdrop.position.copy(camera.position); floor.position.y = Math.max(-300, bottom - camera.position.y);
      sun.target.position.set(focus.x, focus.y, focus.z - 16); sun.position.copy(sun.target.position).addScaledVector(dir, 85);
      const d = -focus.z;
      for (const c of chunks) c.im.visible = c.from + 120 > d - 30 && c.from < d + look.far;
      for (let i = 0; i < gates.length; i++) gates[i].group.visible = Math.abs(course.gates[i].d - d - 100) < 200;
      for (let i = 0; i < 60; i++) {
        const up = i % 2, n = towers.length - 1, u = ((Math.floor(i / 2) / 30 + (up ? -1 : 1) * t * .0035) % 1 + 1) % 1;
        cableAt(u * n, chairPos); chairs.setMatrixAt(i, M.makeTranslation(chairPos.x + (up ? 2 : -2), chairPos.y, chairPos.z));
      }
      chairs.instanceMatrix.needsUpdate = true;
      for (let i = 0; i < SPRAY; i++) {
        if (vel[i * 4 + 3] <= 0) continue;
        vel[i * 4 + 3] -= dt; vel[i * 4 + 1] -= 7 * dt;
        for (let j = 0; j < 3; j++) spray.a[i * 3 + j] += vel[i * 4 + j] * dt;
        if (vel[i * 4 + 3] <= 0) spray.a[i * 3 + 1] = -9999;
      }
      spray.g.attributes.position.needsUpdate = true;
      if (flakes) {
        const wrap = (v, c, s) => c + ((v - c) % s + s * 1.5) % s - s / 2;
        for (let i = 0; i < look.flakes; i++) {
          flakes.a[i * 3] = wrap(seeds[i * 3] * 44 + Math.sin(t + i) * .7 + t * 2, camera.position.x, 44);
          flakes.a[i * 3 + 1] = wrap(seeds[i * 3 + 1] * 26 - t * 3, camera.position.y, 26);
          flakes.a[i * 3 + 2] = wrap(seeds[i * 3 + 2] * 44, camera.position.z - 18, 44);
        }
        flakes.g.attributes.position.needsUpdate = true;
      }
    }
    function markGate(i, ok) { const c = gates[i].cloth; c.color.set(ok ? '#1fbf5f' : '#9aa3b2'); c.emissive.set(ok ? '#1fbf5f' : '#000000'); }
    function dispose() { scene.traverse(o => { o.geometry?.dispose(); if (o.material && o.material !== solid) { o.material.map?.dispose(); o.material.dispose(); } }); }

    return { scene, sun, others, ground, track, puff, update, markGate, dispose };
  }

  Object.assign(SKI, { makeWorld, makeRider });
})();
