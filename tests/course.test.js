// node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
require('../js/places.js'); require('../js/course.js');

// Piloto automático: segue a linha livre entre as bandeiras. sloppy = reage mal, como quem está começando.
function ride(place, who, gear, sloppy = 0) {
  const c = SKI.makeCourse(place), s = SKI.newRun(c, who, gear);
  if (!sloppy) s.skiers = []; // o piloto não sabe desviar de gente
  let steer = 0, n = 0;
  while (!s.finished && s.time < 300) {
    if (n++ % (sloppy ? 30 : 6) === 0) {
      const look = 5 + s.speed * 0.45, aim = Math.atan2(c.line(s.d + look) + sloppy * Math.sin(s.d / 17) - s.x, look);
      const e = aim - s.heading;
      steer = Math.abs(e) < 0.06 ? 0 : SKI.clamp(e * 4, -1, 1);
      if (sloppy) steer = Math.sign(steer);
    }
    SKI.step(c, s, { steer, push: s.speed < 8 }, 1 / 120);
  }
  return s;
}

for (const place of SKI.places) for (const who of Object.keys(SKI.characters)) for (const gear of Object.keys(SKI.gear))
  test(`${place.id}, ${who}, ${gear}: dá para terminar e ganhar ouro`, t => {
    const s = ride(place, who, gear), b = ride(place, who, gear, 3);
    t.diagnostic(`bom ${SKI.total(s).toFixed(1)}s ${s.passed}/${s.passed + s.missed} quedas ${s.crashes} saltos ${s.jumps} | iniciante ${SKI.total(b).toFixed(1)}s perdidas ${b.missed} quedas ${b.crashes}`);
    assert.ok(s.finished && b.finished);
    assert.ok(s.passed >= (s.passed + s.missed) * 0.8, 'bandeiras alcançáveis');
    assert.equal(SKI.medal(place, SKI.total(s)), 'ouro');
  });

test('sem tocar em nada, o esquiador acompanha a pista', () => {
  for (const place of SKI.places) {
    const c = SKI.makeCourse(place), s = SKI.newRun(c, 'adulto'); c.near = () => []; s.skiers = [];
    let off = -99;
    while (!s.finished && s.time < 300) { SKI.step(c, s, { push: s.speed < 8 }, 1 / 120); off = Math.max(off, Math.abs(s.x - c.center(s.d)) - c.width(s.d)); }
    assert.ok(off < 8, `${place.id}: passou ${off.toFixed(1)} m da borda`);
  }
});

test('a linha entre as bandeiras nunca tem obstáculo', () => {
  for (const place of SKI.places) {
    const c = SKI.makeCourse(place);
    for (const o of c.obstacles) assert.ok(Math.abs(o.x - c.line(o.d)) > o.r * o.size + 0.45);
    for (const g of c.gates) assert.ok(Math.abs(g.x - c.center(g.d)) + g.half < c.width(g.d));
  }
});

test('cada cor é bem mais inclinada que a anterior', () => {
  const s = SKI.places.map(p => SKI.makeCourse(p).steepest);
  for (let i = 1; i < s.length; i++) assert.ok(s[i] > s[i - 1] * 1.2, s.join(' '));
});

test('bater derruba, custa tempo e o jogo continua', () => {
  const c = SKI.makeCourse(SKI.places[0]), s = SKI.newRun(c, 'adulto');
  const rock = c.obstacles.find(o => o.kind === 'rock');
  s.x = rock.x; s.d = rock.d - 0.5; s.speed = 10;
  assert.ok(SKI.step(c, s, {}, 1 / 120).some(e => e.type === 'crash'));
  for (let i = 0; i < 660; i++) SKI.step(c, s, {}, 1 / 120); // inclui levantar e calçar
  assert.equal(s.down, 0);
  for (let i = 0; i < 1200; i++) SKI.step(c, s, { push: s.speed < 4 }, 1 / 120); // contorna a pedra e segue
  assert.ok(s.d > rock.d + 5);
});

test('pular passa por cima da pedra', () => {
  const c = SKI.makeCourse(SKI.places[0]), s = SKI.newRun(c, 'crianca');
  const rock = c.obstacles.find(o => o.kind === 'rock');
  s.x = rock.x; s.d = rock.d - 5; s.speed = 14;
  SKI.step(c, s, { jump: true }, 1 / 120);
  while (s.d < rock.d + 3 && !s.down) SKI.step(c, s, {}, 1 / 120);
  assert.equal(s.crashes, 0);
});

