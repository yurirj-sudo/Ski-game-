// Liga tudo: escolhas, subida no teleférico, descida, câmera e resultado.
(() => {
  const $ = id => document.getElementById(id), K = SKI, body = document.body;
  const store = K.store, wallet = K.wallet;
  const WORTH = { verde: 1, azul: 1.5, vermelha: 2, preta: 3 }, PRIZE = { ouro: 100, prata: 60, bronze: 30 }, ALL_GATES = 50; // pista mais difícil paga mais
  const pick = {}, prefs = K.prefs;
  const readPick = () => { Object.assign(pick, store.get('escolhas', {})); if (!K.characters[pick.who]) pick.who = 'crianca'; if (!K.gear[pick.gear]) pick.gear = 'esqui'; if (!['cheia', 'privada'].includes(pick.crowd)) pick.crowd = 'cheia'; };
  readPick();
  // Descida nova, já com a velocidade e a curva das configurações
  const fresh = () => { const r = K.newRun(course, pick.who, pick.gear, wallet.bonus(pick.gear)); r.body.topSpeed *= prefs.num('esquiar'); r.body.turn *= prefs.num('curva'); return r; };
  let color = null, place = null, state = 'map';
  const degrees = g => Math.round(Math.atan(g) * 180 / Math.PI) + '°';
  const steepest = Object.fromEntries(K.places.map(p => [p.id, degrees(K.makeCourse(p).steepest)]));
  const fmt = t => t.toFixed(1).replace('.', ',');
  const recordKey = p => `${p.id}v${p.version}-${pick.who}-${pick.gear}${pick.crowd === 'privada' ? '-privada' : ''}${prefs.get('esquiar') === 'normal' ? '' : '-' + prefs.get('esquiar')}`; // cada velocidade tem o seu recorde

  // ---------- mapa ----------
  $('colors').innerHTML = Object.entries(K.colors).map(([id, c]) => `<button data-v="${id}" style="--c:${c.hex}"><i></i><span><b>${c.name}</b><span>${c.level}</span></span></button>`).join('');
  const options = (el, list) => $(el).innerHTML = Object.entries(list).map(([id, o]) => `<button data-v="${id}"><svg viewBox="-24 -84 48 90" aria-hidden="true">${el === 'who' ? K.map.mini(id, 'esqui') : K.map.mini('adulto', id)}</svg>${o.name}</button>`).join('');
  const drawOptions = () => { options('who', K.characters); options('gear', K.gear); };
  drawOptions();
  const small = (who, gear, x, k) => `<g transform="translate(${x} 0) scale(${k})">${K.map.mini(who, gear)}</g>`;
  $('crowd').innerHTML = [['cheia', 'Cheia de gente', '-46 -84 92 90', small('adulto', 'snowboard', -28, .8) + small('crianca', 'esqui', 28, .85) + small('adulto', 'esqui', 0, 1)], ['privada', 'Privada', '-24 -84 48 90', K.map.mini('adulto', 'esqui')]].map(([v, name, box, art]) => `<button data-v="${v}"><svg viewBox="${box}" aria-hidden="true">${art}</svg>${name}</button>`).join('');

  function refresh() {
    for (const [el, v] of [['colors', color], ['who', pick.who], ['gear', pick.gear], ['crowd', pick.crowd]])
      for (const b of $(el).children) b.setAttribute('aria-pressed', b.dataset.v === v);
    place = K.places.find(p => p.color === color) || null;
    K.map.show(color); K.map.stand(place, pick.who, pick.gear);
    const c = K.characters[pick.who], g = K.gear[pick.gear], best = place && store.get('recorde', {})[recordKey(place)];
    $('lc').textContent = K.player.name ? `${K.player.name}, escolha a cor da pista` : 'Escolha a cor da pista';
    $('about').textContent = place
      ? `${place.note} Inclinação de até ${steepest[place.id]}. Toque em Subir no mapa para pegar o ${place.lift.toLowerCase()}.${pick.crowd === 'cheia' ? ' Desvie de quem desce.' : ''}${best ? ` Seu recorde: ${fmt(best)} s.` : ''}`
      : `${c.name} ${c.note}. ${g.name} ${g.note}.`;
    store.set('escolhas', pick);
  }
  const chooser = (el, fn) => $(el).addEventListener('click', e => { const b = e.target.closest('button'); if (b && state === 'map') { fn(b.dataset.v); refresh(); } });
  chooser('colors', v => color = v); chooser('who', v => pick.who = v); chooser('gear', v => pick.gear = v); chooser('crowd', v => pick.crowd = v);
  K.map.onLift(p => {
    if (state !== 'map') return;
    if (p.color !== color) { color = p.color; refresh(); return; }
    place = p; goUp();
  });

  function setState(s) {
    state = s; body.dataset.screen = s;
    $('hud').hidden = !['count', 'run', 'pause', 'end', 'moto'].includes(s) || !!home;
    $('home').hidden = s !== 'home' && s !== 'moto'; $('dbody').onclick = null; $('rooms').hidden = true; $('goTo').setAttribute('aria-expanded', false); stick.x = stick.y = 0; knob();
    $('phoneBtn').hidden = !['map', 'count', 'run', 'home', 'moto'].includes(s); if (s !== 'run' && s !== 'phone') film(false);
    $('pause').hidden = !['count', 'run', 'home', 'moto'].includes(s); $('mapBtn').hidden = !['count', 'run', 'moto'].includes(s); $('setup').hidden = s !== 'map';
    $('skip').hidden = s !== 'lift';
  }
  // Léo e Bia: chegam depois do convite e acompanham em qualquer lugar
  const crew = K.makeCrew({
    say(id, text, pitch) { if (state === 'phone' || state === 'pause') return; toast(`${K.friends[id].short}: ${text}`); if (prefs.num('voz') && !(clock - spoke.t < 3 && clock >= spoke.t)) K.speak(text, pitch); },
    arrived(id, mode) { K.phone.receive(id, mode === 'casa' ? 'Cheguei! Tô aqui fora, na varanda' : 'Cheguei! Tô do seu lado', true); if (home) home.refresh(); },
  });
  const joinSnow = () => crew.enter({ world, course, run, mode: 'neve' }), LIVE = ['run', 'home', 'moto', 'count', 'end', 'phone'], DECK = [[-2.5, .9], [2.5, .9]];
  const joinHome = () => crew.enter({ world, course, run, mode: 'casa', deck: DECK, up: home.house.up, at: () => home?.pos || { x: 0, z: -9, l: 0 } });
  let skip = null, home = null, house = null;
  const stick = { x: 0, y: 0 }, knob = () => { $('stick').firstElementChild.style.transform = `translate(${stick.x * 44}px,${-stick.y * 44}px)`; };
  function goUp() {
    K.sound.start(); setState('lift');
    skip = K.map.ride(place, pick.who, pick.gear, () => {
      $('fade').classList.add('on');
      setTimeout(() => { if (state === 'lift') { home = house = null; load(); startRun(); } $('fade').classList.remove('on'); }, 420);
    });
  }
  $('skip').onclick = () => skip?.();

  // ---------- 3D ----------
  let renderer = null, course, world, rider, run, camera, quality = 1;
  function setupView() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    camera = new THREE.PerspectiveCamera(60, 1, .2, 2600); resize();
  }
  function resize() {
    if (!renderer) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * quality);
    renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);

  let loaded = '';
  function load() {
    try { setupView(); } catch { return; }
    if (loaded !== place.id + pick.crowd) { world?.dispose(); course = K.makeCourse(place, place.trail ? null : pick.crowd === 'cheia'); world = null; }
    // Mundo novo a cada descida: bandeiras e marcas na neve voltam ao começo
    world?.dispose(); facade = ride = parked = base = null; crossed = true; world = K.makeWorld(course, renderer); loaded = place.id + pick.crowd; if (place.trail) { trailEnd(); signs(); }
    rider = K.makeRider(pick.who, pick.gear, world.env); world.scene.add(rider.root); drawMinimap();
  }

  // Batida acima desta velocidade (m/s) sempre chama o resgate e leva para casa. Tropeço em manobra ou esbarrão precisa ser ainda mais forte
  const UGLY = 22;
  let story = null, storyAt = 0;
  const input = { steer: 0, brake: false, jump: false, trick: false, push: false }, keys = new Set(), touches = new Map();
  let clock = 0, wait = 0, acc = 0, shake = 0, endAt = 0, lean = 0, lastHeading = 0, slow = 0, frames = 0, pitch = 0, yaw = 0;
  const waist = new THREE.Vector3(), cam = new THREE.Vector3(), goal = new THREE.Vector3();

  // Conversa cara a cara: cumprimenta e depois puxa assunto
  const met = {}, chatHere = id => { const f = K.friends[id], n = met[id] = (met[id] || 0) + 1; if (n === 1 || !K.chat.people[id]) return toast(f.hi?.(K.player.name) || f.name); const t = K.chat.reply(id, ['tudo bem?', 'conta uma piada', 'natal', 'manobra', 'pista', 'fome'][(n - 2) % 6], { status: 'aqui', name: K.player.name }).text; toast(`${id === 'leo' || id === 'bia' ? f.short : f.name}: ${t}`); if (prefs.num('voz')) K.speak(t, { leo: 1.1, bia: 1.4, mae: 1.25, pai: .75 }[id]); };
  const no3D = () => { setState('end'); $('hud').hidden = true; dialog('Sem 3D por aqui', '<p>Este navegador está com o WebGL desligado, e o jogo precisa dele. Abra no Chrome, Safari ou Edge atualizado.</p>', 'Tentar de novo', () => location.reload()); };
  function startRun() {
    if (!renderer) return no3D();
    story?.end(); story = null; storyAt = 0; $('story').hidden = true;
    run = fresh(); earned = 0; $('pushBtn').hidden = true; wait = 3.4; camera.near = .2; acc = shake = lean = lastHeading = 0; kit.length = 0; input.steer = 0; keys.clear(); touches.clear(); input.jump = input.trick = false;
    $('hud').style.setProperty('--c', K.colors[place.color].hex); $('dialog').hidden = true; $('toast').className = ''; $('big').textContent = '';
    touchy();
    $('hint').textContent = body.classList.contains('is-touch') ? 'Segure o lado esquerdo ou direito da tela para virar' : '← → viram, espaço pula, X faz manobra, ↓ freia, ↑ empurra';
    $('hint').style.opacity = 1; $('hint').hidden = false;
    if (target) join(K.spot(target)); joinSnow(); setState('count'); placeCamera(1, true); hud();
  }
  function touchy() { if (matchMedia('(pointer:coarse)').matches) body.classList.add('is-touch'); }
  // Câmera atrás do jogador. Ela inclina menos que a neve: assim a ladeira aparece caindo à frente,
  // com o horizonte no alto da tela e o jogador mais embaixo nos paredões.
  function placeCamera(dt, snap) {
    if (house) house.visible = run.d < 170; seeFacade(run.d);
    const back = (4.4 + run.speed * .03) * prefs.num('camera'), bend = course.bend(run.d + 6), angle = bend * .8 + (run.travel - bend) * .4, d = run.d - back * Math.cos(angle), y = world.ground(run.x, run.d) + run.air;
    const x = run.x - Math.sin(angle) * back, ease = r => snap ? 1 : 1 - Math.exp(-dt * r);
    const steep = K.clamp((course.grade(run.d + 5) + course.grade(run.d + 14)) / 2, 0, 1);
    goal.set(x, Math.max(world.ground(x, d) + 1.75, y + 1.3 + 1.4 * prefs.num('camera')) + run.air * .15, -d);
    if (snap) cam.copy(goal);
    cam.x += (goal.x - cam.x) * ease(9); cam.y += (goal.y - cam.y) * ease(13); cam.z = goal.z;
    cam.y = Math.max(cam.y, world.ground(cam.x, d) + .9);
    const fov = (camera.aspect < .8 ? 72 : 57) + Math.min(17, run.speed * .42);
    camera.fov += (fov - camera.fov) * ease(4); camera.updateProjectionMatrix();
    const down = Math.atan2(cam.y - y - 1, back), half = camera.fov * Math.PI / 360;
    const wanted = down - half * (.36 + steep * .34);
    pitch += (wanted - pitch) * ease(6); yaw += (angle - yaw) * ease(5);
    shake = Math.max(0, shake - dt);
    camera.position.copy(cam); if (shake) camera.position.y += Math.sin(clock * 60) * shake * .25;
    camera.rotation.set(-pitch, -yaw, 0, 'YXZ');
  }
  let earned = 0;
  function pay(n) { const v = Math.round(n * WORTH[place.color]); if (v > 0) { earned += v; wallet.earn(v); K.sound.cash(); } return v; }
  function toast(text) { const t = $('toast'); t.textContent = text; t.className = ''; void t.offsetWidth; t.className = text.length > 20 ? 'show long' : 'show'; }

  // Pancada: a árvore solta a neve dos galhos; pedra e tronco levantam neve na base
  function knock(e) {
    const y = world.ground(e.x, e.d), tree = e.kind === 'pine'; if (tree) for (let i = 0; i < 5; i++) world.puff(e.x, y + (1.2 + i * .75) * e.size, -e.d, 0, -.6, 0, 16, 2.2, .7, 1.3); else world.puff((e.x + run.x) / 2, y + .4, -(e.d + run.d) / 2, 0, 1.8, 1, 30, 3, .5, 1);
  }
  function handle(events) {
    for (const e of events) {
      const y = world.ground(run.x, run.d);
      if (e.type === 'gate') { K.sound.gate(); world.markGate(e.gate.index, true); gateDots[e.gate.index].setAttribute('fill', '#1fa85a'); const v = pay(e.pay); if (e.streak % 5 === 0) toast(`${e.streak} bandeiras seguidas! +${K.cash(v)}`); }
      else if (e.type === 'trick') { K.sound.trick(); }
      else if (e.type === 'miss') { K.sound.miss(); world.markGate(e.gate.index, false); gateDots[e.gate.index].setAttribute('fill', '#c3ccd8'); toast(`Perdeu a bandeira: +${K.GATE_PENALTY} s`); }
      else if (e.type === 'takeoff') K.sound.jump();
      else if (e.type === 'land') { world.puff(run.x, y, -run.d, 0, 1, -run.speed * .5, 46, 2.4, .6, 1.2); if (e.pay) { if (e.names.length > 1 || Math.random() < .5) setTimeout(() => { if (state === 'run') crew.cheer('manobra'); }, 1400); K.sound.bonus(); toast(`${e.names.join(' + ')}! +${K.cash(pay(e.pay))}`); } else if (e.bonus) { K.sound.bonus(); toast(place.free ? 'Belo salto!' : `Belo salto! −${K.JUMP_BONUS} s`); } }
      else if (e.type === 'hit') { K.sound.bump(Math.min(1.2, e.speed / 9)); shake = Math.max(shake, Math.min(.4, e.speed * .03)); knock(e); }
      else if (e.type === 'crash') { K.sound.crash(); shake = .5; if (e.kind !== 'skier' && e.kind !== 'trick') knock(e); if (e.speed > UGLY + ({ skier: 5, trick: 8 }[e.kind] || 0) && !run.rescued) { run.rescued = true; run.down += 3; storyAt = clock + run.fall.time + .7; }
        dropKit(); world.puff(run.x, y + .4, -run.d, 0, 2.4, -3, 80, 5, .4, 1.1); toast(e.kind === 'skier' ? 'Batida! Olha o outro aí' : e.kind === 'trick' ? 'Faltou altura para a manobra' : 'Tombo!'); if (e.kind !== 'trick') K.phone.news('tombo'); }
      else if (e.type === 'bounce') { K.sound.bump(e.speed / 30); shake = Math.max(shake, .15); world.puff(run.x, y + .1, -run.d, Math.sin(run.travel) * e.speed * .5, 2.2, -e.speed * .5, 40, 3.4, .55, 1.2); }
      else if (e.type === 'up') { pickKit(); K.sound.jump(); }
      else if (e.type === 'finish') { K.sound.finish(); endAt = clock + 2; }
    }
  }
  function hud() {
    if (place.free) { $('time').textContent = Math.max(0, Math.round(course.length - run.d)) + ' m'; $('flags').textContent = place.trail ? 'até a chegada' : 'até a base'; }
    else { $('time').textContent = fmt(K.total(run)); $('flags').textContent = `${run.passed} de ${course.gates.length} bandeiras`; }
    $('speed').firstChild.textContent = Math.round(run.speed * K.KMH);
    $('money').textContent = $('phoneMoney').textContent = K.cash(wallet.money);
    const slowNow = state === 'run' && run.speed < 5 && !run.down && !run.finished && run.air <= 0; if (slowNow === $('pushBtn').hidden && (slowNow || !keys.has('up'))) $('pushBtn').hidden = !slowNow;
    $('slope').textContent = (course.grade(run.d) < -.02 ? 'subida ' : '') + degrees(Math.abs(course.grade(run.d)));
    moveMinimap(); goalPill();
  }

  // ---------- mapa da pista no canto ----------
  let mapAt = null, dot = null, dots = [];
  function drawMinimap() {
    const L = course.length, xs = Array.from({ length: 121 }, (_, i) => course.center(L * i / 120)), lo = Math.min(...xs), hi = Math.max(...xs), W = 74, H = 170, k = Math.min((W - 22) / (hi - lo || 1), .3), off = (W - (hi - lo) * k) / 2;
    mapAt = (x, d) => [(off + (x - lo) * k).toFixed(1), (10 + K.clamp(d / L, 0, 1) * (H - 20)).toFixed(1)];
    const c = K.colors[place.color].hex, line = 'M' + xs.map((x, i) => mapAt(x, L * i / 120).join(' ')).join('L');
    $('minimap').setAttribute('viewBox', `0 0 ${W} ${H}`);
    $('minimap').innerHTML = `<rect width="${W}" height="${H}" rx="8" fill="#fff" fill-opacity=".82"/><path d="${line}" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="${line}" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      ${course.gates.map(g => { const [x, y] = mapAt(g.x, g.d); return `<circle class="g" cx="${x}" cy="${y}" r="2.3" fill="#10203a"/>`; }).join('')}${run_others()}<path d="M${W / 2 - 9} ${H - 5}h18" stroke="#e2323f" stroke-width="4"/><circle id="aim" r="5.5" fill="none" stroke="#ff5a1f" stroke-width="3.5" visibility="hidden"/><circle id="me" r="6" fill="#ff5a1f" stroke="#fff" stroke-width="2.5"/>`;
    dot = $('me'); dots = [...$('minimap').querySelectorAll('.o')]; gateDots = [...$('minimap').querySelectorAll('.g')];
  }
  let gateDots = [];
  const run_others = () => course.skiers.map(() => '<circle class="o" r="3" fill="#6b7a90"/>').join('');
  function moveMinimap() {
    const put = (el, x, d) => { const [a, b] = mapAt(x, d); el.setAttribute('cx', a); el.setAttribute('cy', b); };
    put(dot, run.x, run.d); run.skiers.forEach((s, i) => put(dots[i], s.x, s.d));
  }

  // Na pancada os esquis e bastões se soltam e voam por conta própria
  const kit = [];
  function dropKit() {
    if (kit.length) return;
    for (const o of [...rider.planks, ...(rider.poles || [])]) { const v = run.fall.speed; world.scene.attach(o); kit.push({ o, v: new THREE.Vector3((Math.random() - .5) * 6 + Math.sin(run.travel) * v * .5, 2.5 + Math.random() * 3.5, -v * (.8 + Math.random() * .5)), w: new THREE.Vector3(Math.random() * 9 - 4, Math.random() * 9 - 4, Math.random() * 9 - 4), i: kit.length }); }
  }
  // Onde cada peça fica pronta para calçar: esquis lado a lado sob os pés, prancha embaixo dos dois, bastões nas mãos
  const spot = new THREE.Vector3(), flat = new THREE.Quaternion(), slopeOf = new THREE.Euler();
  function flyKit(dt) {
    const f = run.fall, settle = f ? K.smooth(.35, .95, f.t / f.time) : 0, g = run.down > 0 ? 1 - run.down / K.RISE : 0;
    for (const k of kit) {
      if (!run.down || g > 0) { if (g > 0) fitKit(k, g); continue; }
      if (settle) { // escorrega junto e para ao alcance da mão
        const s = k.i % 2 ? 1 : -1, x = run.x + s * (k.i < rider.planks.length ? .75 : 1.0) * (rider.planks.length > 1 ? 1 : .9), d = run.d + (k.i < rider.planks.length ? .7 : .35); spot.set(x, Math.max(world.ground(x, d) + .04, k.o.position.y - dt * 6), -d); const e = 1 - Math.exp(-dt * 5 * settle);
        k.o.position.lerp(spot, e); flat.setFromEuler(slopeOf.set(Math.atan2(world.ground(x, d + .5) - world.ground(x, d - .5), 1), s * .5, k.i < rider.planks.length ? 0 : 1.5)); k.o.quaternion.slerp(flat, e); k.v.multiplyScalar(1 - e); k.w.multiplyScalar(1 - e);
      }
      const p = k.o.position, floor = world.ground(p.x, -p.z) + .05; if (p.y <= floor && k.v.y < 0) { p.y = floor; k.v.multiplyScalar(Math.exp(-dt * 3)); k.v.y = 0; k.w.multiplyScalar(Math.exp(-dt * 8)); } else k.v.y -= 13.5 * dt;
      p.addScaledVector(k.v, dt); k.o.rotation.x += k.w.x * dt; k.o.rotation.y += k.w.y * dt; k.o.rotation.z += k.w.z * dt;
    }
  }
  function fitKit(k, g) {
    const o = k.o, R = rider, plank = R.planks.includes(o), i = plank ? R.planks.indexOf(o) : R.poles.indexOf(o), from = plank ? .44 : .66, to = plank ? .65 : .84;
    k.p ??= o.position.clone(); k.p.y = Math.min(k.p.y, Math.max(world.ground(k.p.x, -k.p.z) + .04, k.p.y - .06)); if (g < from) o.position.copy(k.p); k.q ??= o.quaternion.clone(); const e = K.smooth(from, to, g); if (!e) return; R.root.updateMatrixWorld(true);
    if (plank) spot.set(R.planks.length > 1 ? (i ? 1 : -1) * .125 * R.u : 0, 0, 0); else spot.copy(R.bone[i ? 'handR' : 'handL'].position);
    R.body.localToWorld(spot); R.root.getWorldQuaternion(flat); o.position.lerpVectors(k.p, spot, e); o.position.y += Math.sin(e * Math.PI) * (plank ? .55 : .25) * R.root.scale.x; o.quaternion.slerpQuaternions(k.q, flat, e);
  }
  function pickKit() { for (const { o } of kit) { rider.body.add(o); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(rider.planks.includes(o) ? rider.u : 1); o.visible = true; } kit.length = 0; rider.poles?.forEach(p => { p.visible = true; }); }

  function drawRider(dt) {
    const y = world.ground(run.x, run.d), h = .6, dy = world.ground(run.x, run.d + h) - world.ground(run.x, run.d - h), dx = world.ground(run.x + h, run.d) - world.ground(run.x - h, run.d);
    const rate = dt ? (run.heading - lastHeading) / dt : 0; lastHeading = run.heading;
    // Inclina para dentro conforme a força da curva; na troca de lado o corpo passa pelo centro e sobe
    const force = run.down ? 0 : input.steer * (.35 + Math.min(.5, run.speed / 60)) + K.clamp(rate, -2, 2) * .1 + (run.heading - course.bend(run.d)) * .25;
    lean += (force - lean) * (1 - Math.exp(-dt * 7));
    const r = rider.root; r.position.set(run.x, y + run.air, -run.d);
    r.rotation.order = 'ZXY'; r.rotation.set(Math.atan2(dy, 2 * h) * (run.air > .3 ? .4 : 1), -run.heading, Math.atan2(dx, 2 * h) * .6);
    const t = K.clamp(lean, -1, 1);
    rider.update({ turn: t, crouch: (run.tuck ? .9 : .25 + Math.abs(t) * .5) + Math.sin(clock * 13) * Math.min(.06, run.speed * .0014), brake: run.brake ? 1 : 0, air: run.air > .25 && !run.down ? 1 : 0,
      push: run.push ? 1 : 0, phase: run.push * 7.5, grab: run.trick?.id === 'pegada' ? 1 : 0, eagle: run.trick?.id === 'aguia' ? 1 : 0 }, dt, clock);
    const B = rider.body, m = run.trick && !run.down ? K.TRICKS[run.trick.id] : null; B.rotation.order = 'YXZ';
    if (storyAt && storyAt - clock < .45) $('fade').classList.add('on');
    if (run.down > 0) {
      const f = run.fall, g = 1 - run.down / K.RISE; if (g > 0 && !storyAt) { r.updateMatrixWorld(true); K.pose.rise(rider, g, clock, { spins: f?.spins, side: f?.side, calm: !f }); } else rider.tumble(f ? f.t / f.time : 1, f?.spins || 1, f?.side || 1);
      if (f && run.air <= 0 && run.speed > 2 && Math.random() < dt * run.speed * 2) world.puff(run.x, y, -run.d, Math.sin(f.dir) * run.speed * .4, 1, -run.speed * .4, 3, 1.6, .6, 1);
    }
    else {
      // Giros e mortais em volta da cintura
      const f = m ? K.smooth(0, 1, run.trick.t / run.trick.time) * Math.PI * 2 : 0; B.rotation.x = m ? (m.flip || 0) * f : 0; B.rotation.y = m ? -(m.turn || 0) * run.trick.side * f : 0;
      B.position.set(0, 0, 0); if (m) B.position.copy(waist.set(0, .85 * rider.u, 0)).sub(waist.applyEuler(B.rotation));
    }
    flyKit(dt); r.visible = true; rider.flow?.(run.down ? 2 : run.speed, clock, dt);

    const ground = run.air <= 0 && !run.down && run.speed > 1, scale = r.scale.x, c = Math.cos(run.heading), s = Math.sin(run.heading);
    if (pick.gear === 'snowboard') world.track('b', run.x, run.d, .13 * scale + Math.abs(t) * .05, ground);
    else for (const k of [-1, 1]) world.track(k, run.x + k * .15 * scale * c, run.d - k * .15 * scale * s, .06, ground);
    // Neve voando: rastro de pó na velocidade e leque para fora da curva quando a borda corta a neve
    if (ground) {
      const slip = Math.abs(run.heading - run.travel) + Math.abs(t) * .5 + (run.brake ? 1 : 0), out = -Math.sign(t || 1), v = run.speed;
      const fx = Math.sin(run.travel) * v, fz = -Math.cos(run.travel) * v, count = (v * .8 + slip * v * 6) * dt; let n = Math.floor(count + Math.random());
      const hard = Math.min(1, slip * 1.4), dye = wallet.current('rastro').id; if (dye !== 'padrao') n += Math.floor(v * 2.2 * dt + Math.random());
      while (n-- > 0) {
        const along = (Math.random() - .35) * 1.1 * scale, foot = pick.gear === 'snowboard' ? 0 : (Math.random() < .5 ? -1 : 1) * .15 * scale, both = run.brake ? (Math.random() < .5 ? -1 : 1) : out;
        world.puff(run.x - s * along + c * foot, y, -run.d + c * along - s * foot * -1, fx * .55 + both * c * hard * (1.5 + v * .13), .5 + hard * (1 + v * .085), fz * .55, 1, .5 + hard, .45, .75 + hard * .5, dye && K.style.trail(dye, clock));
      }
    }
  }

  // ---------- resgate ----------
  function startStory() {
    storyAt = 0; setState('rescue'); K.sound.quiet(); keys.clear(); touches.clear(); $('toast').className = ''; $('fade').classList.remove('on');
    crew.enter(null); rider.root.visible = false; for (const k of kit) k.o.visible = false; [...world.others, ...world.crowd].forEach(o => o.root.visible = false);
    story = K.makeRescue({ world, course, run, who: pick.who, gear: pick.gear, outfit: wallet.look(pick.who, pick.gear) }, {
      onCaption: text => $('caption').textContent = text, onPart: i => $('fade').classList.toggle('on', i < 0), onEnd: endStory,
    });
    $('story').hidden = false;
  }
  // Depois do resgate o jogo continua em casa: quem assistiu chega de gesso, quem pulou chega recuperado
  function endStory() {
    if (state !== 'rescue') return;
    const seen = story.over; $('story').hidden = true; goHome(seen);
  }
  $('skipStory').onclick = endStory;

  // ---------- lugares marcados no mapa ----------
  // target = lugar marcado. No meio da descida aparece um arco laranja que leva para a trilha dele; a trilha termina na porta
  let target = null, facade = null, crossing = false, crossed = true, base = null; // base = percurso antes do desvio, para poder desmarcar até o arco
  const heading = (f, a, b) => Math.atan2(f(b) - f(a), b - a);
  // Casa no fim da trilha
  function trailEnd() {
    if (facade) { world.scene.remove(facade); facade = null; } const s = place.trail && K.spot(place.spot), L = course.length; if (!s?.house) return;
    const h = K.houses[s.house](world); K.village(h, world, s.id, true); const g = h.g, x = course.center(L), y = world.ground(x, L + K.HOUSE); g.position.set(x, y, -(L + K.HOUSE)); g.rotation.y = Math.PI; world.scene.add(g); facade = g; for (const q of [...h.rooms, { x: 0, z: 1, l: 0 }, { x: 0, z: -14, l: 0 }]) h.update(0, 1 / 60, q, q.l || 0);
    const [x0, , x1, z1] = h.inner || h.box; g.userData.shelter = [x - x1 + 1.5, -(L + K.HOUSE) - z1 + 1.5, x - x0 - 1.5, -(L + K.HOUSE) - .5, y + 8]; g.visible = false; solids(K.chalets(s.id).map(([a, z]) => [x - a, L + K.HOUSE + z]));
  }
  function seeFacade(d) { if (!facade) return; facade.visible = d > course.length - 290; if (facade.visible) world.shelter = facade.userData.shelter; }
  // Setas na neve e o arco com o nome do lugar
  function signs() {
    const s = place.trail && K.spot(place.spot), L = course.length, at = course.from, pts = []; if (!s && !at) return world.guide(null);
    for (let d = at ? Math.max(16, (run?.d || 0) + 14) : 55; d < (s ? L - 12 : at - 5); d += d < at ? 13 : 34) { const x = course.line(d); if (course.near(d).every(o => Math.hypot(o.x - x, o.d - d) > o.r + 1.8) && !course.ramps.some(q => Math.abs(q.d + 3 - d) < 8 && Math.abs(q.x - x) < 4)) pts.push([x, d, heading(course.line, d - 4, d + 4)]); }
    const t = s || K.spots.find(q => q.piste === place); world.guide(pts, at ? { x: course.center(at), d: at, half: course.width(at) * .8, text: t.arch, color: t.color } : null);
  }
  // Marcou um lugar: a pista à frente vira o caminho até lá, sem trocar de tela. O que já está perto não muda
  function join(s) {
    const next = s.piste || s.trail; if (!world || !run || run.finished || place === next) return; const d = Math.max(0, run.d);
    if (base && d < course.from - 20) { Object.assign(course, base.course); place = base.place; } base = { course: { ...course }, place }; if (place === next) { base = null; return relay(); }
    Object.assign(course, K.makeCourse({ ...next, look: course.place.look, ice: course.place.ice || next.ice }, null, { course: base.course, at: d + K.archAhead(run.speed) }));
    place = next; crossed = false; loaded = ''; run.nextGate = run.passed = run.missed = run.streak = run.jumps = run.time = 0; relay();
  }
  // Chalés da vila também barram: list = [x, d] de cada um
  function solids(list) { const near = course.near, S = list.map(([x, d]) => ({ kind: 'casa', x, d, r: 4.1, h: 9, size: 1, turn: 0 })); if (S.length) course.near = d => { const n = near(d), q = S.filter(o => Math.abs(o.d - d) < 18); return q.length ? [...n, ...q] : n; }; }
  function relay() { world.lay(); trailEnd(); signs(); drawMinimap(); gpsAt = -9; bendSaid = 0; told = 0; }
  // Desmarcou antes do arco: o caminho de antes volta. Depois do arco, a trilha segue até o fim
  function unmark() { target = null; if (base && world && run && run.d < course.from - 20) { Object.assign(course, base.course); place = base.place; crossed = true; run.nextGate = course.gates.filter(g => g.d < run.d).length; relay(); } base = null; }
  let told = 0;
  function goalPill() {
    if (!crossed && run.d >= course.from && ['run', 'moto'].includes(state)) { crossed = true; K.sound.gate(); if (!place.trail) { const p = K.spots.find(q => q.piste === place); target = null; toast(p.name + ': valendo!'); if (prefs.num('voz')) K.speak(p.name + '. Valendo!', 1.05); } }
    const s = target && K.spot(target); $('gps').toggleAttribute('hidden', !s); $('minimap').toggleAttribute('hidden', !!s); if (!s) { $('goal').hidden = true; return; }
    $('goal').hidden = false; $('goalName').textContent = s.name; const left = Math.max(0, Math.round((s.piste ? course.from : course.length) - run.d)), aim = Math.min(run.d + 34, course.length), turn = bearing(course.line(aim), aim);
    $('goalHow').textContent = s.piste ? `Começa em ${left} m` : `${left} m até a porta`; $('goalArrow').style.transform = `rotate(${(K.clamp(turn, -2.8, 2.8) * 57.3).toFixed(0)}deg)`;
    drawGps(); guideVoice(s, run.d >= course.from, left, turn);
  }
  // ---------- GPS: mapinha com o caminho sempre para cima e voz que avisa as curvas ----------
  const bearing = (x, d) => { const a = Math.atan2(x - run.x, d - run.d) - (run.heading || 0); return Math.atan2(Math.sin(a), Math.cos(a)); }, sideOf = a => Math.abs(a) < .16 ? 'em frente' : Math.abs(a) > 2.2 ? 'atrás de você' : a > 0 ? 'à direita' : 'à esquerda';
  let gpsAt = 0, gpsTurn = 0, spoke = { t: -99, key: '' }, bendSaid = 0;
  function drawGps() {
    if (clock - gpsAt < .07 && clock >= gpsAt) return; const jump = clock - gpsAt > 1 || clock < gpsAt; gpsAt = clock; const want = run.heading || 0; gpsTurn = jump ? want : gpsTurn + Math.atan2(Math.sin(want - gpsTurn), Math.cos(want - gpsTurn)) * .25;
    const c = Math.cos(gpsTurn), n = Math.sin(gpsTurn), Z = .82, at = (x, d) => { const X = (x - run.x) * Z, D = (d - run.d) * Z; return [(54 + X * c - D * n).toFixed(1), (112 - X * n - D * c).toFixed(1)]; }, path = f => { const p = []; for (let d = Math.max(-6, run.d - 60); d <= Math.min(course.length + 30, run.d + 170); d += 10) p.push(at(f(d), d).join(' ')); return p; };
    const L = path(d => course.center(d) - course.width(d)), Rr = path(d => course.center(d) + course.width(d)).reverse(); let way = '', pin = '';
    const end = place.trail ? course.length + 20 : course.from; if (end > run.d) { const p = [at(run.x, run.d)]; for (let d = run.d + 12; d < end && d < run.d + 180; d += 9) p.push(at(course.line(Math.min(d, course.length)), d)); const last = at(course.center(Math.min(end, course.length)), end); if (end < run.d + 180) p.push(last); way = 'M' + p.map(q => q.join(' ')).join('L'); pin = `<g transform="translate(${last})"><path d="M0 0C-2-5-9-8-9-15a9 9 0 0 1 18 0C9-8 2-5 0 0z" fill="${K.spot(target).color}" stroke="#fff" stroke-width="2.5"/></g>`; }
    $('gps').innerHTML = `<rect width="108" height="150" fill="#b9d2ea"/><path d="M${[...L, ...Rr].join('L')}Z" fill="#fff"/>${way ? `<path d="${way}" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round" stroke-linecap="round"/><path d="${way}" fill="none" stroke="#ff5a1f" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"/>` : ''}${pin}<path d="M54 100l9 20-9-5-9 5z" fill="#1467cf" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>`;
  }
  function tell(key, text, gap = 2.2) { if (spoke.key === key || clock - spoke.t < gap && clock >= spoke.t) return false; spoke = { t: clock, key }; if (prefs.num('voz')) K.speak(text, 1.05); return true; }
  function guideVoice(s, there, left, turn) {
    if (crossing || !['run', 'moto'].includes(state) || run.down || run.finished) return; const say10 = Math.max(10, Math.round(left / 10) * 10);
    if (Math.abs(turn) > 2.2 && run.speed > 3 && left > 40) return tell('volta', 'Faça o retorno', 6);
    if (there) {
      if (!bendSaid || bendSaid.place !== place) { if (tell('trilha', `Trilha certa. ${say10} metros até o fim`)) bendSaid = { place, side: 0, near: false }; return; }
      if (left < 190 && !bendSaid.near) { if (tell('perto', `Faltam ${say10} metros. Siga em frente`)) bendSaid.near = true; return; }
      const a = heading(course.line, run.d + 2, run.d + 14), b = heading(course.line, run.d + 48, run.d + 66), q = b - a, w = Math.abs(q) > .3 ? Math.sign(q) : 0; if (!w) bendSaid.side = 0; else if (w !== bendSaid.side && left > 120 && tell('curva' + Math.round(run.d), w > 0 ? 'Curva à direita' : 'Curva à esquerda', 3)) bendSaid.side = w; return;
    }
    const far = Math.round((course.from - run.d) / 10) * 10; if (far > 60) { if (!told && tell('arco' + course.from, `${s.name}. Siga em frente, arco em ${far} metros`)) told = 1; } else if (told < 2 && tell('entre' + course.from, 'Passe por baixo do arco')) told = 2;
  }
  // ---------- moto de neve ----------
  // Fica estacionada ao lado de cada casa. Serve para subir, descer e ir até outro lugar marcado; os esquis vão presos atrás
  const MOTO = { mansao: '#ff5a1f', leo: '#1a1c22', bia: '#8a4fc2', pais: '#2f6b4a', ze: '#d9a93c', cafe: '#2f5d50', acampamento: '#2f7f9a' }, PARK = [6.6, -3.3], bikeColor = id => !id || id === 'mansao' ? wallet.current('moto').color : MOTO[id] || '#ff5a1f';
  let ride = null, parked = null, bike = null;
  function parkMoto(h, id) {
    bike = K.makeMoto(world.env, bikeColor(id)); const [x, z] = PARK, y = world.ground(x, -z); bike.root.position.set(x, y, z); bike.root.rotation.order = 'YXZ'; bike.root.rotation.set(0, .5, 0); bike.root.scale.setScalar(K.moto.size(pick.who)); bike.load(pick.gear, wallet.look(pick.who, pick.gear)); world.scene.add(bike.root);
    h.levels[0].things.push([x - .75, z - 1.2, x + .75, z + 1.2, 0]); h.spots.push({ x: x - 1.25, z: z + .3, l: 0, r: 1.9, name: 'Subir na moto', main: true, at: [x, 1.0 + y - h.up, z], free: false, when: c => !c.leg.hurt, do: mount });
  }
  function mount() { const h = home; h.hide(true); if (h.gear) pick.gear = h.gear; parked = h; home = null; startMoto({ x: PARK[0], d: -PARK[1], dir: -.5 }); $('hint').textContent = body.classList.contains('is-touch') ? 'Empurre o controle para a frente para acelerar e para os lados para virar' : '↑ acelera, ↓ freia e dá ré, ← → viram'; $('hint').style.opacity = 1; }
  function startMoto(at) {
    bike ||= K.makeMoto(world.env, bikeColor(spotNow?.id)); rider.root.visible = false; world.others.forEach(o => { o.root.visible = false; }); world.allAround = true; keys.clear(); touches.clear(); $('pushBtn').hidden = true; $('hud').style.setProperty('--c', K.colors[place.color].hex);
    ride = K.rideMoto({ world, course, who: pick.who, moto: bike, at, gear: pick.gear, top: K.moto.TOP * prefs.num('esquiar') * (wallet.current('moto').top || 1) }); Object.assign(run, { x: ride.s.x, d: ride.s.d, speed: 0 }); crew.enter({ world, course, run, mode: 'moto', at: () => ride.s }); setState('moto'); ride.step(1 / 60, { steer: 0, gas: 0 }, camera, true); K.sound.push(); offButtons = ''; motoActs(); hud();
  }
  // Perto de casa, desmontar volta a andar a pé; longe, calça o equipamento e desce esquiando
  let offButtons = '';
  function motoActs() {
    const nearHome = parked && ride.s.d < 16, slow = Math.abs(ride.s.speed) < 4, key = slow ? nearHome ? 'casa' : 'neve' : ''; if (key === offButtons && $('acts').children.length === (key ? 1 : 0)) return; offButtons = key; $('acts').replaceChildren(); if (!key) return;
    const b = document.createElement('button'); b.textContent = nearHome ? 'Descer da moto' : pick.gear === 'esqui' ? 'Descer e calçar os esquis' : 'Descer e calçar o snowboard'; b.onclick = () => { if (state === 'moto') nearHome ? dismount() : skiFromMoto(); }; $('acts').append(b);
  }
  function dismount() {
    const { x, d, dir } = ride.s; ride.end(); ride = null; world.allAround = false; home = parked; parked = null; const [x0, z0, x1, z1] = home.house.box, spot = home.house.spots.find(s => s.do === mount);
    const px0 = K.clamp(x, x0 + 1, x1 - 1), px = Math.abs(px0) < 4.6 ? 4.6 * (px0 < 0 ? -1 : 1) : px0, pz = K.clamp(-d, z0 + 1.5, -2.2); bike.root.position.x = px; bike.root.position.z = pz; bike.root.position.y = world.ground(px, -pz); const b = spot.box; Object.assign(b, [px - .75, pz - 1.1, px + .75, pz + 1.1]); const s = px > 0 ? -1 : 1; Object.assign(spot, { x: px + s * 1.25, z: pz }); home.moveMark(spot, [px, bike.root.position.y + 1, pz]);
    home.pos.set(px + s * 1.3, 0, pz); joinHome(); home.hide(false); setState('home'); home.refresh(); home.step(1 / 60, stick, camera, true);
  }
  function skiFromMoto() { const { x, d } = ride.s; ride.end(); ride = null; world.allAround = false; bike = null; if (parked) { parked.sleep(); house = parked.group; parked = null; } const room = q => Math.min(9, ...[2, 7, 12, 18].flatMap(k => course.near(d + k).map(o => Math.abs(o.d - d - k) < 6 ? Math.abs(o.x - q) - o.r : 9))), side = [1.4, -1.4, 2.6, -2.6].sort((a, b) => room(x + b) - room(x + a))[0]; hitSnow(pick.gear, x + side, d + .5); } // do lado mais livre
  function motoStep(dt) {
    const k = n => keys.has(n) ? 1 : 0, s = ride.s, over = place.trail && s.d > course.length + 4, input = over ? { steer: 0, gas: s.speed > .4 ? -1 : 0 } : { steer: K.clamp(stick.x + k('right') - k('left'), -1, 1), gas: K.clamp(stick.y * 1.25 + k('up') - k('down'), -1, 1) };
    ride.step(dt, input, camera); crew.step(dt, clock); Object.assign(run, { x: s.x, d: s.d, speed: Math.abs(s.speed), travel: s.dir, heading: s.dir }); if (s.speed > 6) $('hint').style.opacity = 0; hud(); if (state !== 'moto' || crossing) return; motoActs(); if (parked) house = null, parked.group.visible = s.d < 230; seeFacade(s.d);
    world.update(dt, clock, camera, ride.moto.root.position); if (over && s.speed < .6) { ride.end(); ride = null; bike = null; finish(true); }
  }
  function goSpot(s, speed = 0) {
    const byMoto = !!ride && !s.piste;
    if (crossing) return; crossing = true; run && (run.safe = 9); storyAt = 0; $('dialog').hidden = true; $('toast').className = ''; $('fade').classList.add('on');
    setTimeout(() => {
      crossing = false; story?.end(); story = null; ride?.end(); ride = bike = null; if (home || parked) { home = parked = null; } house = null; $('night').style.opacity = 0; place = s.piste || s.trail; if (s.piste) { color = s.piste.color; target = null; } load(); if (!renderer) { $('fade').classList.remove('on'); return no3D(); }
      startRun(); if (byMoto) { wait = 0; $('hint').style.opacity = 0; startMoto({ x: 0, d: 4, speed: Math.min(speed, 14) }); toast('Trilha: ' + s.name); } else if (!s.piste) { wait = 0; run.speed = K.clamp(speed, 9, 20); run.safe = 2.5; $('hint').style.opacity = 0; setState('run'); placeCamera(1, true); step(1 / 60); toast('Trilha: ' + s.name); } $('fade').classList.remove('on');
    }, 420);
  }
  function mark(id) {
    target = id; const s = id && K.spot(id), from = phoneFrom;
    if (!s) { if (['run', 'count', 'home', 'moto'].includes(from)) unmark(); goalPillSafe(); return; }
    closePhone(); if (from === 'end') goSpot(s); else if (from === 'map') { s.piste ? (color = s.piste.color, target = null, refresh(), toast('Toque em Subir para ir')) : goSpot(s); }
    else { join(s); spoke = { t: clock, key: '' }; const inside = from === 'home'; if (prefs.num('voz')) K.speak(inside ? `Rota para ${s.name}. Saia pela porta para começar` : `Rota para ${s.name}`, 1.05); if (!inside) hud(); toast(inside ? `Marcado: ${s.name}. Saia pela porta e siga as setas` : `Rota para ${s.name}. É só seguir em frente`); }
    return 'fechou';
  }
  const goalPillSafe = () => { if (run && course && !$('hud').hidden) goalPill(); else $('goal').hidden = true; };
  // Onde o jogador está, no desenho do mapa
  function where() {
    const from = phoneFrom, base = [505, 772]; if (from === 'map' || !place) return { now: true, to: target };
    const t = run ? K.clamp(run.d / course.length, 0, 1) : 0, s = from === 'home' ? spotNow : place.trail ? K.spot(place.spot) : K.spots.find(q => q.home === place), to = target; if (!s) return { here: K.map.along(place.id, t), at: place.id, to, now: from === 'end' };
    const [x, y] = s.map; if (place.trail && from !== 'home') return { here: [x + (1 - t) * 40, y - (1 - t) * 90], to, at: t > .97 ? s.id : null, now: from === 'end' }; const inside = from === 'home'; return { here: inside ? [x, y] : [x + (base[0] - x) * t, y + (base[1] - y) * t], at: inside ? s.id : null, to, now: from === 'end' };
  }

  // ---------- jogo livre: a mansão no alto da montanha e a casa dos outros ----------
  let spotNow = null;
  function goHome(hurt = false, at = K.spot('mansao'), arrive = false) {
    K.sound.start(); setState('travel'); $('dialog').hidden = true; $('toast').className = ''; $('fade').classList.add('on'); keys.clear(); touches.clear(); touchy();
    setTimeout(() => {
      story?.end(); story = null; storyAt = 0; shot = null; ride?.end(); ride = parked = bike = null; spotNow = at; place = at.home; if (target === at.id) target = null; load(); if (!renderer) { $('fade').classList.remove('on'); return no3D(); }
      crew.enter(null); crew.visit(at.id); run = fresh(); kit.length = 0; earned = 0; rider.root.visible = false; world.others.forEach(o => { o.root.visible = false; });
      const built = K.houses[at.house](world); K.village(built, world, at.id); solids(K.chalets(at.id).map(([x, z]) => [x, -z])); DECK.forEach(([x, z], i) => { const id = ['leo', 'bia'][i]; built.spots.push({ x, z: z - .9, l: 0, r: 1.8, name: 'Conversar com ' + K.friends[id].short, at: [x, 1.9, z], free: false, when: () => K.party.has(id), do: c => c.hooks.talk(id) }); }); parkMoto(built, at.id); { const q = built.spots.at(-1); q.box = built.levels[0].things.at(-1); }
      home = K.makeVisit({ world, house: built, who: pick.who, hurt, ...(arrive ? { gear: arrive === 'moto' ? null : pick.gear, at: [0, -1.9, 0, Math.PI] } : {}) }, {
        running: () => !!prefs.num('casa'), toast, leave: leaveHome, shop: () => openPhone('loja'), game: playAt, talk: chatHere, snacks, onNight: v => { $('night').style.opacity = v * .78; },
        onLeg: l => { $('leg').hidden = !l; $('pace').hidden = !!l; if (l) { $('legText').textContent = `Semana ${Math.min(6, Math.floor(l.week) + 1)} de 6. Deite ou sente para sarar.`; $('legBar').style.width = l.week / 6 * 100 + '%'; } },
        onActions: list => { $('acts').replaceChildren(...list.map(a => { const b = document.createElement('button'); b.textContent = a.name; if (a.main) b.className = 'main'; b.onclick = () => { if (state === 'home') a.do(); }; return b; })); },
      });
      $('homeHint').textContent = body.classList.contains('is-touch') ? 'Toque onde quer ir, ou deslize o dedo na esquerda para andar' : 'Clique onde quer ir, ou use as setas. Arraste para olhar, E faz a ação, R corre'; $('homeHint').style.opacity = 1; walked = 0;
      const [bx, , bX, bZ] = home.house.inner || home.house.box; world.shelter = [bx + 1.5, .5, bX - 1.5, bZ - 1.5, 9]; setState('home'); home.step(1 / 60, stick, camera, true); joinHome(); if (target) join(K.spot(target)); world.update(0, clock, camera, home.pos); $('fade').classList.remove('on'); toast(at.id !== 'mansao' ? 'Você chegou: ' + at.name : hurt ? 'Alta! Hora de descansar em casa' : K.player.name ? `Que bom ter você em casa, ${K.player.name}!` : 'Bem-vindo à sua mansão');
    }, 430);
  }
  // Sinuca e fliperama: a casa espera enquanto a partida corre
  let match = null;
  function playAt(id, table) {
    if (state !== 'home') return; setState('jogo'); keys.clear(); const back = () => { match.end(); match = null; setState('home'); home.step(1 / 60, stick, camera, true); $('phoneMoney').textContent = K.cash(wallet.money); };
    home.hide(!!table); match = table ? (id === 'sinuca' ? K.pool : K.ping).play({ table, world, done: back }) : K.arcade.play(id, back);
  }
  $('goHome').onclick = () => { if (state === 'map') goHome(); };
  $('legSkip').onclick = () => home?.heal();
  // Andar ou correr dentro de casa: a escolha fica guardada
  const setPace = v => { if (v) prefs.set('casa', v); for (const b of $('pace').children) b.setAttribute('aria-pressed', b.dataset.v === prefs.get('casa')); };
  $('pace').onclick = e => { const b = e.target.closest('button'); if (b) setPace(b.dataset.v); }; setPace();
  const roomList = on => { $('rooms').hidden = !on; $('goTo').setAttribute('aria-expanded', on); };
  $('goTo').onclick = () => {
    if (!$('rooms').hidden) return roomList(false);
    $('rooms').replaceChildren(...home.rooms.flatMap((r, i, all) => { const b = document.createElement('button'); b.textContent = r.name; b.onclick = () => { roomList(false); if (!home.goRoom(r)) toast('Não dá para chegar lá daqui'); }; if (all.at(-1).l && (!i || all[i - 1].l !== r.l)) { const h = document.createElement('b'); h.textContent = r.l ? 'Segundo andar' : 'Térreo'; return [h, b]; } return b; })); roomList(true);
  };
  // Sai de casa: larga o equipamento na neve, calça e desce a montanha
  function leaveHome({ gear, x, d }) { house = home.group; home.sleep(); home = null; hitSnow(gear, x, d); }
  function hitSnow(gear, x, d) {
    pick.gear = gear; store.set('escolhas', pick); drawOptions(); world.scene.remove(rider.root); rider = K.makeRider(pick.who, gear, world.env); world.scene.add(rider.root);
    run = fresh(); run.x = x; run.d = d; run.down = K.RISE * .62; run.safe = 3; acc = shake = lean = lastHeading = 0; input.steer = 0; input.jump = input.trick = false; camera.near = .2;
    rider.root.position.set(x, world.ground(x, d), -d); kit.length = 0; for (const o of [...rider.planks, ...(rider.poles || [])]) { const i = kit.length; world.scene.attach(o); kit.push({ o, i, v: new THREE.Vector3(), w: new THREE.Vector3() }); o.position.set(x + (i % 2 ? .5 : .3), world.ground(x, d) + .06, -d - .8 - i * .1); }
    $('hud').style.setProperty('--c', K.colors[place.color].hex); $('hint').textContent = body.classList.contains('is-touch') ? 'Segure o lado esquerdo ou direito da tela para virar' : '← → viram, espaço pula, X faz manobra, ↓ freia, ↑ empurra'; $('hint').style.opacity = 1; $('pushBtn').hidden = true; keys.clear(); touches.clear();
    joinSnow(); setState('run'); placeCamera(1, true); hud();
  }
  let walked = 0; // tempo andando, para esconder a dica

  function step(dt) {
    clock += dt; crew.pump(LIVE.includes(state) && !crossing);
    if (state === 'rescue') { story.step(dt, camera.aspect); return; }
    if (state === 'moto') { motoStep(dt); return; }
    if (state === 'jogo') { match.step(dt, camera); if (match) world.update(dt, clock, camera, home.pos); return; }
    if (state === 'home') {
      const k = n => keys.has(n) ? 1 : 0, s = { x: K.clamp(stick.x + k('right') - k('left'), -1, 1), y: K.clamp(stick.y + k('up') - k('down'), -1, 1) };
      home.step(dt, s, camera); if (state !== 'home') return; crew.step(dt, clock); if (s.x || s.y || home.walking) walked += dt; if (walked > 2.5) $('homeHint').style.opacity = 0; world.update(dt, clock, camera, home.pos); return;
    }
    if (storyAt && clock >= storyAt && state === 'run') { startStory(); story.step(dt, camera.aspect); return; }
    if (state === 'count') {
      const before = Math.ceil(wait); wait -= dt; const n = Math.ceil(wait);
      if (n !== before && n <= 3) { $('big').textContent = n > 0 ? n : 'Já!'; K.sound.count(n <= 0); }
      if (wait <= 0) { setState('run'); setTimeout(() => { $('big').textContent = ''; }, 700); }
    }
    if (state === 'run' || state === 'end') {
      const side = [...touches.values()].reduce((a, b) => a + b, 0);
      const want = K.clamp((keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0) + side, -1, 1);
      input.steer += (want - input.steer) * (1 - Math.exp(-dt * (want ? 9 : 16))); // toque curto corrige pouco, segurar vira de verdade
      input.brake = keys.has('down'); input.push = keys.has('up'); const stroke = Math.floor(run.push * 7.5 / 6.283);
      acc += dt;
      while (acc >= 1 / 120) { handle(K.step(course, run, input, 1 / 120)); input.jump = input.trick = false; acc -= 1 / 120; }
      if (run.push && (Math.floor(run.push * 7.5 / 6.283) !== stroke || run.push < .02)) K.sound.push();
      if (run.d > 90) $('hint').style.opacity = 0;
      K.sound.motion(run.speed, run.heading, run.air <= 0 && (!run.down || !!run.fall && run.speed > 1), { edge: run.down ? .8 : K.clamp(lean * 1.15 + (run.heading - run.travel) * .8, -1, 1), brake: run.brake || run.down ? 1 : 0, board: pick.gear === 'snowboard' });
      if (state === 'run' && run.finished && clock > endAt) finish();
      if (state === 'run') hud();
    }
    if (state !== 'pause' && state !== 'phone') {
      drawRider(dt); crew.step(dt, clock);
      run.skiers.forEach((k, i) => {
        const o = world.others[i], y = world.ground(k.x, k.d); o.root.visible = Math.abs(k.d - run.d) < 260; if (!o.root.visible) return;
        o.root.position.set(k.x, y, -k.d); o.root.rotation.order = 'ZXY'; o.root.rotation.set(Math.atan2(world.ground(k.x, k.d + .6) - world.ground(k.x, k.d - .6), 1.2), -k.heading, 0);
        o.update({ crouch: .35, turn: k.heading }, dt, clock + i);
      });
      placeCamera(dt); world.update(dt, clock, camera, rider.root.position);
    }
  }
  const render = () => story ? renderer.render(story.scene, story.camera) : renderer.render(world.scene, shot ? aimShot() : camera);

  // ---------- celular ----------
  // Câmera do celular: angle em graus a partir da frente do jogador; rect = janela da foto na tela
  let shot = null, shotCam = null, video = null;
  function aimShot() {
    shotCam ??= new THREE.PerspectiveCamera(42, 1, .1, 2600);
    const r = home ? home.hero.root : ride ? ride.moto.root : rider.root, h = K.characters[pick.who].height, a = shot.angle * Math.PI / 180 - (home ? -r.rotation.y : run.heading), R = h * 1.75 * shot.zoom, p = r.position, w = shot.rect, W = innerWidth, H = innerHeight;
    const x = p.x + Math.sin(a) * R, z = p.z - Math.cos(a) * R; r.visible = true;
    shotCam.position.set(x, Math.max(world.ground(x, -z) + .5, p.y + h * .95), z);
    // O jogador fica no centro da janela da foto
    shotCam.fov = 2 * Math.atan(Math.tan(.36) * H / w.height) * 180 / Math.PI; shotCam.aspect = W / H; shotCam.setViewOffset(W, H, W / 2 - (w.left + w.width / 2), H / 2 - (w.top + w.height / 2), W, H);
    shotCam.lookAt(p.x, p.y + h * .55, p.z); return shotCam;
  }
  // Recorta a tela do jogo; precisa vir logo depois de desenhar
  function grab(rect, longest) {
    const v = $('view'), k = v.width / innerWidth, s = Math.min(1, longest / (Math.max(rect.width, rect.height) * k)), c = document.createElement('canvas');
    c.width = Math.round(rect.width * k * s); c.height = Math.round(rect.height * k * s); c.getContext('2d').drawImage(v, rect.left * k, rect.top * k, rect.width * k, rect.height * k, 0, 0, c.width, c.height); return c;
  }
  const MAX_VIDEO = 15, FPS = 10;
  function film(on) {
    if (on) { video = { frames: [], next: 0, t: 0 }; $('rec').hidden = false; }
    else if (video) { const v = video; video = null; $('rec').hidden = true; if (v.t > .5) { K.phone.addVideo(v.frames, FPS); toast('Vídeo salvo no celular'); } }
  }
  function filmFrame(dt) {
    if (!video) return; video.t += dt; $('recTime').textContent = Math.floor(video.t) + ' s';
    if (video.t >= video.next) { video.next += 1 / FPS; const i = video.frames.length, list = video.frames; list.push(null); grab({ left: 0, top: 0, width: innerWidth, height: innerHeight }, 420).toBlob(b => { list[i] = b && URL.createObjectURL(b); }, 'image/jpeg', .72); }
    if (video.t >= MAX_VIDEO) film(false);
  }
  $('rec').onclick = () => film(false);
  let phoneFrom = 'map';
  K.phone.init({
    context: () => ({ screen: phoneFrom, place, run, who: pick.who, gear: pick.gear, earned, money: wallet.money }),
    canShoot: () => phoneFrom !== 'map' && !!world,
    crew, toast, aim: s => { shot = s; }, record: () => { closePhone(); film(true); },
    snap: rect => { render(); return grab(rect, 640).toDataURL('image/jpeg', .84); },
    where, mark, changed: () => { drawOptions(); refresh(); if (bike && spotNow?.id === 'mansao') bike.paint.color.set(bikeColor('mansao')); if (ride) ride.top = K.moto.TOP * prefs.num('esquiar') * (wallet.current('moto').top || 1); if (home) home.dress(); else if (phoneFrom !== 'map' && rider) { world.scene.remove(rider.root); rider = K.makeRider(pick.who, pick.gear, world.env); world.scene.add(rider.root); run.body = fresh().body; drawRider(0); } },
    close: () => closePhone(),
  });
  function openPhone(app) {
    if (!['map', 'run', 'count', 'end', 'home', 'moto'].includes(state)) return;
    phoneFrom = state; K.sound.start(); keys.clear(); touches.clear(); film(false);
    if (['run', 'count', 'home', 'moto'].includes(state)) { setState('phone'); K.sound.quiet(); }
    $('phoneBtn').hidden = true; K.phone.open(typeof app === 'string' ? app : 'home');
  }
  function closePhone() {
    if (!K.phone.isOpen) return; K.phone.hide(); shot = null; $('phoneBtn').hidden = state === 'end'; $('phoneMoney').textContent = K.cash(wallet.money);
    if (state === 'phone') { setState(phoneFrom); if (ride) { offButtons = 'x'; motoActs(); } }
  }
  $('phoneBtn').onclick = openPhone; $('mapBtn').onclick = () => openPhone('mapa'); $('goalOff').onclick = () => { unmark(); goalPill(); };

  let before = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - before) / 1000), real = now - before; before = now;
    if (!['count', 'run', 'pause', 'end', 'rescue', 'phone', 'home', 'jogo', 'moto'].includes(state) || !world || !run) return;
    step(dt); if (!$('arcade').hidden) return; render(); filmFrame(dt);
    // Aparelho lento: baixa a resolução e, por último, desliga as sombras
    if ((state === 'run' || state === 'home' || state === 'moto') && real < 500) { frames++; if (real > 27) slow++; if (frames >= 90) { if (slow > 45 && quality > .4) { quality = quality > .8 ? .7 : .4; if (quality < .5) world.sun.castShadow = false; resize(); } frames = slow = 0; } }
  }

  // ---------- fim, pausa ----------
  let action = null, extra = null;
  function dialog(title, html, button, fn) {
    $('toast').className = ''; $('dt').textContent = title; $('dbody').innerHTML = html; $('d1').textContent = button; action = fn; $('dialog').hidden = false; extra = null; $('dialog').classList.remove('low'); $('d2').hidden = false; $('d4').hidden = true; $('d3').textContent = 'Loja'; $('d3').hidden = state !== 'end' || !world; $('d1').focus({ preventScroll: true }); }
  function finish(byMoto) {
    const goal = target && K.spot(target), onward = () => { if (goal) { $('d3').textContent = 'Continuar: ' + goal.name; $('d3').hidden = false; extra = () => goSpot(goal); } };
    if (place.trail) {
      const s = K.spot(place.spot); if (target === s.id) target = null; setState('end'); if (prefs.num('voz')) K.speak(`Você chegou. ${s.name}`, 1.05); $('hud').hidden = true; K.sound.quiet(); $('phoneMoney').textContent = K.cash(wallet.money); const won = earned ? `<p>Você ganhou ${K.cash(earned)} em manobras no caminho.</p>` : '';
      if (s.house) { dialog(s.name, `<p>Você chegou ${byMoto === true ? 'de moto' : 'esquiando'}!</p>${byMoto === true ? '' : won}`, byMoto === true ? 'Estacionar e entrar' : 'Tirar o equipamento e entrar', () => goHome(false, s, byMoto === true ? 'moto' : 'esqui')); $('dialog').classList.add('low'); $('d3').textContent = 'Ir para outro lugar'; extra = () => openPhone('mapa'); }
      else { dialog(s.name, won || '<p>Fim do parque. Faça manobras nas rampas para ganhar dinheiro.</p>', 'Descer de novo', () => goSpot(s)); $('d3').textContent = 'Ir para outro lugar'; extra = () => openPhone('mapa'); }
      return;
    }
    if (place.free) {
      setState('end'); $('hud').hidden = true; K.sound.quiet(); $('phoneMoney').textContent = K.cash(wallet.money);
      return dialog('Chegou à base!', `<dl class="gain"><dt>Manobras nesta descida</dt><dd>${K.cash(earned)}</dd><dt>Seu dinheiro agora</dt><dd>${K.cash(wallet.money)}</dd></dl><p>O teleférico leva você de volta para casa, no alto da montanha.</p>`, 'Subir para a mansão', () => goHome()), onward();
    }
    const t = K.total(run), m = K.medal(place, t), all = store.get('recorde', {}), k = recordKey(place), old = all[k], better = !old || t < old;
    if (better) { all[k] = t; store.set('recorde', all); }
    const prize = m ? pay(PRIZE[m]) : 0, full = run.missed ? 0 : pay(ALL_GATES);
    setState('end'); $('hud').hidden = true; K.sound.quiet(); $('phoneMoney').textContent = K.cash(wallet.money);
    const next = m === 'ouro' ? null : place.medals[m === 'prata' ? 0 : m === 'bronze' ? 1 : 2], nextName = m === 'prata' ? 'ouro' : m === 'bronze' ? 'prata' : 'bronze';
    dialog(m ? `Medalha de ${m}${K.player.name ? `, ${K.player.name}` : ''}!` : 'Chegou!', `<dl><dt>Descida</dt><dd>${fmt(run.time)} s</dd>
      <dt>Bandeiras perdidas: ${run.missed}</dt><dd>+${run.missed * K.GATE_PENALTY} s</dd><dt>Rampas bem saltadas: ${run.jumps}</dt><dd>−${run.jumps * K.JUMP_BONUS} s</dd>
      <dt class="total">Tempo final</dt><dd class="total">${fmt(t)} s</dd></dl>
      <dl class="gain"><dt>Bandeiras e manobras</dt><dd>${K.cash(earned - prize - full)}</dd>${prize ? `<dt>Medalha de ${m}</dt><dd>${K.cash(prize)}</dd>` : ''}${full ? `<dt>Todas as bandeiras</dt><dd>${K.cash(full)}</dd>` : ''}<dt>Seu dinheiro agora</dt><dd>${K.cash(wallet.money)}</dd></dl>
      <p>${better ? (old ? `Novo recorde! O anterior era ${fmt(old)} s.` : 'Primeiro tempo registrado nesta pista.') : `Seu recorde é ${fmt(old)} s.`}</p>${next ? `<p>Para a medalha de ${nextName}, faça até ${next} s.</p>` : ''}`,
      'Descer de novo', () => { load(); startRun(); }); onward();
  }
  let resume = 'run';
  function pause() {
    if (!['run', 'count', 'home', 'moto'].includes(state)) return;
    resume = state; setState('pause'); K.sound.quiet(); keys.clear(); touches.clear(); pauseMenu();
  }
  function pauseMenu() {
    const inside = resume === 'home';
    dialog('Pausado', inside ? '<p>Ande e use os botões que aparecem perto das coisas. O equipamento fica no suporte perto da porta. Para visitar alguém, marque o lugar no mapa do celular.</p>' : body.classList.contains('is-touch') ? '<p>Segure os lados da tela para virar. No ar, toque em Manobra: com o dedo num lado sai um giro, com Frear sai um mortal de frente.</p>' : '<p>← → viram, espaço pula, ↓ freia, ↑ empurra com os bastões, C abre o celular.</p><p>X faz manobra. Com ← ou → sai um giro, com ↓ sai um mortal de frente.</p>', 'Continuar', () => { $('dialog').hidden = true; setState(resume); if (ride) { offButtons = 'x'; motoActs(); } });
    if (place.free && (!inside || spotNow.id !== 'mansao')) { extra = () => goHome(); $('d3').textContent = 'Voltar para a mansão'; $('d3').hidden = false; }
    $('d4').hidden = false;
  }
  // ---------- nome e configurações ----------
  function applySettings() { K.sound.volume(prefs.num('som')); $('mute').textContent = prefs.get('som') === 'mudo' ? 'Som desligado' : 'Som ligado'; setPace(); if (run && course && ['pause', 'run', 'count'].includes(state)) run.body = fresh().body; }
  function settings(back) {
    dialog('Configurações', `<label class="field">Seu nome<input id="nameField" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done"></label>${K.settings.map(s => `<h3 id="set-${s.id}">${s.name}</h3><div class="seg" role="group" aria-labelledby="set-${s.id}" data-id="${s.id}">${s.options.map(([v, n]) => `<button data-v="${v}" aria-pressed="${prefs.get(s.id) === v}">${n}</button>`).join('')}</div>`).join('')}<p class="small">${K.cloud.on ? 'Tudo fica salvo na sua conta e neste aparelho.' : 'Tudo fica salvo neste aparelho.'}</p>`, 'Pronto', () => { rename(); back(); });
    $('d2').hidden = $('d3').hidden = true; $('nameField').value = K.player.name;
    const rename = () => { const v = $('nameField').value.trim(); if (v) K.player.name = v; refreshName(); };
    $('nameField').onchange = rename;
    $('dbody').onclick = e => { const b = e.target.closest('.seg button'); if (!b) return; const id = b.parentNode.dataset.id; prefs.set(id, b.dataset.v); for (const o of b.parentNode.children) o.setAttribute('aria-pressed', o === b); applySettings(); if (id === 'som') { K.sound.start(); K.sound.gate(); } };
  }
  const refreshName = () => { if (state === 'map') refresh(); };
  $('d4').onclick = () => settings(pauseMenu);
  $('setup').onclick = () => { if (state === 'map') settings(() => { $('dialog').hidden = true; }); };
  // Primeira vez: pergunta o nome. Nas próximas ele já está salvo
  let asking = false;
  function askName() {
    if (K.player.name || state !== 'map' || !$('dialog').hidden) return; asking = true;
    dialog('Qual é o seu nome?', '<label class="field">Nome de quem vai jogar<input id="nameField" maxlength="14" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="go"></label><p class="small">Só precisa escrever uma vez. Seu dinheiro, suas compras e seus recordes também ficam salvos.</p>', 'Começar', () => { const v = $('nameField').value.trim(); if (!v) return $('nameField').focus(); K.player.name = v; asking = false; $('dialog').hidden = true; K.sound.start(); refresh(); });
    $('d2').hidden = $('d3').hidden = true; $('nameField').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); $('nameField').blur(); action(); } };
  }
  // Balcão do seu Zé e do café
  const MENU = { ze: [['Pastel', 8], ['Coxinha', 6], ['Chocolate quente', 7], ['Suco de uva', 5]], padaria: [['Pão quentinho', 3], ['Pão de queijo', 5], ['Sonho de creme', 7], ['Croissant', 8]], pizzaria: [['Fatia de muçarela', 9], ['Fatia de calabresa', 9], ['Pizza de chocolate', 12], ['Suco de uva', 5]], chocolate: [['Bombom', 3], ['Barra ao leite', 7], ['Trufa', 5], ['Chocolate quente', 7]], cafe: [['Chocolate quente', 7], ['Bolo de cenoura', 9], ['Pão de queijo', 5], ['Suco de laranja', 6]] };
  function snacks(which = 'ze') {
    if (state !== 'home') return; resume = 'home'; setState('pause');
    dialog({ cafe: 'Café Mirante', padaria: 'Padaria', pizzaria: 'Pizzaria', chocolate: 'Chocolateria' }[which] || 'Seu Zé', `<p>O que vai ser hoje${K.player.name ? ', ' + K.player.name : ''}?</p><div class="menu">${MENU[which].map(([n, p], i) => `<button data-i="${i}" ${wallet.money < p ? 'disabled' : ''}><b>${n}</b><span>${K.cash(p)}</span></button>`).join('')}</div>${wallet.money < 5 ? '<p>Você está sem dinheiro. Ganhe fazendo manobras e volte depois.</p>' : ''}`, 'Agora não', () => { $('dialog').hidden = true; setState('home'); });
    $('d2').hidden = true; $('dbody').onclick = e => { const b = e.target.closest('.menu button'); if (!b) return; const [n, p] = MENU[which][+b.dataset.i]; if (!wallet.spend(p)) return; K.sound.cash(); $('phoneMoney').textContent = K.cash(wallet.money); $('dialog').hidden = true; setState('home'); home.ctx.sip(null, null, null, null, n + ': que delícia!'); };
  }
  $('d1').onclick = () => action?.();
  $('d3').onclick = () => extra ? extra() : openPhone('loja');
  $('d2').onclick = () => { $('dialog').hidden = true; $('night').style.opacity = 0; crew.enter(null); home = parked = ride = null; target = null; setState('map'); $('phoneMoney').textContent = K.cash(wallet.money); refresh(); };
  $('pause').onclick = pause;
  $('mute').onclick = () => { prefs.set('som', prefs.get('som') === 'mudo' ? 'normal' : 'mudo'); applySettings(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { film(false); pause(); } });
  addEventListener('blur', () => keys.clear());

  // ---------- controles ----------
  const names = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'up', KeyW: 'up' };
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT') return;
    if (state === 'lift' && ['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); skip?.(); return; }
    if (state === 'rescue' && !e.repeat && ['Escape', 'Enter'].includes(e.code)) { e.preventDefault(); endStory(); return; }
    if (K.phone.isOpen) { if (e.code === 'Escape' || e.code === 'KeyC') { e.preventDefault(); closePhone(); } return; }
    if (e.code === 'KeyC' && !e.repeat) { openPhone(); return; }
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (state === 'pause') action(); else pause(); return; }
    if ((state === 'home' || state === 'moto') && (e.code === 'KeyE' || e.code === 'Enter')) { if (!e.repeat) $('acts').firstElementChild?.click(); e.preventDefault(); return; }
    if (!['run', 'count', 'home', 'moto'].includes(state)) return;
    if (state === 'home' && e.code === 'KeyR' && !e.repeat) { setPace(prefs.num('casa') ? 'andar' : 'correr'); return; }
    if (names[e.code]) { keys.add(names[e.code]); e.preventDefault(); }
    if (e.code === 'Space') { if (!e.repeat && state === 'run') input.jump = true; e.preventDefault(); }
    if (e.code === 'KeyX') { if (!e.repeat && state === 'run') input.trick = true; e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(names[e.code]));
  const view = $('view');
  // Em casa: toque rápido anda até o ponto; deslizar na esquerda é o controle de andar; deslizar na direita (ou o mouse) gira a câmera
  const looks = new Map(), pad = $('stick'); let finger = null, cx = 0, cy = 0;
  const lift = () => { finger = null; stick.x = stick.y = 0; pad.style.left = pad.style.top = pad.style.bottom = ''; pad.classList.remove('on'); knob(); };
  const drag = e => { const R = 46, x = e.clientX - cx, y = cy - e.clientY, n = Math.hypot(x, y); if (n > R * 1.5) { cx += x * (1 - R * 1.5 / n); cy -= y * (1 - R * 1.5 / n); } const k = Math.max(R, n); stick.x = x / k; stick.y = y / k; if (Math.hypot(stick.x, stick.y) < .16) stick.x = stick.y = 0; knob(); };
  function hold(e, fixed) { finger = e.pointerId; const r = pad.getBoundingClientRect(); if (fixed) { cx = r.left + r.width / 2; cy = r.top + r.height / 2; } else { cx = e.clientX; cy = e.clientY; pad.style.left = cx - r.width / 2 + 'px'; pad.style.top = cy - r.height / 2 + 'px'; pad.style.bottom = 'auto'; } pad.classList.add('on'); }
  view.addEventListener('pointerdown', e => { if (state !== 'home' && state !== 'moto') return; if (state === 'home') roomList(false); looks.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), walk: e.pointerType !== 'mouse' && finger === null && e.clientX < innerWidth * .46 && e.clientY > innerHeight * .3 }); });
  view.addEventListener('pointermove', e => {
    if (e.pointerId === finger) return drag(e);
    const a = looks.get(e.pointerId); if (!a || state !== 'home' && state !== 'moto') return; if (!a.moved && Math.hypot(e.clientX - a.x0, e.clientY - a.y0) < 9) return;
    a.moved = true; if (a.walk && finger === null) { hold({ pointerId: e.pointerId, clientX: a.x0, clientY: a.y0 }); return drag(e); }
    if (state === 'home') home.turn((e.clientX - a.x) * .0062, (e.clientY - a.y) * .004); a.x = e.clientX; a.y = e.clientY;
  });
  view.addEventListener('pointerup', e => { const a = looks.get(e.pointerId); if (a && !a.moved && state === 'home' && performance.now() - a.t < 450) home.tap(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2, camera); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, e => { looks.delete(e.pointerId); if (e.pointerId === finger) lift(); });
  pad.addEventListener('pointerdown', e => { e.preventDefault(); if (state !== 'home' && state !== 'moto') return; try { pad.setPointerCapture(e.pointerId); } catch {} hold(e, true); drag(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === finger) drag(e); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, e => { if (e.pointerId === finger) lift(); });
  view.addEventListener('pointerdown', e => { touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); try { view.setPointerCapture(e.pointerId); } catch {} });
  view.addEventListener('pointermove', e => { if (touches.has(e.pointerId)) touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, e => touches.delete(e.pointerId));
  // Garante que nenhum dedo fique "preso" virando o personagem
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (!e.touches.length) { touches.clear(); keys.delete('down'); keys.delete('up'); } });
  addEventListener('blur', () => touches.clear());
  addEventListener('contextmenu', e => { if (state !== 'map') e.preventDefault(); });
  $('touchJump').addEventListener('pointerdown', e => { e.preventDefault(); if (state === 'run') input.jump = true; });
  $('touchTrick').addEventListener('pointerdown', e => { e.preventDefault(); if (state === 'run') input.trick = true; });
  $('pushBtn').addEventListener('pointerdown', e => { e.preventDefault(); keys.add('up'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('pushBtn').addEventListener(n, () => keys.delete('up'));
  $('touchBrake').addEventListener('pointerdown', e => { e.preventDefault(); keys.add('down'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('touchBrake').addEventListener(n, () => keys.delete('down'));

  $('phoneMoney').textContent = K.cash(wallet.money);
  refresh(); applySettings(); requestAnimationFrame(loop);
  // O que estava salvo na conta entra no lugar assim que chega; quem já tem nome neste aparelho não espera nada
  const synced = K.cloud.open(() => {
    wallet.reload(); readPick(); applySettings(); $('phoneMoney').textContent = K.cash(wallet.money); if (state === 'map') { drawOptions(); refresh(); } if (asking && K.player.name) { asking = false; $('dialog').hidden = true; toast(`Oi de novo, ${K.player.name}!`); }
  });
  if (!K.player.name) Promise.race([synced, new Promise(r => setTimeout(r, window.claude ? 2500 : 0))]).then(askName);
  K.debug = { who: () => pick.who, startStory, redress(g) { pick.gear = g; world.scene.remove(rider.root); rider = K.makeRider(pick.who, g, world.env); world.scene.add(rider.root); run.body = fresh().body; }, crew, get world() { return world; }, get renderer() { return renderer; }, get ride() { return ride; }, goSpot, mark, where, get target() { return target; }, goHome, stick, get home() { return home; }, get match() { return match; }, playAt, get camera() { return camera; }, step, render, endStory, filmFrame, openPhone, get story() { return story; }, get run() { return run; }, get course() { return course; }, get state() { return state; }, input, keys, get info() { return renderer.info.render; } };
})();
