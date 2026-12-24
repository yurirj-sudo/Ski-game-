// Sons sintetizados na hora (sem arquivos): vento, esqui na neve, bandeiras, tombo e chegada.
(() => {
  let hiss, ctx, master, wind, windFilter, carve, muted = false, level = 1;
  function start() {
    if (ctx) { ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); master = ctx.createGain(); master.gain.value = muted ? 0 : .8 * level; master.connect(ctx.destination);
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    hiss = b; const loop = (type, f, q) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); return [g, fl]; };
    [wind, windFilter] = loop('bandpass', 400, .7); [carve] = loop('highpass', 2600, .5);
  }
  // Motor da moto: duas ondas graves que sobem com a velocidade. gas < 0 desliga
  let motorOn = null;
  function motor(speed, gas) {
    if (gas < 0) { if (motorOn && ctx) motorOn.g.gain.setTargetAtTime(0, ctx.currentTime, .12); return; } if (!ready()) return;
    if (!motorOn) { const g = ctx.createGain(), f = ctx.createBiquadFilter(), a = ctx.createOscillator(), b = ctx.createOscillator(), w = ctx.createOscillator(), wg = ctx.createGain(); a.type = 'sawtooth'; b.type = 'square'; w.type = 'sine'; w.frequency.value = 23; wg.gain.value = 6; w.connect(wg); wg.connect(a.frequency); wg.connect(b.frequency); f.type = 'lowpass'; f.Q.value = 1.2; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(master); a.start(); b.start(); w.start(); motorOn = { g, f, a, b }; }
    const t = ctx.currentTime, hz = 46 + speed * 92 + gas * 16; motorOn.a.frequency.setTargetAtTime(hz, t, .12); motorOn.b.frequency.setTargetAtTime(hz * .5, t, .12); motorOn.f.frequency.setTargetAtTime(260 + speed * 900 + gas * 380, t, .1); motorOn.g.gain.setTargetAtTime(.055 + speed * .05 + gas * .035, t, .1);
  }
  const ready = () => ctx && ctx.state === 'running';
  function motion(speed, turn, grounded) {
    if (!ready()) return; const t = ctx.currentTime, s = Math.min(1, speed / 28);
    wind.gain.setTargetAtTime(s * s * .34, t, .15); windFilter.frequency.setTargetAtTime(280 + s * 900, t, .15);
    carve.gain.setTargetAtTime(grounded ? s * (.02 + Math.abs(turn) * .13) : 0, t, .05);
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
    start, motion, motor,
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
