// Léo e Bia esquiando junto: chegam um tempo depois do convite, descem ao lado do jogador, pulam rampas, esperam quando ele cai e vão de moto também.
(() => {
  const K = SKI, { clamp } = K, near = a => Math.atan2(Math.sin(a), Math.cos(a));

  // Um passo de quem acompanha. b = { x, d, speed, heading, air, vy, side, phase, t }; pals = os outros companheiros. Sem tela: dá para testar no Node
  function follow(course, run, b, dt, pals = []) {
    b.t += dt; let lead; const off = run.x - course.center(run.d), still = run.down > 0 || run.speed < 1.5; lead = still ? .9 + (b.side === pals.find(o => o !== b)?.side && b.phase > 1 ? 1.6 : 0) : 4.2 + Math.sin(b.t * .23 + b.phase) * 3.4; const side = b.x - run.x, ahead = b.d - run.d, block = ahead > -.5 && ahead < 7 && Math.abs(side) < 1.7, cross = !still && side * b.side < 0 && Math.abs(ahead) < 8;
    // Na frente do jogador ou mudando de lado: some para longe à frente ou passa por trás, nunca corta o caminho
    if (!still && (block || cross)) lead = ahead > 3 ? 9 : -4; const gap = run.d + lead - b.d;
    if (gap > 70) { b.d = run.d - 16; b.x = course.center(b.d) + clamp(off, -1, 1); b.speed = run.speed; b.air = b.vy = 0; } // ficou longe demais: reaparece atrás da câmera
    const want = clamp((still ? 0 : run.speed * Math.cos(run.travel || 0)) + gap * .85, still && block ? 2.4 : 0, Math.max(run.speed, 5) + 11), fly = b.air > 0 && !b.ramp;
    if (!fly) b.speed += clamp(want - b.speed, -15 * dt, 11 * dt);
    const W = Math.max(1.5, course.width(b.d) - 1), c = course.center(b.d); const outer = pals.some(o => o !== b && o.side === b.side && o.phase < b.phase); let room = (outer ? 5.1 : 2.9) + Math.sin(b.t * .31 + b.phase * 2) * .6;
    if (Math.abs(clamp(off + b.side * room, -W, W) - off) < 2 && b.t - (b.flip ?? -9) > 2.5) { b.side *= -1; b.flip = b.t; } // sem espaço deste lado: troca
    let x = c + clamp(off + b.side * room + Math.sin(b.t * 1.25 + b.phase) * .7, -W, W);
    for (const o of pals) if (o !== b && outer && Math.abs(o.d - b.d) < 3.5 && Math.abs(o.x - x) < 1.7) x = o.x + b.side * 1.7;
    const reach = 5 + b.speed * .75; for (const o of [...course.near(b.d + 4), ...course.near(b.d + 24), ...run.skiers]) { const r = (o.kind ? o.r * (o.size || 1) : .7) + 1.1, q = o.d - b.d; if (q > -1.5 && q < reach && Math.abs(x - o.x) < r) x = o.x + ((x - o.x || b.side) < 0 || o.x > c + W - r ? -r : r); }
    if (ahead > -2.5 && ahead < 7 && (x - run.x) * (side || b.side) < 1.9 * Math.abs(side || 1)) x = run.x + Math.sign(side || b.side) * 2.3; // não corta a frente do jogador
    const lim = Math.max(.6, b.speed * .62), vx = b.speed < .25 ? 0 : clamp((x - b.x) * 1.7, -lim, lim), aim = b.speed < .4 && still ? -b.side * 1.15 : Math.atan2(vx, Math.max(1.2, b.speed)); if (!fly) b.heading += near(aim - b.heading) * (1 - Math.exp(-dt * 5));
    if (b.speed > .05) { b.x += Math.sin(clamp(b.heading, -.9, .9)) * b.speed * dt; b.d += Math.cos(clamp(b.heading, -.9, .9)) * b.speed * dt; }
    for (const o of course.near(b.d)) { const r = o.r * (o.size || 1) + .45, dx = b.x - o.x, dd = b.d - o.d, h = Math.hypot(dx, dd); if (h < r && b.air < (o.h || 2) * (o.size || 1)) { b.x = o.x + (dx || .01) / (h || .01) * r; b.d = o.d + dd / (h || .01) * r; } }
    { const dx = b.x - run.x, dd = b.d - run.d; if (Math.abs(dd) < 1.1 && Math.abs(dx) < 1.15) b.x = run.x + (dx < 0 ? -1.15 : 1.15); }
    const lift = K.rampLift(course, b.x, b.d); if (!fly && lift > 0 && lift >= b.air - .25) { b.ramp = true; b.air = lift; b.vy = 0; } else if (b.ramp) { b.ramp = false; b.vy = 2.4 + Math.min(b.speed, 30) * .11; b.spin = b.speed > 12 ? 0 : null; }
    if (!b.ramp && (b.air > 0 || b.vy > 0)) { b.vy -= 13.5 * dt; b.air += b.vy * dt; if (b.air <= 0) { b.air = b.vy = 0; b.spin = null; } }
    return b;
  }

  const LINES = {
    leo: { chegou: ['Cheguei! Bora descer', 'Ó eu aqui! Partiu'], tombo: ['Eita! Levanta aí, mano', 'Nossa, que tombo! Tá inteiro?'], manobra: ['Irado!', 'Que manobra foi essa?!'], fim: ['Boa descida! Mais uma?'] },
    bia: { chegou: ['Cheguei! Senti saudade', 'Oi! Vamos juntos?'], tombo: ['Ai! Você está bem?', 'Calma, eu espero você'], manobra: ['Uau, que lindo!', 'Arrasou!'], fim: ['Adorei! Vamos de novo?'] },
  }, PITCH = { leo: 1.1, bia: 1.4 };

  // hooks: { say(id, texto), arrived(id) }. O convite conta o tempo de verdade, em qualquer tela
  K.makeCrew = function (hooks) {
    const here = K.party = new Set(), due = new Map(), men = []; let W = null, talked = -9, clock = 0, wasDown = false, host = null;
    const line = (id, what, force) => { if (!force && clock - talked < 7 && clock >= talked) return; talked = clock; const l = LINES[id][what]; hooks.say(id, l[Math.floor(Math.random() * l.length)], PITCH[id]); };
    const place = m => { const { b, r } = m, G = W.world.ground, y = G(b.x, b.d), R = r.root; R.position.set(b.x, y + b.air, -b.d); R.rotation.order = 'ZXY'; R.rotation.set(Math.atan2(G(b.x, b.d + .6) - G(b.x, b.d - .6), 1.2) * (b.air > .3 ? .4 : 1), -b.heading, 0); };
    function add(id, back) {
      const P = K.friends[id], i = id === 'leo' ? 0 : 1, m = { id }, { world, run, mode } = W; W.world.crew = men;
      if (mode === 'moto') { const s = W.at(), moto = K.makeMoto(world.env, id === 'leo' ? '#1a1c22' : '#8a4fc2', null); m.ride = K.rideMoto({ world, course: W.course, who: P.who, moto, at: { x: s.x + (i ? 3 : -3), d: Math.max(-6, s.d - 3), dir: s.dir, speed: Math.max(0, s.speed) }, gear: P.gear, top: K.moto.TOP * 1.35, look: P.look, quiet: true }); m.root = moto.root; m.ride.step(1 / 60, { steer: 0, gas: 0 }, null, true); }
      else if (mode === 'casa') { m.r = K.makeRider(P.who, null, world.env, P.look, { lite: true, pack: false, helmet: 'gorro' }); m.root = m.r.root; const [x, z] = W.deck[i]; m.root.position.set(x, W.up, z); m.root.rotation.y = i ? .35 : -.35; world.scene.add(m.root); }
      else { m.r = K.makeRider(P.who, P.gear, world.env, P.look, { lite: true, pack: false }); m.root = m.r.root; m.b = { x: run.x + (i ? 2.8 : -2.8), d: back ? Math.max(.5, run.d - 14) : run.d + .3, speed: back ? run.speed + 3 : run.speed, heading: run.travel || 0, air: 0, vy: 0, side: i ? 1 : -1, phase: i * 2.4 + .4, t: 0 }; world.scene.add(m.root); place(m); }
      men.push(m);
    }
    const remove = m => { m.ride?.end(); m.root.parent?.remove(m.root); m.root.traverse(o => o.skeleton?.dispose()); men.splice(men.indexOf(m), 1); };
    const C = {
      LINES, men, status: id => here.has(id) || host === id ? 'aqui' : due.has(id) ? 'vindo' : 'casa', get host() { return host; },
      invite(id, ms = 11000 + Math.random() * 7000) { if (C.status(id) === 'casa') due.set(id, Date.now() + ms); },
      dismiss(id) { due.delete(id); here.delete(id); if (host === id) host = null; const m = men.find(m => m.id === id); if (m) remove(m); },
      // Entrou na casa de um deles: quem mora ali fica dentro de casa e volta a acompanhar na saída
      visit(id) { if (host && host !== id) here.add(host); host = null; if (here.has(id)) { here.delete(id); host = id; } },
      enter(w) { while (men.length) remove(men[0]); W = w; if (!W) return; if (W.mode !== 'casa' && host) { here.add(host); host = null; } for (const id of here) add(id); },
      hide(on) { for (const m of men) m.root.visible = !on; },
      // Vê quem chegou. Chamado o tempo todo, até com o celular aberto
      pump(live) { for (const [id, t] of due) if (Date.now() >= t && live) { due.delete(id); here.add(id); if (W) add(id, true); hooks.arrived(id, W?.mode); line(id, 'chegou', true); } },
      cheer(what) { if (men.length) line(men[Math.floor(Math.random() * men.length)].id, what); },
      step(dt, now) {
        clock += dt; if (!W || !men.length) return; const { run, course, world } = W;
        if (W.mode === 'casa') { for (const m of men) { const p = W.at(), R = m.root, dx = R.position.x - p.x, dz = R.position.z - p.z, d = Math.hypot(dx, dz); if (d < 5 && p.l === 0) R.rotation.y += near(Math.atan2(dx, dz) - R.rotation.y) * (1 - Math.exp(-dt * 3)); K.pose.stand(m.r, now + (m.id === 'bia' ? 3 : 0), { arms: d < 3.5 && now % 6 < 2 ? 'acenar' : m.id === 'bia' ? 'cintura' : 'solto' }); } return; }
        if (W.mode === 'moto') { const s = W.at(); men.forEach((m, i) => { const q = m.ride.s, side = m.id === 'leo' ? -1 : 1, cs = Math.cos(s.dir), sn = Math.sin(s.dir), back = -3.4 - i * 2.4, tx = s.x + cs * side * 4.2 - sn * back + sn * s.speed * .8, td = s.d - sn * side * 4.2 - cs * back + cs * s.speed * .8, dx = tx - q.x, dd = td - q.d, far = Math.hypot(s.x - q.x, s.d - q.d), left = dx * Math.sin(q.dir) + dd * Math.cos(q.dir) - s.speed * .8;
          if (far > 55) Object.assign(q, { x: s.x + cs * side * 3 - sn * 12, d: s.d - sn * side * 3 - cs * 12, dir: s.dir, speed: s.speed, air: 0 }); const rest = Math.abs(s.speed) < 1 && far < 9, turn = near(Math.atan2(dx, dd) - q.dir), want = rest ? 0 : clamp(s.speed + left * .7, Math.abs(turn) > 1 ? 4 : 0, K.moto.TOP * 1.3);
          m.ride.step(dt, { steer: rest ? 0 : clamp(turn * 1.8, -1, 1), gas: rest ? (q.speed > .5 ? -.6 : 0) : clamp((want - q.speed) * .5, q.speed > 1 ? -.7 : 0, 1) }, null); }); return; }
        for (const m of men) {
          const b = follow(course, run, m.b, dt, men.map(o => o.b)), last = m.h || 0, turn = clamp((b.heading - last) / dt * .35 + b.heading * .8, -1, 1); m.h = b.heading; m.lean = (m.lean || 0) + (turn - (m.lean || 0)) * (1 - Math.exp(-dt * 6)); place(m); const wait = b.speed < .6;
          m.r.update({ turn: wait ? 0 : m.lean, crouch: wait ? .1 : .3 + Math.min(.4, b.speed * .015), brake: 0, air: b.air > .25 && !b.ramp ? 1 : 0, eagle: b.spin === null && b.air > .6 ? 1 : 0 }, dt, now + b.phase);
          if (b.spin != null) { b.spin = Math.min(1, b.spin + dt / .85); m.r.body.rotation.y = K.smooth(0, 1, b.spin) * Math.PI * 2 * b.side; } else m.r.body.rotation.y = 0;
          const P = K.friends[m.id], k = m.root.scale.x, c = Math.cos(b.heading), s = Math.sin(b.heading), down = b.air <= 0 && b.speed > 1; if (P.gear === 'snowboard') world.track('p' + m.id, b.x, b.d, .13 * k, down); else for (const q of [-1, 1]) world.track('p' + m.id + q, b.x + q * .15 * k * c, b.d - q * .15 * k * s, .06, down);
          m.snow = (m.snow || 0) + (down ? b.speed * dt * (.7 + Math.abs(m.lean) * 1.6) : 0); while (m.snow > 1) { m.snow--; world.puff(b.x + (Math.random() - .5) * .3, world.ground(b.x, b.d), -b.d, s * b.speed * .5 - Math.sign(m.lean) * 1.4, .8 + b.speed * .04, -c * b.speed * .5, 1, .8, .45, .9); }
        }
        const downNow = run.down > 0 && !!run.fall; if (downNow && !wasDown) C.cheer('tombo'); wasDown = downNow;
      },
    };
    return C;
  };
  K.follow = follow;
})();
