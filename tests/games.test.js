const test = require('node:test'), assert = require('node:assert');
require('../js/places.js'); require('../js/course.js'); SKI.sound = new Proxy({}, { get: () => () => {} }); require('../js/pool.js'); require('../js/arcade.js');
const { sim } = SKI.pool;

test('sinuca: a tacada forte espalha as bolas, tudo para e nada sai da mesa', () => {
  const b = sim.rack(() => .3); b[0].vx = 4.5; let n = 0;
  while (sim.moving(b) && n < 480 * 40) { sim.tick(b, 1 / 480); n++; }
  assert.ok(n < 480 * 25, 'parou'); assert.ok(b.filter(o => o.n && Math.hypot(o.x - .5, o.z) > .2).length > 3, 'espalhou');
  for (const o of b) assert.ok(o.in || (Math.abs(o.x) < sim.PW + .07 && Math.abs(o.z) < sim.PD + .07));
});
test('sinuca: a melhor tacada derruba uma bola livre na boca da caçapa', () => {
  const b = [{ n: 0, x: 0, z: 0, vx: 0, vz: 0, in: false }, { n: 1, x: .8, z: .4, vx: 0, vz: 0, in: false }], t = sim.best(b); b[0].vx = Math.cos(t.a) * t.v; b[0].vz = Math.sin(t.a) * t.v;
  for (let i = 0; i < 480 * 15 && sim.moving(b); i++) sim.tick(b, 1 / 480);
  assert.ok(b[1].in);
});
test('fliperama: os três jogos correm, pontuam e acabam', () => {
  for (const [id, G] of Object.entries(SKI.arcade.games)) {
    const r = SKI.random(5), g = G.make(r), k = { x: 0, fire: true, dir: null }; let n = 0;
    for (; n < 60 * 600 && !g.over; n++) { k.x = Math.sin(n / 50) > 0 ? 1 : -1; if (id === 'cobrinha') { const [a, b] = g.body[0], [x, y] = g.food; k.dir = a !== x ? [Math.sign(x - a), 0] : b !== y ? [0, Math.sign(y - b)] : null; } g.step(1 / 60, k); }
    assert.ok(g.over, id + ' acaba'); assert.ok(g.score > 20, id + ' pontua');
  }
});

test('loja: cada seção tem o item da casa, nomes e preços certos, e o visual soma as peças', () => {
  global.localStorage ??= { m: {}, getItem(k) { return this.m[k] ?? null; }, setItem(k, v) { this.m[k] = String(v); } }; require('../js/shop.js'); const K = SKI; K.outfits = { adulto: { jacket: '#111', helmet: '#222', skis: '#333' } };
  assert.equal(Object.keys(K.items).length, 8); let n = 0;
  for (const [kind, list] of Object.entries(K.items)) { n += list.length; assert.ok(list.length >= 7, kind); assert.equal(list[0].id, 'padrao'); assert.equal(new Set(list.map(i => i.id)).size, list.length, kind); for (const i of list) { assert.ok(i.name && i.note && i.price >= 0, kind + i.id); for (const b of Object.values(i.bonus || {})) assert.ok(b >= 1 && b <= 1.25); } }
  assert.ok(n > 70, String(n)); const W = K.wallet; assert.equal(W.take('costas', 'foguete'), 'falta'); W.earn(20000);
  for (const [k, id] of [['costas', 'foguete'], ['esqui', 'chamas'], ['roupa', 'gelo'], ['capacete', 'viking'], ['oculos', 'ouro']]) assert.equal(W.take(k, id), 'comprou');
  const l = W.look('adulto', 'esqui'); assert.equal(l.jacket, '#e9f1f7'); assert.equal(l.hat, 'viking'); assert.equal(l.helmet, '#8a8f98'); assert.equal(l.lens, '#ffc61f'); assert.equal(l.back, 'foguete'); assert.equal(l.print[0], 'chamas'); assert.ok(Math.abs(W.bonus('esqui').speed - 1.12 * 1.08) < 1e-9);
  assert.equal(W.take('esqui', 'padrao'), 'vestiu'); assert.equal(W.look('adulto', 'esqui').print, undefined);
});
