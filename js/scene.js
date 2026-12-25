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

  function valueNoise(seed) {
    const h = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed) * 43758.5453; return s - Math.floor(s); };
    const f = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
    return (x, y, z = 0) => {
      const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = f(x - X), v = f(y - Y), w = f(z - Z);
      const p = k => mix(mix(h(X, Y, Z + k), h(X + 1, Y, Z + k), u), mix(h(X, Y + 1, Z + k), h(X + 1, Y + 1, Z + k), u), v);
      return w ? mix(p(0), p(1), w) : p(0);
    };
  }

  // Ruído que se repete sem emenda, usado por neve, rocha, nuvens e poeira. R: grande, G: médio, B: fino
  const noiseTexture = (() => {
    const N = 256, data = new Uint8Array(N * N * 4), rnd = SKI.random(77);
    const layer = cells => { const g = Float32Array.from({ length: cells * cells }, rnd), f = t => t * t * (3 - 2 * t); return (x, y) => { const X = x / N * cells, Y = y / N * cells, i = Math.floor(X), j = Math.floor(Y), u = f(X - i), v = f(Y - j), q = (a, b) => g[(b % cells) * cells + a % cells]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
    const L = [4, 8, 16, 32, 64, 128].map(layer);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = L.map(l => l(x, y)), i = (y * N + x) * 4;
      data[i] = 255 * (v[0] * .5 + v[1] * .25 + v[2] * .13 + v[3] * .07 + v[4] * .05); data[i + 1] = 255 * (v[2] * .5 + v[3] * .3 + v[4] * .2); data[i + 2] = 255 * (v[4] * .55 + v[5] * .45); data[i + 3] = 255 * rnd();
    }
    const t = new T.DataTexture(data, N, N); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
  })();
  // Acrescenta trechos de shader a um material pronto do three.js
  function patch(material, uniforms, vertex, fragments) {
    material.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { noise: { value: noiseTexture } }, uniforms);
      sh.vertexShader = 'varying vec3 vW;varying vec3 vN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vertex);
      let f = 'varying vec3 vW;varying vec3 vN;uniform sampler2D noise;\n' + sh.fragmentShader;
      for (const [k, v] of Object.entries(fragments)) f = k === 'top' ? v + '\n' + f : f.replace(`#include <${k}>`, `#include <${k}>\n${v}`);
      sh.fragmentShader = f;
    };
    material.customProgramCacheKey = () => vertex + JSON.stringify(fragments);
    return material;
  }

  // Galhos de abeto com neve por cima: cada andar da árvore é um cone com esta textura recortada
  const branches = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), rnd = SKI.random(9);
    const frond = (x, w, len, dark) => {
      for (let i = 0; i < 46; i++) {
        const t = i / 46, y = t * len, half = w * (.25 + t * 1.1) * (1 - Math.pow(t, 5) * .8);
        for (const s of [-1, 1]) {
          const l = half * (.6 + rnd() * .6), tone = 32 + rnd() * 30 + t * 18 - dark;
          g.strokeStyle = `rgb(${tone * .62},${tone * 1.12},${tone * .8})`; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * l, y + 9 + rnd() * 12); g.stroke();
        }
      }
    };
    g.fillStyle = '#16291f'; g.fillRect(0, 0, 512, 96);
    for (let i = 0; i < 16; i++) frond(i * 34 + rnd() * 8, 19, 190 + rnd() * 30, 10);
    for (let i = 0; i < 13; i++) frond(i * 41 + 12 + rnd() * 10, 21, 215 + rnd() * 38, 0);
    for (let i = 0; i < 150; i++) { const x = rnd() * 512, y = Math.pow(rnd(), 1.3) * 190; g.fillStyle = `rgba(${238 + rnd() * 17},${243 + rnd() * 12},255,${.65 + rnd() * .35})`; g.globalCompositeOperation = 'source-atop'; g.beginPath(); g.ellipse(x, y, 5 + rnd() * 9, 4 + rnd() * 13, 0, 0, 7); g.fill(); }
    const t = new T.CanvasTexture(c); t.wrapS = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const needles = new T.MeshLambertMaterial({ map: branches, vertexColors: true, alphaTest: .42, side: T.DoubleSide });
  function fir(seed, height, width, tiers) {
    const rnd = SKI.random(seed), pos = [], uv = [], col = [], nor = [], idx = [], SEG = 9;
    const add = (r0, y0, r1, y1, shade, turn, flat) => {
      const base = pos.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const a = i / SEG * 6.2832 + turn, wob = i % SEG ? 1 + Math.sin(i * 2.3 + seed + y1) * .13 : 1;
        for (const [r, y, v] of [[r0, y0, 1], [r1 * wob, y1 - (wob - 1) * .5, 0]]) { pos.push(Math.cos(a) * r, y, Math.sin(a) * r); nor.push(Math.cos(a) * .75, .66, Math.sin(a) * .75); uv.push(flat ? .02 : i / SEG * 1.5 + turn, flat ? .98 : v); const k = v ? shade * .72 : shade; col.push(k, k, k); }
        if (i < SEG) { const q = base + i * 2; idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      }
    };
    add(.1, height * .5, .17, -.6, .75, 0, true);
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1), y = height * (.1 + t * .82), r = width * Math.pow(1 - t, .82) + .16, h = height / tiers * (1.55 - t * .2);
      add(.02, y + h * .72, r * (.93 + rnd() * .14), y - h * .28 - r * .12, .82 + t * .25, rnd() * 6, false);
    }
    const g = new T.BufferGeometry();
    for (const [n, a, k] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(n, new T.Float32BufferAttribute(a, k));
    g.setIndex(idx); return g;
  }

  // Bloco de granito: uma esfera cortada por planos (faces e quinas de pedra partida), com desgaste e fendas. Raio 1, topo em 0,7, base enterrada
  function boulder(seed) {
    // A pedra grande e duas lascas caídas no pé dela, tudo dentro do mesmo raio
    const parts = [[7, 0, 0, 1, 0], [2, .7, .5, .3, 1], [2, -.55, .66, .22, 2]].map(([fine, x, z, size, k]) => { const g = chip(seed + k * 7, fine); if (k) { g.rotateY(seed + k); g.scale(size, size * 1.1, size); g.translate(x, 0, z); } return g; }), g = new T.BufferGeometry();
    for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]]) { const all = new Float32Array(parts.reduce((q, o) => q + o.attributes[name].array.length, 0)); let at = 0; for (const o of parts) { all.set(o.attributes[name].array, at); at += o.attributes[name].array.length; } g.setAttribute(name, new T.BufferAttribute(all, n)); }
    return g;
  }
  function chip(seed, fine) {
    const n = valueNoise(seed * 1.7), rnd = SKI.random(seed), g = new T.IcosahedronGeometry(1, fine), p = g.attributes.position, v = V(), cuts = [], long = .74 + rnd() * .2;
    for (let i = 0; i < 15; i++) { const a = i * 2.4 + rnd(), y = -.15 + rnd() * rnd() * 1.9; cuts.push([V(Math.cos(a), y, Math.sin(a)).normalize(), .6 + rnd() * .26]); } { const a = rnd() * 6.28; cuts.push([V(Math.cos(a) * .5, 1, Math.sin(a) * .5).normalize(), .66]); }
    let wide = 0, top = 0; const pts = new Map(), key = v => `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`, ids = [];
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const k = key(v); ids.push(k); if (pts.has(k)) continue; const q = v.clone();
      for (const [c, d] of cuts) { const o = q.dot(c) - d; if (o > 0) q.addScaledVector(c, -o * .93); }
      const crack = Math.abs(n(v.x * 2.1 + 9, v.y * 3.4 + 9, v.z * 2.1 + 9) - .5), e = 1 + (n(v.x * 3 + 5, v.y * 3 + 5, v.z * 3 + 5) - .5) * .13 + (n(v.x * 9 + 5, v.y * 9 + 5, v.z * 9 + 5) - .5) * .045 - Math.max(0, .035 - crack) * 1.6;
      q.multiplyScalar(e); q.z *= long; pts.set(k, q); if (q.y > -.2) wide = Math.max(wide, Math.hypot(q.x, q.z)); top = Math.max(top, q.y);
    }
    ids.forEach((k, i) => { const q = pts.get(k); p.setXYZ(i, q.x / wide, q.y > 0 ? q.y / top * .7 : q.y * .7, q.z / wide); });
    // Normais somadas por ponto: quinas suaves de pedra gasta
    g.computeVertexNormals(); const N = g.attributes.normal, acc = new Map(); ids.forEach((k, i) => { if (!acc.has(k)) acc.set(k, V()); acc.get(k).add(v.fromBufferAttribute(N, i)); }); ids.forEach((k, i) => { v.copy(acc.get(k)).normalize(); N.setXYZ(i, v.x, v.y, v.z); });
    return g;
  }
  // Granito: grãos, manchas, líquen e veios em 3 direções; a neve assenta no que olha para cima e se junta no pé
  const granite = patch(new T.MeshLambertMaterial(), {}, 'vec4 at0=vec4(position,1.);\n#ifdef USE_INSTANCING\nat0=instanceMatrix*at0;vN=normalize(mat3(instanceMatrix)*normal);vK=vec3(instanceMatrix[3].xz*.37,position.y);\n#else\nvN=normal;vK=position;\n#endif\nvW=at0.xyz;vL=position;', {
    top: 'varying vec3 vK;varying vec3 vL;vec4 tri(sampler2D m,vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(4.));w/=w.x+w.y+w.z;return texture2D(m,p.zy)*w.x+texture2D(m,p.xz)*w.y+texture2D(m,p.xy)*w.z;}',
    color_fragment: `vec3 nn=normalize(vN);vec4 big=tri(noise,vW*.16,nn),mid=tri(noise,vW*.62,nn),fine=tri(noise,vW*2.9,nn);
      float tone=big.r*.55+mid.g*.45;vec3 stone=mix(vec3(.105,.103,.105),vec3(.36,.335,.31),smoothstep(.25,.75,tone));
      stone*=.62+fine.g*.8;stone=mix(stone,vec3(.52,.5,.48),smoothstep(.62,.74,fine.b)*.35);stone*=1.-.6*(1.-smoothstep(.0,.035,abs(mid.r-.5)))*step(.45,big.g);
      stone=mix(stone,vec3(.30,.31,.17),smoothstep(.6,.72,tri(noise,vW*.95+3.7,nn).b)*.45*smoothstep(-.1,.4,nn.y));
      stone*=mix(.45,1.,smoothstep(-.05,.3,vL.y));
      float lay=nn.y+(mid.g-.5)*.55+(fine.g-.5)*.22,snowy=smoothstep(.66,.8,lay)*smoothstep(.12,.4,vL.y)+smoothstep(.16,.02,vL.y+(mid.b-.5)*.22);
      diffuseColor.rgb=mix(stone,vec3(.91,.95,1.),clamp(snowy,0.,1.));`,
    normal_fragment_maps: `{vec3 q=vW*1.5;float e=.02;vec3 m=normalize(vN);float h0=tri(noise,q,m).g;vec3 gr=vec3(tri(noise,q+vec3(e,0.,0.),m).g-h0,tri(noise,q+vec3(0.,e,0.),m).g-h0,tri(noise,q+vec3(0.,0.,e),m).g-h0);normal=normalize(normal-(viewMatrix*vec4(gr,0.)).xyz*4.5*(1.-clamp(snowy,0.,1.)*.8));}`,
  });
  { const old = granite.onBeforeCompile; granite.onBeforeCompile = sh => { old(sh); sh.vertexShader = 'varying vec3 vK;varying vec3 vL;\n' + sh.vertexShader; }; }
  const smoothMat = new T.MeshLambertMaterial({ vertexColors: true });
  const models = {
    pine: [() => fir(1, 5.6, 1.45, 8), () => fir(5, 6.6, 1.35, 9), () => fir(8, 4.4, 1.3, 7)], rock: [() => boulder(3), () => boulder(11), () => boulder(27), () => boulder(42)],
    log: [() => merge([[cyl(.27, .3, 2.3, 14), '#4d3526', 0, .27, 0, 0, 0, Math.PI / 2], [new T.CapsuleGeometry(.2, 1.7, 4, 10), SNOW, 0, .42, 0, 0, 0, Math.PI / 2], [cyl(.25, .25, .04, 14), '#b98f62', 1.17, .27, 0, 0, 0, Math.PI / 2], [cyl(.25, .25, .04, 14), '#b98f62', -1.17, .27, 0, 0, 0, Math.PI / 2]])],
    snowman: [() => merge([[ball(.55, 4), SNOW, 0, .45], [ball(.4, 4), SNOW, 0, 1.12], [ball(.28, 4), SNOW, 0, 1.62], [cone(.045, .34, 8), '#e06a1c', 0, 1.62, .4, Math.PI / 2], [ball(.035, 1), '#15181f', -.1, 1.72, .25], [ball(.035, 1), '#15181f', .1, 1.72, .25],
      [new T.TorusGeometry(.25, .065, 8, 20), '#b3202c', 0, 1.4, 0, Math.PI / 2], [cyl(.012, .02, .8, 5), '#3f2c20', .6, 1.3, 0, 0, 0, -1], [cyl(.012, .02, .8, 5), '#3f2c20', -.6, 1.3, 0, 0, 0, 1]])],
  };

  // Cordilheira em volta: relevo com cristas, rocha onde é íngreme, neve onde assenta e mata embaixo
  let rangeGeo = null; // igual em todas as pistas: calculada uma vez
  function rangeGeometry() {
    if (rangeGeo) return rangeGeo;
    const n = valueNoise(4.7), A = 300, R = 46, pos = [], idx = [], peaks = [[330, -1120, 560, 330], [-430, -1180, 600, 190], [-1000, -480, 560, 200], [1050, -420, 560, 190], [-60, -1420, 480, 200]];
    const ridged = (x, y) => { let s = 0, a = .55, w = 1; for (let o = 0; o < 5; o++) { let v = 1 - Math.abs(2 * n(x + o * 17, y + o * 9) - 1); v *= v * w; w = Math.min(1, v * 1.7); s += v * a; a *= .5; x *= 2.07; y *= 2.07; } return s; };
    for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) {
      const a = (i % A) / A * 6.28318, r = 430 + 1230 * Math.pow(j / R, 1.15), x = Math.cos(a) * r, z = Math.sin(a) * r, m = ridged(x * .0021 + 40, z * .0021 + 40);
      let h = SKI.smooth(430, 1000, r) * (70 + m * 270);
      for (const [px, pz, pr, ph] of peaks) { const d = Math.hypot(x - px, z - pz) / pr; if (d < 1) h += ph * Math.pow(1 - d, 1.35) * (.62 + m * .75); }
      pos.push(x, -345 + h, z);
    }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const q = j * (A + 1) + i; idx.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData.keep = true;
    return rangeGeo = g;
  }
  function range(look) {
    const m = patch(new T.MeshLambertMaterial({ fog: false, side: T.DoubleSide }), { haze: { value: new T.Color(look.fog) }, hazy: { value: look.haze ?? 1 } }, 'vW=position;vN=normal;', {
      top: 'uniform vec3 haze;uniform float hazy;',
      color_fragment: `
        float a1=texture2D(noise,vW.xz*.0035).r,a2=texture2D(noise,vec2(vW.x*.8+vW.z*.9+vW.y*.55,vW.y*1.7-vW.x*.5+vW.z*.35)*.0071).g,a3=texture2D(noise,vW.xz*.021).g;
        vec3 rock=mix(vec3(.10,.095,.10),vec3(.30,.27,.255),a2*.75+a3*.25);
        float snow=smoothstep(.34,.60,abs(vN.y)+(a3-.5)*.26+(a1-.5)*.5+(a2-.5)*.22+clamp(vW.y,-150.,250.)*.0002);
        diffuseColor.rgb=mix(rock,vec3(.93,.96,1.),snow);
        float wood=(1.-smoothstep(-250.,-120.,vW.y+(a1-.5)*190.))*smoothstep(.38,.5,a3+.1);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.09,.08),wood*.85);`,
      normal_fragment_maps: `float e=.006;vec2 q=vW.xz*.012;float h0=texture2D(noise,q).g;
        normal=normalize(normal+(viewMatrix*vec4(h0-texture2D(noise,q+vec2(e,0.)).g,0.,h0-texture2D(noise,q+vec2(0.,e)).g,0.)).xyz*2.6*(gl_FrontFacing?1.:-1.));`,
      emissivemap_fragment: '',
      aomap_fragment: `float far=length(vW.xz);float hz=clamp((smoothstep(350.,1900.,far)*.62+(1.-smoothstep(-340.,60.,vW.y))*.5)*hazy,0.,.96);`,
    });
    const old = m.onBeforeCompile; m.onBeforeCompile = sh => { old(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,haze,hz);\n#include <opaque_fragment>'); };
    return new T.Mesh(rangeGeometry(), m);
  }

  // Vale lá embaixo: neve e mata, sumindo na névoa
  function valley(look) {
    const m = patch(new T.MeshLambertMaterial({ fog: false }), { haze: { value: new T.Color(look.fog) }, hazy: { value: look.haze ?? 1 } }, 'vW=position;vN=normal;', {
      top: 'uniform vec3 haze;uniform float hazy;',
      color_fragment: `float a1=texture2D(noise,vW.xy*.0016).r,a2=texture2D(noise,vW.xy*.011).g,a3=texture2D(noise,vW.xy*.05).b;
        float wood=smoothstep(.47,.53,a1*.6+a2*.3+a3*.12);diffuseColor.rgb=mix(vec3(.9,.94,1.),vec3(.06,.1,.09)*(.7+a3*.7),wood*.9);`,
    });
    const old = m.onBeforeCompile; m.onBeforeCompile = sh => { old(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight=mix(outgoingLight,haze,clamp((.3+smoothstep(100.,900.,length(vW.xy))*.6)*hazy,0.,.95));\n#include <opaque_fragment>'); };
    const v = new T.Mesh(new T.CircleGeometry(1500, 40), m); v.rotation.x = -Math.PI / 2; return v;
  }

  function sky(look, dir) {
    const color = v => ({ value: new T.Color(v) });
    const m = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, fog: false,
      uniforms: { a: color(look.skyTop), b: color(look.skyLow), f: color(look.fog), s: color(look.sun), d: { value: dir }, noise: { value: noiseTexture }, clouds: { value: look.clouds ?? .5 }, t: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 a,b,f,s,d;uniform sampler2D noise;uniform float clouds,t;
        void main(){vec3 n=normalize(p);float y=n.y;vec3 c=mix(b,a,pow(clamp(y*1.7,0.,1.),.62));c=mix(f,c,smoothstep(-.1,.1,y));
        float g=max(dot(n,d),0.);c+=s*(pow(g,9.)*.16+pow(g,90.)*.35+smoothstep(.9994,.9998,g)*2.);
        if(y>.015){vec2 u=n.xz/(y+.16)*.085+t*.0006;float k=texture2D(noise,u).r*.65+texture2D(noise,u*3.1+.3).r*.35;
        float q=smoothstep(.62-clouds*.28,.86-clouds*.2,k)*smoothstep(.015,.16,y);float lit=clamp(.62+(k-texture2D(noise,u+d.xz*.02).r)*2.2+pow(g,4.)*.3,0.,1.2);
        c=mix(c,mix(mix(a,f,.72),vec3(1.)*.35+s*.68,lit),q*.88);}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        }`,
    });
    return new T.Mesh(new T.SphereGeometry(1800, 32, 20), m);
  }

  // Neve: ondulações do vento, veludo da máquina que pisa a pista, brilho de cristais
  const HOLE = { value: new T.Vector4() }; // recorte no terreno para a piscina
  function snowMaterial(groomed, ice, sunDir) {
    return patch(new T.MeshLambertMaterial({ color: '#ffffff' }), { sunV: { value: sunDir }, icy: { value: ice ? 1 : 0 }, hole: HOLE }, 'vW=position;vN=vec3(uv.x*5.,uv.y,0.);', {
      top: 'uniform vec3 sunV;uniform float icy;uniform vec4 hole;',
      color_fragment: `
        if(vW.x>hole.x&&vW.x<hole.z&&vW.z>hole.y&&vW.z<hole.w)discard;
        float dist=length(cameraPosition-vW),near=1.-smoothstep(8.,60.,dist);
        float n1=texture2D(noise,vW.xz*.011).r,n2=texture2D(noise,vW.xz*.083).g,n3=texture2D(noise,vW.xz*.6).b;
        diffuseColor.rgb=vec3(.955,.972,1.)*mix(.9,1.04,n1*.5+n2*.35+n3*.15);
        ${groomed ? `float glaze=icy*smoothstep(.5,.72,texture2D(noise,vec2(vW.x*.035,vW.z*.012)).r*.7+n2*.3);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.70,.82,.95),glaze*.7);
        float seam=abs(fract(vN.x/5.2)-.5);diffuseColor.rgb*=1.-.07*smoothstep(.485,.5,seam)*(1.-glaze);` : ''}`,
      normal_fragment_maps: `
        vec2 q=vW.xz*.045,q2=vW.xz*.33;float e=.01;
        float h1=texture2D(noise,q).g,h2=texture2D(noise,q2).g;
        vec2 gr=vec2(h1-texture2D(noise,q+vec2(e,0.)).g,h1-texture2D(noise,q+vec2(0.,e)).g)*${groomed ? '.7' : '2.4'}
          +vec2(h2-texture2D(noise,q2+vec2(e,0.)).g,h2-texture2D(noise,q2+vec2(0.,e)).g)*${groomed ? '.45' : '1.3'}*near;
        ${groomed ? 'float cx=vN.x*58.;gr.x+=cos(cx+(n2-.5)*3.)*.24*(1.-smoothstep(.5,2.4,fwidth(cx)))*(1.-glaze);' : ''}
        normal=normalize(normal+(viewMatrix*vec4(gr.x,0.,gr.y,0.)).xyz);`,
      emissivemap_fragment: `
        vec3 vd=normalize(cameraPosition-vW);vec3 hv=normalize(vd+sunV);
        float cell=texture2D(noise,vW.xz*2.7).a;float spark=step(.975,fract(cell*7.+dot(vd,vec3(3.1,2.3,4.7))))*step(.9,cell)*(1.-smoothstep(3.,22.,dist));
        totalEmissiveRadiance+=spark*.55;
        ${groomed ? 'totalEmissiveRadiance+=vec3(1.,.95,.88)*pow(max(dot(normalize(normal),normalize((viewMatrix*vec4(hv,0.)).xyz)),0.),60.)*(.08+glaze*.5);' : ''}`,
    });
  }

  function terrain(course, sunDir) {
    const group = new T.Group(), STEP = 3.5;
    const inner = Array.from({ length: 15 }, (_, i) => i / 7 - 1); // fração da largura
    const outer = [0, 2, 4.5, 7.5, 11, 15, 20, 27, 36, 48, 64, 85];
    const strips = [[inner, true, 0], [outer, false, 1], [outer.map(o => -o).reverse(), false, -1]];
    const normal = V(0, 1, 0);
    for (const [cols, groomed, sign] of strips) {
      const m = snowMaterial(groomed, course.place.ice, sunDir);
      for (let start = -70; start < course.length + 190; start += STEP * 20) {
        const pos = [], nor = [], uv = [], idx = [];
        for (let r = 0; r <= 20; r++) {
          const d = start + r * STEP, c = course.center(d), w = course.width(d);
          for (const o of cols) {
            const off = groomed ? o * w : o + sign * w, x = c + off, y = course.height(x, d);
            normal.set(-(course.height(x + .5, d) - course.height(x - .5, d)), 1, course.height(x, d + .5) - course.height(x, d - .5)).normalize();
            pos.push(x, y, -d); nor.push(normal.x, normal.y, normal.z); uv.push(off / 5, d / 9);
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
  const lathe = (pts, seg = 16) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
  const UP = V(0, 1, 0), tmp = V();
  // Esqui ou prancha: cintura fina, bico redondo e levantado (o bico fica em -z)
  function plank(len, end, waist, tail) {
    const g = new T.BoxGeometry(2, .016, len, 2, 1, 40), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getZ(i), u = z / len * 2, tip = Math.max(0, len / 2 - Math.abs(z)), w = (waist + (end - waist) * u * u) * Math.sqrt(1 - Math.pow(1 - Math.min(1, tip / (end * 1.7) + .02), 2));
      const lift = u < 0 ? Math.max(0, -u - .74) : Math.max(0, u - (tail ? .74 : .92));
      p.setX(i, p.getX(i) * w); p.setY(i, p.getY(i) + lift * lift * len * .85);
    }
    g.computeVertexNormals(); return g;
  }
  const outfits = {
    crianca: { jacket: '#f0a800', yoke: '#1f3f86', pants: '#1f3f86', helmet: '#c81e2c', skis: '#0f86b8' },
    adulto: { jacket: '#b51a26', yoke: '#1b1f29', pants: '#3d4b63', helmet: '#e9ecf0', skis: '#d8dce2' },
    outro: { face: 'loira', jacket: '#3f6b35', yoke: '#24301f', pants: '#2d3038', helmet: '#23262d', skis: '#c9a23a' },
    outro2: { face: 'negro', jacket: '#176a80', yoke: '#0f3946', pants: '#22262f', helmet: '#d06a1c', skis: '#b3202c' },
  };

  // ---------- corpo humano com ossos (js/rider-data.js, gerado por tools/build_rider.py) ----------
  const bodies = {};
  function loadBody(id) {
    if (bodies[id]) return bodies[id];
    const src = SKI.bodies[id], raw = Uint8Array.from(atob(src.data), c => c.charCodeAt(0)).buffer, n = src.count, p = new Float32Array(n * 3), q = new Uint16Array(raw, 0, n * 3);
    for (let i = 0; i < n * 3; i++) p[i] = src.lo[i % 3] + q[i] / 65535 * (src.hi[i % 3] - src.lo[i % 3]);
    let at = n * 6; const take = (Type, len) => { const a = new Type(raw.slice(at, at + len * Type.BYTES_PER_ELEMENT)); at += len * Type.BYTES_PER_ELEMENT; return a; };
    const index = take(Uint16Array, src.index), nor = take(Int8Array, n * 3), tone = take(Uint8Array, n * 2), si = take(Uint8Array, n * 4), sw = take(Uint8Array, n * 4), uv = (at += n % 2, take(Uint16Array, n * 2)), g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3, true)); g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4, true)); g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setIndex(new T.BufferAttribute(index, 1));
    src.parts.forEach(([, a, len], i) => g.addGroup(a, len, i));
    const J = Object.fromEntries(Object.entries(src.joints).map(([k, v]) => [k, V(...v)]));
    return bodies[id] = { g, J, tone, index, parts: src.parts, H: src.height, floor: src.floor, head: src.head, u: src.height / 1.75 };
  }
  const faceMaps = {};
  function faceMap(id) {
    if (!faceMaps[id]) { const t = faceMaps[id] = new T.Texture(), i = new Image(); t.flipY = false; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; i.onload = () => { t.image = i; t.needsUpdate = true; }; i.src = SKI.faces[id]; }
    return faceMaps[id];
  }
  const Qa = new T.Quaternion(), Qb = new T.Quaternion(), Ma = new T.Matrix4(), va = V(), vb = V(), vc = V();
  function basis(dir, pole, out) { va.copy(dir).normalize(); vb.copy(pole).addScaledVector(va, -pole.dot(va)).normalize(); vc.crossVectors(va, vb); return out.setFromRotationMatrix(Ma.makeBasis(vb, vc, va)); }
  // Tecido amassado e costuras; o ruído fica preso ao corpo porque usa a posição de repouso
  const cloth = (env, seams) => patch(new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, envMap: env, envMapIntensity: .35 }), {}, 'vW=position;vN=normal;', {
    color_fragment: seams ? `float zip=smoothstep(.0065,.004,abs(vW.x))*step(vN.z,-.3);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.03),zip*.85);
      float side=smoothstep(.004,.0015,abs(abs(vW.x)-.105))*step(.35,abs(vN.z))*.35;diffuseColor.rgb*=1.-side;` : '',
    normal_fragment_maps: 'vec3 cr=vec3(texture2D(noise,vW.xy*2.3).g,texture2D(noise,vW.zy*2.3+.3).g,texture2D(noise,vW.xz*2.3+.6).g)-.5;vec3 fi=vec3(texture2D(noise,vW.xy*11.).b,texture2D(noise,vW.zy*11.+.3).b,texture2D(noise,vW.xz*11.+.6).b)-.5;normal=normalize(normal+cr*.75+fi*.16);',
  });

  // Olha para -z. kind: adulto ou crianca; gear: esqui, snowboard ou null (a pé). lite: menos detalhe, para figurantes
  const mixN = (a, b, t) => a + (b - a) * t, clampN = v => Math.max(0, Math.min(1, v));
  function makeRider(kind, gear, env = null, outfit = SKI.wallet?.look(kind, gear) || outfits[kind], { lite = false, helmet = true, pack = true } = {}) {
    const kid = kind === 'crianca', board = gear === 'snowboard', B = loadBody(lite ? (['asiatica', 'loira'].includes(outfit.face) ? 'adultaLeve' : 'adultoLeve') : kind), { J, u } = B;
    const look = outfit.face || (lite ? 'adulto' : kind), root = new T.Group(), body = new T.Group(); root.add(body);
    root.scale.setScalar(SKI.characters[kind].height / B.H);
    const hard = (color, roughness = .3, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: .9 });
    const soft = color => new T.MeshStandardMaterial({ color, roughness: .85, envMap: env, envMapIntensity: .3 });
    const boot = hard(outfit.boots || '#1c1f27', .45), dark = soft('#15181f');
    const mesh = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

    // Pele, cabelo e roupa como cor por vértice, já com a sombra das dobras
    const geo = new T.BufferGeometry(); for (const k in B.g.attributes) geo.setAttribute(k, B.g.attributes[k]); geo.setIndex(B.g.index); geo.groups = B.g.groups;
    const col = new Float32Array(B.tone.length / 2 * 3), P = B.g.attributes.position, c1 = new T.Color(), c2 = new T.Color();
    const chin = B.head[0][1], tall = B.head[1][1] - chin, nose = B.head[0][2], backZ = B.head[1][2];
    B.parts.forEach(([name, start, len]) => {
      for (let q = start; q < start + len; q++) {
        const i = B.index[q], shade = B.tone[i * 2] / 255, yoke = B.tone[i * 2 + 1] / 255;
        if (name === 'face' || name === 'scalp') c1.set('#fff');
        else c1.set(name === 'jacket' ? outfit.jacket : name === 'pants' ? outfit.pants : outfit.gloves || '#1a1d24').lerp(c2.set(outfit.yoke), name === 'jacket' ? yoke : 0).multiplyScalar(.45 + shade * .6);
        col.set([c1.r, c1.g, c1.b], i * 3);
      }
    });
    geo.setAttribute('color', new T.BufferAttribute(col, 3)); 
    // Roupa de piscina: camiseta e bermuda justas, braços, pernas e pés de fora
    if (outfit.swim) {
      const pos = P.clone(), nor = B.g.attributes.normal, si = B.g.attributes.skinIndex, sw = B.g.attributes.skinWeight, N = SKI.bodies.bones, id = n => [N.indexOf(n + 'L'), N.indexOf(n + 'R')], fore = [...id('fore'), ...id('hand')], arm = id('arm'), skin = new T.Color(outfit.gloves || '#c98d66'), top = new T.Color(outfit.swim.top), trim = new T.Color(outfit.swim.trim), shorts = new T.Color(outfit.swim.shorts); geo.setAttribute('position', pos);
      B.parts.forEach(([name, start, len]) => { if (name !== 'jacket' && name !== 'pants') return; const seen = new Set(); for (let q = start; q < start + len; q++) {
        const i = B.index[q]; if (seen.has(i)) continue; seen.add(i); const x = P.getX(i), y = P.getY(i), shade = B.tone[i * 2] / 255; let c, thin = .012;
        if (name === 'jacket') { const s = x < 0 ? 'L' : 'R', a = J['arm' + s], f = J['fore' + s]; let on = 0, w = 0; for (let k = 0; k < 4; k++) { const b = si.array[i * 4 + k], v = sw.array[i * 4 + k] / 255; if (fore.includes(b)) w += v; if (arm.includes(b)) on += v; } const along = ((x - a.x) * (f.x - a.x) + (y - a.y) * (f.y - a.y)) / ((f.x - a.x) ** 2 + (f.y - a.y) ** 2), bare = w > .4 || on > .5 && along > .55; thin = bare ? .021 : .013; c = bare ? skin : on > .5 && along > .47 ? trim : top; }
        else { const s = x < 0 ? 'L' : 'R', a = J['thigh' + s].y, k = J['shin' + s].y, t = (a - y) / (a - k), bare = t > .72; thin = bare ? mixN(.02, .028, clampN((t - .72) / .8)) : .008; c = bare ? skin : t > .66 ? trim : shorts; }
        pos.setXYZ(i, x - nor.getX(i) * thin * u, y - nor.getY(i) * thin * u, P.getZ(i) - nor.getZ(i) * thin * u); const l = .62 + shade * .4; col.set([c.r * l, c.g * l, c.b * l], i * 3);
      } }); geo.attributes.color.needsUpdate = true;
    }
    const names = SKI.bodies.bones, bones = names.map(() => new T.Bone()), bone = Object.fromEntries(names.map((n, i) => [n, bones[i]])); body.add(...bones);
    const wet = outfit.swim && new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, envMap: env, envMapIntensity: .4 }), shell = wet || cloth(env, true), plain = wet || cloth(env, false), face = new T.MeshStandardMaterial({ map: faceMap(look), roughness: .62, alphaTest: .4, side: T.DoubleSide }), scalp = face.clone(); scalp.visible = !helmet;
    const figure = new T.SkinnedMesh(geo, [shell, plain, plain, face, scalp]); figure.castShadow = true; figure.frustumCulled = false; body.add(figure);
    figure.bind(new T.Skeleton(bones, names.map(n => new T.Matrix4().makeTranslation(-J[n].x, -J[n].y, -J[n].z))), new T.Matrix4());

    // Prancha ou esquis
    const planks = [], k = u;
    if (board) {
      const g = new T.Group(); body.add(g); g.scale.setScalar(k);
      mesh(plank(1.52, .148, .125, true), hard(outfit.board || '#2b2350', .22), 0, .022, 0, g); if (outfit.print && SKI.style) g.add(SKI.style.decal(hard, SKI.style.print(outfit.print[0], outfit.board, outfit.print[1], outfit.print[2]), 1.1, .22, .0315)); else mesh(plank(1.1, .07, .05, true), hard(outfit.boardTop || '#d9742b', .3), 0, .027, 0, g);
      for (const s of [-1, 1]) { mesh(box(.27, .03, .12), boot, 0, .045, s * .27, g); mesh(box(.02, .17, .11), boot, -.12, .13, s * .27, g).rotation.z = .2; }
      planks.push(g);
    } else if (gear) for (const s of [-1, 1]) {
      const g = new T.Group(); body.add(g); g.scale.setScalar(k);
      mesh(plank(1.68, .052, .035, false), hard(outfit.skis, .2), 0, .02, -.1, g); if (outfit.print && SKI.style) g.add(SKI.style.decal(hard, SKI.style.print(outfit.print[0], outfit.skis, outfit.print[1], outfit.print[2]), 1.3, .062, .0295, -.05)); else mesh(box(.034, .006, .95), hard(outfit.stripe || '#20242e', .3), 0, .031, -.18, g);
      mesh(box(.06, .035, .08), boot, 0, .045, -.17, g); mesh(box(.06, .045, .09), boot, 0, .05, .16, g);
      planks.push(g);
    }
    const lift = gear ? .05 : 0; // altura extra da fixação
    const boots = [-1, 1].map(() => {
      const g = new T.Group(); g.scale.setScalar(k); body.add(g);
      const sole = mesh(new T.CapsuleGeometry(.05, .19, 5, 12), boot, 0, -.035, -.045, g); sole.rotation.x = Math.PI / 2; sole.scale.set(1, 1, .95); mesh(box(.085, .03, .28), dark, 0, -.08, -.045, g);
      if (outfit.swim) { g.clear(); const bare = soft(outfit.gloves || '#c98d66'), f = mesh(new T.CapsuleGeometry(.036, .15, 6, 12), bare, 0, -.052, -.055, g); f.rotation.x = Math.PI / 2 - .12; f.scale.set(1.12, 1, .72); mesh(new T.SphereGeometry(.043, 14, 10), bare, 0, -.03, .035, g).scale.set(.9, 1, 1); mesh(cyl(.033, .037, .14, 12), bare, 0, .04, .02, g); return { g, cuff: g }; }
      const cuff = mesh(lathe([[.05, -.05], [.058, 0], [.062, .08], [.07, .16], [.066, .19], [.05, .19]], 14), boot, 0, 0, 0, g);
      for (const y of [.03, .1]) mesh(box(.085, .014, .02), hard('#aeb4bd', .3, .8), 0, y, -.052 - y * .05, cuff);
      return { g, cuff };
    });

    // Capacete e óculos encaixados na cabeça de verdade
    const head = new T.Group(); body.add(head);
    if (helmet === true) {
      const g = new T.Group(); head.add(g); g.position.set(0, chin + tall * .56 - J.head.y, (nose + backZ) / 2 + .008 * u - J.head.z); const hs = (B.head[1][0] - B.head[0][0]) / .1766 * .88; g.scale.setScalar(hs);
      const FRONT = Math.PI * 1.5, sh = hard(outfit.helmet, .28), dome = (geo2, m, sy = 1.0) => mesh(geo2, m, 0, .01, .004, g).scale.set(.93, sy, 1.1);
      dome(new T.SphereGeometry(.137, 28, 16, 0, 6.3, 0, 1.4), sh); dome(new T.SphereGeometry(.137, 28, 10, FRONT + 1.2, 3.88, 1.38, .72), sh);
      for (const x of [-.045, 0, .045]) mesh(box(.012, .01, .07), dark, x, .138 - Math.abs(x) * .3, .03, g).rotation.x = .22;
      mesh(new T.SphereGeometry(.13, 22, 8, FRONT - 1.1, 2.2, 1.3, .5), dark, 0, -.012, -.012, g).scale.set(.95, 1.12, 1.07);
      mesh(new T.SphereGeometry(.1345, 22, 8, FRONT - .96, 1.92, 1.35, .4), hard(outfit.lens || (kid ? '#d67a1a' : '#2b5fa8'), .06, .85), 0, -.012, -.013, g).scale.set(.95, 1.12, 1.07);
      const strap = mesh(new T.TorusGeometry(.139, .011, 6, 30), dark, 0, .012, .004, g); strap.rotation.x = Math.PI / 2; strap.scale.set(.95, 1.12, 1.4);
      if (outfit.hat) SKI.style?.hat(g, outfit, { hard, soft, mesh });
    } else if (helmet) { // gorro
      const g = new T.Group(); head.add(g); g.position.set(0, chin + tall * .69 - J.head.y, (nose + backZ) / 2 + .012 - J.head.z); g.scale.setScalar((B.head[1][0] - B.head[0][0]) / .1766 * .93);
      mesh(new T.SphereGeometry(.118, 22, 12, 0, 6.3, 0, 1.5), soft(outfit.helmet), 0, 0, 0, g).scale.set(.9, 1.1, 1.08); const cuff = mesh(new T.TorusGeometry(.112, .02, 8, 26), soft(outfit.helmet), 0, .012, 0, g); cuff.rotation.x = Math.PI / 2; cuff.scale.set(.9, 1.08, 1.5);
    }
    const spine = new T.Group(); body.add(spine);
    let flow = null; if (outfit.back && SKI.style && gear) flow = SKI.style.back(spine, outfit, { hard, soft, mesh, dark, k: kid ? u * .92 : 1, at: [0, (J.neck.y - J.chest.y) * .42, .155 * (kid ? u : 1) - J.chest.z] });
    else if (!kid && pack) {
      const cover = soft('#394150'), top = J.neck.y - J.chest.y, bz = .155 - J.chest.z, main = mesh(new T.CapsuleGeometry(.125, .17, 8, 18), cover, 0, top * .42, bz, spine); main.scale.set(1.05, 1, .62);
      mesh(new T.SphereGeometry(.125, 16, 8, 0, 6.3, 0, 1.6), dark, 0, top * .42 + .11, bz, spine).scale.set(1.09, .75, .7); for (const x of [-.055, .055]) mesh(box(.018, .25, .01), dark, x, top * .4, bz + .078, spine);
    }
    const poles = gear === 'esqui' ? [-1, 1].map(() => { const g = new T.Group(); body.add(g); const L = 1.12 * u; mesh(new T.CylinderGeometry(.0085, .007, L, 7), hard('#9aa3ad', .25, .8), 0, -L / 2 + .08, 0, g); mesh(new T.CylinderGeometry(.016, .014, .13, 8), dark, 0, .02, 0, g); const b = mesh(new T.TorusGeometry(.036, .008, 5, 14), dark, 0, -L + .14, 0, g); b.rotation.x = Math.PI / 2; return g; }) : null;

    // Coloca os ossos. S: pelve (posição e giro), curvatura da coluna, cabeça, mãos e pés; joelhos e cotovelos saem por cálculo
    const C = J.thighL.clone().add(J.thighR).multiplyScalar(.5), SIDE = ['L', 'R'], rest = {}, FWD = V(0, 0, -1);
    for (const s of SIDE) for (const [a, b, c] of [['arm', 'fore', 'hand'], ['thigh', 'shin', 'foot']]) {
      const A = J[a + s], M1 = J[b + s], E = J[c + s], line = E.clone().sub(A).normalize(), pole = a === 'thigh' ? FWD.clone() : M1.clone().sub(A).addScaledVector(line, -M1.clone().sub(A).dot(line));
      rest[a + s] = { l1: M1.distanceTo(A), l2: E.distanceTo(M1), q1: basis(M1.clone().sub(A), pole, new T.Quaternion()).invert(), q2: basis(E.clone().sub(M1), pole, new T.Quaternion()).invert() };
    }
    const qs = new T.Quaternion(), qc = new T.Quaternion(), qh = new T.Quaternion(), I = new T.Quaternion(), d = V(), m = V(), e = V(), from = V();
    const put = (n, pos, q) => { bone[n].position.copy(pos); bone[n].quaternion.copy(q); };
    function limb(names3, start, end, pole) {
      const [a, b, c] = names3, R = rest[a]; d.subVectors(end, start); let D = d.length(); const max = (R.l1 + R.l2) * .998; if (D > max) { d.multiplyScalar(max / D); D = max; } D = Math.max(D, Math.abs(R.l1 - R.l2) + .02);
      e.copy(start).add(d); d.normalize(); const x = (R.l1 * R.l1 - R.l2 * R.l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, R.l1 * R.l1 - x * x));
      m.copy(pole).addScaledVector(d, -pole.dot(d)).normalize().multiplyScalar(h).addScaledVector(d, x).add(start);
      put(a, start, basis(tmp.subVectors(m, start), pole, Qa).multiply(R.q1)); put(b, m, basis(tmp.subVectors(e, m), pole, Qb).multiply(R.q2)); put(c, e, Qb); return Qb;
    }
    function solve(S) {
      const at = (n, base, baseN, q) => from.copy(J[n]).sub(baseN === 'C' ? C : J[baseN]).applyQuaternion(q).add(base).clone();
      put('pelvis', at('pelvis', S.hip, 'C', S.q), S.q);
      qs.copy(S.q).multiply(Qa.copy(I).slerp(S.bend, .5)); qc.copy(S.q).multiply(S.bend);
      put('spine', at('spine', S.hip, 'C', S.q), qs); put('chest', at('chest', bone.spine.position, 'spine', qs), qc);
      put('neck', at('neck', bone.chest.position, 'chest', qc), Qb.copy(qc).multiply(Qa.copy(I).slerp(S.look, .45))); qh.copy(qc).multiply(S.look); put('head', at('head', bone.neck.position, 'neck', bone.neck.quaternion), qh);
      head.position.copy(bone.head.position); head.quaternion.copy(qh); spine.position.copy(bone.chest.position); spine.quaternion.copy(qc);
      SIDE.forEach((s, i) => {
        put('clav' + s, at('clav' + s, bone.chest.position, 'chest', qc), qc);
        const sh = at('arm' + s, bone.chest.position, 'chest', qc), hand = S.free ? S.hand[i] : tmp.copy(S.hand[i]).add(sh).clone();
        limb(['arm' + s, 'fore' + s, 'hand' + s], sh, hand, S.elbow[i]);
        limb(['thigh' + s, 'shin' + s, 'foot' + s], at('thigh' + s, S.hip, 'C', S.q), S.foot[i], S.knee[i]);
        const f = boots[i], ankle = bone['foot' + s].position; f.g.position.copy(ankle); f.g.quaternion.copy(S.sole[i]); tmp.subVectors(bone['shin' + s].position, ankle).normalize(); f.cuff.quaternion.copy(S.sole[i]).invert().multiply(Qa.setFromUnitVectors(UP, tmp));
        if (poles && poles[i].parent === body) { poles[i].position.copy(bone['hand' + s].position).addScaledVector(tmp.subVectors(bone['hand' + s].position, bone['fore' + s].position).normalize(), .07 * u); poles[i].quaternion.setFromUnitVectors(UP, S.pole[i]); }
      });
    }
    const two = () => [V(), V()], S = { hip: V(), q: new T.Quaternion(), bend: new T.Quaternion(), look: new T.Quaternion(), hand: two(), elbow: two(), foot: two(), knee: two(), sole: [new T.Quaternion(), new T.Quaternion()], pole: two(), free: false };
    const E = new T.Euler(), turnTo = (q, x, y = 0, z = 0) => q.setFromEuler(E.set(x, y, z, 'YXZ')), LEG = rest.thighL.l1 + rest.thighL.l2;

    // Postura de quem desce. crouch, brake e air de 0 a 1, turn de -1 a 1
    const pose = { crouch: .3, turn: 0, brake: 0, air: 0, push: 0, grab: 0, eagle: 0 };
    function update(target, dt, t) {
      const ease = 1 - Math.exp(-dt * 10);
      for (const n in pose) pose[n] += ((target[n] || 0) - pose[n]) * ease;
      const { crouch, turn, brake, air, push, grab, eagle } = pose, ph = target.phase || 0, back = push * (1 - Math.cos(ph)) / 2, bend = Math.abs(turn), sole = (.072 + .022 + lift) * u, high = sole + LEG * (.945 - crouch * .27 - bend * .07 - air * .16 - grab * .2 - back * .06);
      body.rotation.z = -turn * .5; S.free = false;
      if (board) {
        const yaw = -brake * 1.2, look = -1.22;
        if (planks[0].parent === body) { planks[0].rotation.y = yaw; planks[0].rotation.z = turn * .1; }
        S.hip.set(-.035 * u - crouch * .13 * u + turn * .10 * u, high - .02 * u, .02 * u); turnTo(S.q, -.18 - crouch * .28, look + yaw * .55, 0); turnTo(S.bend, -.08 - crouch * .34 + turn * .12 - grab * .45, .22 + push * Math.sin(ph) * .5, 0); turnTo(S.look, .16 + crouch * .42, .86 - yaw * .3, 0);
        [-1, 1].forEach((s, i) => {
          S.foot[i].set(0, sole, s * .27 * u).applyAxisAngle(UP, yaw); S.knee[i].set(1, .15, s * .42).applyAxisAngle(UP, yaw); turnTo(S.sole[i], 0, -Math.PI / 2 - s * .22 + yaw);
          S.hand[i].set((.16 + turn * .10) * u, (-.33 + air * .20 + bend * .05 + s * turn * .05) * u, s * (.27 + bend * .07 + air * .08) * u); S.elbow[i].set(-.7, -.5, s * .5);
          if (push > .01) S.hand[i].x += Math.sin(ph) * s * .25 * push * u;
          if (grab > .01) S.hand[i].lerp(tmp.set(i ? .2 * u : -.1 * u, (i ? -.56 : .42) * u, (i ? .06 : -.3) * u), grab); // uma mão na prancha, a outra no alto
          if (eagle > .01) S.hand[i].lerp(tmp.set(-.1 * u, .4 * u, s * .4 * u), eagle);
        });
      } else {
        const wide = (.125 + brake * .13) * u, wedge = brake * .4;
        S.hip.set(turn * .10 * u, high, (.015 + crouch * .15) * u); turnTo(S.q, -.14 - crouch * .42, turn * .12, turn * .12); turnTo(S.bend, -.10 - crouch * .56 - back * .5 - grab * .5, turn * .16, turn * .24); turnTo(S.look, .10 + crouch * .72 + back * .35 + grab * .3, -turn * .22, turn * .10);
        [-1, 1].forEach((s, i) => {
          const inside = Math.max(0, s * turn); // perna de dentro da curva dobra mais
          S.foot[i].set(s * (wide + eagle * .34 * u), sole + (inside * .05 + eagle * .16) * u, -inside * .07 * u); S.knee[i].set(-s * wedge * .4 + turn * .25, 0, -1); turnTo(S.sole[i], 0, -s * wedge * -1);
          if (planks[i]?.parent === body) { planks[i].position.set(S.foot[i].x, S.foot[i].y - sole, S.foot[i].z); planks[i].rotation.y = s * (wedge - eagle * .35); }
          const tuck = Math.max(0, crouch - .45) / .55, sway = Math.sin(t * 2.3 + i * 2) * .012;
          S.hand[i].set(s * (.13 - tuck * .22 + air * .16 + bend * .05) * u, (-.30 + tuck * .20 + air * .16 - inside * .10 + sway) * u, (-.30 - tuck * .11 + inside * .06 - Math.max(0, -s * turn) * .05) * u); S.elbow[i].set(s * (1 - tuck * .6), -.55, .75);
          S.pole[i].set(-s * (.12 + air * .3), .62 - tuck * .52, -.72 - tuck * .2).normalize();
          if (push > .01) { S.hand[i].lerp(tmp.set(s * .08 * u, (-.16 - back * .3) * u, (-.36 + back * .62) * u), push); S.pole[i].set(0, .9 - back * .35, -.12 - back * .75).normalize(); }
          if (grab > .01) S.hand[i].lerp(tmp.set(s * (i ? .02 : .3) * u, (i ? -.56 : .36) * u, -.05 * u), grab);
          if (eagle > .01) S.hand[i].lerp(tmp.set(s * .42 * u, .3 * u, -.05 * u), eagle);
        });
      }
      solve(S);
    }
    // Tombo: g de 0 (pancada) a 1 (parado, de bruços). Rola em volta da cintura com braços e pernas soltos
    const waist = V(0, .85 * u, 0);
    function tumble(g, spins, side) {
      const loose = 1 - g * .85, a = -(spins * Math.PI * 2 + Math.PI / 2) * (1 - (1 - g) ** 1.7), w = g * (9 + spins * 5); S.free = false;
      S.hip.set(0, (.072 + .022 + lift) * u + LEG * (.97 - loose * .18), 0); turnTo(S.q, -loose * .3); turnTo(S.bend, -loose * .45 + Math.sin(w) * .35 * loose, Math.sin(w * .8) * .4 * loose, Math.cos(w * .7) * .3 * loose); turnTo(S.look, Math.cos(w) * .4 * loose, .5 * g * side);
      [-1, 1].forEach((s, i) => {
        const f = Math.sin(w + i * 2.3), h = Math.cos(w * 1.1 + i * 1.9);
        if (board && planks[0].parent === body) { S.foot[i].set(0, (.072 + .022 + lift) * u, s * .27 * u); S.knee[i].set(1, .1, s * .3); turnTo(S.sole[i], 0, -Math.PI / 2); }
        else { S.foot[i].set(s * (.14 + loose * .22 + g * .08) * u, (.12 + loose * (.2 + f * .2)) * u, f * .3 * loose * u); S.knee[i].set(s * .5, 0, -1); turnTo(S.sole[i], -.9 * g + f * .5 * loose, -s * .3); }
        S.hand[i].set(s * (.22 + .2 * loose) * u, (g * .3 + h * .4 * loose) * u, (-.12 * g + f * .35 * loose) * u); S.elbow[i].set(s, -.3, .6);
      });
      if (board && planks[0].parent === body) { planks[0].rotation.set(0, 0, 0); planks[0].position.set(0, 0, 0); }
      solve(S); body.rotation.order = 'YXZ'; body.rotation.set(a, side * (Math.sin(w * .5) * .7 * loose + g * .9), 0);
      body.position.copy(waist).sub(tmp.copy(waist).applyEuler(body.rotation)); body.position.y -= .67 * u * SKI.smooth(0, .3, g);
    }
    update(pose, 1, 0);
    return { flow, tumble, root, body, update, solve, S, turnTo, u, planks, poles, boots, bone, figure, head, LEG, sole: .094 * u };
  }

  // ---------- mundo de uma pista ----------
  function makeWorld(course, renderer) {
    const look = course.place.look, scene = new T.Scene();
    const ground = (x, d) => course.height(x, d), at = (o, x, d, up = 0) => o.position.set(x, ground(x, d) + up, -d);
    scene.fog = new T.Fog(look.fog, look.near, look.far);
    scene.add(new T.HemisphereLight(look.ambient, look.ground, look.ambientPower * 1.22));
    const sun = new T.DirectionalLight(look.sun, look.sunPower), dir = V(...look.sunDir).normalize();
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .05;
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 170 });
    scene.add(sun, sun.target);

    const backdrop = new T.Group(), dome = sky(look, dir); scene.add(backdrop); backdrop.add(range(look));
    const floor = valley(look); backdrop.add(dome, floor);


    // Reflexo do céu para óculos, capacete e esquis
    const envScene = new T.Scene(); envScene.add(sky(look, dir)); const pm = new T.PMREMGenerator(renderer), envTarget = pm.fromScene(envScene, .02, 1, 2500), env = envTarget.texture; pm.dispose();

    // Paisagem do percurso. lay() refaz tudo quando o percurso muda no meio da descida
    let land = null, chunks, gates, towers, chairs, cableAt, bottom;
    function lay() {
    if (land) { scene.remove(land); land.traverse(o => { if (!o.geometry?.userData.keep) o.geometry?.dispose(); for (const m of [o.material].flat()) if (m && ![solid, needles, smoothMat, granite].includes(m)) { m.map?.dispose(); m.dispose(); } }); }
    const p = course.place, lifted = !p.trail || course.from > 0; land = new T.Group(); scene.add(land); bottom = ground(course.center(course.length), course.length) - 45; land.add(terrain(course, dir));
    // Árvores, pedras etc. em blocos de 120 m: só o que está perto é desenhado
    const groups = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), RIGHT = V(1, 0, 0), S = V(), P = V();
    for (const o of [...course.obstacles, ...course.scenery]) {
      const k = o.kind + (Math.floor(o.turn * 7) % models[o.kind].length) + '|' + Math.floor(o.d / 120);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(o);
    }
    chunks = []; const geo = {}, tint = new T.Color();
    for (const [k, list] of groups) {
      const id = k.split('|')[0], kind = id.slice(0, -1); geo[id] ||= models[kind][+id.at(-1)]();
      const im = new T.InstancedMesh(geo[id], kind === 'pine' ? needles : kind === 'rock' ? granite : smoothMat, list.length);
      list.forEach((o, i) => {
        P.set(o.x, ground(o.x, o.d) - (kind === 'rock' ? .04 : .06), -o.d); S.setScalar(o.size);
        const lying = kind === 'rock' || kind === 'log', tilt = Math.atan((ground(o.x, o.d + 1) - ground(o.x, o.d - 1)) / 2);
        if (!lying) P.y -= Math.abs(tilt) * .3 * o.size;
        Q.setFromAxisAngle(UP, kind === 'log' || kind === 'snowman' ? (o.turn - 3.14) * .15 : o.turn);
        if (lying) Q.premultiply(Q2.setFromAxisAngle(RIGHT, tilt)); // pedras e troncos deitam na ladeira
        im.setMatrixAt(i, M.compose(P, Q, S)); if (kind === 'pine') im.setColorAt(i, tint.setScalar(.8 + (o.turn * 3.7 % 1) * .4));
      });
      im.castShadow = true; im.frustumCulled = false; land.add(im);
      chunks.push({ im, from: Math.floor(o0(list) / 120) * 120 });
    }
    function o0(list) { return list[0].d; }

    // Bandeiras: a que vem a seguir é a que conta
    const flagColors = ['#e2323f', '#1467cf']; gates = course.gates.map((g, i) => {
      const group = new T.Group(), cloth = new T.MeshLambertMaterial({ color: flagColors[i % 2], side: T.DoubleSide, emissive: flagColors[i % 2], emissiveIntensity: .35 });
      for (const s of [-1, 1]) {
        const pole = new T.Mesh(cyl(.05, .05, 2.3, 6), cloth), flag = new T.Mesh(box(1.05, .7, .03), cloth);
        at(pole, g.x + s * g.half, g.d, 1.1); at(flag, g.x + s * (g.half + .53), g.d, 1.85);
        pole.castShadow = flag.castShadow = true; group.add(pole, flag);
      }
      land.add(group);
      return { group, cloth };
    });

    // Rampas
    const R = SKI.RAMP, rs = new T.Shape(); rs.moveTo(0, -.4);
    for (let i = 0; i <= 10; i++) { const t = i / 10; rs.lineTo(t * R.length, R.height * t * t * (1.6 - .6 * t)); }
    rs.lineTo(R.length, -.6);
    const rampGeo = new T.ExtrudeGeometry(rs, { depth: R.half * 2, bevelEnabled: false }); rampGeo.rotateY(Math.PI / 2);
    for (const r of course.ramps) {
      const ramp = new T.Mesh(rampGeo, snowMaterial(false, false, dir)); at(ramp, r.x - R.half, r.d);
      ramp.rotation.x = Math.atan((ground(r.x, r.d + R.length) - ground(r.x, r.d)) / R.length);
      ramp.castShadow = ramp.receiveShadow = true; land.add(ramp);
      for (const s of [-1, 1]) { const e = new T.Mesh(box(.12, .03, R.length), mat('#1f6fd0')); e.position.set(R.half + s * (R.half - .1), R.height * .46 + .05, -R.length / 2); e.rotation.x = Math.atan(R.height / R.length); ramp.add(e); }
    }

    // Estacas na borda, na cor da pista
    const stakes = [], color = SKI.colors[p.color].hex;
    for (let d = p.free ? 60 : 0; d < course.length; d += p.free ? 60 : 22) for (const s of [-1, 1]) stakes.push([course.center(d) + s * course.width(d), d]);
    const stake = new T.InstancedMesh(merge([[cyl(.05, .05, 1.5, 6), '#ffffff', 0, .7], [cyl(.24, .24, .06, 14), color, 0, 1.55, 0, Math.PI / 2]]), solid, stakes.length);
    stakes.forEach(([x, d], i) => stake.setMatrixAt(i, M.makeTranslation(x, ground(x, d), -d))); stake.frustumCulled = false; land.add(stake);

    // Teleférico ao lado da pista
    const liftX = d => course.center(d) + course.width(d) + 9; towers = [];
    for (let d = -20; d <= (course.from || course.length + 80); d += 50) towers.push(V(liftX(d), ground(liftX(d), d) + 9.5, -d));
    const tower = new T.InstancedMesh(merge([[cyl(.2, .32, 10, 8), '#7d8794', 0, -4.9], [box(4.4, .28, .3), '#7d8794', 0, .1]]), solid, towers.length);
    towers.forEach((t, i) => tower.setMatrixAt(i, M.makeTranslation(t.x, t.y, t.z))); tower.castShadow = true; tower.frustumCulled = false; if (lifted) land.add(tower); // trilha não tem teleférico
    if (lifted) for (const s of [-2, 2]) land.add(new T.Line(new T.BufferGeometry().setFromPoints(towers.map(t => V(t.x + s, t.y, t.z))), new T.LineBasicMaterial({ color: '#2a303c' })));
    chairs = new T.InstancedMesh(merge([[cyl(.04, .04, 2, 5), '#30363f', 0, -1], [box(1.7, .1, .5), '#2a303a', 0, -2.1], [box(1.7, .6, .08), '#2a303a', 0, -1.8, .26]]), solid, 60);
    chairs.frustumCulled = false; if (lifted) land.add(chairs);
    cableAt = (u, out) => { const i = Math.min(towers.length - 2, Math.floor(u)); return out.lerpVectors(towers[i], towers[i + 1], u - i); };

    // Largada e chegada
    for (const [d, text, bg] of p.trail ? [[course.length, SKI.spot(p.spot).arch, SKI.spot(p.spot).color]] : p.free ? [[course.length, 'BASE DA MONTANHA', color]] : [[course.from + 6, 'LARGADA', color], [course.length, 'CHEGADA', '#e2323f']]) {
      const half = course.width(d) * .72, c = course.center(d), top = ground(c, d) + 6;
      for (const s of [-1, 1]) { const x = c + s * half, h = top - ground(x, d) + 1, post = new T.Mesh(cyl(.22, .22, h, 8), mat('#f4f6fa')); post.position.set(x, top - h / 2 + .5, -d); post.castShadow = true; land.add(post); }
      const b = sign(text, bg, '#ffffff', half * 2, 1.9, Math.min(110, 1024 * 1.9 / (half * 2) * .8) * (p.free ? 1.2 : 1)); b.position.set(c, top, -d); land.add(b);
    }
    }
    lay();

    // Outros esquiadores
const looks = course.crowd ? [outfits.outro2, outfits.outro, ...Object.values(SKI.people || {}).slice(0, 3), { ...outfits.outro, jacket: '#c2447a', yoke: '#5c1d3b', helmet: '#f0ece4' }, { ...outfits.outro2, face: 'adulto', jacket: '#e07b2a', yoke: '#2b2f3a', helmet: '#2b2f3a' }] : [outfits.outro2, outfits.outro];
    const others = course.skiers.map((s, i) => { const r = makeRider(i % 4 === 2 ? 'crianca' : 'adulto', i % 2 ? 'snowboard' : 'esqui', env, i % 4 === 2 ? { ...looks[i % looks.length], face: 'crianca' } : looks[i % looks.length], { lite: true, pack: i % 3 === 0 }); scene.add(r.root); return r; });
    // Pista cheia: grupinhos conversando na beira e torcida na chegada
    const crowd = [];
    if (course.crowd) {
      const person = (x, d, tx, td, arms, n) => {
        const kid = n % 5 === 3, r = makeRider(kid ? 'crianca' : 'adulto', null, env, kid ? { ...looks[n % looks.length], face: 'crianca' } : looks[(n * 3 + 1) % looks.length], { lite: true, pack: n % 4 === 0, helmet: n % 3 === 0 ? 'gorro' : true });
        r.root.position.set(x, ground(x, d), -d); r.root.rotation.y = Math.atan2(x - tx, td - d); r.at = d; r.arms = arms; scene.add(r.root); crowd.push(r);
      };
      const free = (x, d) => course.near(d).every(o => Math.hypot(o.x - x, o.d - d) > o.r + 1.6); let n = 0;
      for (let i = 0; i < 6; i++) {
        const s = i % 2 ? 1 : -1; let d = 26 + i * (course.length - 90) / 6, x = 0;
        for (let k = 0; k < 12; k++, d += 3) { x = course.center(d) + s * (course.width(d) + 1.9); if (free(x, d)) break; }
        const size = i % 3 === 1 ? 3 : 2; for (let k = 0; k < size; k++) { const a = k / size * 6.28 + i; person(x + Math.cos(a) * .75, d + Math.sin(a) * .75, x, d, ['solto', 'cintura', 'telefone'][(i + k) % 3], n++); }
      }
      for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, d = course.length + 1 + Math.floor(i / 2) * 1.5, x = course.center(d) + s * (course.width(d) * .72 + 1.5 + (i % 3) * .3); person(x, d, course.center(d), course.length - 26, i % 3 === 1 ? 'acenar' : 'festa', n++); }
    }
    const live = (t, d) => { for (const r of crowd) { const gap = Math.abs(r.at - d); r.root.visible = gap < 170 && !(course.from && r.at > course.from - 10); if (gap < 60 || !r.posed) { r.posed = true; SKI.pose.stand(r, t, { arms: r.arms }); } } };

    // Marcas na neve
    const MARKS = 420, marks = new Float32Array(MARKS * 18), markGeo = new T.BufferGeometry();
    markGeo.setAttribute('position', new T.BufferAttribute(marks, 3));
    const markMesh = new T.Mesh(markGeo, new T.MeshBasicMaterial({ color: '#8fa9cf', transparent: true, opacity: .42, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: T.DoubleSide, depthWrite: false }));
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

    // Neve levantada pelo esqui (nuvem de pó + grãos) e neve caindo. d = tamanho, opacidade, tipo
    const cloud = (n) => {
      const g = new T.BufferGeometry(), a = new Float32Array(n * 3).fill(-9999), d = new Float32Array(n * 3);
      g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('d', new T.BufferAttribute(d, 3)); const q = new Float32Array(n * 3).fill(1); g.setAttribute('q', new T.BufferAttribute(q, 3));
      const lit = new T.Color('#ffffff').lerp(new T.Color(look.sun), .25).lerp(new T.Color(look.ambient), .3);
      const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { noise: { value: noiseTexture }, c: { value: lit }, h: { value: 500 } },
        vertexShader: 'attribute vec3 d,q;varying vec3 v,w;uniform float h;void main(){w=q;vec4 m=modelViewMatrix*vec4(position,1.);float z=-m.z;v=d;v.y*=d.z<1.?smoothstep(.5,3.2,z):smoothstep(.4,1.2,z);gl_Position=projectionMatrix*m;gl_PointSize=clamp(d.x*h*projectionMatrix[1][1]/max(z,.1),1.,320.);}',
        fragmentShader: 'varying vec3 v,w;uniform sampler2D noise;uniform vec3 c;void main(){vec2 p=gl_PointCoord-.5;float r=length(p)*2.;if(r>1.||v.y<.004)discard;float k;if(v.z<1.){float n=texture2D(noise,p*.42+v.z).r*.6+texture2D(noise,p*1.3+v.z*3.).r*.4;k=smoothstep(1.,.1,r+(n-.5)*1.5)*smoothstep(1.,.75,r);}else k=smoothstep(1.,.2,r);gl_FragColor=vec4(c*w*(.82+.2*(-p.y+.5)),k*v.y);\n#include <colorspace_fragment>\n}' }));
      o.frustumCulled = false; scene.add(o); return { a, d, q, g, u: o.material.uniforms };
    };
    const SPRAY = 620, spray = cloud(SPRAY), vel = new Float32Array(SPRAY * 6); let sprayAt = 0, recolor = false; // vx vy vz vida duração tamanho
    // kind 0: pó fino que cresce e flutua. kind 1: grãos que caem
    function puff(x, y, z, vx, vy, vz, n = 1, spread = 1, dust = .4, size = 1, tint = null) {
      while (n-- > 0) {
        const i = sprayAt; sprayAt = (sprayAt + 1) % SPRAY; const r = () => (Math.random() - .5) * spread, powder = Math.random() < dust, k = powder ? .55 : 1 + Math.random() * .4, life = powder ? .55 + Math.random() * .75 : .3 + Math.random() * .5;
        spray.a.set([x + r() * .35, y + .04, z + r() * .35], i * 3); vel.set([vx * k + r() * 1.6, (vy + Math.random() * spread * .8) * k, vz * k + r() * 1.6, life, life, (powder ? .4 + Math.random() * .5 : .025 + Math.random() * .045) * size], i * 6);
        if (tint) spray.q.set([tint.r, tint.g, tint.b], i * 3); else spray.q.fill(1, i * 3, i * 3 + 3); recolor = true;
        spray.d[i * 3 + 2] = powder ? Math.random() * .98 : 1;
      }
    }
    const flakes = look.flakes ? cloud(look.flakes) : null, seeds = flakes && Array.from({ length: look.flakes * 3 }, Math.random);
    if (flakes) for (let i = 0; i < look.flakes; i++) flakes.d.set([.035 + Math.random() * .06, .55 + Math.random() * .4, 1], i * 3);

    const chairPos = V(), M = new T.Matrix4();
    function update(dt, t, camera, focus) {
      backdrop.position.copy(camera.position); floor.position.y = Math.max(-300, bottom - camera.position.y);
      sun.target.position.set(focus.x, focus.y, focus.z - 16); sun.position.copy(sun.target.position).addScaledVector(dir, 85);
      const d = -focus.z;
      live(t, d);
      for (const c of chunks) c.im.visible = c.from + 120 > d - (world.allAround ? look.far : 30) && c.from < d + look.far;
      for (let i = 0; i < gates.length; i++) gates[i].group.visible = Math.abs(course.gates[i].d - d - 100) < 200;
      for (let i = 0; i < 60; i++) {
        const up = i % 2, n = towers.length - 1, u = ((Math.floor(i / 2) / 30 + (up ? -1 : 1) * t * .0035) % 1 + 1) % 1;
        cableAt(u * n, chairPos); chairs.setMatrixAt(i, M.makeTranslation(chairPos.x + (up ? 2 : -2), chairPos.y, chairPos.z));
      }
      chairs.instanceMatrix.needsUpdate = true;
      spray.u.h.value = renderer.domElement.height / 2; if (flakes) flakes.u.h.value = spray.u.h.value;
      dome.material.uniforms.t.value = t;
      for (let i = 0; i < SPRAY; i++) {
        const v = i * 6, p = i * 3; if (vel[v + 3] <= 0) continue;
        vel[v + 3] -= dt; const powder = spray.d[p + 2] < 1, drag = Math.exp(-(powder ? 3.4 : .7) * dt), age = 1 - vel[v + 3] / vel[v + 4];
        vel[v] *= drag; vel[v + 2] *= drag; vel[v + 1] = vel[v + 1] * drag - (powder ? 1.1 : 9) * dt;
        for (let j = 0; j < 3; j++) spray.a[p + j] += vel[v + j] * dt;
        spray.d[p] = vel[v + 5] * (powder ? .5 + age * 2.1 : 1); spray.d[p + 1] = powder ? .66 * Math.min(1, age * 9) * (1 - age) : .95 * (1 - age * age);
        if (vel[v + 3] <= 0) { spray.a[p + 1] = -9999; spray.d[p + 1] = 0; }
      }
      if (recolor) { spray.g.attributes.q.needsUpdate = true; recolor = false; } spray.g.attributes.position.needsUpdate = spray.g.attributes.d.needsUpdate = true;
      if (flakes) {
        const wrap = (v, c, s) => c + ((v - c) % s + s * 1.5) % s - s / 2;
        for (let i = 0; i < look.flakes; i++) {
          flakes.a[i * 3] = wrap(seeds[i * 3] * 44 + Math.sin(t + i) * .7 + t * 2, camera.position.x, 44);
          flakes.a[i * 3 + 1] = wrap(seeds[i * 3 + 1] * 26 - t * 3, camera.position.y, 26);
          flakes.a[i * 3 + 2] = wrap(seeds[i * 3 + 2] * 44, camera.position.z - 18, 44);
          const [q, y, z] = [flakes.a[i * 3], flakes.a[i * 3 + 1], flakes.a[i * 3 + 2]], s = world.shelter; if (s && q > s[0] && q < s[2] && z > s[1] && z < s[3] && y < s[4]) flakes.a[i * 3 + 1] = -9999; // debaixo do telhado não neva
        }
        flakes.g.attributes.position.needsUpdate = true;
      }
    }
    function markGate(i, ok) { const c = gates[i].cloth; c.color.set(ok ? '#1fbf5f' : '#9aa3b2'); c.emissive.set(ok ? '#1fbf5f' : '#000000'); }
    function dispose() { envTarget.dispose(); scene.traverse(o => { o.skeleton?.dispose(); if (!o.geometry?.userData.keep) o.geometry?.dispose(); for (const m of [o.material].flat()) if (m && ![solid, needles, smoothMat, granite].includes(m)) { if (!m.map?.userData.keep) m.map?.dispose(); m.dispose(); } }); }

    // Caminho marcado no mapa: setas laranja na neve e, na entrada, um arco com o nome do lugar
    const arrowMat = new T.MeshBasicMaterial({ color: '#ff5a1f', side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }); let route = null;
    function guide(points, arch) {
      if (route) { scene.remove(route); route.traverse(o => { if (o.geometry && !o.geometry.userData.keep) o.geometry.dispose(); }); route = null; } if (!points) return; route = new T.Group(); scene.add(route);
      const q = []; for (const [x, d, a] of points) { const c = Math.cos(a), s = Math.sin(a), at = (u, v) => { const X = x + u * c + v * s, D = d + v * c - u * s; return [X, ground(X, D) + .06, -D]; }; for (const s of [-1, 1]) for (const tri of [[[0, 1.1], [s * 1.25, -.35], [s * 1.25, -1.15]], [[0, 1.1], [s * 1.25, -1.15], [0, .3]]]) for (const v of tri) q.push(...at(...v)); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(q.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const m = new T.Mesh(g, arrowMat); m.frustumCulled = false; route.add(m); if (!arch) return;
      const { x, d, half, text, color } = arch, W = half + .5, top = Math.max(ground(x, d), ground(x - W, d), ground(x + W, d)) + 5.2; for (const s of [-1, 1]) { const y = ground(x + s * W, d), post = new T.Mesh(cyl(.17, .17, top - y + 1, 10), mat('#ff5a1f')); post.position.set(x + s * W, (top + y) / 2, -d); post.castShadow = true; route.add(post); }
      const b = sign(text, color, '#ffffff', W * 2 + .4, 1.9, Math.min(110, 1024 * 1.9 / (W * 2) * .8)); b.position.set(x, top, -d); route.add(b);
    }
    HOLE.value.set(0, 0, 0, 0); const world = { lay, dig: (...b) => HOLE.value.set(...b), guide, scene, env, sun, others, crowd, ground, track, puff, update, markGate, dispose, shelter: null }; return world;
  }

  // Peças da paisagem que a mansão reaproveita
  const made = {}, model = (kind, i = 0) => made[kind + i] ||= models[kind][i]();
  const nature = { sky, range, valley, needles, smoothMat, model, pine: i => model('pine', i) };
  Object.assign(SKI, { makeWorld, makeRider, outfits, nature });
})();
