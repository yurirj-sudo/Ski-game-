// Moto de neve: anda, vira, freia, sobe a montanha e nunca entra em árvore ou pedra
const test = require('node:test');
const assert = require('node:assert');
require('../js/places.js'); require('../js/course.js'); require('../js/moto.js');
const K = globalThis.SKI, start = (x, d, dir = 0) => ({ x, d, dir, speed: 0, air: 0, vy: 0, wheel: 0 }), go = (c, s, input, secs) => { for (let i = 0; i < secs * 120; i++) K.moto.drive(c, s, input, 1 / 120); return s; };

test('acelera, freia, dá ré e para sozinha', () => {
  const c = K.makeCourse(K.mountain, false), s = go(c, start(0, 8), { gas: 1 }, 4); assert.ok(s.speed > 12 && s.speed <= K.moto.TOP * 1.25); go(c, s, { gas: -1 }, 2.4); assert.ok(s.speed < 2);
  const parked = go(c, start(0, 6), {}, 3); assert.ok(Math.abs(parked.speed) < .3);
});
test('sobe a montanha de volta até a casa', () => {
  const c = K.makeCourse(K.mountain, false), s = start(c.center(420), 420, Math.PI); for (let i = 0; i < 120 * 60 && s.d > 4; i++) { const want = Math.atan2(c.center(s.d - 14) - s.x, -14), e = Math.atan2(Math.sin(want - s.dir), Math.cos(want - s.dir)); K.moto.drive(c, s, { gas: 1, steer: Math.max(-1, Math.min(1, e * 2)) }, 1 / 120); } assert.ok(s.d <= 4, 'parou em ' + s.d);
});
test('nunca atravessa árvore nem pedra', () => {
  const c = K.makeCourse(K.mountain, false); let hits = 0;
  for (const o of c.obstacles.slice(0, 60)) { const s = start(o.x + .1, o.d - 14); s.speed = 14; for (let i = 0; i < 240; i++) { hits += K.moto.drive(c, s, { gas: 1 }, 1 / 120).filter(e => e.type === 'bump').length; if (s.air < 1) assert.ok(Math.hypot(s.x - o.x, s.d - o.d) >= o.r * o.size + .8, o.kind); } }
  assert.ok(hits > 20);
});
