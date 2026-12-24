// Dinheiro, loja e o que o jogador está vestindo. Tudo fica guardado neste navegador.
(() => {
  const K = SKI;
  K.store = { get(k, d) { try { return JSON.parse(localStorage.getItem('morro-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('morro-' + k, JSON.stringify(v)); return true; } catch { return false; } } };
  // Equipamento muda um pouco a descida: speed = velocidade máxima, turn = curva, jump = salto. Roupa só muda o visual.
  K.items = {
    esqui: [
      { id: 'padrao', name: 'Esqui da casa', price: 0, note: 'O que veio com você' },
      { id: 'raio', name: 'Raio', price: 300, note: 'Mais veloz', bonus: { speed: 1.04 }, look: { skis: '#f2c200', stripe: '#101318' } },
      { id: 'floresta', name: 'Pinheiro', price: 700, note: 'Vira mais fácil', bonus: { turn: 1.12, speed: 1.02 }, look: { skis: '#1c8a5a', stripe: '#d9f2e3' } },
      { id: 'cometa', name: 'Cometa', price: 1600, note: 'Veloz e pula alto', bonus: { speed: 1.07, turn: 1.06, jump: 1.12 }, look: { skis: '#d81f5e', stripe: '#ffd84d' } },
    ],
    snowboard: [
      { id: 'padrao', name: 'Prancha da casa', price: 0, note: 'A que veio com você' },
      { id: 'onda', name: 'Onda', price: 300, note: 'Vira mais fácil', bonus: { turn: 1.1 }, look: { board: '#0f7fa8', boardTop: '#e8f6fb' } },
      { id: 'lava', name: 'Lava', price: 700, note: 'Mais veloz', bonus: { speed: 1.05 }, look: { board: '#1d1f26', boardTop: '#ff4b1f' } },
      { id: 'aurora', name: 'Aurora', price: 1600, note: 'Pula muito alto', bonus: { jump: 1.2, speed: 1.04, turn: 1.05 }, look: { board: '#3a1f7a', boardTop: '#4df0b0' } },
    ],
    roupa: [
      { id: 'padrao', name: 'Roupa de sempre', price: 0, note: 'A que veio com você' },
      { id: 'gelo', name: 'Gelo', price: 200, note: 'Branca e azul', look: { jacket: '#e9f1f7', yoke: '#4fa3d9', pants: '#2c5f8f', helmet: '#4fa3d9' } },
      { id: 'neon', name: 'Neon', price: 400, note: 'Impossível não ver', look: { jacket: '#b7e01a', yoke: '#e0218a', pants: '#1c1e2a', helmet: '#e0218a', lens: '#7b3fd1' } },
      { id: 'noite', name: 'Noite', price: 600, note: 'Toda preta', look: { jacket: '#17191f', yoke: '#2b2f3a', pants: '#17191f', helmet: '#0e1014', lens: '#d8342a' } },
      { id: 'campeao', name: 'Campeão', price: 1500, note: 'Dourada', look: { jacket: '#c8921a', yoke: '#7a1420', pants: '#f0ece0', helmet: '#d9a520', lens: '#7a1420' } },
    ],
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
    bonus: gear => current(gear).bonus || {},
    look: (who, gear) => ({ ...K.outfits[who], ...current('roupa').look, ...(gear ? current(gear).look : {}) }),
  };
  K.cash = n => '$ ' + Math.round(n).toLocaleString('pt-BR');
})();
