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

// slope: declive médio (0.6 = desce 60 m a cada 100 m). 
// drop: quanto o lado esquerdo despenca para o vale. Mudou a pista? Suba o version, que zera os recordes dela.
// path: trechos da pista, de cima para baixo: [comprimento em m, direção em graus (+ direita, - esquerda), meia largura em m, declive x slope]. Declive 0 é plano e negativo é subida.
// topSpeed: m/s. grip: aderência (menor = escorrega mais).
// obstacles: quantidade na pista. medals: tempo final em segundos (ouro, prata, bronze).
// map: teleférico [x base, y base, x topo, y topo] e traçado da pista no mapa.
SKI.places = [
  {
    id: 'verde-1', color: 'verde', lift: 'Teleférico fácil', note: 'Larga, suave e quase sem obstáculos.',
    map: { lift: [262, 770, 292, 566] },
    path: [ // três curvas longas e abertas, como um passeio
      [100, 0, 18, 1.2], [250, 17, 20, 0.95], [90, 0, 22, 1.3], [80, 0, 21, 0], [300, -23, 19, 1.1], [70, 0, 18, -0.5], [110, 0, 17, 1.6], [270, 15, 25, 0.8], [130, 0, 20, 1.1]],
    seed: 11, version: 5, slope: 0.18, drop: 0, topSpeed: 26, grip: 7,
    gateSpacing: 105, gateHalf: 4.8, obstacles: { snowman: 5, rock: 4 }, ramps: 3, skiers: 2,
    forest: 620, sideRocks: 20, medals: [66, 76, 92],
    look: { clouds: .3, skyTop: '#1d62b5', skyLow: '#b9daf0', fog: '#dcebf4', sun: '#fff0d2', sunPower: 2.4, sunDir: [-0.75, 0.62, 0.25],
      ambient: '#a9c9f0', ground: '#dbe6f2', ambientPower: 1.35, near: 90, far: 330, flakes: 170 },
  },
  {
    id: 'azul-1', color: 'azul', lift: 'Teleférico médio', note: 'No meio da floresta, com curvas e as primeiras ladeiras.',
    map: { lift: [412, 770, 402, 440] },
    path: [ // serpentina apertada na mata, uma reta e depois uma travessia longa para a direita
      [80, 0, 14, 1], [100, 25, 13, 1.1], [100, -27, 12, 0.9], [100, 27, 12, 1.2], [100, -25, 13, 0.8], [210, 0, 16, 1.45], [80, 10, 15, 0], [300, 31, 13, 0.9], [75, 12, 14, -0.4],
      [130, -10, 15, 1.5], [90, 22, 13, 0.8], [90, -28, 13, 1.1], [270, -12, 17, 1]],
    seed: 24, version: 5, slope: 0.32, drop: 0.18, topSpeed: 33, grip: 7,
    gateSpacing: 108, gateHalf: 4, obstacles: { pine: 14, rock: 7, log: 6 }, ramps: 4, skiers: 3,
    forest: 1750, sideRocks: 30, medals: [62, 74, 94],
    look: { clouds: .75, skyTop: '#2b6cae', skyLow: '#c9deec', fog: '#d6e4ea', sun: '#ffeccb', sunPower: 2.5, sunDir: [0.8, 0.5, 0.1],
      ambient: '#a6c4e6', ground: '#d6dfe8', ambientPower: 1.3, near: 80, far: 300, flakes: 170 },
  },
  {
    id: 'vermelha-1', color: 'vermelha', lift: 'Teleférico difícil', note: 'Paredões com gelo no fim da tarde. Escorrega nas curvas.',
    map: { lift: [712, 770, 690, 392] },
    path: [ // travessia para a esquerda, paredão, cotovelo para a direita e volta fechada
      [90, 0, 14, 0.7], [350, -33, 15, 0.85], [160, 8, 12, 1.5], [70, 20, 13, 0], [120, 35, 13, 0.7], [240, 0, 11.5, 1.45], [80, 14, 14, -0.32], [400, 31, 16, 0.85], [130, -35, 12.5, 1.25],
      [240, -5, 13, 1.35], [200, 20, 15, 0.8]],
    seed: 37, version: 5, slope: 0.47, drop: 0.4, topSpeed: 39, grip: 4.5, ice: true,
    gateSpacing: 120, gateHalf: 3.8, obstacles: { rock: 18, pine: 8, log: 4 }, ramps: 5, skiers: 4,
    forest: 850, sideRocks: 125, medals: [66, 80, 100],
    look: { clouds: .7, skyTop: '#3c5f9c', skyLow: '#f3c79c', fog: '#dcc8c2', sun: '#ffbe85', sunPower: 2.9, sunDir: [-0.85, 0.36, 0.2],
      ambient: '#93a9dc', ground: '#c9bfd0', ambientPower: 1.15, near: 80, far: 310, flakes: 170 },
  },
  {
    id: 'preta-1', color: 'preta', lift: 'Teleférico muito difícil', note: 'Do alto do pico: paredões quase sem fim, estreita e nevando.',
    map: { lift: [562, 770, 508, 226] },
    path: [ // corredor reto, zigue-zague, bacia aberta, travessia no penhasco e mais um paredão
      [70, 0, 12, 0.6], [400, 0, 10, 1.3], [110, 21, 11.5, 0.7], [100, -28, 11.5, 0.75], [90, 27, 11, 0.9], [240, -6, 17, 1.4], [90, -12, 15, -0.27], [310, -34, 11.5, 0.8],
      [190, 0, 10, 1.55], [60, 14, 12, 0], [120, 33, 12, 0.75], [100, -30, 12, 0.85], [420, 6, 14, 1.15], [190, -10, 15, 0.8]],
    seed: 53, version: 5, slope: 0.63, drop: 0.65, topSpeed: 40, grip: 5.6, pull: 11, ice: true,
    gateSpacing: 135, gateHalf: 3.6, obstacles: { rock: 30, log: 6 }, ramps: 6, skiers: 4,
    forest: 380, sideRocks: 320, medals: [74, 88, 112],
    look: { clouds: 1.15, haze: 1.15, skyTop: '#4d6384', skyLow: '#a9b9cd', fog: '#a9bace', sun: '#e6ecff', sunPower: 1.9, sunDir: [0.6, 0.6, -0.1],
      ambient: '#8fa6d4', ground: '#93a3c0', ambientPower: 1.3, near: 45, far: 220, flakes: 700 },
  },
];