const flat = (grade, change = {}) => { // pista de teste: rampa única, sem nada no caminho
  const c = SKI.makeCourse({ ...SKI.places[0], path: [[2000, 0, 30, grade / 0.18]], obstacles: {}, ramps: 0, skiers: 0 }); c.near = () => [];
  return { c, s: Object.assign(SKI.newRun(c, 'adulto'), { d: 300, speed: 15 }, change) };
};
const run = (o, seconds, input = {}) => { const all = []; for (let i = 0; i < seconds * 120; i++) all.push(...SKI.step(o.c, o.s, input, 1 / 120)); return all; };

test('velocidade: sobe na descida, cai na subida e quase não muda na reta', () => {
  const down = flat(0.18), level = flat(0), up = flat(-0.12);
  for (const o of [down, level, up]) run(o, 3);
  assert.ok(down.s.speed > 18, 'descida ' + down.s.speed); assert.ok(Math.abs(level.s.speed - 15) < 2, 'reta ' + level.s.speed); assert.ok(up.s.speed < 11.5, 'subida ' + up.s.speed);
});

test('a descida começa do zero', () => { for (const p of SKI.places) assert.equal(SKI.newRun(SKI.makeCourse(p), 'adulto').speed, 0); });

test('entalado na subida, só sai empurrando com os bastões', () => {
  const o = flat(-0.18, { speed: 3 }); run(o, 5); assert.equal(o.s.speed, 0);
  const d = o.s.d; run(o, 3); assert.equal(o.s.d, d); run(o, 4, { push: true }); assert.ok(o.s.d > d + 4, 'andou ' + (o.s.d - d));
});

test('manobra completa paga; variar no mesmo salto multiplica', () => {
  const o = flat(0.18, { air: 6, vy: 6, speed: 20 }); SKI.step(o.c, o.s, { trick: true, steer: 1 }, 1 / 120); run(o, 0.75); SKI.step(o.c, o.s, { trick: true, brake: true }, 1 / 120);
  const land = run(o, 2).find(e => e.type === 'land'); assert.deepEqual(land.names, ['Giro 360', 'Mortal de frente']); assert.equal(land.pay, (25 + 40) * 2); assert.ok(o.s.money >= 130);
});

test('manobra pedida perto demais do chão vira tombo e não paga', () => {
  const o = flat(0.18, { air: 0.5, vy: -3, speed: 20 }); SKI.step(o.c, o.s, { trick: true, brake: true }, 1 / 120);
  assert.ok(run(o, 1).some(e => e.kind === 'trick')); assert.equal(o.s.money, 0);
});

test('do chão, o botão de manobra salta e cai em pé', () => {
  for (const who of ['adulto', 'crianca']) for (let n = 0; n < 6; n++) { const o = flat(0.18, { speed: 20, turnNext: n }); SKI.step(o.c, o.s, { trick: true }, 1 / 120); run(o, 1.5); assert.equal(o.s.crashes, 0); assert.ok(o.s.money > 0); }
});

test('batida forte arremessa longe; batida fraca, pouco', () => {
  const far = v => { const o = flat(0.18, { speed: v }); const rock = [{ kind: 'rock', x: o.s.x, d: 300.5, r: 0.85, h: 0.66, size: 1 }]; o.c.near = () => rock; const e = run(o, 0.1).find(e => e.type === 'crash'); assert.equal(Math.round(e.speed), v); let top = 0; while (o.s.down) { SKI.step(o.c, o.s, {}, 1 / 120); top = Math.max(top, o.s.air); } return [o.s.d - 300, top]; };
  const [a, ha] = far(6), [b, hb] = far(38); assert.ok(a < 6 && ha < 1.2, `fraca ${a} ${ha}`); assert.ok(b > 25 && hb > 1.5, `forte ${b} ${hb}`);
});

test('pista privada vazia, pista cheia com gente que não atravessa obstáculo', () => {
  for (const p of SKI.places) {
    assert.equal(SKI.makeCourse(p, false).skiers.length, 0); const c = SKI.makeCourse(p, true), s = SKI.newRun(c, 'adulto'); assert.ok(s.skiers.length > 10);
    let hits = 0; for (let i = 0; i < 40 * 60; i++) { s.d = Math.min(c.length - 5, s.d + 0.3); s.x = c.center(s.d); s.safe = 1; s.speed = 0; const d = s.d; SKI.step(c, s, {}, 1 / 60); s.d = d; if (i > 60) for (const k of s.skiers) if (c.obstacles.some(o => Math.hypot(o.x - k.x, o.d - k.d) < o.r * 0.8)) hits++; }
    assert.ok(hits < 12, p.id + ' ' + hits);
  }
});

