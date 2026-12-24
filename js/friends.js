// Quem mora na montanha: aparência em casa e na neve. Léo e Bia têm sempre a idade de quem joga.
(() => {
  const K = SKI, age = () => K.characters[K.store.get('escolhas', {}).who] ? K.store.get('escolhas', {}).who : 'crianca';
  const pal = (d, face) => ({ ...d, get who() { return age(); }, get casa() { return { ...d.home, face: age() === 'crianca' ? 'crianca' : face }; }, get look() { return { ...d.snow, face: age() === 'crianca' ? 'crianca' : face }; } });
  K.friends = {
    leo: pal({ name: 'Léo (melhor amigo)', short: 'Léo', hi: n => `Léo: E aí${n ? ', ' + n : ''}! A casa é sua`, gear: 'esqui', home: { jacket: '#a62b2b', yoke: '#23262d', pants: '#23262d', helmet: '#23262d', skis: '#fff', gloves: '#8a5a3c' }, snow: { jacket: '#1c8a5a', yoke: '#0f3f2b', pants: '#22262f', helmet: '#f2c200', skis: '#f2c200' } }, 'negro'),
    bia: pal({ name: 'Bia (namorada)', short: 'Bia', hi: n => `Bia: Oi${n ? ', ' + n : ''}! Que bom que você veio`, gear: 'snowboard', home: { jacket: '#e6c3b8', yoke: '#d9a99a', pants: '#5a6d86', helmet: '#c77a5c', skis: '#fff', gloves: '#d9a07c' }, snow: { jacket: '#8a4fc2', yoke: '#4b2673', pants: '#f0ece4', helmet: '#f0ece4', skis: '#8a4fc2', board: '#8a4fc2', boardTop: '#ffd84d' } }, 'loira'),
    mae: { name: 'Mãe', short: 'sua mãe', hi: () => 'Mãe: Oi, meu amor! Tem bolo na cozinha', casa: { face: 'asiatica', jacket: '#7f9a86', yoke: '#6a8471', pants: '#3b4250', helmet: '#333', skis: '#fff', gloves: '#cf9a76' } },
    pai: { name: 'Pai', short: 'seu pai', hi: () => 'Pai: Olha quem chegou! Senta aqui perto do fogo', casa: { face: 'adulto', jacket: '#7a3b32', yoke: '#3d5a48', pants: '#3a3f4b', helmet: '#333', skis: '#fff', gloves: '#c08a68' } },
    ze: { name: 'Seu Zé', short: 'o seu Zé', hi: n => `Seu Zé: Boa tarde${n ? ', ' + n : ''}! Fica à vontade`, casa: { face: 'adulto', jacket: '#d9a93c', yoke: '#7a5638', pants: '#3f4a3a', helmet: '#7a5638', skis: '#fff', gloves: '#c08a68' } },
    atendente: { name: 'Nina', short: 'a Nina', hi: () => 'Nina: Oi! O telescópio está livre', casa: { face: 'loira', jacket: '#2f5d50', yoke: '#2f5d50', pants: '#23262d', helmet: '#333', skis: '#fff', gloves: '#d9a07c' } },
  };
})();