// Jogo livre: a montanha inteira, sem bandeiras nem relógio. A mansão fica no platô do topo, atrás do ponto zero.
SKI.mountain = {
  id: 'livre-1', free: true, color: 'azul', note: 'A montanha inteira, do quintal de casa até a base.',
  path: [
    [14, 0, 34, 0], [32, 0, 34, 0.7], [120, 0, 34, 0.8], [260, 14, 38, 1.1], [90, 0, 34, 0.25], [240, -20, 30, 1.3], [70, 0, 34, -0.25], [300, 10, 42, 1], [220, 24, 28, 1.35],
    [110, 0, 36, 0.3], [330, -16, 40, 1.15], [260, 8, 30, 1.4], [240, 0, 38, 0.8]],
  seed: 71, version: 1, slope: 0.3, drop: 0, topSpeed: 34, grip: 6.6,
  gateSpacing: 105, gateHalf: 4, obstacles: { pine: 120, rock: 34, log: 14, snowman: 3 }, ramps: 12, skiers: 8,
  forest: 2300, sideRocks: 60, medals: [0, 0, 0],
  look: { clouds: .45, skyTop: '#1f63b3', skyLow: '#bcd9ee', fog: '#dae7f0', sun: '#fff0d6', sunPower: 2.4, sunDir: [0.62, 0.62, -0.3],
    ambient: '#b3cdf0', ground: '#e2e6ea', ambientPower: 1.45, near: 110, far: 380, flakes: 170 },
};
