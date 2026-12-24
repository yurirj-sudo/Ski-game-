// Sons sintetizados na hora (sem arquivos): vento, esqui na neve, bandeiras, tombo e chegada.
(() => {
  let ctx, master, wind, windFilter, carve, muted = false;
  function start() {
    if (ctx) { ctx.resume(); return; }
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    ctx = new A(); master = ctx.createGain(); master.gain.value = muted ? 0 : .8; master.connect(ctx.destination);
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q) => { const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0; s.connect(fl).connect(g).connect(master); s.start(); return [g, fl]; };
    [wind, windFilter] = loop('bandpass', 400, .7); [carve] = loop('highpass', 2600, .5);
  }
  const ready = () => ctx && ctx.state === 'running';
  function motion(speed, turn, grounded) {
    if (!ready()) return; const t = ctx.currentTime, s = Math.min(1, speed / 28);
    wind.gain.setTargetAtTime(s * s * .34, t, .15); windFilter.frequency.setTargetAtTime(280 + s * 900, t, .15);
    carve.gain.setTargetAtTime(grounded ? s * (.02 + Math.abs(turn) * .13) : 0, t, .05);
  }
  function tone(f, at = 0, len = .16, type = 'triangle', vol = .22, to = f) {
    if (!ready()) return; const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + len);
    o.connect(g).connect(master); o.start(t); o.stop(t + len + .02);
  }
  SKI.sound = {
    start, motion,
    gate: () => { tone(880); tone(1320, .07); }, miss: () => tone(220, 0, .25, 'square', .1, 150),
    count: go => tone(go ? 1046 : 523, 0, go ? .5 : .18, 'square', .12), jump: () => tone(300, 0, .25, 'sine', .2, 620),
    bonus: () => [784, 988, 1318].forEach((f, i) => tone(f, i * .07)), crash: () => { tone(150, 0, .4, 'sawtooth', .28, 40); tone(90, .05, .4, 'sine', .4, 35); },
    cash: () => { tone(1568, 0, .07, 'square', .05); tone(2093, .06, .16, 'square', .05); }, trick: () => tone(420, 0, .3, 'sine', .14, 980), push: () => tone(170, 0, .16, 'sine', .16, 90),
    bump: v => { tone(110, 0, .16, 'sine', Math.min(.35, .1 + v * .2), 45); }, shutter: () => { tone(2400, 0, .03, 'square', .09); tone(1500, .06, .04, 'square', .09); }, ring: () => { tone(440, 0, .5, 'sine', .1); tone(480, 0, .5, 'sine', .1); }, get muted() { return muted; },
    siren: vol => { tone(660, 0, .55, 'triangle', .16 * vol, 670); tone(880, .55, .55, 'triangle', .16 * vol, 870); }, beep: () => tone(980, 0, .09, 'sine', .05),
    finish: () => [523, 659, 784, 1046, 784, 1046].forEach((f, i) => tone(f, i * .13, .3)),
    toggle: () => { muted = !muted; if (master) master.gain.value = muted ? 0 : .8; return muted; }, quiet: () => motion(0, 0, false),
  };
})();
