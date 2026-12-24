const test = require('node:test'), assert = require('node:assert');
require('../js/places.js'); require('../js/course.js'); require('../js/pingpong.js');
const { fly, hit, serve, predict, makeMatch, L, W, NET, PLANE } = SKI.ping.sim, seeded = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const run = b => { const out = []; for (let i = 0; i < 480 && out.at(-1)?.e !== 'chao'; i++) { const e = fly(b, 1 / 240); if (e) out.push({ e, x: b.x, z: b.z }); } return out; };

test('ping-pong: o saque quica dos dois lados e passa da rede', () => {
  for (const s of [-1, 1]) for (const z of [-.8, 0, .6]) for (const tz of [-.5, 0, .5]) { const b = { x: s * PLANE, y: .3, z, vx: 0, vy: 0, vz: 0 }; serve(b, tz); const r = run(b); assert.deepEqual(r.slice(0, 2).map(o => [o.e, Math.sign(o.x)]), [['mesa', s], ['mesa', -s]]); }
});
test('ping-pong: a batida cai onde foi mirada e a bola segue até a raquete do outro', () => {
  for (const y of [.06, .2, .45]) for (const tx of [.8, 1.15]) for (const tz of [-.6, .6]) for (const T of [.34, .5, .7]) {
    const b = { x: -PLANE, y, z: .3, vx: 0, vy: 0, vz: 0 }; hit(b, tx, tz, T); const p = predict(b, PLANE), r = run({ ...b })[0]; assert.equal(r.e, 'mesa'); assert.ok(Math.abs(r.x - tx) < .06 && Math.abs(r.z - tz) < .04, `${r.x} ${r.z}`); assert.ok(p && p.y > 0 && p.y < .75, `altura ${p?.y}`);
  }
});
// Joga uma partida inteira com alguém que segue a bola com atraso e erro
function match(foe, seed, skill, mode = 'jogo') {
  const rnd = seeded(seed), M = makeMatch({ foe, rnd, mode }); let z = 0, goal = 0, turn = 0, long = 0, t = 0;
  for (; t < 900 && M.phase !== 'fim'; t += 1 / 60) { const b = M.ball; if (b.vx < 0 && ++turn === 9) { const p = predict(b, -PLANE); if (p) goal = p.z + (rnd() + rnd() - 1) * skill.err; } if (b.vx >= 0) { turn = 0; goal *= .97; } z += Math.max(-skill.v / 60, Math.min(skill.v / 60, goal - z)); M.step(1 / 60, { z, power: 0, serve: M.wait > .6 }); long = Math.max(long, M.rally); assert.ok(Number.isFinite(M.ball.x + M.ball.y + M.ball.z)); }
  return { M, long, t };
}
test('ping-pong: a partida acaba em 7, dá para ganhar e dá para perder', () => {
  const tally = (foe, skill) => { let won = 0, long = 0, time = 0; for (let s = 1; s <= 40; s++) { const r = match(foe, s * 7919, skill); assert.equal(r.M.phase, 'fim'); assert.equal(Math.max(r.M.score.eu, r.M.score.foe), 7); won += r.M.winner === 'eu'; long += r.long; time += r.t; } return { won, long: long / 40, time: time / 40 }; };
  const res = { leo: tally('leo', { v: 1.8, err: .4 }), bia: tally('bia', { v: 1.8, err: .4 }), fraco: tally('leo', { v: 1.1, err: .55 }) }; console.log(JSON.stringify(res));
  assert.ok(res.leo.won > 12 && res.leo.won < 38, 'leo'); assert.ok(res.bia.won >= res.leo.won, 'bia'); assert.ok(res.fraco.won < 14, 'fraco'); assert.ok(res.leo.long > 5);
});
test('ping-pong: só trocar bola passa de 10 batidas e termina no erro', () => { const r = match('treino', 77, { v: 2.4, err: .1 }, 'troca'); assert.ok(r.M.rally > 10, JSON.stringify([r.M.rally, r.long, r.t, r.M.phase, r.M.last])); });
