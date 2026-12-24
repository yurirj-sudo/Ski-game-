// Dinheiro, loja e o que o jogador está vestindo. Tudo fica guardado neste navegador.
(() => {
  const K = SKI;
  K.store = { get(k, d) { try { return JSON.parse(localStorage.getItem('morro-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('morro-' + k, JSON.stringify(v)); return true; } catch { return false; } } };
  // Equipamento muda um pouco a descida: speed = velocidade máxima, turn = curva, jump = salto. O resto só muda o visual (js/style.js).
  // print: [desenho, cor 1, cor 2]
  const ski = (id, name, price, note, bonus, skis, stripe, print) => ({ id, name, price, note, bonus, look: { skis, stripe, print } }), snow = (id, name, price, note, bonus, board, boardTop, print) => ({ id, name, price, note, bonus, look: { board, boardTop, print } });
  const roupa = (id, name, price, note, jacket, yoke, pants, helmet, lens) => ({ id, name, price, note, look: { jacket, yoke, pants, helmet, ...(lens ? { lens } : {}) } });
  const cap = (id, name, price, note, helmet, hat, hatColor, hatTrim) => ({ id, name, price, note, look: { helmet, hat, hatColor, hatTrim } }), oculos = (id, name, price, note, lens) => ({ id, name, price, note, look: { lens } });
  const costas = (id, name, price, note, back, backColor, backTrim, bonus) => ({ id, name, price, note, bonus, look: { back, backColor, backTrim } }), rastro = (id, name, price, note) => ({ id, name, price, note }), moto = (id, name, price, note, color, top) => ({ id, name, price, note, color, top });
  K.items = {
    esqui: [
      { id: 'padrao', name: 'Esqui da casa', price: 0, note: 'O que veio com você' },
      ski('raio', 'Raio', 300, 'Mais veloz', { speed: 1.04 }, '#f2c200', '#101318', ['raio', '#101318', '#ffffff']),
      ski('floresta', 'Pinheiro', 700, 'Vira mais fácil', { turn: 1.12, speed: 1.02 }, '#1c8a5a', '#d9f2e3', ['flocos', '#d9f2e3']),
      ski('cometa', 'Cometa', 1600, 'Veloz e pula alto', { speed: 1.07, turn: 1.06, jump: 1.12 }, '#d81f5e', '#ffd84d', ['estrelas', '#ffd84d']),
      ski('xadrez', 'Xadrez', 250, 'Clássico de corrida', { speed: 1.02 }, '#f4f5f7', '#15171c', ['xadrez', '#15171c']),
      ski('brasil', 'Brasil', 450, 'Verde e amarelo', { speed: 1.03, turn: 1.03 }, '#009c3b', '#ffdf00', ['brasil']),
      ski('tigre', 'Tigre', 900, 'Curva agressiva', { turn: 1.15 }, '#f57c14', '#14151a', ['tigre', '#14151a']),
      ski('arcoiris', 'Arco-íris', 1200, 'Todas as cores', { turn: 1.08, jump: 1.08 }, '#ffffff', '#8e24aa', ['arcoiris']),
      ski('chamas', 'Fogo', 2200, 'O mais rápido da montanha', { speed: 1.12 }, '#16171c', '#ff5a1f', ['chamas', '#e5321b', '#ff9a1f']),
      ski('galaxia', 'Galáxia', 3500, 'Bom em tudo', { speed: 1.09, turn: 1.1, jump: 1.15 }, '#0c0a24', '#8ad8ff', ['galaxia', '#6a2bd9', '#1f6fe0']),
      ski('ouro', 'Ouro puro', 6000, 'Só para lendas', { speed: 1.12, turn: 1.14, jump: 1.2 }, '#d9a520', '#fff1b8', ['ouro', '#fff1b8', '#c08a12']),
    ],
    snowboard: [
      { id: 'padrao', name: 'Prancha da casa', price: 0, note: 'A que veio com você' },
      snow('onda', 'Onda', 300, 'Vira mais fácil', { turn: 1.1 }, '#0f7fa8', '#e8f6fb', ['onda', '#37b6d9', '#0a4f73']),
      snow('lava', 'Lava', 700, 'Mais veloz', { speed: 1.05 }, '#1d1f26', '#ff4b1f', ['chamas', '#c9201a', '#ff7a1f']),
      snow('aurora', 'Aurora', 1600, 'Pula muito alto', { jump: 1.2, speed: 1.04, turn: 1.05 }, '#3a1f7a', '#4df0b0', ['galaxia', '#19c98a', '#5a2bd9']),
      snow('pixel', 'Pixel', 250, 'Estilo videogame', { jump: 1.05 }, '#1b1e3a', '#4de08a', ['pixel', '#4de08a', '#ff4fa3']),
      snow('brasil', 'Brasil', 450, 'Verde e amarelo', { speed: 1.03, turn: 1.03 }, '#009c3b', '#ffdf00', ['brasil']),
      snow('caveira', 'Caveira', 900, 'Para quem não tem medo', { speed: 1.07 }, '#17181d', '#f4f4f0', ['caveira', '#f4f4f0', '#17181d']),
      snow('arcoiris', 'Arco-íris', 1200, 'Todas as cores', { turn: 1.1, jump: 1.08 }, '#ffffff', '#8e24aa', ['arcoiris']),
      snow('tigre', 'Tigre', 1400, 'Curva agressiva', { turn: 1.17 }, '#f57c14', '#14151a', ['tigre', '#14151a']),
      snow('galaxia', 'Galáxia', 3500, 'Bom em tudo', { speed: 1.09, turn: 1.1, jump: 1.15 }, '#0c0a24', '#8ad8ff', ['galaxia', '#d92b9a', '#1f6fe0']),
      snow('ouro', 'Ouro puro', 6000, 'Só para lendas', { speed: 1.12, turn: 1.14, jump: 1.22 }, '#d9a520', '#fff1b8', ['ouro', '#fff1b8', '#c08a12']),
    ],
    roupa: [
      { id: 'padrao', name: 'Roupa de sempre', price: 0, note: 'A que veio com você' },
      roupa('gelo', 'Gelo', 200, 'Branca e azul', '#e9f1f7', '#4fa3d9', '#2c5f8f', '#4fa3d9'), roupa('neon', 'Neon', 400, 'Impossível não ver', '#b7e01a', '#e0218a', '#1c1e2a', '#e0218a', '#7b3fd1'), roupa('noite', 'Noite', 600, 'Toda preta', '#17191f', '#2b2f3a', '#17191f', '#0e1014', '#d8342a'), roupa('campeao', 'Campeão', 1500, 'Dourada', '#c8921a', '#7a1420', '#f0ece0', '#d9a520', '#7a1420'),
      roupa('brasil', 'Seleção', 350, 'Amarela, azul e verde', '#ffd21f', '#0a8f3c', '#1f3fa0', '#0a8f3c'), roupa('rosa', 'Chiclete', 250, 'Rosa e branca', '#ff7eb6', '#ffffff', '#f4eef2', '#ff4f9a'), roupa('floresta', 'Guarda-florestal', 300, 'Verde e marrom', '#3f6b35', '#6d4a2c', '#4a3a2a', '#2f4a28'), roupa('resgate', 'Socorrista', 500, 'Vermelha e branca', '#d7202a', '#ffffff', '#1c1f27', '#ffffff'),
      roupa('roxo', 'Mago', 700, 'Roxa e dourada', '#5b2aa8', '#e0b021', '#2a1650', '#e0b021', '#4df0b0'), roupa('astronauta', 'Astronauta', 1200, 'Branca espacial', '#f3f4f6', '#ff7a1f', '#e4e7ec', '#ffffff', '#f2b21f'), roupa('fogo', 'Labareda', 1800, 'Laranja que queima', '#ff5a1f', '#ffc21f', '#7a140f', '#ff3b1f', '#ffc21f'), roupa('diamante', 'Diamante', 4000, 'Brilha na neve', '#bfe9f7', '#7fc8ea', '#e8f8fd', '#a8e2f5', '#ff7ad9'),
    ],
    capacete: [
      { id: 'padrao', name: 'Da cor da roupa', price: 0, note: 'Combina com o que você veste' },
      cap('preto', 'Preto fosco', 120, 'Discreto', '#16181d'), cap('listras', 'Corrida', 200, 'Com duas faixas', '#d7202a', 'faixa', '#ffffff'), cap('pompom', 'Pompom', 300, 'Quentinho', '#2c5f8f', 'pompom', null, '#ffffff'), cap('gato', 'Gatinho', 400, 'Com orelhas', '#3a3f4b', 'gato', '#3a3f4b', '#ff9ec0'), cap('coelho', 'Coelho', 450, 'Orelhas compridas', '#f4f1ee', 'coelho', '#f4f1ee', '#ff9ec0'),
      cap('natal', 'Papai Noel', 500, 'Direto do Polo Norte', '#c4161f', 'natal', '#c4161f', '#ffffff'), cap('moicano', 'Moicano', 600, 'Espetos coloridos', '#17181d', 'moicano', '#37e05a', '#ff3f9f'), cap('tubarao', 'Tubarão', 700, 'Com barbatana', '#5d7486', 'tubarao', '#4a6072'), cap('antenas', 'Marciano', 800, 'Antenas que brilham', '#5fd13a', 'antenas', '#c6ff4d'), cap('viking', 'Viking', 1000, 'Chifres de verdade', '#8a8f98', 'viking', '#d9a520'),
      cap('unicornio', 'Unicórnio', 1400, 'Crina de arco-íris', '#ffffff', 'unicornio', '#ffd24d'), cap('coroa', 'Rei da montanha', 5000, 'Coroa com joias', '#7a1420', 'coroa', '#e9b824'),
    ],
    oculos: [{ id: 'padrao', name: 'Óculos da casa', price: 0, note: 'Os que vieram com você' }, oculos('laranja', 'Pôr do sol', 100, 'Lente laranja', '#ff7a1f'), oculos('verde', 'Esmeralda', 100, 'Lente verde', '#12b25a'), oculos('rosa', 'Flamingo', 150, 'Lente rosa', '#ff4f9a'), oculos('vermelho', 'Laser', 200, 'Lente vermelha', '#ff2020'), oculos('roxo', 'Ultravioleta', 200, 'Lente roxa', '#7b3fd1'), oculos('prata', 'Espelho', 350, 'Reflete tudo', '#e8eef5'), oculos('ouro', 'Ouro', 800, 'Lente dourada', '#ffc61f')],
    costas: [
      { id: 'padrao', name: 'Como veio', price: 0, note: 'Sem nada de novo' },
      costas('mochila', 'Mochila vermelha', 150, 'Cabe o lanche', 'mochila', '#d7202a', '#22262f'), costas('mochila2', 'Mochila neon', 200, 'Aparece de longe', 'mochila', '#b7e01a', '#7b3fd1'), costas('capa', 'Capa de herói', 500, 'Voa com a velocidade', 'capa', '#d11522', '#ffc61f'), costas('capapreta', 'Capa da noite', 650, 'Misteriosa', 'capa', '#14151c', '#7b3fd1'), costas('urso', 'Urso de carona', 750, 'Ele adora descer', 'urso', '#8a5a34', '#e6c79c'),
      costas('asas', 'Asas de anjo', 1500, 'Pula um pouco mais', 'asas', '#ffffff', '#cfe6f7', { jump: 1.08 }), costas('dragao', 'Asas de dragão', 2000, 'Pula mais alto', 'dragao', '#a81a24', '#1d1a22', { jump: 1.12 }), costas('foguete', 'Foguete', 3000, 'Solta fogo e corre mais', 'foguete', '#e8ecf1', '#d7202a', { speed: 1.08 }),
    ],
    rastro: [{ id: 'padrao', name: 'Neve', price: 0, note: 'Pó branco de sempre' }, rastro('gelo', 'Gelo azul', 200, 'Pó azul brilhante'), rastro('rosa', 'Algodão-doce', 300, 'Pó cor-de-rosa'), rastro('verde', 'Radioativo', 400, 'Verde que brilha'), rastro('roxo', 'Magia', 500, 'Pó roxo'), rastro('fogo', 'Fogo', 1000, 'Rastro em chamas'), rastro('arcoiris', 'Arco-íris', 1500, 'Muda de cor sem parar'), rastro('galaxia', 'Galáxia', 2000, 'Azul, roxo e rosa'), rastro('ouro', 'Pó de ouro', 3000, 'Riqueza pura')],
    moto: [{ id: 'padrao', name: 'Moto da casa', price: 0, note: 'A que fica na porta', color: '#ff5a1f' }, moto('azul', 'Azul polar', 400, 'Só a cor', '#1f6fe0'), moto('rosa', 'Rosa-choque', 400, 'Só a cor', '#ff3f93'), moto('verde', 'Verde-limão', 600, 'Um pouco mais rápida', '#8fd61a', 1.05), moto('branca', 'Branca de neve', 900, 'Mais rápida', '#f2f5f8', 1.1), moto('preta', 'Pantera', 1800, 'Bem mais rápida', '#15161b', 1.18), moto('ouro', 'Dourada', 4500, 'A mais rápida de todas', '#e0a91c', 1.28)],
  };
  const read = () => Object.assign({ money: 0, owned: {}, on: {} }, K.store.get('carteira', {})); let data = read();
  const save = () => K.store.set('carteira', data), owned = (kind, id) => id === 'padrao' || !!data.owned[kind + ':' + id];
  const current = kind => K.items[kind].find(i => i.id === data.on[kind] && owned(kind, i.id)) || K.items[kind][0];
  K.wallet = {
    reload() { data = read(); }, get money() { return data.money; }, spend(n) { if (data.money < n) return false; data.money -= n; save(); return true; }, earn(n) { data.money += Math.round(n); save(); }, owned, current,
    // 'comprou', 'vestiu' ou 'falta'
    take(kind, id) {
      const item = K.items[kind].find(i => i.id === id); if (!item) return 'falta';
      if (owned(kind, id)) { data.on[kind] = id; save(); return 'vestiu'; }
      if (data.money < item.price) return 'falta';
      data.money -= item.price; data.owned[kind + ':' + id] = 1; data.on[kind] = id; save(); return 'comprou';
    },
    bonus: gear => [current(gear), current('costas')].reduce((o, i) => { for (const k in i.bonus) o[k] = (o[k] || 1) * i.bonus[k]; return o; }, {}),
    look: (who, gear) => { const o = { ...K.outfits[who] }; for (const k of ['roupa', 'capacete', 'oculos', 'costas', ...(gear ? [gear] : [])]) for (const [n, v] of Object.entries(current(k).look || {})) if (v) o[n] = v; return o; },
  };
  K.cash = n => '$ ' + Math.round(n).toLocaleString('pt-BR');
})();
