// Mapa ilustrado da montanha: cores, teleféricos e a miniatura que sobe.
(() => {
  const svg = document.getElementById('mountain'), rnd = SKI.random(7);
  const poly = (pts, fill, extra = '') => `<path d="M${pts.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}Z" fill="${fill}" ${extra}/>`;

  // Crista: a face da esquerda pega sol, a da direita fica na sombra
  function peak(x, y, w, base, light, shade, seed) {
    const r = SKI.random(seed), left = [], right = [], mid = [], n = 9;
    for (let i = 1; i <= n; i++) {
      const t = i / n, yy = y + (base - y) * t, j = () => (r() - .5) * w * .07;
      left.push([x - w * Math.pow(t, .92) + j(), yy + j()]); right.push([x + w * Math.pow(t, .92) + j(), yy + j()]);
      mid.push([x + (i % 2 ? .13 : -.05) * w * t + j(), yy]);
    }
    let s = poly([[x, y], ...left, ...[...mid].reverse()], light) + poly([[x, y], ...right, ...[...mid].reverse()], shade);
    for (let i = 0; i < 6; i++) { // pregas da encosta
      const t = .2 + r() * .7, side = i % 2 ? 1 : -1, px = x + side * w * t * (.3 + r() * .5), py = y + (base - y) * t;
      s += poly([[px, py - 34 - r() * 40], [px + side * (24 + r() * 30), py + 50 + r() * 60], [px + side * 4, py + 26]], side < 0 ? shade : '#8fb1dc', 'opacity=".45"');
    }
    return s;
  }
  const tree = (x, y, s) => `<path d="M${x} ${y - 26 * s}l${9 * s} ${26 * s}h${-18 * s}z" fill="#1f5a49"/><path d="M${x} ${y - 26 * s}l${4 * s} ${11 * s}h${-8 * s}z" fill="#fff"/>`;
  const chalet = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-20 0v-20h40v20z" fill="${c}"/><path d="M-27-17L0-40 27-17z" fill="#fff"/><path d="M-27-17L0-40 27-17l-4 3L0-33-23-14z" fill="#b9cfea"/><path d="M-13-12h8v8h-8zM5-12h8v8H5z" fill="#ffd76a"/></g>`;

  // O traçado no mapa é o da pista de verdade, visto de cima e reduzido
  const runs = Object.fromEntries(SKI.places.map(p => {
    const c = SKI.makeCourse(p), [x1, y1, x2, y2] = p.map.lift, end = c.center(c.length), M = 160, pts = [];
    for (let i = 0; i <= M; i++) { const t = i / M; pts.push([t, c.center(t * c.length) - end * t]); }
    const wide = Math.max(...pts.map(q => Math.abs(q[1]))), lo = Math.min(...pts.map(q => q[1])), k = 36 / wide;
    return [p.id, 'M' + pts.map(([t, x]) => `${(x2 + 12 + (x1 + 84 - x2 - 12) * Math.pow(t, .8) + (x - lo * .5) * k).toFixed(1)} ${(y2 - 8 + (y1 + 2 - y2 + 8) * t).toFixed(1)}`).join('L')];
  }));

  function trees() {
    const lines = SKI.places.flatMap(p => {
      const e = document.createElementNS('http://www.w3.org/2000/svg', 'path'); e.setAttribute('d', runs[p.id]);
      const n = e.getTotalLength(), pts = Array.from({ length: 30 }, (_, i) => e.getPointAtLength(n * i / 29)), [a, b, c, d] = p.map.lift;
      return [...pts, ...Array.from({ length: 24 }, (_, i) => ({ x: a + (c - a) * i / 23, y: b + (d - b) * i / 23 }))];
    });
    const out = [];
    for (let i = 0; i < 1500; i++) {
      const x = -700 + rnd() * 2400, y = 520 + Math.pow(rnd(), .6) * 250;
      if (Math.abs(x - 510) > (y - 100) * 1.4 + 900) continue;
      if (lines.some(p => Math.hypot(p.x - x, (p.y - y + 8) * .9) < 34)) continue;
      if (rnd() < .45) out.push([x, y, .75 + rnd() * .45]);
    }
    return out.sort((a, b) => a[1] - b[1]).map(t => tree(...t)).join('');
  }

  function drawPlace(p) {
    const c = SKI.colors[p.color], [x1, y1, x2, y2] = p.map.lift, len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(3, Math.round(len / 75));
    let mid = '';
    for (let i = 1; i < n; i++) { const t = i / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; mid += `<path d="M${x} ${y}v24M${x - 9} ${y}h18" stroke="#44546c" stroke-width="4"/>`; }
    for (let i = 0; i < n; i++) { const t = (i + .5) / n, x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t; mid += `<path class="rest" d="M${x + 5} ${y}v11M${x - 2} ${y + 13}h14" stroke="#44546c" stroke-width="4"/>`; }
    const station = (x, y, s) => `<path d="M${x - 19 * s} ${y + 17 * s}v${-24 * s}h${38 * s}v${24 * s}z" fill="${c.hex}"/><path d="M${x - 24 * s} ${y - 6 * s}l${24 * s} ${-14 * s} ${24 * s} ${14 * s}z" fill="#fff" stroke="#9db6d6" stroke-width="1.5"/>`;
    const cy = y1 - 74;
    return `<g class="place" data-id="${p.id}" role="button" tabindex="0" aria-label="${p.lift}, pista ${c.name.toLowerCase()}">
      <path d="${runs[p.id]}" fill="none" stroke="#fff" stroke-width="27" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="${runs[p.id]}" fill="none" stroke="${c.hex}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="cable" d="M${x1} ${y1}L${x2} ${y2}" stroke="#25324a" stroke-width="3"/>${mid}${station(x2, y2, .8)}${station(x1, y1, 1.15)}
      <path class="hit" d="M${x1} ${y1}L${x2} ${y2}"/>
      <g class="cta" transform="translate(${x1} ${cy})"><rect class="ring" x="-58" y="-24" width="116" height="48" rx="24" fill="none" stroke="#ff5a1f"/><rect x="-58" y="-24" width="116" height="48" rx="24" fill="#ff5a1f" stroke="#fff" stroke-width="4"/><text y="9" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="29" fill="#1c0a02">Subir</text></g>
    </g>`;
  }

  // Miniatura do jogador: tamanho, roupa e equipamento mudam com a escolha
  function mini(who, gear, seated) {
    const kid = who === 'crianca', s = kid ? .7 : 1, L = SKI.wallet.look(who, gear), j = L.jacket, pn = L.pants, head = kid ? 9.5 : 7.5;
    const feet = seated ? [[13, -2], [13, -2]] : [[-4, 0], [5, 0]], hip = seated ? [0, -18] : [0, -24];
    const legs = feet.map(([x, y], i) => `<path d="M${hip[0] + (i ? 2 : -2)} ${hip[1]}${seated ? `L12 -19` : ''}L${x} ${y}" stroke="${pn}" stroke-width="6.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
    const y = seated ? -2 : 1, x = seated ? 13 : 0;
    const kit = gear === 'snowboard' ? `<path d="M${x - 17} ${y + 1}q17 5 34 0" stroke="${L.board || '#7b3fd1'}" stroke-width="5.5" fill="none" stroke-linecap="round"/>`
      : `<path d="M${x - 17} ${y + 3}h31l5-4M${x - 14} ${y - 1}h31l5-4" stroke="${L.skis}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
    const hy = hip[1] - 24 - head;
    return `<g transform="scale(${s * 1.25})">${kit}${legs}<path d="M0 ${hip[1]}v-17" stroke="${j}" stroke-width="14" stroke-linecap="round"/><path d="M1 ${hip[1] - 16}l9 9 7-3" stroke="${j}" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cy="${hy}" r="${head}" fill="#c98d66"/><path d="M${-head - .5} ${hy - 1}a${head + .5} ${head + .5} 0 0 1 ${head * 2 + 1} 0z" fill="${L.helmet}" stroke="#20242e" stroke-width=".8"/><path d="M1 ${hy + 1}h${head - 1}" stroke="#23407c" stroke-width="4"/></g>`;
  }

  const woods = trees(), hill = peak(520, 100, 560, 800, '#f6faff', '#bdd3ee', 3);
  svg.innerHTML = `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4d9fe0"/><stop offset="1" stop-color="#d6ecfa"/></linearGradient></defs>
    <rect x="-1600" y="-900" width="4200" height="1700" fill="url(#sk)"/>
    ${peak(60, 330, 420, 800, '#cfe1f4', '#a5c3e6', 4)}${peak(-420, 380, 480, 800, '#cfe1f4', '#a5c3e6', 9)}${peak(1010, 300, 460, 800, '#cfe1f4', '#a5c3e6', 6)}${peak(1500, 380, 480, 800, '#cfe1f4', '#a5c3e6', 12)}
    ${hill}
    <path d="M-1600 745Q-600 690 100 735T900 735T2600 720V2200H-1600z" fill="#eaf2fc"/>
    ${woods}
    <path d="M-1600 790Q-500 760 200 785T1000 782T2600 770V2200H-1600z" fill="#fff"/>
    ${chalet(150, 822, 1.1, '#a4552f')}${chalet(40, 812, 1.3, '#7d3f28')}${chalet(880, 818, 1.2, '#8d4a2c')}${chalet(985, 810, 1, '#a4552f')}${chalet(-90, 818, 1, '#a4552f')}${chalet(1120, 820, 1.35, '#7d3f28')}
    ${SKI.places.map(drawPlace).join('')}<g id="rider"></g>`;
  const rider = svg.querySelector('#rider'), node = p => svg.querySelector(`[data-id="${p.id}"]`);
  let raf = 0;

  // Na base, ao lado do teleférico escolhido
  function stand(place, who, gear) {
    cancelAnimationFrame(raf); svg.style.transform = '';
    const [x, y] = place ? place.map.lift : [330, 0, 0, 0];
    rider.innerHTML = mini(who, gear, false); rider.setAttribute('transform', `translate(${place ? x + 46 : 620} ${(place ? y : 780) + 42})`);
  }
  function show(color) {
    svg.classList.toggle('picked', !!color);
    for (const p of SKI.places) node(p).classList.toggle('on', p.color === color);
  }
  // Sobe pelo cabo e chama done no alto. Devolve uma função que pula para o fim.
  function ride(place, who, gear, done) {
    const [x1, y1, x2, y2] = place.map.lift, ms = 2600 + Math.hypot(x2 - x1, y2 - y1) * 5, t0 = performance.now(); let over = false;
    rider.innerHTML = `<path d="M0 0v46M-16 62h30M-16 62v-22" stroke="#25324a" stroke-width="4.5" fill="none" stroke-linecap="round"/><circle r="5" fill="#25324a"/><g transform="translate(0 ${who === 'crianca' ? 74 : 82})">${mini(who, gear, true)}</g>`;
    const end = () => { if (!over) { over = true; cancelAnimationFrame(raf); done(); } };
    const frame = now => {
      const t = Math.min(1, (now - t0) / ms), e = t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2;
      rider.setAttribute('transform', `translate(${x1 + (x2 - x1) * e} ${y1 + (y2 - y1) * e}) rotate(${Math.sin(now / 420) * 3})`);
      if (t < 1) raf = requestAnimationFrame(frame); else end();
    };
    frame(t0); return end;
  }
  function onLift(fn) {
    for (const p of SKI.places) {
      node(p).addEventListener('click', () => fn(p));
      node(p).addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(p); } });
    }
  }
  // ---------- mapa do celular ----------
  const glyph = {
    casa: 'M-11 0L0-10 11 0v10H4V3h-8v7h-7z', raio: 'M3-12L-8 2h7l-3 11L9-3H1z', coracao: 'M0 11C-16 0-10-11-4-9c3 1 4 4 4 4s1-3 4-4c6-2 12 9-4 20z', loja: 'M-11-9h22l2 7H-13zM-10 0h20v10H2V3h-6v7h-6z', xicara: 'M-10-6H6v3h5v8H5v4H-10zM6 0v2h2V0z', barraca: 'M0-11L13 10H4L0 2l-4 8h-9z', rampa: 'M-12 9C-2 9 6 4 9-8h4V9z', pista: 'M-5-11h4V11h-4zM1-9l10 5L1 1z',
    flor: 'M0-3a4 4 0 1 1 4-4 4 4 0 1 1 1 7 4 4 0 1 1-5 5 4 4 0 1 1-5-5 4 4 0 1 1 1-7 4 4 0 0 1 4 4z',
  };
  const plain = SKI.places.map(p => `<path data-run="${p.id}" d="${runs[p.id]}" fill="none" stroke="#fff" stroke-width="20" stroke-linecap="round"/><path d="${runs[p.id]}" fill="none" stroke="${SKI.colors[p.color].hex}" stroke-width="8" stroke-linecap="round"/>`).join('');
  // here = [x, y] do jogador; to = lugar marcado; open = alfinete aberto na ficha
  function chart({ here, to, open }) {
    const goal = to && SKI.spot(to), pin = s => { const [x, y] = s.map, on = s.id === open, k = s.piste ? .72 : 1, big = on || s.id === to ? 1.22 : 1; return `<g class="pin" data-spot="${s.id}" role="button" tabindex="0" aria-label="${s.name}" transform="translate(${x} ${y})"><circle cy="-26" r="42" fill="transparent"/><g transform="scale(${k * big})"><path d="M0 0C-5-14-26-22-26-44a26 26 0 0 1 52 0C26-22 5-14 0 0z" fill="${s.color}" stroke="${s.id === to ? '#ff5a1f' : '#fff'}" stroke-width="${s.id === to ? 8 : 5}"/><path transform="translate(0 -44) scale(1.35)" d="${glyph[s.icon]}" fill="#fff" fill-rule="evenodd"/></g></g>`; };
    const way = here && goal ? (([x, y], [a, b]) => `<path d="M${x} ${y}Q${(x + a) / 2 + (b - y) * .18} ${(y + b) / 2 - (a - x) * .18 + 24} ${a} ${b}" fill="none" stroke="#fff" stroke-width="15" stroke-linecap="round"/><path d="M${x} ${y}Q${(x + a) / 2 + (b - y) * .18} ${(y + b) / 2 - (a - x) * .18 + 24} ${a} ${b}" fill="none" stroke="#ff5a1f" stroke-width="8" stroke-linecap="round" stroke-dasharray="4 17"/>`)(here, goal.map) : '';
    return `<svg class="chart" viewBox="180 96 660 690" role="group" aria-label="Mapa da montanha"><rect width="1000" height="800" fill="#7db9ea"/>${hill}<path d="M0 745Q300 700 520 735T1000 725V900H0z" fill="#eaf2fc"/>${woods}${plain}${way}${[...SKI.spots].sort((a, b) => (a.id === open) - (b.id === open) || a.map[1] - b.map[1]).map(pin).join('')}${here ? `<g transform="translate(${here[0]} ${here[1]})"><circle class="you" r="16" fill="#1467cf" fill-opacity=".35"/><circle r="13" fill="#1467cf" stroke="#fff" stroke-width="6"/></g>` : ''}</svg>`;
  }
  const along = (id, t) => { const e = svg.querySelector(`[data-id="${id}"] path`), p = e.getPointAtLength(e.getTotalLength() * SKI.clamp(t, 0, 1)); return [p.x, p.y]; };
  const badge = s => `<svg viewBox="-20 -20 40 40" aria-hidden="true"><circle r="20" fill="${s.color}"/><path d="${glyph[s.icon]}" fill="#fff" fill-rule="evenodd"/></svg>`;
  SKI.map = { chart, along, badge, show, stand, ride, onLift, mini };
})();
