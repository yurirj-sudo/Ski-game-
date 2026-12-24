// Sons sintetizados na hora (sem arquivos): vento, esqui na neve, bandeiras, tombo e chegada.
(() => {
  let hiss, ctx, master, muted = false, level = 1;
  function start() {
    if (ctx) { ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); master = ctx.createGain(); master.gain.value = muted ? 0 : .8 * level; master.connect(ctx.destination);
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    hiss = b; const snowOut = ctx.createGain(); snowOut.gain.value = 1.35; snowOut.connect(master); snow = makeSnow(ctx, snowOut);
  }
  // Motor da moto: duas ondas graves que sobem com a velocidade. gas < 0 desliga
  let motorOn = null;
  function motor(speed, gas) {
    if (gas < 0) { if (motorOn && ctx) motorOn.g.gain.setTargetAtTime(0, ctx.currentTime, .12); return; } if (!ready()) return;
    if (!motorOn) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; w.type = 'sine'; w.frequency.value = 23; wg.gain.value = 6; w.connect(wg); wg.connect(a.frequency); wg.connect(b.frequency); f.type = 'lowpass'; f.Q.value = 1.2; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(master); a.start(); b.start(); w.start(); motorOn = { g, f, a, b }; }
    const t = ctx.currentTime, hz = 46 + speed * 92 + gas * 16; motorOn.a.frequency.setTargetAtTime(hz, t, .12); motorOn.b.frequency.setTargetAtTime(hz * .5, t, .12); motorOn.f.frequency.setTargetAtTime(260 + speed * 900 + gas * 380, t, .1); motorOn.g.gain.setTargetAtTime(.055 + speed * .05 + gas * .035, t, .1);
  }
  const ready = () => ctx && ctx.state === 'running';
  // Neve debaixo do esqui, em camadas: base deslizando, borda cortando, raspada da freada e grãos estalando.
  // Separado do jogo para poder ser ouvido fora dele (OfflineAudioContext)
  function makeSnow(c, out) {
    const n = c.sampleRate * 4, buf = c.createBuffer(2, n, c.sampleRate), grit = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      // Ruído rosado, com as pontas emendadas para o laço não estalar
      const d = buf.getChannelData(ch), g = grit.getChannelData(ch); let a = 0, b = 0, e = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a = .99765 * a + w * .099; b = .963 * b + w * .2965; e = .57 * e + w * 1.0527; d[i] = (a + b + e + w * .1848) * .16; } for (let i = 0; i < 2000; i++) { const k = i / 2000; d[i] = d[i] * k + d[n - 2000 + i] * (1 - k); }
      for (let i = 0; i < n * .012; i++) { const p = Math.floor(Math.random() * (n - 900)), len = 60 + Math.random() * 500, v = Math.random() ** 3 * .9; for (let q = 0; q < len; q++) g[p + q] += (Math.random() * 2 - 1) * v * (1 - q / len) ** 2; }
    }
    const layer = (src, rate, chain) => { const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner?.(), fs = chain.map(([type, f, q]) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }); s.buffer = src; s.loop = true; s.loopEnd = (n - 2000) / c.sampleRate; s.playbackRate.value = rate; g.gain.value = 0; [s, ...fs, g, ...(p ? [p] : []), out].reduce((x, y) => (x.connect(y), y)); s.start(0, Math.random() * 2); return { s, g: g.gain, f: fs.map(x => x.frequency), pan: p?.pan }; };
    const L = { base: layer(buf, 1, [['highpass', 180, .5], ['lowpass', 900, .4]]), brilho: layer(buf, 1.3, [['bandpass', 3800, .6]]), borda: layer(buf, 1.15, [['bandpass', 2200, 1.1], ['highpass', 700, .5]]), raspa: layer(buf, .8, [['bandpass', 900, .8]]), graos: layer(grit, 1, [['highpass', 900, .5], ['lowpass', 7000, .5]]), vento: layer(buf, .7, [['bandpass', 380, .8]]) };
    // v: 0 a 1. edge: força da borda, 0 a 1. side: -1 esquerda, 1 direita. brake 0 a 1. board: prancha (mais grave)
    L.set = (t, { speed = 0, edge = 0, side = 0, brake = 0, ground = true, board = false }) => {
      const v = Math.min(1, speed / 30), r = Math.sqrt(v), on = ground ? 1 : 0, low = board ? .72 : 1, to = (p, x, k = .06) => p.setTargetAtTime(x, t, k), fast = ground ? .05 : .025;
      to(L.base.g, on * r * (.36 + (board ? .1 : 0)) * (1 - brake * .4), fast); to(L.base.f[1], (420 + v * 1500) * low);
      to(L.brilho.g, on * v * .17 * (1 - edge * .5), fast); to(L.brilho.f[0], (2600 + v * 2900) * low);
      to(L.borda.g, on * r * edge ** 1.3 * .62, .045); to(L.borda.f[0], (1300 + v * 1500 + edge * 900) * low); if (L.borda.pan) to(L.borda.pan, side * .45, .08);
      to(L.raspa.g, on * r * (brake * 1.0 + Math.max(0, edge - .6) * .5), .05); to(L.raspa.f[0], (560 + v * 900) * low);
      to(L.graos.g, on * Math.min(1, speed / 7) * (.16 + edge * .34 + brake * .3), fast); to(L.graos.s.playbackRate, .55 + v * .9, .1);
      to(L.vento.g, v * v * .55 * (ground ? 1 : 1.35), .18); to(L.vento.f[0], 260 + v * 620, .18);
    };
    return L;
  }
  // skid: quanto a borda está cortando a neve
  let snow = null, was = { edge: 0, side: 0, ground: true, air: 0 };
  function motion(speed, turn, grounded, more = {}) {
    if (!ready()) return; const edge = Math.min(1, Math.abs(more.edge ?? turn)), side = Math.sign(more.edge ?? turn);
    snow.set(ctx.currentTime, { speed, edge, side, brake: more.brake || 0, ground: grounded, board: more.board }); if (speed < .5) { was.ground = grounded; return; }
    // Troca de borda: um "fush" curto. Sair do chão cala a neve; pousar dá uma pancada fofa
    if (grounded && edge > .28 && side !== was.side) { if (speed > 6) burst(1500, .26, .05 + Math.min(.16, speed * .005), 0, 3200, .7); was.side = side; }
    if (!grounded && was.ground) was.air = ctx.currentTime; if (grounded && !was.ground) { const h = Math.min(1, (ctx.currentTime - was.air) / 1.1); if (h > .12) { tone(120, 0, .2, 'sine', .12 + h * .26, 42); burst(700, .28 + h * .3, .12 + h * .26, 0, 260, .5, 'lowpass'); burst(3000, .2 + h * .25, .04 + h * .1, .02, 1400); } } was.ground = grounded;
  }
  // Sopro curto de ruído filtrado: água, neve, tecido
  function burst(f, len = .3, vol = .2, at = 0, to = f, q = .8, type = 'bandpass') {
    if (!ready()) return; const t = ctx.currentTime + at, s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = hiss; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.03, len / 4)); g.gain.exponentialRampToValueAtTime(.0001, t + len); s.connect(fl).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + len + .02);
  }
  function tone(f, at = 0, len = .16, type = 'triangle', vol = .22, to = f) {
    if (!ready()) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len + .02);
  }
  // Batida eletrônica da mesa de som do Léo: um compasso por vez
  let beat = 0;
  function party(on) {
    clearInterval(beat); beat = 0; if (!on || !ready()) return false;
    const bar = () => { for (let i = 0; i < 8; i++) { const t = i * .235; if (i % 2 === 0) tone(130, t, .2, 'sine', .3, 42); else tone(7200, t, .04, 'square', .025, 5200); const f = 110 * 2 ** ([0, 0, 3, 5, 7, 5, 3, 10][i] / 12); tone(f, t + .1, .11, 'sawtooth', .05, f); } }; bar(); beat = setInterval(bar, 1880); return true;
  }
  SKI.sound = {
    pop: () => tone(520, 0, .09, 'sine', .12, 880), ping: () => { tone(1175, 0, .16, 'sine', .14); tone(1568, .11, .28, 'sine', .14); }, key: () => tone(1700, 0, .02, 'square', .02, 1300),
    party, splash: (v = 1) => { burst(900, .5 * v, .3 * v, 0, 320); burst(2600, .35, .13 * v, .05, 900); }, stroke: () => burst(760, .32, .09, 0, 380),
    start, motion, motor, makeSnow,
    gate: () => { tone(880); tone(1320, .07); }, miss: () => tone(220, 0, .25, 'square', .1, 150),
    count: go => tone(go ? 1046 : 523, 0, go ? .5 : .18, 'square', .12), jump: () => tone(300, 0, .25, 'sine', .2, 620),
    bonus: () => [784, 988, 1318].forEach((f, i) => tone(f, i * .07)), crash: () => { tone(150, 0, .4, 'sawtooth', .28, 40); tone(90, .05, .4, 'sine', .4, 35); },
    cash: () => { tone(1568, 0, .07, 'square', .05); tone(2093, .06, .16, 'square', .05); }, trick: () => tone(420, 0, .3, 'sine', .14, 980), push: () => tone(170, 0, .16, 'sine', .16, 90),
    tock: (bat, v) => { const g = .06 + v * .16; tone(bat ? 1150 : 1650, 0, .045, 'triangle', g, bat ? 820 : 1300); tone(bat ? 420 : 640, 0, .03, 'sine', g * .8, 300); },
    clack: v => { const g = Math.min(.3, .05 + v * .3); tone(2300, 0, .035, 'square', g * .35, 1500); tone(1250, 0, .05, 'sine', g, 700); }, note: n => { const S = [0, 4, 7, 11, 12, 7, 4, 2, 5, 9, 12, 9, 7, 4, 2, 0], f = 262 * 2 ** (S[n % 16] / 12); tone(f, 0, .55, 'triangle', .12, f); if (n % 4 === 0) tone(f / 2, 0, .9, 'sine', .1, f / 2); }, riff: () => [0, 3, 5, 0, 3, 6, 5].forEach((n, i) => { const f = 165 * 2 ** (n / 12); tone(f, i * .3, .32, 'sawtooth', .09, f); tone(f * 1.5, i * .3, .32, 'square', .04, f * 1.5); }),
    purr: () => { for (let i = 0; i < 14; i++) tone(i % 7 < 4 ? 58 : 50, i * .16, .13, 'sawtooth', .05, 44); },
    bump: v => { tone(110, 0, .16, 'sine', Math.min(.35, .1 + v * .2), 45); }, shutter: () => { tone(2400, 0, .03, 'square', .09); tone(1500, .06, .04, 'square', .09); }, ring: () => { tone(440, 0, .5, 'sine', .1); tone(480, 0, .5, 'sine', .1); }, get muted() { return muted; },
    siren: vol => { tone(660, 0, .55, 'triangle', .16 * vol, 670); tone(880, .55, .55, 'triangle', .16 * vol, 870); }, beep: () => tone(980, 0, .09, 'sine', .05),
    finish: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * .13, .3)),
    volume: v => { muted = !v; level = v || 1; if (master) master.gain.value = .8 * v; }, quiet: () => { motion(0, 0, false); motor(0, -1); },
  };
})();
