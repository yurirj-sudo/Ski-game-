// Celular do jogador: câmera, galeria, ligações e loja. Conversa com o jogo só pelo que recebe em init().
(() => {
  const K = SKI, root = document.getElementById('phone'), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let game, open = false, tab = 'esqui', call = null, timer = 0, player = 0, shot = null, fell = false, pin = null;
  const photos = K.store.get('fotos', []), videos = []; // fotos ficam guardadas; vídeos duram enquanto o jogo estiver aberto
  const icon = {
    camera: '<path d="M7 14h7l3-5h14l3 5h7v24H7z"/><circle cx="24" cy="25" r="8" fill="none" stroke="var(--a)" stroke-width="4"/>',
    galeria: '<path d="M6 9h36v30H6z"/><path d="M10 35l10-13 7 8 4-5 7 10z" fill="var(--a)"/><circle cx="33" cy="17" r="3.5" fill="var(--a)"/>',
    ligar: '<path d="M13 6l8 2 2 9-5 4c2 5 5 8 9 10l5-5 9 3 1 8c-1 4-4 6-8 5C19 39 9 28 8 13c0-4 2-6 5-7z"/>',
    mensagens: '<path d="M6 9h36v25H22l-10 8v-8H6z"/><path d="M14 18h20M14 25h13" stroke="var(--a)" stroke-width="3.5"/>',
    mapa: '<path d="M5 11l12-5 14 5 12-5v31l-12 5-14-5-12 5z"/><path d="M17 6v31M31 11v31" stroke="var(--a)" stroke-width="3"/>',
    loja: '<path d="M9 17h30l3 25H6z"/><path d="M16 21v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#fff" stroke-width="4"/>',
  };

  // ---------- quem atende ----------
  const speed = c => c.run ? Math.round((c.run.speed || 0) * K.KMH) : 0, piste = c => c.place ? K.colors[c.place.color].name.toLowerCase() : '';
  const near = id => game.crew.status(id) === 'aqui', called = () => K.player.name ? ', ' + K.player.name : '';
  const plans = (id, yes, bye) => [['Vem esquiar comigo!', () => { game.crew.invite(id); return yes; }, () => game.crew.status(id) === 'casa'], ['Você está chegando?', () => 'Tô quase aí! Falta pouquinho.', () => game.crew.status(id) === 'vindo'], ['Pode ir para casa, até depois!', () => { game.crew.dismiss(id); return bye; }, () => near(id)]];
  const mesada = () => { const day = new Date().toDateString(); if (K.store.get('mesada', '') === day) return false; K.store.set('mesada', day); K.wallet.earn(50); K.sound.cash(); return true; };
  const people = {
    mae: { name: 'Mãe', color: '#c2416b', pitch: 1.25, hello: c => fell ? 'Meu amor? Me contaram que você caiu! Está tudo bem?' : c.screen === 'map' ? 'Oi, meu amor! Já está na montanha?' : c.screen === 'home' ? 'Oi, meu amor! Está descansando em casa? Já comeu?' : `Oi, meu amor! Você está me ligando do meio da pista ${piste(c)}?`,
      asks: [['Estou bem, foi só um susto', () => { fell = false; return 'Ufa! Capacete na cabeça e nada de árvore, combinado?'; }, () => fell], ['Olha como eu estou descendo!', c => speed(c) > 45 ? `${speed(c)} por hora? Ai, meu coração. Vai com calma!` : 'Que orgulho! Tira uma foto para eu ver.'], ['Estou com frio', () => 'Fecha bem o casaco. Quando você voltar tem chocolate quente.'], ['Já volto para casa', () => 'Só mais uma descida, hein? O jantar está quase pronto.']] },
    pai: { name: 'Pai', color: '#2563a8', pitch: .75, hello: c => fell ? 'E aí, campeão! Soube do tombo. Já levantou?' : 'Fala, campeão! Como está a neve hoje?',
      asks: [['Já levantei, estou novo', () => { fell = false; return 'É assim que se faz! Cair faz parte, levantar também.'; }, () => fell],
        ['Pai, me ajuda a comprar um equipamento?', () => mesada() ? 'Está bem, mandei 50. O resto você ganha passando nas bandeiras!' : 'De novo? Já ajudei hoje! O resto você ganha na pista.'],
        ['Me dá uma dica?', c => ['Na reta, solte os comandos: o corpo abaixa e você ganha velocidade.', 'Antes da subida, não freie. Você vai precisar do embalo.', 'Faça duas manobras diferentes no mesmo salto. Paga o dobro!', 'Cinco bandeiras seguidas pagam um extra. Não perca nenhuma.'][Math.floor(Math.random() * 4)]],
        ['Fiz uma manobra!', c => c.run?.money ? 'Eu vi daqui! Quero ver um parafuso na próxima.' : 'Quero ver! Aperta Manobra bem na saída da rampa.']] },
    leo: { name: 'Léo (melhor amigo)', color: '#1c8a5a', pitch: 1.1, hello: () => fell ? 'Mano, eu vi seu tombo! Foi feio demais, kkkk. Tá inteiro?' : near('leo') ? 'Ué, tá me ligando por quê? Tô do teu lado, kkkk' : `E aí${called()}! Bora descer hoje?`,
      asks: [['Inteiro! Nem doeu', () => { fell = false; return 'Mentira que não doeu! Mas foi bonito.'; }, () => fell], ...plans('leo', 'Bora! Calçando os esquis. Chego em uns segundos!', 'Suave! Fui. Me chama depois.'), ['Qual pista você faria?', () => 'A preta, claro. Se você tiver coragem.'], ['Comprei coisa nova!', () => K.wallet.current('esqui').id !== 'padrao' || K.wallet.current('snowboard').id !== 'padrao' || K.wallet.current('roupa').id !== 'padrao' ? 'Ficou irado! Me empresta depois?' : 'Ué, você está com tudo da casa ainda. Passa na loja!']] },
    bia: { name: 'Bia (namorada)', color: '#8a4fc2', pitch: 1.4, hello: () => fell ? 'Oi! Você está bem? Todo mundo está falando do seu tombo.' : near('bia') ? 'Oi! Eu tô bem aqui do seu lado, kkkk' : `Oi, oi${called()}! Que bom que você ligou!`,
      asks: [['Tudo certo, já voltei a esquiar', () => { fell = false; return 'Que bom! Fiquei preocupada.'; }, () => fell], ...plans('bia', 'Vou sim! Só vou pegar meu snowboard. Me espera!', 'Tá bom, vou pra casa. Adorei esquiar com você!'), ['Tirei uma foto agora', () => photos.length ? 'Ficou linda! Vou colocar de fundo de tela.' : 'Cadê? Não chegou nada aqui. Abre a câmera e tira uma!'], ['Quanto você já juntou?', c => c.money > 700 ? `Menos que os seus ${K.cash(c.money)}. Desse jeito você compra a loja toda!` : 'Mais que você! Faz mais manobras que dá dinheiro.']] },
  };
  function speak(text, pitch) {
    if (K.sound.muted || !window.speechSynthesis) return;
    try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/k{3,}/g, '')); u.lang = 'pt-BR'; u.pitch = pitch; u.rate = 1.08; const v = speechSynthesis.getVoices().find(v => /pt.BR/i.test(v.lang)); if (v) u.voice = v; speechSynthesis.speak(u); } catch {}
  }
  K.speak = speak;
  // ---------- mensagens ----------
  let chat = null, page = 'abc', draft = ''; const typing = new Map(), unread = new Map(Object.entries(K.store.get('naolidas', {}))), marks = {};
  const badge = () => { const n = [...unread.values()].reduce((a, b) => a + b, 0), el = document.getElementById('phoneNews'); el.hidden = !n; el.textContent = n; K.store.set('naolidas', Object.fromEntries(unread)); };
  const face = p => `<i style="background:${p.color}">${p.name[0]}</i>`;
  const KEYS = { abc: ['qwertyuiop', 'asdfghjklç', 'zxcvbnm'], acento: ['áàâãéêíóôõ', 'úüçñ?!.,:;', '-+()$%@'], num: ['1234567890', '?!.,:;-+()', '$%@/=*'] };
  // Chega uma mensagem de alguém: entra na conversa e avisa se o celular estiver guardado
  function receive(id, text, quiet) { K.chat.add(id, false, text); if (open && chat === id) { drawTalk(); K.sound.pop(); return; } unread.set(id, (unread.get(id) || 0) + 1); badge(); K.sound.ping(); if (!quiet && !open) game.toast(`${people[id].name.split(' ')[0]}: ${text}`); if (open && root.querySelector('.contacts')) show.ligar(); }
  function send(text) {
    text = text.trim(); const id = chat; if (!text || !id) return; K.chat.add(id, true, text); draft = ''; K.sound.pop(); const said = K.chat.reply(id, text, { status: game.crew.status(id), name: K.player.name, allowance: mesada }); if (said.come) game.crew.invite(id); if (said.go) setTimeout(() => game.crew.dismiss(id), 1500); marks[id] = said.mark || null;
    typing.set(id, (typing.get(id) || 0) + 1); field(); drawTalk(); setTimeout(() => { typing.set(id, typing.get(id) - 1); receive(id, said.text); }, 900 + Math.min(1600, said.text.length * 28));
  }
  function drawTalk() {
    const t = root.querySelector('.talk'); if (!t || !chat) return; const busy = typing.get(chat) > 0, state = game.crew.status(chat), list = K.chat.log(chat), hint = !list.length ? ['Oi!', 'Vem esquiar comigo!', 'Tudo bem?'] : chat === 'leo' || chat === 'bia' ? state === 'casa' ? ['Vem esquiar comigo!', 'Conta uma piada'] : state === 'vindo' ? ['Já está chegando?'] : ['Pode ir para casa'] : ['Estou bem!', 'Posso ir aí?'], m = marks[chat] && K.spot(marks[chat]);
    t.innerHTML = list.map(([me, s]) => `<p class="${me ? 'me' : ''}">${esc(s)}</p>`).join('') + (busy ? '<p class="dots" aria-label="Escrevendo"><i></i><i></i><i></i></p>' : ''); root.querySelector('.hints').innerHTML = (m && !busy ? `<button class="to" data-mark="${m.id}">Marcar no mapa: ${m.name}</button>` : '') + hint.map(h => `<button data-send="${h}">${h}</button>`).join(''); t.scrollTop = t.scrollHeight;
  }
  const field = () => { const f = root.querySelector('#msg'); if (f && f.value !== draft) f.value = draft; const s = root.querySelector('[data-key=enviar]'); if (s) s.disabled = !draft.trim(); }, fresh = () => !draft || /[.!?] $/.test(draft);
  function drawKeys() {
    const up = page === 'abc' && fresh(), key = c => `<button data-key="${c}">${up ? c.toUpperCase() : c}</button>`, k = root.querySelector('.keys'); if (!k) return; const [a, b, c] = KEYS[page];
    k.innerHTML = `<div>${[...a].map(key).join('')}</div><div>${[...b].map(key).join('')}</div><div><button class="w" data-key="acento">${page === 'acento' ? 'abc' : 'áé'}</button>${[...c].map(key).join('')}<button class="w" data-key="apagar" aria-label="Apagar">⌫</button></div><div><button class="w" data-key="num">${page === 'num' ? 'abc' : '123'}</button><button class="space" data-key=" ">espaço</button><button class="w send" data-key="enviar">Enviar</button></div>`; field();
  }
  function press(k) {
    if (k === 'enviar') { send(draft); page = 'abc'; return drawKeys(); } if (k === 'acento' || k === 'num') { page = page === k ? 'abc' : k; return drawKeys(); }
    const was = fresh(), old = page; if (k === 'apagar') draft = draft.slice(0, -1); else if (draft.length < 120) draft += was ? k.toUpperCase() : k; if (page === 'acento' && k !== 'apagar') page = 'abc'; if (page !== old || was !== fresh()) drawKeys(); else field(); K.sound.key();
  }
  function hush() { clearInterval(timer); clearInterval(player); chat = null; try { window.speechSynthesis?.cancel(); } catch {} call = null; }

  // ---------- telas ----------
  function screen(name, html) {
    root.className = name === 'camera' ? 'shooting' : '';
    const now = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    root.innerHTML = `<div class="device" role="dialog" aria-modal="true" aria-label="Celular"><div class="status"><span>${now}</span><b>${K.cash(K.wallet.money)}</b></div><div class="screen ${name}">${html}</div>
      <div class="nav">${name === 'home' ? '' : '<button data-go="home">Início</button>'}<button data-go="fechar">${['map', 'home'].includes(game.context().screen) ? 'Guardar' : 'Voltar a esquiar'}</button></div></div>`;
  }
  // Figura de cada coisa da loja. Esquis e pranchas usam o mesmo desenho que vai na neve
  const prints = {}, picture = l => { const [id, a, b] = l.print, base = l.skis || l.board, k = [id, base, a, b].join(); return prints[k] ??= K.style.print(id, base, a, b).image.toDataURL('image/jpeg', .8); };
  function art(kind, i, who) {
    const l = i.look || {}, o = { ...K.outfits[who], ...l }, path = (d, f, extra = '') => `<path d="${d}" fill="${f}" ${extra}/>`, dot = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
    const slab = (x, w, c, n) => l.print ? `<clipPath id="k${n}${i.id}"><rect x="${x}" y="2" width="${w}" height="44" rx="${w / 2}"/></clipPath><image href="${picture(l)}" x="${x}" y="2" width="${w}" height="44" preserveAspectRatio="none" clip-path="url(#k${n}${i.id})"/>` : `<rect x="${x}" y="2" width="${w}" height="44" rx="${w / 2}" fill="${c}"/>`;
    const helmet = c => path('M16 32a16 17 0 0 1 32 0v5q0 3-3 3H19q-3 0-3-3z', c) + '<rect x="17" y="26" width="30" height="11" rx="5" fill="#15181f"/>', lens = c => `<rect x="19" y="27.5" width="26" height="8" rx="4" fill="${c}"/><path d="M23 29.500h7" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>`;
    if (kind === 'esqui') return slab(21, 9, o.skis, 'a') + slab(34, 9, o.skis, 'b'); if (kind === 'snowboard') return slab(23, 18, l.board || '#2b2350', 'a');
    if (kind === 'roupa') return path('M23 27h18v19h-7V33h-4v13h-7z', o.pants) + path('M25 13h14l8 14-5 3-3-4v5H25v-5l-3 4-5-3z', o.jacket) + path('M25 13h14l4 7H21z', o.yoke) + path('M26 10a6 7 0 0 1 12 0v2H26z', o.helmet);
    if (kind === 'oculos') return path('M5 20h54v8H5z', '#15181f') + '<rect x="11" y="12" width="42" height="24" rx="11" fill="#15181f"/>' + `<rect x="14.5" y="15.5" width="35" height="17" rx="8" fill="${l.lens || '#2b5fa8'}"/><path d="M21 20h11" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`;
    if (kind === 'capacete') {
      const c = l.hatColor, t = l.hatTrim, H = { faixa: path('M27 15.500q2-.700 3-.700v11h-3zM34 14.800q2 0 3 .700v10.300h-3z', c), pompom: dot(32, 11, 6, t) + `<rect x="15" y="22" width="34" height="5" rx="2.5" fill="${t}"/>`, gato: path('M17 23l1-15 10 8zM47 23l-1-15-10 8z', c) + path('M20 18l.500-6 5 4zM44 18l-.500-6-5 4z', t), coelho: '<g transform="translate(0 3)">' + `<ellipse cx="25" cy="7" rx="4.5" ry="11" fill="${c}"/><ellipse cx="39" cy="7" rx="4.5" ry="11" fill="${c}"/><ellipse cx="25" cy="7" rx="2" ry="7" fill="${t}"/><ellipse cx="39" cy="7" rx="2" ry="7" fill="${t}"/></g>`, natal: path('M17 24Q22 4 38 4q12 1 14 14-6-5-10-3 4 4 5 9z', c) + `<rect x="14" y="21" width="36" height="6" rx="3" fill="${t}"/>` + dot(52, 19, 4, t), moicano: [0, 1, 2, 3, 4].map(n => path(`M${19 + n * 5} 18l3-${11 + (n === 2 ? 4 : n % 2 * 2)} 3 11z`, n % 2 ? t : c)).join(''), tubarao: path('M24 17Q30 3 41 3q-4 6 0 14z', c), antenas: '<path d="M27 17L22 6M37 17L42 6" stroke="#15181f" stroke-width="2"/>' + dot(22, 5, 3.6, c) + dot(42, 5, 3.6, c), viking: path('M18 25Q6 22 7 6q4 9 13 11zM46 25Q58 22 57 6q-4 9-13 11z', '#efe3c6') + `<rect x="16" y="22" width="32" height="4" fill="${c}"/>`, unicornio: ['#e53935', '#fdd835', '#43a047', '#1e88e5'].map((q, n) => dot(38 + n * 3.4, 17 + n * 4, 4, q)).join('') + path('M27 16l4-15 4 14z', c), coroa: path('M19 19V6l6 6 7-9 7 9 6-6v13z', c) + dot(25, 16, 1.6, '#e0233a') + dot(32, 16, 1.6, '#1f7fe0') + dot(39, 16, 1.6, '#1fae5c') };
      const front = ['natal', 'pompom', 'coroa', 'viking', 'faixa', 'unicornio'].includes(l.hat); return (front ? '' : H[l.hat] || '') + helmet(o.helmet) + lens('#2b5fa8') + (front ? H[l.hat] : '');
    }
    if (kind === 'costas') {
      const c = l.backColor, t = l.backTrim, wing = d => path(d, c) + `<g transform="translate(64 0) scale(-1 1)">${path(d, c)}</g>`;
      return ({ mochila: () => `<rect x="19" y="9" width="26" height="35" rx="9" fill="${c}"/>` + path('M19 19q0-12 13-12t13 12z', t) + `<rect x="23" y="27" width="18" height="12" rx="4" fill="${t}"/>`, capa: () => path('M23 6h18l11 36q-6-3-10 1-5-4-10 0-5-4-10 0-4-4-10-1z', c) + path('M23 4h18v5H23z', t), asas: () => wing('M31 18Q24 4 5 5q1 8 6 10-3 0-5-1 2 8 9 9-3 1-5 0 3 7 11 6l10 3z') + `<g stroke="${t}" stroke-width="1.5">` + '<path d="M12 15l14 4M16 23l12 0M52 15l-14 4M48 23H36"/></g>', dragao: () => wing('M31 20Q24 5 13 4 5 12 2 26q6-3 9 1 3-4 8 5 4-6 12 2z') + `<path d="M31 21L13 5M31 21l-20 6M33 21L51 5M33 21l20 6" stroke="${t}" stroke-width="1.6"/>`, foguete: () => [22, 42].map(x => path(`M${x - 6} 35l6 12 6-12z`, '#ff9a1f') + path(`M${x - 3} 35l3 7 3-7z`, '#fff1b8') + `<rect x="${x - 7}" y="13" width="14" height="22" rx="4" fill="#b9c3cf"/>` + path(`M${x - 7} 14q0-11 7-13 7 2 7 13z`, t)).join('') + path('M27 18h10v8H27z', '#22262f'), urso: () => dot(23, 9, 5, c) + dot(41, 9, 5, c) + dot(32, 16, 12, c) + dot(32, 20, 5.5, t) + dot(32, 18, 1.8, '#17181c') + dot(27, 14, 1.5, '#17181c') + dot(37, 14, 1.5, '#17181c') + `<ellipse cx="32" cy="37" rx="13" ry="11" fill="${c}"/><ellipse cx="32" cy="38" rx="7" ry="7" fill="${t}"/>` }[l.back] || (() => path('M25 6h14l9 14-5 3-4-4v25H25V19l-4 4-5-3z', '#c5cfdb')))();
    }
    if (kind === 'rastro') { const P = { padrao: ['#ffffff', '#d8e6f5'], gelo: ['#5fd0ff', '#b5ecff'], rosa: ['#ff7ac0', '#ffc2e2'], verde: ['#22ee6a', '#a4ffc2'], roxo: ['#9a4dff', '#d3b0ff'], fogo: ['#ff4a12', '#ffb01f'], arcoiris: ['#e53935', '#fb8c00', '#fdd835', '#43a047', '#1e88e5', '#8e24aa'], galaxia: ['#2f6bff', '#9a3dff', '#ff4fb8'], ouro: ['#ffc61f', '#fff0a8'] }[i.id]; return Array.from({ length: 17 }, (_, n) => dot(6 + n * 3.1, 40 - (n * 7 % 17) * (1 - n / 24) - n * .5, 7.5 - n * .33, P[n % P.length])).join('') + path('M48 36l14-4 1 2-14 5z', '#15181f'); }
    return path('M4 37h30l5-4H10q-6 0-6 4z', '#1b1c20') + path('M12 28h16l5-10 8-2 11 9 6 6-6 4H16q-6 0-4-7z', i.color) + path('M9 26q9-5 18 0l-2 4H9z', '#22242b') + path('M33 17l3-9 6 1 3 9z', '#cfe3f2', 'opacity=".8"') + '<path d="M31 17l-5-4M42 35l3 6M36 42h20q5 0 5-4" stroke="#15181f" stroke-width="2.4" fill="none" stroke-linecap="round"/>' + path('M51 26l6 4-6 .500z', '#fff6c9');
  }
  const show = {
    home() {
      const apps = [['mapa', 'Mapa', '#1467cf'], ['camera', 'Câmera', '#3b4658'], ['galeria', 'Fotos', '#d98a12'], ['ligar', 'Ligar', '#1c8a5a'], ['mensagens', 'Mensagens', '#7a45c9'], ['loja', 'Loja', '#ff5a1f']];
      screen('home', `<div class="apps">${apps.map(([id, n, c]) => `<button data-go="${id}"><svg viewBox="0 0 48 48" style="--a:${c};background:${c}" fill="#fff" aria-hidden="true">${icon[id]}</svg>${n}${id === 'mensagens' && [...unread.values()].some(Boolean) ? '<em>nova</em>' : ''}</button>`).join('')}</div>`);
    },
    // Mapa: toque num lugar, marque e siga as setas
    mapa() {
      const c = game.where(), s = pin && K.spot(pin), to = c.to && K.spot(c.to);
      const row = s => `<button class="row" data-spot="${s.id}">${K.map.badge(s)}<span>${s.name}${s.id === c.to ? '<small>Marcado</small>' : s.id === c.at ? '<small>Você está aqui</small>' : ''}</span></button>`;
      screen('atlas', `${K.map.chart({ here: c.here, to: c.to, open: pin })}<div class="card">${s ? `<div class="spot">${K.map.badge(s)}<div><b>${s.name}</b><span>${s.note}</span></div></div>${s.id === c.at ? '<p>Você já está aqui.</p>' : s.id === c.to ? '<button class="btn light" data-mark="">Desmarcar</button>' : `<button class="btn" data-mark="${s.id}">${c.now ? 'Ir para lá' : 'Marcar e ir esquiando'}</button>`}<button class="btn light" data-spot="">Ver todos os lugares</button>` : `<h2>${to ? 'Indo para: ' + to.name : 'Para onde você quer ir?'}</h2>${to ? '<button class="btn light" data-mark="">Desmarcar</button>' : ''}${K.spots.map(row).join('')}`}</div>`);
    },
    camera() {
      if (!game.canShoot()) return screen('empty', '<h2>Câmera</h2><p>A câmera funciona na pista. Comece uma descida e abra o celular lá em cima.</p>');
      screen('camera', `<div class="finder"></div><div class="angles">${[['Frente', 12], ['Lado', 78], ['Atrás', 180]].map(([n, a]) => `<button data-angle="${a}">${n}</button>`).join('')}</div><div class="shoot">${game.context().screen === 'end' ? '' : '<button data-go="filmar"><i class="dot"></i>Filmar</button>'}<button class="shutter" data-go="foto" aria-label="Tirar foto"></button><button data-go="galeria">Fotos</button></div>`);
      aim(12);
    },
    galeria() {
      if (!photos.length && !videos.length) return screen('empty', '<h2>Fotos</h2><p>Nenhuma foto ainda. Abra a câmera no meio de uma manobra: o jogo para e você escolhe o ângulo.</p><button class="btn" data-go="camera">Abrir a câmera</button>');
      screen('grid', `<h2>Fotos e vídeos</h2><div class="thumbs">${videos.map((v, i) => `<button data-video="${i}" aria-label="Vídeo ${i + 1}"><img src="${v.frames.find(Boolean) || ''}" alt=""><span>▶ ${Math.round(v.frames.length / v.fps)} s</span></button>`).reverse().join('')}${photos.map((p, i) => `<button data-photo="${i}" aria-label="Foto ${i + 1}"><img src="${p}" alt=""></button>`).reverse().join('')}</div>`);
    },
    ligar() {
      const now = id => ({ aqui: 'Está com você', vindo: 'Está chegando' })[game.crew.status(id)];
      screen('list contacts', `<h2>Contatos</h2>${['leo', 'bia', 'mae', 'pai'].map(id => [id, people[id]]).map(([id, p]) => { const last = K.chat.log(id).at(-1); return `<div class="contact">${face(p)}<div><b>${p.name}</b><span>${now(id) || (last ? esc((last[0] ? 'Você: ' : '') + last[1]) : 'Em casa')}</span></div>${unread.get(id) ? `<em>${unread.get(id)}</em>` : ''}<div class="do"><button class="btn green" data-call="${id}">Ligar</button><button class="btn light" data-chat="${id}">Mensagem</button></div></div>`; }).join('')}`);
    },
    mensagens() { show.ligar(); },
    conversa() {
      const p = people[chat]; unread.delete(chat); badge(); draft = ''; page = 'abc';
      screen('chat', `<div class="side"><div class="who">${face(p)}<h2>${p.name}</h2><button class="btn green" data-call="${chat}">Ligar</button></div><div class="talk" aria-live="polite"></div><div class="hints"></div></div><div class="write"><input id="msg" maxlength="120" placeholder="Escreva uma mensagem" aria-label="Mensagem para ${p.name}" autocomplete="off" enterkeyhint="send"><div class="keys"></div></div>`); drawKeys(); drawTalk();
      const f = root.querySelector('#msg'); f.oninput = () => { draft = f.value; field(); }; f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(draft); } };
      // Tocar no campo abre o teclado do próprio aparelho (serve para ditar por voz); o aparelho sobe para não ficar escondido
      f.onfocus = () => { if (matchMedia('(pointer:coarse)').matches) root.classList.add('native'); setTimeout(drawTalk, 60); }; f.onblur = () => { root.classList.remove('native'); setTimeout(() => { if (f.isConnected) { drawKeys(); drawTalk(); } }, 250); };
    },
    loja(keep) {
      const names = { esqui: 'Esquis', snowboard: 'Snows', roupa: 'Roupas', capacete: 'Capacetes', oculos: 'Óculos', costas: 'Costas', rastro: 'Rastro', moto: 'Moto' }, money = K.wallet.money, on = K.wallet.current(tab).id, old = root.querySelector('.goods'), y = keep && old ? old.scrollTop : 0, x = root.querySelector('.tabs')?.scrollLeft || 0;
      screen('shop', `<div class="tabs many" role="group" aria-label="Seção da loja">${Object.entries(names).map(([id, n]) => `<button data-tab="${id}" aria-pressed="${id === tab}">${n}</button>`).join('')}</div><div class="goods">${K.items[tab].map(i => {
        const has = K.wallet.owned(tab, i.id), worn = i.id === on;
        return `<div class="good${worn ? ' worn' : ''}"><svg viewBox="0 0 64 48" aria-hidden="true">${art(tab, i, game.context().who)}</svg><b>${i.name}</b><span>${i.note}</span><button class="btn${has ? ' light' : ''}" data-buy="${i.id}" aria-label="${i.name}: ${worn ? 'em uso' : has ? 'usar' : K.cash(i.price)}" ${worn || (!has && money < i.price) ? 'disabled' : ''}>${worn ? 'Em uso' : has ? 'Usar' : K.cash(i.price)}</button></div>`;
      }).join('')}</div>`);
      root.querySelector('.goods').scrollTop = y; const T = root.querySelector('.tabs'), b = T.querySelector('[aria-pressed=true]'); T.scrollLeft = x; if (b.offsetLeft - T.offsetLeft < x || b.offsetLeft - T.offsetLeft + b.offsetWidth > x + T.clientWidth) T.scrollLeft = b.offsetLeft - T.offsetLeft - 40;
    },
  };
  function aim(angle) {
    shot = angle; const r = root.querySelector('.finder').getBoundingClientRect(); game.aim({ angle, zoom: 1, rect: { left: r.left, top: r.top, width: r.width, height: r.height } });
    for (const b of root.querySelectorAll('[data-angle]')) b.setAttribute('aria-pressed', +b.dataset.angle === angle);
  }
  function takePhoto() {
    const f = root.querySelector('.finder'), r = f.getBoundingClientRect(); K.sound.shutter(); photos.push(game.snap({ left: r.left, top: r.top, width: r.width, height: r.height }));
    while (photos.length > 12) photos.shift(); while (!K.store.set('fotos', photos) && photos.length > 1) photos.shift(); // memória cheia: sai a mais antiga
    f.classList.remove('flash'); void f.offsetWidth; f.classList.add('flash');
  }
  function big(html, extra = '') { screen('view', `${html}<div class="tools">${extra}<button class="btn light" data-go="galeria">Todas</button></div>`); }
  function play(v) {
    big('<img alt="Vídeo da descida">'); const img = root.querySelector('.view img'); let i = 0; clearInterval(player);
    const list = v.frames.filter(Boolean); player = setInterval(() => { if (!img.isConnected) return clearInterval(player); img.src = list[i++ % list.length]; }, 1000 / v.fps);
  }
  function dial(id) {
    const p = people[id]; hush(); call = { id, said: [], used: new Set(), state: 'chamando' };
    const head = `<div class="who"><i style="background:${p.color}">${p.name[0]}</i><h2>${p.name}</h2></div>`;
    const draw = () => {
      const left = p.asks.map((a, i) => [a, i]).filter(([a, i]) => !call.used.has(i) && (!a[2] || a[2]())).slice(0, 3);
      screen('call', `${head}${call.state === 'chamando' ? '<p class="wait">Chamando…</p>' : `<div class="talk" aria-live="polite">${call.said.map(([me, t]) => `<p class="${me ? 'me' : ''}">${esc(t)}</p>`).join('')}</div><div class="asks">${left.map(([a, i]) => `<button data-say="${i}">${a[0]}</button>`).join('')}</div>`}<button class="hang" data-go="desligar">Desligar</button>`);
      const t = root.querySelector('.talk'); if (t) t.scrollTop = t.scrollHeight;
    };
    call.say = i => { const c = call, a = p.asks[i]; c.used.add(i); c.said.push([1, a[0]]); const reply = a[1](game.context()); c.said.push([0, reply]); draw(); speak(reply, p.pitch); };
    draw(); K.sound.ring(); let rings = 0;
    timer = setInterval(() => { if (++rings < 2) return K.sound.ring(); clearInterval(timer); if (!call) return; call.state = 'falando'; const hi = p.hello(game.context()); call.said.push([0, hi]); draw(); speak(hi, p.pitch); }, 1000);
  }

  root.addEventListener('keydown', e => { const p = e.target.closest?.('.pin'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pin = p.dataset.spot; show.mapa(); } });
  root.addEventListener('click', e => {
    const b = e.target.closest('button, .pin'); if (!b) { if (e.target === root && !root.classList.contains('shooting')) game.close(); return; }
    const d = b.dataset;
    if (d.spot !== undefined) { pin = d.spot || null; show.mapa(); return; }
    if (d.mark !== undefined) { pin = null; K.sound.gate(); if (game.mark(d.mark || null) !== 'fechou' && open) show.mapa(); return; }
    if (d.go) {
      if (d.go === 'foto') return takePhoto(); if (d.go === 'filmar') return game.record(); if (d.go === 'fechar') return game.close();
      hush(); game.aim(null); shot = null; show[d.go === 'desligar' ? 'ligar' : d.go]();
    } else if (d.angle) aim(+d.angle);
    else if (d.chat) { hush(); chat = d.chat; show.conversa(); } else if (d.send) send(d.send); else if (d.key) press(d.key);
    else if (d.call) dial(d.call); else if (d.say) call.say(+d.say);
    else if (d.tab) { tab = d.tab; show.loja(); }
    else if (d.buy) { const r = K.wallet.take(tab, d.buy); if (r === 'falta') return; K.sound[r === 'comprou' ? 'cash' : 'gate'](); game.changed(); show.loja(true); }
    else if (d.photo) big(`<img src="${photos[+d.photo]}" alt="Foto da descida">`, `<button class="btn light" data-del="${d.photo}">Apagar</button>`);
    else if (d.del) { photos.splice(+d.del, 1); K.store.set('fotos', photos); show.galeria(); }
    else if (d.video) play(videos[+d.video]);
  });
  addEventListener('resize', () => { if (open && shot !== null) aim(shot); });

  K.phone = {
    init(g) { game = g; badge(); }, receive, get isOpen() { return open; }, news(what) { if (what === 'tombo') fell = true; },
    open(app) { open = true; pin = null; tab = game.context().gear; root.hidden = false; show[app](); root.querySelector('button').focus({ preventScroll: true }); },
    hide() { open = false; hush(); shot = null; root.hidden = true; root.innerHTML = ''; },
    addVideo(frames, fps) { videos.push({ frames, fps }); while (videos.length > 3) videos.shift().frames.forEach(u => u && URL.revokeObjectURL(u)); },
  };
})();
