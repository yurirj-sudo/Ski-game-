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

  function boulder(seed) {
    const n = valueNoise(seed), g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, c = [], k = new T.Color(), v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).normalize(); const e = .72 + Math.abs(n(v.x * 1.3 + 7, v.y * 1.3 + 7, v.z * 1.3 + 7) - .5) * 1.1 + n(v.x * 4 + 9, v.y * 4 + 9, v.z * 4 + 9) * .2;
      p.setXYZ(i, v.x * e * 1.1, v.y * e * .82 + .18, v.z * e);
    }
    // normais suaves apesar de os triângulos não dividirem vértices
    const acc = new Map(), key = i => `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; g.computeVertexNormals(); const N = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const q = key(i); if (!acc.has(q)) acc.set(q, V()); acc.get(q).add(v.fromBufferAttribute(N, i)); }
    for (let i = 0; i < p.count; i++) { v.copy(acc.get(key(i))).normalize(); N.setXYZ(i, v.x, v.y, v.z); const s = SKI.smooth(.45, .68, v.y + (n(p.getX(i) * 5 + 9, p.getZ(i) * 5 + 9) - .5) * .4), m = .55 + n(p.getX(i) * 6 + 20, p.getY(i) * 9 + 20, p.getZ(i) * 6 + 20) * .7; k.setRGB(.17 * m, .155 * m, .15 * m).lerp(new T.Color(.9, .94, 1), s); c.push(k.r, k.g, k.b); }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3)); return g;
  }
  const smoothMat = new T.MeshLambertMaterial({ vertexColors: true });
  const models = {
    pine: [() => fir(1, 5.6, 1.45, 8), () => fir(5, 6.6, 1.35, 9), () => fir(8, 4.4, 1.3, 7)], rock: [() => boulder(3), () => boulder(11)],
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
  function snowMaterial(groomed, ice, sunDir) {
    return patch(new T.MeshLambertMaterial({ color: '#ffffff' }), { sunV: { value: sunDir }, icy: { value: ice ? 1 : 0 } }, 'vW=position;vN=vec3(uv.x*5.,uv.y,0.);', {
      top: 'uniform vec3 sunV;uniform float icy;',
      color_fragment: `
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
    const group = new T.Group(), W = course.halfWidth, STEP = 3.5;
    const inner = Array.from({ length: 15 }, (_, i) => -W + i * W / 7);
    const outer = [0, 2, 4.5, 7.5, 11, 15, 20, 27, 36, 48, 64, 85].map(o => o + W);
    const strips = [[inner, true], [outer, false], [outer.map(o => -o).reverse(), false]];
    const normal = V(0, 1, 0);
    for (const [cols, groomed] of strips) {
      const m = snowMaterial(groomed, course.place.ice, sunDir);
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
  const lathe = (pts, seg = 16) => new T.LatheGeometry(pts.map(([r, y]) => new T.Vector2(r, y)), seg);
  // Perna e braço com dobras de tecido; altura 1, esticados entre duas juntas
  const limbGeo = lathe([[0, -.5], [.8, -.49], [.95, -.42], [.9, -.3], [.99, -.22], [.95, -.08], [1.04, .04], [1, .18], [1.1, .3], [1.05, .43], [.85, .5], [0, .53]], 12);
  const stickGeo = new T.CylinderGeometry(1, 1, 1, 7), UP = V(0, 1, 0), tmp = V();
  function limb(r, material, geo = limbGeo) { const m = new T.Mesh(geo, material); m.castShadow = true; m.userData.r = r; return m; }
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
  const fabric = (() => { // rugas de tecido
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128), n = valueNoise(2), h = (x, y) => n(x * .09, y * .045) * .7 + n(x * .22, y * .16) * .3;
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const i = (y * 128 + x) * 4; im.data[i] = 128 + (h(x, y) - h(x + 1, y)) * 700; im.data[i + 1] = 128 + (h(x, y) - h(x, y + 1)) * 700; im.data[i + 2] = 240; im.data[i + 3] = 255; }
    g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(2, 1); return t;
  })();
  const LIE = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2);
  function between(m, a, b) {
    tmp.subVectors(b, a); const len = tmp.length(), r = m.userData.r;
    m.position.addVectors(a, b).multiplyScalar(.5); m.scale.set(r, len + (m.geometry === limbGeo ? r * .7 : 0), r);
    m.quaternion.setFromUnitVectors(UP, tmp.divideScalar(len || 1));
  }

  const outfits = {
    crianca: { jacket: '#f0a800', yoke: '#1f3f86', pants: '#1f3f86', helmet: '#c81e2c', skis: '#0f86b8' },
    adulto: { jacket: '#b51a26', yoke: '#1b1f29', pants: '#3d4b63', helmet: '#e9ecf0', skis: '#d8dce2' },
    outro: { jacket: '#3f6b35', yoke: '#24301f', pants: '#2d3038', helmet: '#23262d', skis: '#c9a23a' },
    outro2: { jacket: '#176a80', yoke: '#0f3946', pants: '#22262f', helmet: '#d06a1c', skis: '#b3202c' },
  };

  // Desenhado com 1,75 m e reduzido para a criança, que tem a cabeça maior em proporção. Olha para -z.
  function makeRider(characterId, gearId, env = null, outfit = outfits[characterId]) {
    const kid = characterId === 'crianca', board = gearId === 'snowboard';
    const root = new T.Group(), body = new T.Group();
    root.add(body); root.scale.setScalar(SKI.characters[characterId].height / 1.75);
    const cloth = color => new T.MeshStandardMaterial({ color, roughness: .86, normalMap: fabric, normalScale: new T.Vector2(.55, .55), envMap: env, envMapIntensity: .35 });
    const hard = (color, roughness = .3, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness, envMap: env, envMapIntensity: .9 });
    const jacket = cloth(outfit.jacket), yoke = cloth(outfit.yoke), pants = cloth(outfit.pants), glove = cloth('#15181f'), boot = hard('#1c1f27', .45), skin = new T.MeshStandardMaterial({ color: '#b97f5c', roughness: .6 });
    const mesh = (g, m, x = 0, y = 0, z = 0, parent = body) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };

    const planks = [];
    if (board) {
      const g = new T.Group(); body.add(g);
      mesh(plank(1.52, .148, .125, true), hard('#2b2350', .22), 0, .022, 0, g);
      mesh(plank(1.1, .07, .05, true), hard('#d9742b', .3), 0, .027, 0, g);
      for (const s of [-1, 1]) { mesh(box(.27, .03, .12), boot, 0, .045, s * .27, g); const back = mesh(box(.02, .17, .11), boot, -.12, .13, s * .27, g); back.rotation.z = .2; }
      planks.push(g);
    } else for (const s of [-1, 1]) {
      const g = new T.Group(); g.position.x = s * .13; body.add(g);
      mesh(plank(1.68, .052, .035, false), hard(outfit.skis, .2), 0, .02, -.1, g);
      mesh(box(.034, .006, .95), hard('#20242e', .3), 0, .031, -.18, g);
      mesh(box(.06, .035, .08), boot, 0, .045, -.17, g); mesh(box(.06, .045, .09), boot, 0, .05, .16, g);
      planks.push(g);
    }

    const upper = new T.Group(); body.add(upper); // tronco, girado de lado no snowboard
    const oval = (o, x = 1.12, z = .76) => { o.scale.set(x, 1, z); return o; };
    oval(mesh(lathe([[.17, -.13], [.192, -.12], [.2, -.05], [.188, .02], [.194, .1], [.18, .17], [.196, .25], [.202, .33], [.186, .42], [.13, .5], [.075, .54]], 22), jacket, 0, 0, 0, upper));
    oval(mesh(lathe([[.2, .325], [.207, .35], [.192, .43], [.134, .51], [.08, .55]], 22), yoke, 0, 0, 0, upper));
    oval(mesh(lathe([[.196, -.125], [.2, -.115], [.196, -.1]], 22), glove, 0, 0, 0, upper));
    mesh(lathe([[.085, .5], [.088, .56], [.08, .62]], 14), yoke, 0, 0, 0, upper); // gola
    const hood = mesh(new T.SphereGeometry(.12, 14, 10), jacket, 0, .5, .09, upper); hood.scale.set(1.05, .6, .7);
    if (!kid) {
      const cover = cloth('#394150'), pack = mesh(new T.CapsuleGeometry(.125, .15, 8, 18), cover, 0, .26, .165, upper); pack.scale.set(1.08, 1.02, .7);
      const lid = mesh(new T.SphereGeometry(.125, 16, 8, 0, 6.3, 0, 1.6), glove, 0, .375, .165, upper); lid.scale.set(1.12, .72, .78);
      for (const x of [-.055, .055]) mesh(box(.018, .24, .01), glove, x, .25, .253, upper);
      for (const s of [-1, 1]) { const strap = mesh(new T.TorusGeometry(.13, .017, 6, 14, 3.3), glove, s * .105, .33, .02, upper); strap.rotation.set(0, Math.PI / 2, -.1); strap.scale.set(1.2, 1.15, 1); }
    }
    const head = new T.Group(); head.position.y = .7; upper.add(head); head.scale.setScalar(kid ? 1.3 : 1);
    const FRONT = Math.PI * 1.5, shell = hard(outfit.helmet, .28);
    mesh(new T.SphereGeometry(.104, 18, 14), skin, 0, 0, -.012, head).scale.set(.92, 1.12, 1);
    mesh(new T.SphereGeometry(.109, 18, 10, 0, 6.3, 1.85, .95), glove, 0, .004, -.012, head).scale.set(.95, 1.12, 1.02); // protetor de pescoço
    mesh(new T.SphereGeometry(.137, 24, 14, 0, 6.3, 0, 1.42), shell, 0, .022, .012, head).scale.set(.95, 1.02, 1.1);
    mesh(new T.SphereGeometry(.137, 24, 10, FRONT + 1.15, 3.98, 1.4, .72), shell, 0, .022, .012, head).scale.set(.95, 1.02, 1.1); // nuca e orelhas
    for (const x of [-.045, 0, .045]) mesh(box(.014, .012, .075), glove, x, .148 - Math.abs(x) * .3, .035, head).rotation.x = .25; // entradas de ar
    mesh(new T.SphereGeometry(.128, 20, 8, FRONT - 1.12, 2.24, 1.27, .56), glove, 0, .012, -.006, head);
    mesh(new T.SphereGeometry(.133, 20, 8, FRONT - .98, 1.96, 1.33, .44), hard(kid ? '#d67a1a' : '#2b5fa8', .06, .85), 0, .012, -.006, head);
    const strap = mesh(new T.TorusGeometry(.139, .012, 6, 28), glove, 0, .03, .01, head); strap.rotation.x = Math.PI / 2; strap.scale.set(.97, 1.1, 1.5);

    const makeBoot = () => { const g = new T.Group(), sole = mesh(new T.CapsuleGeometry(.055, .17, 4, 10), boot, 0, -.05, -.02, g); sole.rotation.x = Math.PI / 2; sole.scale.set(1, 1, 1.05); const cuff = mesh(lathe([[.06, -.06], [.068, 0], [.074, .1], [.082, .17], [.07, .18]], 12), boot, 0, 0, .035, g); cuff.rotation.x = -.16; for (const y of [.02, .09]) mesh(box(.1, .014, .02), hard('#aeb4bd', .3, .8), 0, y, -.045 - y * .1, g); body.add(g); return g; };
    const legs = [-1, 1].map(s => ({ s, thigh: limb(.098, pants), shin: limb(.088, pants), boot: makeBoot() }));
    const arms = [-1, 1].map(s => ({ s, up: limb(.068, yoke), low: limb(.057, jacket), hand: mesh(new T.SphereGeometry(.058, 10, 8), glove), pole: board ? null : limb(.009, hard('#9aa3ad', .25, .8), stickGeo), basket: board ? null : mesh(new T.TorusGeometry(.035, .008, 5, 12), glove) }));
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
      else { planks[0].rotation.y = -brake * .42; planks[1].rotation.y = brake * .42; planks[0].position.x = -.13 - brake * .14; planks[1].position.x = .13 + brake * .14; }
      for (const l of legs) {
        if (board) foot.set(0, .13, l.s * .27).applyAxisAngle(UP, -brake * 1.25); else foot.set(l.s * (.13 + brake * .14), .13, 0);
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
        if (a.pole) { tipP.copy(ha).add(tmp.set(a.s * (.05 + air * .2), -.5 + crouch * .42, .72 - (1 - crouch) * .25)); between(a.pole, ha, tipP); a.basket.position.lerpVectors(ha, tipP, .93); a.basket.quaternion.copy(a.pole.quaternion).multiply(LIE); }
      }
    }
    update(pose, 1, 0);
    return { root, body, update };
  }

  // ---------- mundo de uma pista ----------
  function makeWorld(course, renderer) {
    const p = course.place, look = p.look, scene = new T.Scene();
    const ground = (x, d) => course.height(x, d), at = (o, x, d, up = 0) => o.position.set(x, ground(x, d) + up, -d);
    scene.fog = new T.Fog(look.fog, look.near, look.far);
    scene.add(new T.HemisphereLight(look.ambient, look.ground, look.ambientPower * 1.22));
    const sun = new T.DirectionalLight(look.sun, look.sunPower), dir = V(...look.sunDir).normalize();
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0008; sun.shadow.normalBias = .05;
    Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 170 });
    scene.add(sun, sun.target);

    const backdrop = new T.Group(), dome = sky(look, dir); scene.add(backdrop); backdrop.add(range(look));
    const floor = valley(look); backdrop.add(dome, floor); const bottom = ground(course.center(course.length), course.length) - 45;


    scene.add(terrain(course, dir));
    // Reflexo do céu para óculos, capacete e esquis
    const envScene = new T.Scene(); envScene.add(sky(look, dir)); const pm = new T.PMREMGenerator(renderer), envTarget = pm.fromScene(envScene, .02, 1, 2500), env = envTarget.texture; pm.dispose();

    // Árvores, pedras etc. em blocos de 120 m: só o que está perto é desenhado
    const groups = new Map(), M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), RIGHT = V(1, 0, 0), S = V(), P = V();
    for (const o of [...course.obstacles, ...course.scenery]) {
      const k = o.kind + (Math.floor(o.turn * 7) % models[o.kind].length) + '|' + Math.floor(o.d / 120);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(o);
    }
    const geo = {}, chunks = [], tint = new T.Color();
    for (const [k, list] of groups) {
      const id = k.split('|')[0], kind = id.slice(0, -1); geo[id] ||= models[kind][+id.at(-1)]();
      const im = new T.InstancedMesh(geo[id], kind === 'pine' ? needles : smoothMat, list.length);
      list.forEach((o, i) => {
        P.set(o.x, ground(o.x, o.d) - .06, -o.d); S.setScalar(o.size);
        const lying = kind === 'rock' || kind === 'log', tilt = Math.atan((ground(o.x, o.d + 1) - ground(o.x, o.d - 1)) / 2);
        if (!lying) P.y -= Math.abs(tilt) * .3 * o.size;
        Q.setFromAxisAngle(UP, kind === 'log' || kind === 'snowman' ? (o.turn - 3.14) * .15 : o.turn);
        if (lying) Q.premultiply(Q2.setFromAxisAngle(RIGHT, tilt)); // pedras e troncos deitam na ladeira
        im.setMatrixAt(i, M.compose(P, Q, S)); if (kind === 'pine') im.setColorAt(i, tint.setScalar(.8 + (o.turn * 3.7 % 1) * .4));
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
      const ramp = new T.Mesh(rampGeo, snowMaterial(false, false, dir)); at(ramp, r.x - R.half, r.d);
      ramp.rotation.x = Math.atan((ground(r.x, r.d + R.length) - ground(r.x, r.d)) / R.length);
      ramp.castShadow = ramp.receiveShadow = true; scene.add(ramp);
      for (const s of [-1, 1]) { const e = new T.Mesh(box(.12, .03, R.length), mat('#1f6fd0')); e.position.set(R.half + s * (R.half - .1), R.height * .46 + .05, -R.length / 2); e.rotation.x = Math.atan(R.height / R.length); ramp.add(e); }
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
    const chairs = new T.InstancedMesh(merge([[cyl(.04, .04, 2, 5), '#30363f', 0, -1], [box(1.7, .1, .5), '#2a303a', 0, -2.1], [box(1.7, .6, .08), '#2a303a', 0, -1.8, .26]]), solid, 60);
    chairs.frustumCulled = false; scene.add(chairs);
    const cableAt = (u, out) => { const i = Math.min(towers.length - 2, Math.floor(u)); return out.lerpVectors(towers[i], towers[i + 1], u - i); };

    // Largada e chegada
    for (const [d, text, bg] of [[6, 'LARGADA', color], [course.length, 'CHEGADA', '#e2323f']]) {
      const half = course.halfWidth * .72, c = course.center(d), top = ground(c, d) + 6;
      for (const s of [-1, 1]) { const x = c + s * half, h = top - ground(x, d) + 1, post = new T.Mesh(cyl(.22, .22, h, 8), mat('#f4f6fa')); post.position.set(x, top - h / 2 + .5, -d); post.castShadow = true; scene.add(post); }
      const b = sign(text, bg, '#ffffff', half * 2, 1.9, Math.min(110, 1024 * 1.9 / (half * 2) * .8)); b.position.set(c, top, -d); scene.add(b);
    }

    // Outros esquiadores
    const others = course.skiers.map((s, i) => { const r = makeRider(i % 3 === 2 ? 'crianca' : 'adulto', i % 2 ? 'snowboard' : 'esqui', env, outfits[i % 2 ? 'outro' : 'outro2']); scene.add(r.root); return r; });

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
      g.setAttribute('position', new T.BufferAttribute(a, 3)); g.setAttribute('d', new T.BufferAttribute(d, 3));
      const lit = new T.Color('#ffffff').lerp(new T.Color(look.sun), .25).lerp(new T.Color(look.ambient), .3);
      const o = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { noise: { value: noiseTexture }, c: { value: lit }, h: { value: 500 } },
        vertexShader: 'attribute vec3 d;varying vec3 v;uniform float h;void main(){vec4 m=modelViewMatrix*vec4(position,1.);float z=-m.z;v=d;v.y*=d.z<1.?smoothstep(.5,3.2,z):smoothstep(.4,1.2,z);gl_Position=projectionMatrix*m;gl_PointSize=clamp(d.x*h*projectionMatrix[1][1]/max(z,.1),1.,320.);}',
        fragmentShader: 'varying vec3 v;uniform sampler2D noise;uniform vec3 c;void main(){vec2 p=gl_PointCoord-.5;float r=length(p)*2.;if(r>1.||v.y<.004)discard;float k;if(v.z<1.){float n=texture2D(noise,p*.42+v.z).r*.6+texture2D(noise,p*1.3+v.z*3.).r*.4;k=smoothstep(1.,.1,r+(n-.5)*1.5)*smoothstep(1.,.75,r);}else k=smoothstep(1.,.2,r);gl_FragColor=vec4(c*(.82+.2*(-p.y+.5)),k*v.y);\n#include <colorspace_fragment>\n}' }));
      o.frustumCulled = false; scene.add(o); return { a, d, g, u: o.material.uniforms };
    };
    const SPRAY = 620, spray = cloud(SPRAY), vel = new Float32Array(SPRAY * 6); let sprayAt = 0; // vx vy vz vida duração tamanho
    // kind 0: pó fino que cresce e flutua. kind 1: grãos que caem
    function puff(x, y, z, vx, vy, vz, n = 1, spread = 1, dust = .4, size = 1) {
      while (n-- > 0) {
        const i = sprayAt; sprayAt = (sprayAt + 1) % SPRAY; const r = () => (Math.random() - .5) * spread, powder = Math.random() < dust, k = powder ? .55 : 1 + Math.random() * .4, life = powder ? .55 + Math.random() * .75 : .3 + Math.random() * .5;
        spray.a.set([x + r() * .35, y + .04, z + r() * .35], i * 3); vel.set([vx * k + r() * 1.6, (vy + Math.random() * spread * .8) * k, vz * k + r() * 1.6, life, life, (powder ? .4 + Math.random() * .5 : .025 + Math.random() * .045) * size], i * 6);
        spray.d[i * 3 + 2] = powder ? Math.random() * .98 : 1;
      }
    }
    const flakes = look.flakes ? cloud(look.flakes) : null, seeds = flakes && Array.from({ length: look.flakes * 3 }, Math.random);
    if (flakes) for (let i = 0; i < look.flakes; i++) flakes.d.set([.035 + Math.random() * .06, .55 + Math.random() * .4, 1], i * 3);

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
      spray.g.attributes.position.needsUpdate = spray.g.attributes.d.needsUpdate = true;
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
    function dispose() { envTarget.dispose(); scene.traverse(o => { if (!o.geometry?.userData.keep) o.geometry?.dispose(); if (o.material && ![solid, needles, smoothMat].includes(o.material)) { o.material.map?.dispose(); o.material.dispose(); } }); }

    return { scene, env, sun, others, ground, track, puff, update, markGate, dispose };
  }

  Object.assign(SKI, { makeWorld, makeRider });
})();
