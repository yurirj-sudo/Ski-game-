// Vilas da montanha: ruazinha de chalés com lojas, praça, árvore de Natal, luzes e moradores em volta de um lugar.
// Medidas no mesmo eixo da casa: a rua sai da porta para z negativo e as fachadas olham para ela.
(() => {
  const T = THREE, K = SKI, F = K.furniture, H2 = Math.PI / 2, { add, soft, box, tube, V } = K.kit, { many, rod } = K.parts;
  const FACES = ['adulto', 'loira', 'asiatica', 'negro'], COATS = [['#b23a48', '#3a2430'], ['#2f6d8c', '#1d3a4a'], ['#d9a441', '#6b4a1e'], ['#5b7f4a', '#2c4226'], ['#8a4fc2', '#40245c'], ['#e0e4ea', '#5f6e82']];
  // nome, cor da parede, cor da placa, o que tem na vitrine e o que dá para fazer ali
  const SHOPS = {
    padaria: { name: 'Padaria', wall: '#b9854f', sign: '#7a3b1d', goods: ['#d99a4e', '#c47f35', '#e8c07a'], act: 'Comprar na padaria' }, pizzaria: { name: 'Pizzaria', wall: '#a5452f', sign: '#2f5d3a', goods: ['#d9472f', '#f0c65a', '#d9472f'], act: 'Pedir uma pizza' },
    chocolate: { name: 'Chocolateria', wall: '#7a4f3a', sign: '#c2577a', goods: ['#5a3322', '#f0e4d4', '#8a4a2c'], act: 'Comprar chocolate' }, correio: { name: 'Correio', wall: '#d2b36a', sign: '#1f4f8c', goods: ['#e9ecf0', '#c5262e', '#e9ecf0'], act: 'Mandar um cartão-postal' },
    hotel: { name: 'Pousada', wall: '#8d5a34', sign: '#5a2f6b', goods: ['#ffdca0', '#ffdca0', '#ffdca0'], act: 'Tocar a campainha', tall: 1 }, brinquedos: { name: 'Brinquedos', wall: '#4f7f8f', sign: '#d8702c', goods: ['#e0218a', '#f5c518', '#1c8a5a'], act: 'Ver os brinquedos' },
    livraria: { name: 'Livraria', wall: '#5f6f52', sign: '#22405c', goods: ['#b5262e', '#2f6d8c', '#d9a441'], act: 'Olhar os livros' }, casa: { name: '', wall: '#9a6a40', sign: '', goods: ['#ffdca0', '#ffdca0', '#ffdca0'] },
  };
  // cada item: [loja, lado (-1 esquerda, 1 direita), z]
  const PLANS = {
    ze: { w: 15.5, list: [['padaria', -1, 9], ['chocolate', 1, 9], ['pizzaria', -1, -1.5], ['correio', 1, -1.5], ['hotel', -1, -12.5], ['brinquedos', 1, -12.5], ['casa', -1, -23], ['livraria', 1, -23]], square: true },
    cafe: { w: 18, list: [['livraria', -1, 9], ['hotel', 1, 9], ['chocolate', -1, -2], ['padaria', 1, -2], ['casa', -1, -13], ['casa', 1, -13]], square: true },
    pais: { w: 21, list: [['casa', -1, 6], ['casa', 1, 5], ['casa', -1, -9], ['casa', 1, -10]] },
  };
  K.chalets = id => (PLANS[id]?.list || []).map(([, side, z]) => [side * (PLANS[id].w + 3.2), z]); // centro de cada chalé
  const says = { correio: ['Cartão enviado! Chega amanhã, se a neve deixar', 'Mais um cartão a caminho!'], hotel: ['Pousada: Bem-vindo! Hoje estamos lotados, volte amanhã', 'Plim! Já vai, já vai!'], brinquedos: ['Que trenzinho bonito na vitrine', 'O ursinho de cachecol é o mais vendido'], livraria: ['Achei um livro sobre a história da montanha', 'Tem um mapa antigo das pistas aqui'] };
  const TALK = ['Bom dia! Que neve boa hoje', 'Já provou o pastel do Seu Zé?', 'Cuidado com as pedras lá embaixo!', 'A vila fica linda à noite', 'Eu vi você descendo. Que velocidade!', 'O chocolate daqui é o melhor da montanha'];

  // house: o que K.houses devolveu. flat = visto do fim da trilha, onde o terreno é plano
  K.village = function (house, world, id, flat = false) {
    const plan = PLANS[id]; if (!plan) return; const H = K.builder(world, { seed: 88, tops: [0] }), m = H.m, y = (x, z) => flat ? 0 : Math.min(...[-3, 0, 3].flatMap(a => [-3, 3].map(b => world.ground(x + a, -(z + b))))) - (house.up || 0), dark = H.map(H.wood('#4d3322', 5, .4), .75), warm = H.glow('#ffcf8a', 1.25), stone = H.map(H.stones('#8d867b'), .95), bulbs = [], smoking = [];
    plan.list.forEach(([kind, side, z], n) => {
      const S = SHOPS[kind], x = side * plan.w + side * 3.2, W = 7.6, D = 6.2, floors = S.tall ? 2 : 1, h = floors * 2.7 + .3, wall = H.map(H.wood(S.wall, 5, .4, true), .8), base = y(x, z);
      H.item(x, z, -side * H2, I => {
        I.G.position.y = base; I.B(W + .3, 2.4, D + .3, stone, 0, -.85, 0); I.B(W, h, D, wall, 0, h / 2 + .3, 0); for (const e of [-1, 1]) for (const f of [-1, 1]) I.B(.24, h, .24, dark, e * W / 2, h / 2 + .3, f * D / 2);
        const rise = 2.3, half = W / 2 + .7, len = Math.hypot(half, rise), a = Math.atan2(rise, half), top = h + .3; // telhado de duas águas, com a ponta virada para a rua
        for (const s of [-1, 1]) { const q = new T.Group(); q.position.set(s * half / 2, top + rise / 2, .25); q.rotation.z = -s * a; I.G.add(q); add(q, box(len + .15, .14, D + 1.6), dark, 0, 0, 0); add(q, soft(len + .1, .34, D + 1.7, .13), m.snow, 0, .22, 0); }
        for (const f of [-1, 1]) { const sh = new T.Shape([new T.Vector2(-W / 2, 0), new T.Vector2(W / 2, 0), new T.Vector2(0, rise * W / 2 / half + .28)]), t = add(I.G, new T.ShapeGeometry(sh), S.name ? H.map(H.wood(S.wall, 5, .4, true), .8) : wall, 0, top - .02, f * D / 2); if (f < 0) t.rotation.y = Math.PI; }
        // Porta, vitrines acesas com cortina e floreira
        const Z = D / 2; I.B(1.25, 2.25, .12, dark, 0, 1.4, Z + .02); I.B(1.0, 2.0, .08, H.c(S.sign || '#6b3a22', .5), 0, 1.35, Z + .08); H.quiet(I.B(.55, .7, .03, warm, 0, 1.75, Z + .13)); I.O(.045, m.brass, .36, 1.25, Z + .16); I.B(1.7, .16, .8, stone, 0, .3, Z + .4);
        for (let f = 0; f < floors; f++) for (const s of f ? [-1, 0, 1] : [-1, 1]) { const X = s * 2.35, Y = 1.75 + f * 2.7; I.B(1.9, 1.35, .1, m.white, X, Y, Z + .02); H.quiet(I.B(1.7, 1.15, .04, warm, X, Y, Z + .07)); I.B(.05, 1.15, .05, m.white, X, Y, Z + .1); I.B(1.7, .05, .05, m.white, X, Y + .12, Z + .1); if (!f) { S.goods.forEach((g, i) => S.name ? I.S(.34, .26, .1, .05, H.c(g, .6), X - .5 + i * .5, Y - .4, Z + .13) : 0); } I.B(1.9, .2, .28, dark, X, Y - .8, Z + .16); H.quiet(I.S(1.8, .13, .26, .06, m.snow, X, Y - .68, Z + .16)); }
        for (const s of [-1, 1]) { H.quiet(I.B(1.5, 1.0, .04, warm, 0, 1.85, 0).translateX(s * 0)); const w = H.quiet(I.B(.04, 1.0, 1.4, warm, s * (W / 2 + .03), 1.8, .4)); I.B(.08, 1.15, .06, m.white, s * (W / 2 + .05), 1.8, .4); w.receiveShadow = false; }
        if (S.name) { const b = I.B(5.6, .16, 1.25, H.c(S.sign, .7), 0, 2.86, Z + .62); b.rotation.x = .28; H.quiet(I.S(5.6, .12, 1.2, .05, m.snow, 0, 2.98, Z + .62, .28)); }
        const px = -W * .28, pz = -.8; I.B(.7, 2.2, .7, stone, px, top + 1.7, pz); H.quiet(I.S(.8, .16, .8, .07, m.snow, px, top + 2.85, pz)); const smoke = Array.from({ length: 5 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: K.kit.drawn(32, 32, c => K.parts.blur(c, 16, 16, 15, 'rgba(240,244,250,.6)', 'rgba(240,244,250,0)')), transparent: true, depthWrite: false })); s.userData.live = true; I.G.add(s); return s; }); smoking.push(t => smoke.forEach((s, i) => { const u = (t * .1 + i / 5 + n * .13) % 1; s.position.set(px + Math.sin(u * 5 + n) * .3 + u * .8, top + 2.9 + u * 3, pz); s.scale.setScalar(.6 + u * 1.7); s.material.opacity = (1 - u) * .55 * K.smooth(0, .15, u); }));
        for (let i = 0; i <= 12; i++) { const u = i / 12 * 2 - 1, p = I.w(u * half, Z + .98); bulbs.push([p[0], base + top + rise * (1 - Math.abs(u)) - .06, p[1]]); }
        I.thing(-W / 2 - .2, -D / 2 - .2, W / 2 + .2, D / 2 + .15, 1);
        if (S.act && !flat) I.spot(0, Z + 1.35, S.act, c => says[kind] ? c.hooks.toast(says[kind][Math.floor(Math.random() * says[kind].length)]) : c.hooks.snacks(kind), { r: 1.9, at: [0, 1.6 + base, Z + .4], free: false });
      });
      if (S.name) F.sign(H, x - side * 3.85, z, -side * H2, S.name, { w: 3.8, h: .72, y: 3.45 + base + (floors > 1 ? .1 : 0), bg: S.sign });
    });
    // Postes de luz, varais de lâmpadas atravessando a rua, bancos
    const posts = plan.list.filter(p => p[1] > 0).map(p => p[2] - 5.3), px = plan.w - 2.4;
    for (const z of posts) { for (const s of [-1, 1]) { const x = s * px, g = y(x, z); H.item(x, z, 0, I => { I.G.position.y = g; I.C(.16, .3, m.black, 0, .1, 0, .2, 12); I.R([0, 0, 0], [0, 3.1, 0], .05, m.black); I.C(.17, .34, H.glow('#ffdf9e', 1.9), 0, 3.25, 0, .13, 6); I.C(.02, .16, m.black, 0, 3.5, 0, .24, 6); H.quiet(I.S(.42, .1, .42, .05, m.snow, 0, 3.6, 0)); I.thing(-.2, -.2, .2, .2); }); } if (plan.square) { const a = y(-px, z), b = y(px, z); for (let i = 0; i <= 26; i++) { const u = i / 26; bulbs.push([-px + u * 2 * px, a + (b - a) * u + 5.6 - Math.sin(u * Math.PI) * 1.1, z]); } for (const s of [-1, 1]) rod(H.root, [s * px, s < 0 ? a : b, z], [s * px, (s < 0 ? a : b) + 5.7, z], .045, m.black); } }
    if (bulbs.length) many(H.root, new T.SphereGeometry(.075, 8, 6), H.glow('#ffd58a', 2.4), bulbs).castShadow = false;
    const people = [];
    const person = (x, z, look, i, arms, talk = true) => { const c = COATS[i % COATS.length], r = K.makeRider(i % 5 === 4 ? 'crianca' : 'adulto', null, world.env, { ...K.outfits.adulto, jacket: c[0], yoke: c[1], pants: i % 2 ? '#2b3140' : '#4a3f38', helmet: c[1], face: i % 5 === 4 ? 'crianca' : FACES[i % 4] }, { lite: true, pack: false, helmet: i % 3 ? 'gorro' : null }); r.root.userData.live = true; r.root.position.set(x, y(x, z) + (flat ? 0 : .02), z); if (!flat) r.root.position.y = world.ground(x, -z) - (house.up || 0); r.root.rotation.y = look; H.root.add(r.root); people.push({ r, x, z, look, arms, i }); H.solid(x - .25, z - .25, x + .25, z + .25);
      if (talk && !flat) H.spots.push({ x: x - Math.sin(look) * .9, z: z - Math.cos(look) * .9, l: 0, r: 1.6, name: 'Conversar', do: c => c.hooks.toast('Morador: ' + TALK[(i + Math.floor(Math.random() * 3)) % TALK.length]), at: [x, r.root.position.y + (i % 5 === 4 ? 1.55 : 2.05), z], free: false }); };
    if (plan.square) {
      const s = plan.w - 6; { const x = -s, z = -6.8, g = y(x, z); H.item(x, z, 0, I => { I.G.position.y = g; const fir = add(I.G, K.nature.pine(1), K.nature.needles, 0, .1, 0); fir.scale.set(1.35, 1.25, 1.35); fir.userData.live = true; I.C(1.5, .4, stone, 0, .1, 0, 1.6, 20); many(I.G, new T.SphereGeometry(.12, 10, 8), H.glow('#ffd97a', 1.9), Array.from({ length: 60 }, (_, i) => { const u = i / 60, q = i * 2.4, r = 2.1 * (1 - u) + .1; return [Math.cos(q) * r, 1.3 + u * 6.2, Math.sin(q) * r]; })).castShadow = false; I.O(.24, H.glow('#ffe27a', 2.4), 0, 8.1, 0); I.thing(-1.6, -1.6, 1.6, 1.6); }); }
      { const x = s, z = -6.8, g = y(x, z); H.item(x, z, -H2, I => { I.G.position.y = g; for (const [r, h] of [[.62, .45], [.44, 1.25], [.3, 1.85]]) I.O(r, m.snow, 0, h, 0, 1, .92, 1); for (const e of [-1, 1]) { I.O(.035, m.black, e * .1, 1.93, .27); I.R([e * .4, 1.3, 0], [e * .95, 1.65, .1], .025, dark); } const nose = I.C(.045, .3, H.c('#e07b2a', .7), 0, 1.83, .4, .004, 8); nose.rotation.x = H2; I.C(.24, .05, m.black, 0, 2.1, 0, .24); I.C(.16, .26, m.black, 0, 2.25, 0, .16); for (const h of [1.1, 1.3]) I.O(.035, m.black, 0, h, .43); I.S(.62, .12, .62, .06, H.c('#c5262e', .8), 0, 1.6, 0); I.thing(-.7, -.7, .7, .7); }); }
      const B = (x, z, a) => H.item(x, z, a, I => { I.G.position.y = y(x, z) + .04; for (let i = 0; i < 3; i++) I.B(1.7, .05, .13, dark, 0, .46, -.16 + i * .16); for (let i = 0; i < 2; i++) I.B(1.7, .13, .05, dark, 0, .68 + i * .2, -.27); for (const e of [-1, 1]) I.B(.07, .5, .45, m.black, e * .7, .2, -.02); I.thing(-.9, -.35, .9, .35); }); B(-s - .4, 3.8, H2); B(s + .4, 3.8, -H2); B(s + .4, -17.6, -H2);
      person(-s + 2, -5, 2.6, 0, 'cintura'); person(-s + 2.8, -4, -.6, 1, 'solto'); person(s - 1.6, -5.4, 1.4, 4, 'acenar'); person(s - .6, -17, -1.7, 2, 'telefone'); person(-s + .4, -17.5, 1.9, 3, 'solto'); person(s - .9, 5.8, .9, 5, 'cintura');
    }
    const v = H.done(); v.dark(); v.g.remove(v.lamp); v.g.position.set(0, 0, 0); house.g.add(v.g); house.levels[0].things.push(...v.levels[0].things, ...v.levels[0].walls); house.spots.push(...v.spots); house.inner = house.box;
    const X = plan.w + 1, back = Math.min(...plan.list.map(p => p[2])) - 6; if (!flat) house.box = [Math.min(house.box[0], -X), back, Math.max(house.box[2], X), house.box[3]];
    if (plan.square && !flat) house.rooms.push(...plan.list.filter(([k]) => SHOPS[k].name && k !== 'livraria').slice(0, 4).map(([k, side, z]) => ({ name: SHOPS[k].name, x: side * (plan.w - 1.6), z, l: 0 })));
    const tick = house.update; house.update = (t, dt, p, l) => { tick(t, dt, p, l); for (const f of smoking) f(t); for (const o of people) { const d = Math.hypot(p.x - o.x, p.z - o.z), want = d < 3 ? Math.atan2(o.x - p.x, o.z - p.z) : o.look, R = o.r.root; R.rotation.y += Math.atan2(Math.sin(want - R.rotation.y), Math.cos(want - R.rotation.y)) * (1 - Math.exp(-dt * 4)); if (d < 40 || !o.posed) { o.posed = true; K.pose.stand(o.r, t + o.i * 2, { arms: d < 3 && t % 6 < 2 ? 'acenar' : o.arms }); } } };
  };

})();
