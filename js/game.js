// Liga tudo: escolhas, subida no teleférico, descida, câmera e resultado.
(() => {
  const $ = id => document.getElementById(id), K = SKI, body = document.body;
  const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('morro-' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('morro-' + k, JSON.stringify(v)); } catch {} } };
  const pick = store.get('escolhas', {});
  if (!K.characters[pick.who]) pick.who = 'crianca';
  if (!K.gear[pick.gear]) pick.gear = 'esqui';
  let color = null, place = null, state = 'map';
  const degrees = g => Math.round(Math.atan(g) * 180 / Math.PI) + '°';
  const steepest = Object.fromEntries(K.places.map(p => [p.id, degrees(K.makeCourse(p).steepest)]));
  const fmt = t => t.toFixed(1).replace('.', ',');
  const recordKey = p => `${p.id}v${p.version}-${pick.who}-${pick.gear}`;

  // ---------- mapa ----------
  $('colors').innerHTML = Object.entries(K.colors).map(([id, c]) => `<button data-v="${id}" style="--c:${c.hex}"><i></i><span><b>${c.name}</b><span>${c.level}</span></span></button>`).join('');
  const options = (el, list) => $(el).innerHTML = Object.entries(list).map(([id, o]) => `<button data-v="${id}"><svg viewBox="-24 -84 48 90" aria-hidden="true">${el === 'who' ? K.map.mini(id, 'esqui') : K.map.mini('adulto', id)}</svg>${o.name}</button>`).join('');
  options('who', K.characters); options('gear', K.gear);

  function refresh() {
    for (const [el, v] of [['colors', color], ['who', pick.who], ['gear', pick.gear]])
      for (const b of $(el).children) b.setAttribute('aria-pressed', b.dataset.v === v);
    place = K.places.find(p => p.color === color) || null;
    K.map.show(color); K.map.stand(place, pick.who, pick.gear);
    const c = K.characters[pick.who], g = K.gear[pick.gear], best = place && store.get('recorde', {})[recordKey(place)];
    $('about').textContent = place
      ? `${place.note} Inclinação de até ${steepest[place.id]}. Toque em Subir no mapa para pegar o ${place.lift.toLowerCase()}.${best ? ` Seu recorde: ${fmt(best)} s.` : ''}`
      : `${c.name} ${c.note}. ${g.name} ${g.note}.`;
    store.set('escolhas', pick);
  }
  const chooser = (el, fn) => $(el).addEventListener('click', e => { const b = e.target.closest('button'); if (b && state === 'map') { fn(b.dataset.v); refresh(); } });
  chooser('colors', v => color = v); chooser('who', v => pick.who = v); chooser('gear', v => pick.gear = v);
  K.map.onLift(p => {
    if (state !== 'map') return;
    if (p.color !== color) { color = p.color; refresh(); return; }
    place = p; goUp();
  });

  function setState(s) {
    state = s; body.dataset.screen = s;
    $('hud').hidden = !['count', 'run', 'pause', 'end'].includes(s);
    $('pause').hidden = !['count', 'run'].includes(s);
    $('skip').hidden = s !== 'lift';
  }
  let skip = null;
  function goUp() {
    K.sound.start(); setState('lift');
    skip = K.map.ride(place, pick.who, pick.gear, () => {
      $('fade').classList.add('on');
      setTimeout(() => { if (state === 'lift') { load(); startRun(); } $('fade').classList.remove('on'); }, 420);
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
    if (loaded !== place.id) { world?.dispose(); course = K.makeCourse(place); world = null; }
    // Mundo novo a cada descida: bandeiras e marcas na neve voltam ao começo
    world?.dispose(); world = K.makeWorld(course, renderer); loaded = place.id;
    rider = K.makeRider(pick.who, pick.gear, world.env); world.scene.add(rider.root);
  }

  // Batida acima desta velocidade (m/s) chama o resgate, no máximo uma vez por descida
  const UGLY = 22;
  let story = null, storyAt = 0;
  const input = { steer: 0, brake: false, jump: false }, keys = new Set(), touches = new Map();
  let clock = 0, wait = 0, acc = 0, spin = 0, shake = 0, endAt = 0, lean = 0, lastHeading = 0, slow = 0, frames = 0, pitch = 0, yaw = 0;
  const cam = new THREE.Vector3(), goal = new THREE.Vector3();

  function startRun() {
    if (!renderer) {
      setState('end'); $('hud').hidden = true;
      return dialog('Sem 3D por aqui', '<p>Este navegador está com o WebGL desligado, e o jogo precisa dele. Abra no Chrome, Safari ou Edge atualizado.</p>', 'Tentar de novo', () => location.reload());
    }
    story?.end(); story = null; storyAt = 0; $('story').hidden = true;
    run = K.newRun(course, pick.who, pick.gear); wait = 3.4; acc = spin = shake = lean = lastHeading = 0; input.steer = 0; keys.clear(); touches.clear(); input.jump = false;
    $('hud').style.setProperty('--c', K.colors[place.color].hex); $('dialog').hidden = true; $('toast').className = ''; $('big').textContent = '';
    const touch = matchMedia('(pointer:coarse)').matches; if (touch) body.classList.add('is-touch');
    $('hint').textContent = body.classList.contains('is-touch') ? 'Segure o lado esquerdo ou direito da tela para virar' : '← → viram, espaço pula, ↓ freia';
    $('hint').style.opacity = 1; $('hint').hidden = false;
    setState('count'); placeCamera(1, true); hud();
  }
  // Câmera atrás do jogador. Ela inclina menos que a neve: assim a ladeira aparece caindo à frente,
  // com o horizonte no alto da tela e o jogador mais embaixo nos paredões.
  function placeCamera(dt, snap) {
    const back = 4.4 + run.speed * .03, bend = course.bend(run.d + 6), angle = bend * .8 + (run.travel - bend) * .4, d = run.d - back * Math.cos(angle), y = world.ground(run.x, run.d) + run.air;
    const x = run.x - Math.sin(angle) * back, ease = r => snap ? 1 : 1 - Math.exp(-dt * r);
    const steep = K.clamp((course.grade(run.d + 5) + course.grade(run.d + 14)) / 2, 0, 1);
    goal.set(x, Math.max(world.ground(x, d) + 1.75, y + 2.7) + run.air * .15, -d);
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
  function toast(text) { const t = $('toast'); t.textContent = text; t.className = ''; void t.offsetWidth; t.className = 'show'; }

  function handle(events) {
    for (const e of events) {
      const y = world.ground(run.x, run.d);
      if (e.type === 'gate') { K.sound.gate(); world.markGate(e.gate.index, true); }
      else if (e.type === 'miss') { K.sound.miss(); world.markGate(e.gate.index, false); toast(`Perdeu a bandeira: +${K.GATE_PENALTY} s`); }
      else if (e.type === 'takeoff') K.sound.jump();
      else if (e.type === 'land') { world.puff(run.x, y, -run.d, 0, 1, -run.speed * .5, 46, 2.4, .6, 1.2); if (e.bonus) { K.sound.bonus(); toast(`Belo salto! −${K.JUMP_BONUS} s`); } }
      else if (e.type === 'crash') { K.sound.crash(); shake = .5; spin = 0; if (e.speed > UGLY && !run.rescued) { run.rescued = true; run.down = 3; storyAt = clock + 1.3; setTimeout(() => { if (storyAt) $('fade').classList.add('on'); }, 850); } world.puff(run.x, y + .4, -run.d, 0, 2.4, -3, 80, 5, .4, 1.1); toast(e.kind === 'skier' ? 'Batida! Olha o outro aí' : 'Tombo!'); }
      else if (e.type === 'finish') { K.sound.finish(); endAt = clock + 2; }
    }
  }
  function hud() {
    $('time').textContent = fmt(K.total(run)); $('flags').textContent = `${run.passed} de ${course.gates.length} bandeiras`;
    $('speed').firstChild.textContent = Math.round(run.speed * 3.6);
    $('slope').textContent = degrees(Math.max(0, course.grade(run.d)));
    $('progress').firstChild.style.top = Math.min(100, run.d / course.length * 100) + '%';
  }

  function drawRider(dt) {
    const y = world.ground(run.x, run.d), h = .6, dy = world.ground(run.x, run.d + h) - world.ground(run.x, run.d - h), dx = world.ground(run.x + h, run.d) - world.ground(run.x - h, run.d);
    const rate = dt ? (run.heading - lastHeading) / dt : 0; lastHeading = run.heading;
    // Inclina para dentro conforme a força da curva; na troca de lado o corpo passa pelo centro e sobe
    const force = run.down ? 0 : input.steer * (.35 + Math.min(.5, run.speed / 60)) + K.clamp(rate, -2, 2) * .1 + (run.heading - course.bend(run.d)) * .25;
    lean += (force - lean) * (1 - Math.exp(-dt * 7));
    const r = rider.root; r.position.set(run.x, y + run.air, -run.d);
    r.rotation.order = 'ZXY'; r.rotation.set(Math.atan2(dy, 2 * h) * (run.air > .3 ? .4 : 1), -run.heading, Math.atan2(dx, 2 * h) * .6);
    const t = K.clamp(lean, -1, 1);
    rider.update({ turn: t, crouch: (run.tuck ? .9 : .25 + Math.abs(t) * .5) + Math.sin(clock * 13) * Math.min(.06, run.speed * .0014), brake: run.brake ? 1 : 0, air: run.air > .25 && !run.down ? 1 : 0 }, dt, clock);
    if (run.down > 0) { spin += dt; const e = Math.min(1, spin / .5); rider.body.rotation.x = -1.35 * e; rider.body.rotation.y = e * 2.2; rider.body.position.y = .12 * e; }
    else { rider.body.rotation.x = rider.body.rotation.y = 0; rider.body.position.y = 0; }
    r.visible = !(run.safe > 0 && !run.down && Math.floor(clock * 12) % 2);

    const ground = run.air <= 0 && !run.down && run.speed > 1, scale = r.scale.x, c = Math.cos(run.heading), s = Math.sin(run.heading);
    if (pick.gear === 'snowboard') world.track('b', run.x, run.d, .13 * scale + Math.abs(t) * .05, ground);
    else for (const k of [-1, 1]) world.track(k, run.x + k * .15 * scale * c, run.d - k * .15 * scale * s, .06, ground);
    // Neve voando: rastro de pó na velocidade e leque para fora da curva quando a borda corta a neve
    if (ground) {
      const slip = Math.abs(run.heading - run.travel) + Math.abs(t) * .5 + (run.brake ? 1 : 0), out = -Math.sign(t || 1), v = run.speed;
      const fx = Math.sin(run.travel) * v, fz = -Math.cos(run.travel) * v, count = (v * .8 + slip * v * 6) * dt; let n = Math.floor(count + Math.random());
      const hard = Math.min(1, slip * 1.4);
      while (n-- > 0) {
        const along = (Math.random() - .35) * 1.1 * scale, foot = pick.gear === 'snowboard' ? 0 : (Math.random() < .5 ? -1 : 1) * .15 * scale, both = run.brake ? (Math.random() < .5 ? -1 : 1) : out;
        world.puff(run.x - s * along + c * foot, y, -run.d + c * along - s * foot * -1, fx * .55 + both * c * hard * (1.5 + v * .13), .5 + hard * (1 + v * .085), fz * .55, 1, .5 + hard, .45, .75 + hard * .5);
      }
    }
  }

  // ---------- resgate ----------
  function startStory() {
    storyAt = 0; setState('rescue'); K.sound.quiet(); keys.clear(); touches.clear(); $('toast').className = ''; $('fade').classList.remove('on');
    rider.root.visible = false; world.others.forEach(o => o.root.visible = false);
    story = K.makeRescue({ world, course, run, who: pick.who, gear: pick.gear }, {
      onCaption: text => $('caption').textContent = text, onPart: i => $('fade').classList.toggle('on', i < 0), onEnd: endStory,
    });
    $('story').hidden = false;
  }
  // Pular em qualquer parte ou assistir até o fim dá no mesmo: volta à descida sem nenhum machucado
  function endStory() {
    if (state !== 'rescue') return;
    story.end(); story = null; $('story').hidden = true; $('fade').classList.remove('on');
    run.down = .01; run.air = 0; rider.root.visible = true; keys.clear(); touches.clear(); input.steer = 0;
    lastHeading = run.heading; setState('run'); step(1 / 60); run.safe = 2.5; placeCamera(1, true); toast('Novo em folha!');
  }
  $('skipStory').onclick = endStory;

  function step(dt) {
    clock += dt;
    if (state === 'rescue') { story.step(dt, camera.aspect); return; }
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
      input.brake = keys.has('down');
      acc += dt;
      while (acc >= 1 / 120) { handle(K.step(course, run, input, 1 / 120)); input.jump = false; acc -= 1 / 120; }
      if (run.d > 90) $('hint').style.opacity = 0;
      K.sound.motion(run.speed, run.heading, run.air <= 0 && !run.down);
      if (state === 'run' && run.finished && clock > endAt) finish();
      if (state === 'run') hud();
    }
    if (state !== 'pause') {
      drawRider(dt);
      run.skiers.forEach((k, i) => {
        const o = world.others[i], y = world.ground(k.x, k.d); o.root.visible = Math.abs(k.d - run.d) < 260; if (!o.root.visible) return;
        o.root.position.set(k.x, y, -k.d); o.root.rotation.order = 'ZXY'; o.root.rotation.set(Math.atan2(world.ground(k.x, k.d + .6) - world.ground(k.x, k.d - .6), 1.2), -k.heading, 0);
        o.update({ crouch: .35, turn: k.heading }, dt, clock + i);
      });
      placeCamera(dt); world.update(dt, clock, camera, rider.root.position);
    }
  }
  const render = () => story ? renderer.render(story.scene, story.camera) : renderer.render(world.scene, camera);

  let before = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(.05, (now - before) / 1000), real = now - before; before = now;
    if (!['count', 'run', 'pause', 'end', 'rescue'].includes(state) || !world || !run) return;
    step(dt); render();
    // Aparelho lento: baixa a resolução e, por último, desliga as sombras
    if (state === 'run' && real < 500) { frames++; if (real > 27) slow++; if (frames >= 90) { if (slow > 45 && quality > .4) { quality = quality > .8 ? .7 : .4; if (quality < .5) world.sun.castShadow = false; resize(); } frames = slow = 0; } }
  }

  // ---------- fim, pausa ----------
  let action = null;
  function dialog(title, html, button, fn) { $('dt').textContent = title; $('dbody').innerHTML = html; $('d1').textContent = button; action = fn; $('dialog').hidden = false; $('d1').focus({ preventScroll: true }); }
  function finish() {
    const t = K.total(run), m = K.medal(place, t), all = store.get('recorde', {}), k = recordKey(place), old = all[k], better = !old || t < old;
    if (better) { all[k] = t; store.set('recorde', all); }
    setState('end'); $('hud').hidden = true; K.sound.quiet();
    const next = m === 'ouro' ? null : place.medals[m === 'prata' ? 0 : m === 'bronze' ? 1 : 2], nextName = m === 'prata' ? 'ouro' : m === 'bronze' ? 'prata' : 'bronze';
    dialog(m ? `Medalha de ${m}` : 'Chegou!', `<dl><dt>Descida</dt><dd>${fmt(run.time)} s</dd>
      <dt>Bandeiras perdidas: ${run.missed}</dt><dd>+${run.missed * K.GATE_PENALTY} s</dd><dt>Rampas bem saltadas: ${run.jumps}</dt><dd>−${run.jumps * K.JUMP_BONUS} s</dd>
      <dt class="total">Tempo final</dt><dd class="total">${fmt(t)} s</dd></dl>
      <p>${better ? (old ? `Novo recorde! O anterior era ${fmt(old)} s.` : 'Primeiro tempo registrado nesta pista.') : `Seu recorde é ${fmt(old)} s.`}</p>${next ? `<p>Para a medalha de ${nextName}, faça até ${next} s.</p>` : ''}`,
      'Descer de novo', () => { load(); startRun(); });
  }
  let resume = 'run';
  function pause() {
    if (state !== 'run' && state !== 'count') return;
    resume = state; setState('pause'); K.sound.quiet(); keys.clear(); touches.clear();
    dialog('Pausado', body.classList.contains('is-touch') ? '<p>Segure os lados da tela para virar. Use os botões para pular e frear.</p>' : '<p>← → viram, espaço pula, ↓ freia.</p>', 'Continuar', () => { $('dialog').hidden = true; setState(resume); });
  }
  $('d1').onclick = () => action?.();
  $('d2').onclick = () => { $('dialog').hidden = true; setState('map'); refresh(); };
  $('pause').onclick = pause;
  $('mute').onclick = () => { $('mute').textContent = K.sound.toggle() ? 'Som desligado' : 'Som ligado'; };
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  addEventListener('blur', () => keys.clear());

  // ---------- controles ----------
  const names = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down' };
  addEventListener('keydown', e => {
    if (state === 'lift' && ['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); skip?.(); return; }
    if (state === 'rescue' && !e.repeat && ['Escape', 'Enter'].includes(e.code)) { e.preventDefault(); endStory(); return; }
    if ((e.code === 'Escape' || e.code === 'KeyP') && !e.repeat) { if (state === 'pause') action(); else pause(); return; }
    if (state !== 'run' && state !== 'count') return;
    if (names[e.code]) { keys.add(names[e.code]); e.preventDefault(); }
    if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { if (!e.repeat && state === 'run') input.jump = true; e.preventDefault(); }
  });
  addEventListener('keyup', e => keys.delete(names[e.code]));
  const view = $('view');
  view.addEventListener('pointerdown', e => { touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); try { view.setPointerCapture(e.pointerId); } catch {} });
  view.addEventListener('pointermove', e => { if (touches.has(e.pointerId)) touches.set(e.pointerId, e.clientX < innerWidth / 2 ? -1 : 1); });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(n, e => touches.delete(e.pointerId));
  // Garante que nenhum dedo fique "preso" virando o personagem
  for (const n of ['touchend', 'touchcancel']) addEventListener(n, e => { if (!e.touches.length) { touches.clear(); keys.delete('down'); } });
  addEventListener('blur', () => touches.clear());
  addEventListener('contextmenu', e => { if (state !== 'map') e.preventDefault(); });
  $('touchJump').addEventListener('pointerdown', e => { e.preventDefault(); if (state === 'run') input.jump = true; });
  $('touchBrake').addEventListener('pointerdown', e => { e.preventDefault(); keys.add('down'); });
  for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $('touchBrake').addEventListener(n, () => keys.delete('down'));

  refresh(); requestAnimationFrame(loop);
  K.debug = { step, render, endStory, get story() { return story; }, get run() { return run; }, get course() { return course; }, get state() { return state; }, input, keys, get info() { return renderer.info.render; } };
})();
