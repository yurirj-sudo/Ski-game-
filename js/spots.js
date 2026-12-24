// Lugares da montanha que dá para marcar no mapa. Cada um tem uma trilha até a porta e, atrás da casa, a descida de volta para a base.
(() => {
  const K = SKI, look = i => K.places[i].look, dusk = look(2), pine = look(1), snowy = look(3);
  // path da trilha igual ao das pistas; o fim é sempre plano, com a casa de frente para quem chega
  const END = [[60, 0, 20, .35], [70, 0, 34, 0]], trail = (id, path, more) => ({ id: 'trilha-' + id, free: true, trail: true, color: 'azul', version: 1, slope: .3, drop: 0, topSpeed: 30, grip: 6.8, gateSpacing: 95, gateHalf: 4, obstacles: { pine: 16, rock: 5, log: 3 }, ramps: 3, skiers: 2, forest: 900, sideRocks: 30, medals: [0, 0, 0], path: [...path, ...END], ...more });
  // map: onde fica o alfinete (no mesmo desenho do mapa das pistas)
  const S = [
    { id: 'mansao', name: 'Minha mansão', arch: 'MANSÃO', color: '#ff5a1f', icon: 'casa', map: [446, 205], note: 'Sua casa: piscina, sinuca e fliperama.', house: 'minha', trail: trail('mansao', [[70, 0, 15, 1], [120, 18, 14, 1], [110, -24, 14, 1.1], [100, 14, 16, .9]], { seed: 101, look: K.mountain.look }) },
    { id: 'leo', name: 'Casa do Léo', arch: 'CASA DO LÉO', color: '#c5262e', icon: 'raio', map: [676, 330], note: 'Preta e vermelha, com garagem, DJ e escalada.', house: 'leo', trail: trail('leo', [[60, 0, 13, 1.1], [130, -26, 13, 1.2], [90, 6, 15, 1.4], [140, 27, 13, 1]], { seed: 112, slope: .36, ramps: 5, look: dusk }) },
    { id: 'bia', name: 'Casa da Bia', arch: 'CASA DA BIA', color: '#8a4fc2', icon: 'flor', map: [318, 400], note: 'Branca e de madeira clara, com plantas, piano e ateliê.', house: 'bia', trail: trail('bia', [[80, 0, 16, .9], [150, 20, 16, .9], [150, -22, 16, 1], [70, 8, 16, .8]], { seed: 123, slope: .26, look: look(0) }) },
    { id: 'pais', name: 'Casa do pai e da mãe', arch: 'PAI E MÃE', color: '#8a5a2c', icon: 'coracao', map: [232, 598], note: 'Chalé de madeira, lareira e o seu quarto de criança.', house: 'pais', trail: trail('pais', [[90, 0, 16, .9], [130, -16, 15, .9], [120, 20, 15, .8], [80, -6, 16, 1]], { seed: 134, slope: .24, obstacles: { pine: 10, log: 4, snowman: 5 }, look: pine }) },
    { id: 'ze', name: 'Lojinha do Seu Zé', arch: 'SEU ZÉ', color: '#d08a12', icon: 'loja', map: [618, 612], note: 'Lanche quente e equipamentos.', house: 'ze', trail: trail('ze', [[60, 0, 14, 1], [110, 22, 13, 1], [130, -20, 14, 1], [80, 10, 15, .9]], { seed: 145, look: pine }) },
    { id: 'cafe', name: 'Café Mirante', arch: 'CAFÉ MIRANTE', color: '#2f6d5c', icon: 'xicara', map: [596, 236], note: 'Todo de vidro, com telescópios e a melhor vista.', house: 'cafe', trail: trail('cafe', [[70, 0, 14, .9], [120, 24, 14, .9], [120, -18, 15, 1.1], [60, 0, 17, .8]], { seed: 156, forest: 500, sideRocks: 90, look: dusk }) },
    { id: 'acampamento', name: 'Acampamento', arch: 'ACAMPAMENTO', color: '#3d7a34', icon: 'barraca', map: [470, 505], note: 'Barracas, fogueira e telescópio no meio da floresta.', house: 'acampamento', trail: trail('acampamento', [[60, 0, 12, 1], [100, -26, 11, 1], [110, 26, 11, 1.1], [100, -24, 11, 1], [80, 8, 13, .9]], { seed: 167, forest: 1700, look: pine }) },
    { id: 'parque', name: 'Parque de manobras', arch: 'PARQUE', color: '#e0218a', icon: 'rampa', map: [770, 505], note: 'Uma rampa atrás da outra para ganhar dinheiro com manobras.', trail: trail('parque', [[70, 0, 20, 1], [260, 8, 22, 1.05], [260, -10, 22, 1.05], [200, 6, 22, 1]], { seed: 178, slope: .33, obstacles: { snowman: 3 }, ramps: 14, gateSpacing: 52, skiers: 4, forest: 500, look: look(0) }) },
    ...K.places.map((p, i) => ({ id: p.id, piste: p, name: 'Pista ' + K.colors[p.color].name.toLowerCase(), arch: 'PISTA ' + K.colors[p.color].name.toUpperCase(), color: K.colors[p.color].hex, icon: 'pista', map: [[262, 700], [398, 632], [760, 690], [548, 420]][i], note: p.note })),
  ];
  for (const s of S) if (s.house) { const i = S.indexOf(s); s.home = s.id === 'mansao' ? K.mountain : { ...K.mountain, id: 'casa-' + s.id, seed: 71 + i * 17, look: s.trail.look, path: [K.mountain.path[0], K.mountain.path[1], ...K.mountain.path.slice(2 + i % 4), ...K.mountain.path.slice(2, 2 + i % 4)].map((t, n) => n < 2 ? t : [t[0], i % 2 ? -t[1] : t[1], t[2], t[3]]) }; }
  for (const s of S) if (s.trail) s.trail.spot = s.id;
  K.spots = S; K.spot = id => S.find(s => s.id === id); K.HOUSE = 38; // a casa fica a 38 m da linha de chegada da trilha

  // Onde pôr a entrada: dentro da pista, à frente, longe de árvore e rampa. null = não cabe mais nesta descida
  K.findFork = function (course, d, speed, side) {
    const from = d + Math.max(105, speed * 6);
    for (let at = from; at < course.length - 45 && at < from + 260; at += 8) for (const s of [side, -side]) {
      const x = course.center(at) + s * course.width(at) * .45; let ok = true; for (let q = at - 45; ok && q <= at + 10; q += 9) if (course.near(q).some(o => Math.abs(o.d - q) < 9 && Math.abs(o.x - lane(course, d, x, at, q)) < 4.6)) ok = false;
      if (ok && !course.ramps.some(r => r.d > at - 40 && r.d < at + 12 && Math.abs(r.x - x) < 6)) return { d: at, x, half: 3.6, side: s };
    }
    return null;
  };
  // Linha que leva do meio da pista até a entrada
  const lane = (course, d, x, at, q) => { const k = K.smooth(at - 75, at - 8, q); return course.center(q) * (1 - k) + (x + course.center(q) - course.center(at)) * k; };
  K.forkLane = lane;
})();
