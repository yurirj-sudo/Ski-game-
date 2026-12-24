// Conversa por mensagem e quem esquia junto, sem tela.
const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const mem = {}, box = { console, Math, Date, JSON, setTimeout }; box.window = box; box.SKI = undefined; vm.createContext(box);
for (const f of ['places', 'course', 'chat', 'crew']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', f + '.js'), 'utf8'), box);
const K = vm.runInContext('SKI', box); K.store = { get: (k, d) => mem[k] ?? d, set: (k, v) => { mem[k] = JSON.parse(JSON.stringify(v)); } };

test('Léo e Bia aceitam o convite escrito de vários jeitos', () => {
  for (const s of ['vem esquiar comigo', 'Bora descer?', 'cola aqui', 'partiu!', 'Quer vir pra cá?', 'VAMOS ESQUIAR', 'vem pra cá mano']) for (const id of ['leo', 'bia']) assert.ok(K.chat.reply(id, s, { status: 'casa' }).come, `${id}: ${s}`);
  assert.ok(!K.chat.reply('leo', 'bora', { status: 'aqui' }).come); assert.ok(!K.chat.reply('mae', 'vem esquiar', {}).come);
});
test('mandar embora, visitar e mesada', () => {
  assert.ok(K.chat.reply('bia', 'pode ir pra casa', { status: 'aqui' }).go); assert.equal(K.chat.reply('leo', 'posso ir na sua casa?', {}).mark, 'leo'); assert.equal(K.chat.reply('mae', 'vou aí te visitar', {}).mark, 'pais');
  let n = 0; K.chat.reply('pai', 'me dá dinheiro?', { allowance: () => ++n }); assert.equal(n, 1);
});
test('assuntos do dia a dia', () => {
  for (const [s, t] of [['oi', 'oi'], ['Oiii', 'oi'], ['tudo bem?', 'tudobem'], ['caí de novo kkk', 'queda'], ['tô com fome', 'fome'], ['kkkkkk', 'riso'], ['conta uma piada', 'piada'], ['te amo', 'carinho'], ['cadê você?', 'onde'], ['obrigado', 'obrigado'], ['feliz natal!', 'natal'], ['estou na piscina', 'piscina'], ['comprei uma jaqueta', 'loja'], ['xyz', 'outro']]) assert.equal(K.chat.topic(s), t, s);
});
test('todas as falas saem limpas, com e sem nome', () => {
  for (const id of Object.keys(K.chat.people)) for (const name of ['', 'Ana']) for (const s of ['oi', 'tudo bem?', 'te amo', 'qual meu nome', 'cai', 'vem', 'tchau', 'sei la', 'quem é você?', 'triste', 'onde você está?']) for (let i = 0; i < 6; i++) { const t = K.chat.reply(id, s, { name }).text; assert.ok(t && !/[{}|]|undefined|^[,. ]|,\s*[!?.]/.test(t), `${id} ${s}: ${t}`); }
});
test('conversa guarda só as últimas 40', () => { for (let i = 0; i < 60; i++) K.chat.add('leo', i % 2, 'm' + i); assert.equal(K.chat.log('leo').length, 40); assert.equal(K.chat.log('leo').at(-1)[1], 'm59'); });

test('companheiros ficam perto, não atravessam nada e esperam o jogador', () => {
  for (const place of K.places) {
    const c = K.makeCourse(place, true), run = K.newRun(c, 'adulto', 'esqui', {}), pals = [0, 1].map(i => ({ x: i ? 2.8 : -2.8, d: .3, speed: 0, heading: 0, air: 0, vy: 0, side: i ? 1 : -1, phase: i * 2.4 + .4, t: 0 })); let far = 0, n = 0, hit = 0, seen = 0, still = 0, quiet = 0, front = 0;
    for (let t = 0; t < 150 && !run.finished; t += 1 / 60) {
      for (let q = 0; q < 2; q++) { const g = c.gates[run.nextGate], want = g ? Math.atan2(g.x - run.x, Math.max(4, g.d - run.d)) : c.bend(run.d); run.safe = 5; K.step(c, run, { steer: K.clamp((want - run.heading) * 3, -1, 1), brake: t > 12 && t < 17 }, 1 / 120); }
      for (const b of pals) { K.follow(c, run, b, 1 / 60, pals); assert.ok(Number.isFinite(b.x + b.d + b.speed)); if (t < 3) continue; n++; const gap = b.d - run.d; if (Math.abs(gap) > 22) far++; if (gap > -2 && gap < 16) seen++; for (const o of c.near(b.d)) if (b.air < o.h * o.size && Math.hypot(o.x - b.x, o.d - b.d) < o.r * o.size) hit++; if (gap > .8 && gap < 5 && Math.abs(b.x - run.x) < 1) front++; }
      still = run.speed < 1 && t > 12 ? still + 1 : 0; if (still > 90) quiet = Math.max(quiet, ...pals.map(b => b.speed));
    }
    assert.ok(far / n < .06, `${place.id} longe ${far / n}`); assert.ok(seen / n > .6, `${place.id} à vista ${seen / n}`); assert.equal(hit, 0, place.id); assert.ok(quiet < 3, `${place.id} esperou ${quiet}`); assert.ok(front / n < .04, `${place.id} na frente ${front / n}`);
  }
});
