// Personagens, equipamentos e pistas. Para criar uma pista nova, copie um bloco de SKI.places,
// troque id, color e o desenho no mapa (map) e ajuste os números. O mapa aceita várias pistas por cor.
globalThis.SKI = globalThis.SKI || {};

SKI.characters = {
  crianca: { name: 'Criança', height: 1.2, topSpeed: 0.95, turn: 2.6, radius: 0.32, jump: 4.9, note: 'vira mais rápido' },
  adulto: { name: 'Adulto', height: 1.75, topSpeed: 1, turn: 2.2, radius: 0.45, jump: 4.6, note: 'pega mais velocidade' },
};

SKI.gear = {
  esqui: { name: 'Esqui', turn: 1, topSpeed: 1, jump: 1, grip: 1, powder: 1, note: 'responde na hora' },
  snowboard: { name: 'Snowboard', turn: 0.86, topSpeed: 0.98, jump: 1.25, grip: 1.5, powder: 0.5, note: 'pula mais alto e escorrega menos' },
};

// Da mais fácil para a mais difícil
SKI.colors = {
  verde: { name: 'Verde', level: 'Fácil', hex: '#12924a' },
  azul: { name: 'Azul', level: 'Média', hex: '#1467cf' },
  vermelha: { name: 'Vermelha', level: 'Difícil', hex: '#d9202e' },
  preta: { name: 'Preta', level: 'Muito difícil', hex: '#14161c' },
};

// halfWidth: meia largura da pista (m). topSpeed: m/s. grip: aderência (menor = escorrega mais).
// obstacles: quantidade na pista. medals: tempo final em segundos (ouro, prata, bronze).
// map: teleférico [x base, y base, x topo, y topo] e traçado da pista no mapa.
SKI.places = [
  {
    id: 'verde-1', color: 'verde', lift: 'Teleférico fácil', note: 'Larga, pouco inclinada e quase sem obstáculos.',
    map: { lift: [262, 770, 292, 566], run: 'M300 560 C390 610 300 690 352 772' },
    seed: 11, length: 850, slope: 0.16, halfWidth: 19, topSpeed: 16.5, grip: 7, curve: 16,
    gateSpacing: 75, gateHalf: 4.8, obstacles: { snowman: 5, rock: 4 }, ramps: 3, skiers: 2,
    forest: 420, sideRocks: 20, medals: [65, 74, 90],
    look: { skyTop: '#2a78cf', skyLow: '#d3ebf8', fog: '#dcebf4', sun: '#fff0d2', sunPower: 2.4, sunDir: [-0.75, 0.62, 0.25],
      ambient: '#a9c9f0', ground: '#dbe6f2', ambientPower: 1.35, near: 90, far: 330, flakes: 0 },
  },
  {
    id: 'azul-1', color: 'azul', lift: 'Teleférico médio', note: 'No meio da floresta, com curvas e pinheiros na pista.',
    map: { lift: [412, 770, 402, 440], run: 'M410 432 C500 510 415 610 488 772' },
    seed: 24, length: 1050, slope: 0.22, halfWidth: 14, topSpeed: 20, grip: 7, curve: 26,
    gateSpacing: 72, gateHalf: 4, obstacles: { pine: 14, rock: 7, log: 6 }, ramps: 4, skiers: 3,
    forest: 1300, sideRocks: 30, medals: [64, 73, 90],
    look: { skyTop: '#3f86c6', skyLow: '#e6eef2', fog: '#d6e4ea', sun: '#ffeccb', sunPower: 2.5, sunDir: [0.8, 0.5, 0.1],
      ambient: '#a6c4e6', ground: '#d6dfe8', ambientPower: 1.3, near: 80, far: 300, flakes: 0 },
  },
  {
    id: 'vermelha-1', color: 'vermelha', lift: 'Teleférico difícil', note: 'Fim de tarde com gelo. Escorrega nas curvas.',
    map: { lift: [712, 770, 690, 392], run: 'M698 384 C790 460 700 560 778 640 S750 720 782 772' },
    seed: 37, length: 1250, slope: 0.29, halfWidth: 13, topSpeed: 24, grip: 2.9, curve: 26, ice: true,
    gateSpacing: 74, gateHalf: 3.8, obstacles: { rock: 18, pine: 8, log: 4 }, ramps: 5, skiers: 4,
    forest: 600, sideRocks: 90, medals: [62, 72, 90],
    look: { skyTop: '#46578f', skyLow: '#ffbf94', fog: '#ecc7bd', sun: '#ffb27a', sunPower: 2.8, sunDir: [-0.85, 0.36, 0.2],
      ambient: '#a5a8e0', ground: '#d8c5d6', ambientPower: 1.45, near: 80, far: 310, flakes: 0 },
  },
  {
    id: 'preta-1', color: 'preta', lift: 'Teleférico muito difícil', note: 'Do alto do pico: muito inclinada, estreita e nevando.',
    map: { lift: [562, 770, 508, 226], run: 'M516 216 C610 310 545 420 612 520 S594 680 640 772' },
    seed: 53, length: 1500, slope: 0.4, halfWidth: 11, topSpeed: 29, grip: 3.6, curve: 24, ice: true,
    gateSpacing: 80, gateHalf: 3.4, obstacles: { rock: 30, log: 6 }, ramps: 6, skiers: 4,
    forest: 260, sideRocks: 240, medals: [62, 74, 95],
    look: { skyTop: '#33486f', skyLow: '#9fb2cb', fog: '#a9bace', sun: '#e6ecff', sunPower: 1.9, sunDir: [0.6, 0.6, -0.1],
      ambient: '#8fa6d4', ground: '#93a3c0', ambientPower: 1.3, near: 45, far: 220, flakes: 700 },
  },
];
