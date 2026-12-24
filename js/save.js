// Nome, configurações e jogo salvo. Primeiro guarda neste aparelho; se a página tiver banco de dados, copia para a conta de quem joga.
(() => {
  const K = SKI, S = K.store;
  K.settings = [
    { id: 'esquiar', name: 'Velocidade nos esquis', options: [['calma', 'Calma', .8], ['normal', 'Normal', 1], ['rapida', 'Rápida', 1.18], ['turbo', 'Turbo', 1.4]] },
    { id: 'curva', name: 'Força da curva', options: [['suave', 'Suave', .78], ['normal', 'Normal', 1], ['forte', 'Forte', 1.28]] },
    { id: 'casa', name: 'Dentro de casa', options: [['andar', 'Andar', 0], ['correr', 'Correr', 1]] },
    { id: 'camera', name: 'Câmera na descida', options: [['perto', 'Perto', .78], ['normal', 'Normal', 1], ['longe', 'Longe', 1.45]] },
    { id: 'voz', name: 'Voz do GPS', options: [['ligada', 'Ligada', 1], ['desligada', 'Desligada', 0]] },
    { id: 'som', name: 'Som', options: [['mudo', 'Desligado', 0], ['baixo', 'Baixo', .35], ['normal', 'Normal', 1]] },
  ];
  const usual = { esquiar: 'normal', curva: 'normal', casa: 'andar', camera: 'normal', voz: 'ligada', som: 'normal' };
  K.prefs = {
    get: id => { const v = S.get('ajustes', {})[id] ?? (id === 'casa' ? S.get('escolhas', {}).pace : 0); return K.settings.find(s => s.id === id).options.some(o => o[0] === v) ? v : usual[id]; },
    num: id => { const v = K.prefs.get(id); return K.settings.find(s => s.id === id).options.find(o => o[0] === v)[2]; },
    set(id, v) { S.set('ajustes', { ...S.get('ajustes', {}), [id]: v }); },
  };
  const clean = s => String(s ?? '').replace(/[<>&"]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  K.player = { get name() { return clean(S.get('nome', '')); }, set name(v) { S.set('nome', clean(v)); } };

  // ---------- cópia na conta ----------
  const LOCAL = new Set(['fotos', 'salvo']); // fotos são grandes: ficam só no aparelho
  const all = () => { const o = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith('morro-') && !LOCAL.has(k.slice(6))) o[k.slice(6)] = S.get(k.slice(6), null); } } catch {} return o; };
  let doc = null, timer = 0, sending = null, again = false;
  const raw = S.set; const played = S.get('salvo', 0) || (S.get('carteira', null) ? 1 : 0);
  S.set = (k, v) => { const same = k !== 'fotos' && JSON.stringify(S.get(k, null)) === JSON.stringify(v), ok = raw(k, v); if (!LOCAL.has(k) && !same) { raw('salvo', Date.now()); later(); } return ok; };
  function later() { if (!doc) return; clearTimeout(timer); timer = setTimeout(send, 2500); }
  async function send() {
    clearTimeout(timer); timer = 0; if (!doc) return; if (sending) { again = true; return; }
    sending = doc.set({ at: S.get('salvo', 0) || Date.now(), dados: JSON.stringify(all()) }).catch(() => {}); await sending; sending = null; if (again) { again = false; send(); }
  }
  // Escolhe entre o que está no aparelho e o que está na conta: vale o mais recente. Aparelho vazio recebe a conta e soma o que já ganhou agora
  function merge(cloud) {
    let far = null; try { far = JSON.parse(cloud.dados); } catch {} if (!far || typeof far !== 'object') return false;
    if (played && S.get('salvo', 0) >= cloud.at) return false;
    const now = S.get('carteira', {}).money || 0; for (const [k, v] of Object.entries(far)) if (!LOCAL.has(k)) raw(k, v);
    if (!played && now) raw('carteira', { ...far.carteira, money: (far.carteira?.money || 0) + now }); raw('salvo', !played && now ? Date.now() : cloud.at); return true;
  }
  // changed() avisa o jogo quando o que estava na conta entrou no lugar. Resolve quando já dá para saber se a pessoa tem jogo salvo
  K.cloud = {
    get on() { return !!doc; }, flush() { if (timer) send(); },
    async open(changed) {
      try {
        if (!window.claude?.use) return false; const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]); const id = db && user && await user.id(); if (!id) return false;
        const d = db.doc(`data/users/${id}/jogo`), snap = await d.get(); if (!snap.exists && snap.metadata?.fromCache) return false;
        if (snap.exists && merge(snap.data())) changed(); doc = d; if (!snap.exists || S.get('salvo', 0) > snap.data().at) send(); return true;
      } catch { return false; }
    },
  };
  addEventListener('pagehide', () => K.cloud.flush()); document.addEventListener('visibilitychange', () => { if (document.hidden) K.cloud.flush(); });
})();