test('cada lugar do mapa tem alfinete, trilha plana no fim e entrada livre na montanha', () => {
  require('../js/spots.js'); const K = globalThis.SKI;
  assert.ok(K.spots.length >= 12);
  for (const s of K.spots) {
    assert.equal(K.spot(s.id), s); if (s.piste) continue; const c = K.makeCourse(s.trail, null), L = c.length;
    assert.equal(s.trail.spot, s.id); assert.ok(L > 450 && L < 1000, s.id); assert.ok(Math.abs(c.height(c.center(L), L) - c.height(c.center(L + 60), L + 60)) < .4, s.id + ' termina no plano');
    assert.ok(!c.obstacles.some(o => o.d > L - 5) && !c.scenery.some(o => o.d > L - 20 && o.d < L + 70 && Math.abs(o.x - c.center(o.d)) < 30), s.id + ' tem terreno limpo');
  }
});

test('marcar um lugar emenda a trilha na pista sem mudar o que já está perto', () => {
  const K = SKI, trails = K.spots.filter(s => !s.piste).map(s => s.trail);
  for (const start of [...K.places, K.mountain, K.spot('leo').home, K.spot('leo').trail]) for (const next of [...trails, K.places[1], K.places[3]]) {
    const a = K.makeCourse(start, true), at = 60 + K.archAhead(24), b = K.makeCourse(next, null, { course: a, at }), id = start.id + ' > ' + next.id;
    assert.equal(b.from, Math.round(at)); assert.equal(b.length, b.from + K.makeCourse(next).length);
    for (let d = -30; d < b.from; d += 7) for (const x of [-20, 0, 9]) assert.ok(Math.abs(a.height(x + a.center(d), d) - b.height(x + b.center(d), d)) < 1e-6, id + ' igual em ' + d);
    for (let d = b.from - 4; d < b.from + 90; d += .5) { assert.ok(Math.abs(b.height(b.center(d + .5), d + .5) - b.height(b.center(d), d)) < .75, id + ' sem degrau em ' + d); assert.ok(Math.abs(b.center(d + .5) - b.center(d)) < .6, id); }
    const keep = o => o.d < b.from - 15; assert.equal(a.obstacles.filter(keep).length, b.obstacles.filter(keep).length); assert.ok(!b.obstacles.some(o => Math.abs(o.d - b.from) < 12 && Math.abs(o.x - b.center(o.d)) < 4.5), id + ' arco livre');
    if (b.gates.length) assert.ok(b.gates[0].d > b.from + 60);
    const c = K.makeCourse(trails[2], null, { course: b, at: b.length - 80 }); assert.ok(Number.isFinite(c.height(3, c.length)) && Math.abs(c.height(0, 100) - b.height(0, 100)) < 1e-6); // desvio em cima de desvio
  }
});

test('ninguém atravessa árvore nem pedra: nem esquiando, nem rolando no tombo', () => {
  for (const kind of ['pine', 'rock']) for (const speed of [3, 9, 18, 34]) for (const side of [0, 0.3, 0.9]) {
    const size = kind === 'pine' ? 1 : 1.6, o = flat(0.18, { speed }), t = { kind, x: o.s.x + side, d: 306, ...(kind === 'pine' ? { r: 0.95, h: 9 } : { r: 0.95, h: 0.66 }), size }; o.c.near = () => [t];
    let deep = 0; for (let i = 0; i < 9 * 60; i++) { SKI.step(o.c, o.s, { push: o.s.speed < 3 }, 1 / 60); if (o.s.air < t.h * size) deep = Math.max(deep, t.r * size - Math.hypot(o.s.x - t.x, o.s.d - t.d)); }
    assert.ok(deep <= 0, `${kind} ${speed} ${side}: entrou ${deep.toFixed(2)} m`);
  }
});

test('árvore de frente segura: o corpo não segue adiante', () => {
  const o = flat(0.18, { speed: 30 }), t = { kind: 'pine', x: o.s.x, d: 306, r: 0.95, h: 9, size: 1 }; o.c.near = () => [t];
  let far = 0; do { SKI.step(o.c, o.s, {}, 1 / 60); far = Math.max(far, o.s.d); } while (!o.s.crashes || o.s.fall && o.s.fall.t < o.s.fall.time); assert.ok(far < 306, `foi até ${far}`);
});
