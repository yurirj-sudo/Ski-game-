// node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert');
require('../js/places.js'); require('../js/course.js');

// Piloto automático: segue a linha livre entre as bandeiras. sloppy = reage mal, como quem está começando.
function ride(place, who, gear, sloppy = 0) {
  const c = SKI.makeCourse(place), s = SKI.newRun(c, who, gear);
  let steer = 0, n = 0;
  while (!s.finished && s.time < 300) {
    if (n++ % (sloppy ? 30 : 6) === 0) {
      const look = 5 + s.speed * 0.45, aim = Math.atan2(c.line(s.d + look) + sloppy * Math.sin(s.d / 17) - s.x, look);
      const e = aim - s.heading;
      steer = Math.abs(e) < 0.06 ? 0 : SKI.clamp(e * 4, -1, 1);
      if (sloppy) steer = Math.sign(steer);
    }
    SKI.step(c, s, { steer }, 1 / 120);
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
    while (!s.finished) { SKI.step(c, s, {}, 1 / 120); off = Math.max(off, Math.abs(s.x - c.center(s.d)) - c.width(s.d)); }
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
  for (const p of SKI.places) { const c = SKI.makeCourse(p); for (let d = 0; d < c.length; d += 5) assert.ok(c.grade(d) > 0, 'nunca sobe'); }
});

test('bater derruba, custa tempo e o jogo continua', () => {
  const c = SKI.makeCourse(SKI.places[0]), s = SKI.newRun(c, 'adulto');
  const rock = c.obstacles.find(o => o.kind === 'rock');
  s.x = rock.x; s.d = rock.d - 0.5; s.speed = 10;
  assert.ok(SKI.step(c, s, {}, 1 / 120).some(e => e.type === 'crash'));
  for (let i = 0; i < 200; i++) SKI.step(c, s, {}, 1 / 120);
  assert.equal(s.down, 0); assert.ok(s.d > rock.d - 0.5);
});

test('pular passa por cima da pedra', () => {
  const c = SKI.makeCourse(SKI.places[0]), s = SKI.newRun(c, 'crianca');
  const rock = c.obstacles.find(o => o.kind === 'rock');
  s.x = rock.x; s.d = rock.d - 5; s.speed = 14;
  SKI.step(c, s, { jump: true }, 1 / 120);
  while (s.d < rock.d + 3 && !s.down) SKI.step(c, s, {}, 1 / 120);
  assert.equal(s.crashes, 0);
});
