// Forest bed for a unicorn ride. Plain Web Audio, no imports, no files.
// One gallop stride is 16/30 of a unit of `gait`. Levels are budgeted so a
// normal ride stays under -6 dBFS before the compressor trims anything extra.

export function createSound() {
  let ctx = null;
  let ready = false;
  let unlocked = false;
  let muted = false;
  let listened = false;
  let resumePending = false;
  let interruptLatch = false;

  let mix = null;
  let envBus = null;
  let comp = null;

  let white = null;
  let pink = null;
  let brown = null;

  let streamGain = null;
  let appliedStream = -1;
  let appliedView = -1;

  let riverGain = null;
  let appliedRiver = -1;
  let fallGain = null;
  let appliedFall = -1;
  let splashBus = null;
  const splashAt = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  let splashSlot = 0;

  let lastGait = null;
  let birdTimer = 6;
  let lastSpecies = -1;

  const STRIDE = 16 / 30;
  const BEAT0 = 0.03;
  const BEAT1 = 0.16;
  const BEAT2 = 0.31;
  const LOOK = 0.045;

  function noop() {}

  function pageHidden() {
    if (typeof document === 'undefined') return false;
    return !!document.hidden;
  }

  function unlock() {
    if (typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ctx) {
      try {
        try {
          ctx = new AC({ latencyHint: 'interactive' });
        } catch (e1) {
          ctx = new AC();
        }
      } catch (e2) {
        ctx = null;
        return;
      }
      try {
        build();
      } catch (e3) {
        ready = false;
        return;
      }
      ready = true;
      listenPage();
      try {
        ctx.onstatechange = onState;
      } catch (e4) {}
    }
    unlocked = true;
    if (!pageHidden() && ctx.state !== 'running' && ctx.state !== 'closed') {
      resumeCtx(true);
    }
  }

  function setMuted(flag) {
    muted = !!flag;
    if (!ready || !ctx || !mix) return;
    const now = ctx.currentTime;
    const target = muted ? 0 : 1;
    try {
      mix.gain.cancelScheduledValues(now);
      mix.gain.setValueAtTime(mix.gain.value, now);
      mix.gain.linearRampToValueAtTime(target, now + 0.2);
    } catch (e) {}
  }

  function update(dt, s) {
    if (!ready || !ctx || !s) return;

    let step = +dt;
    if (!(step > 0)) step = 0;
    if (step > 0.05) step = 0.05;

    const gait = +s.gait;
    const gaitOk = gait === gait;

    if (pageHidden() || ctx.state !== 'running') {
      if (gaitOk) lastGait = gait;
      return;
    }

    let pace = +s.pace;
    if (!(pace > 0)) pace = 0;
    else if (pace > 1) pace = 1;

    let stream = +s.stream;
    if (!(stream > 0)) stream = 0;
    else if (stream > 1) stream = 1;

    let river = +s.river;
    if (!(river > 0)) river = 0;
    else if (river > 1) river = 1;

    let fall = +s.fall;
    if (!(fall > 0)) fall = 0;
    else if (fall > 1) fall = 1;

    const inView = s.inView !== false;
    const air = !!s.air;

    const viewTarget = inView ? 1 : 0;
    if (viewTarget !== appliedView) {
      appliedView = viewTarget;
      const now = ctx.currentTime;
      try {
        envBus.gain.cancelScheduledValues(now);
        envBus.gain.setValueAtTime(envBus.gain.value, now);
        envBus.gain.linearRampToValueAtTime(viewTarget, now + 0.3);
      } catch (e) {}
    }

    if (stream > appliedStream + 0.004 || stream < appliedStream - 0.004) {
      appliedStream = stream;
      const now = ctx.currentTime;
      try {
        streamGain.gain.cancelScheduledValues(now);
        streamGain.gain.setValueAtTime(streamGain.gain.value, now);
        streamGain.gain.linearRampToValueAtTime(stream, now + 0.15);
      } catch (e) {}
    }

    if (river > appliedRiver + 0.004 || river < appliedRiver - 0.004) {
      appliedRiver = river;
      const now = ctx.currentTime;
      try {
        riverGain.gain.cancelScheduledValues(now);
        riverGain.gain.setValueAtTime(riverGain.gain.value, now);
        riverGain.gain.linearRampToValueAtTime(river, now + 0.15);
      } catch (e) {}
    }

    if (fall > appliedFall + 0.004 || fall < appliedFall - 0.004) {
      appliedFall = fall;
      const now = ctx.currentTime;
      try {
        fallGain.gain.cancelScheduledValues(now);
        fallGain.gain.setValueAtTime(fallGain.gain.value, now);
        fallGain.gain.linearRampToValueAtTime(fall, now + 0.15);
      } catch (e) {}
    }

    if (!inView) {
      if (gaitOk) lastGait = gait;
      return;
    }

    if (gaitOk) serviceHooves(gait, pace, air, step);

    birdTimer -= step;
    if (birdTimer <= 0) {
      birdTimer = 4 + Math.random() * 8;
      startBird();
    }
  }

  function play(name) {
    if (!ready || !ctx) return;
    if (pageHidden()) return;
    if (ctx.state === 'closed') return;
    const t = ctx.currentTime + LOOK;
    if (name === 'whoosh') playWhoosh(t);
    else if (name === 'land') playLand(t);
    else if (name === 'sparkle') playSparkle(t);
    else if (name === 'stone') playStone(t);
    else if (name === 'pick') playPick(t);
    else if (name === 'no') playNo(t);
    else if (name === 'happy') playHappy(t);
    else if (name === 'leather') playLeather(t);
    else if (name === 'splash') playSplash(t);
  }

  function serviceHooves(gait, pace, air, step) {
    if (!(gait >= 0)) {
      lastGait = null;
      return;
    }
    if (lastGait === null || gait < lastGait || gait - lastGait > STRIDE * 1.25) {
      lastGait = gait;
      return;
    }
    if (air || !(pace > 0)) {
      lastGait = gait;
      return;
    }
    const a = lastGait;
    const b = gait;
    let n = Math.floor(a / STRIDE);
    const nStop = Math.floor(b / STRIDE);
    if (n < 0) n = 0;
    for (; n <= nStop; n++) {
      const origin = n * STRIDE;
      tryBeat(origin + BEAT0 * STRIDE, a, b, pace, step, 0);
      tryBeat(origin + BEAT1 * STRIDE, a, b, pace, step, 1);
      tryBeat(origin + BEAT2 * STRIDE, a, b, pace, step, 2);
    }
    lastGait = b;
  }

  function tryBeat(bt, a, b, pace, step, which) {
    if (bt > a && bt <= b) {
      const span = b - a;
      let u = 1;
      if (span > 0) u = (bt - a) / span;
      if (u < 0) u = 0;
      else if (u > 1) u = 1;
      let spread = 0;
      if (step > 0 && step < 0.08) spread = step;
      scheduleHoof(which, pace, ctx.currentTime + LOOK + u * spread);
    }
  }

  function scheduleHoof(which, pace, when) {
    try {
      const pitch = 0.92 + Math.random() * 0.16;
      const loudJ = 0.86 + Math.random() * 0.28;
      let accent = 0.84;
      let f = 58;
      let cut = 190;
      if (which === 1) {
        accent = 0.64;
        f = 66;
        cut = 230;
      } else if (which === 2) {
        accent = 1;
        f = 76;
        cut = 270;
      }
      const peak = pace * accent * loudJ * 0.09;
      const dur = 0.07 + Math.random() * 0.025;
      thump(when, f * pitch * 1.45, f * pitch, dur + 0.02, peak, envBus);
      noiseBurst(when, brown, dur, 'lowpass', cut * pitch, 0.55, peak * 0.62, 0, envBus);
    } catch (e) {}
  }

  function startBird() {
    try {
      const far = Math.random() < 0.36;
      const side = Math.random() < 0.5 ? -1 : 1;
      const pan = side * (far ? 0.72 + Math.random() * 0.28 : 0.32 + Math.random() * 0.58);
      let species = (Math.random() * 4) | 0;
      if (species === lastSpecies) species = (species + 1 + ((Math.random() * 3) | 0)) & 3;
      lastSpecies = species;
      const semi = Math.random() * 6 - 3;
      const k = Math.pow(2, semi / 12);
      const t = ctx.currentTime + LOOK;
      const peak = (far ? 0.022 : 0.05) * (0.88 + Math.random() * 0.24);
      if (species === 0) fernLark(t, k, peak, pan, far);
      else if (species === 1) creekPip(t, k, peak, pan, far);
      else if (species === 2) shadeThrush(t, k, peak, pan, far);
      else needleWren(t, k, peak, pan, far);
    } catch (e) {}
  }

  function fernLark(t, k, peak, pan, far) {
    beak(t, peak, pan, far);
    tone(t, 0.12, 2780 * k, 2320 * k, peak, pan, far, 0, envBus, 0.01);
    tone(t + 0.16, 0.13, 2620 * k, 2060 * k, peak * 0.9, pan, far, 0, envBus, 0.01);
    tone(t + 0.34, 0.16, 2360 * k, 1720 * k, peak * 0.78, pan, far, 0, envBus, 0.012);
  }

  function creekPip(t, k, peak, pan, far) {
    tone(t, 0.07, 1880 * k, 2680 * k, peak * 0.72, pan, far, 0, envBus, 0.008);
    tone(t + 0.09, 0.08, 2460 * k, 3280 * k, peak * 0.86, pan, far, 0, envBus, 0.008);
    tone(t + 0.2, 0.24, 3060 * k, 1980 * k, peak, pan, far, 0, envBus, 0.012);
  }

  function shadeThrush(t, k, peak, pan, far) {
    tone(t, 0.24, 690 * k, 620 * k, peak * 1.05, pan, far, 0, envBus, 0.03);
    tone(t + 0.34, 0.36, 650 * k, 580 * k, peak, pan, far, 870 * k, envBus, 0.04);
  }

  function needleWren(t, k, peak, pan, far) {
    beak(t, peak * 0.8, pan, far);
    tone(t, 0.05, 3520 * k, 4080 * k, peak * 0.55, pan, far, 0, envBus, 0.006);
    tone(t + 0.08, 0.045, 3860 * k, 3440 * k, peak * 0.5, pan, far, 0, envBus, 0.006);
    tone(t + 0.17, 0.055, 3340 * k, 4180 * k, peak * 0.6, pan, far, 0, envBus, 0.006);
    tone(t + 0.25, 0.09, 3960 * k, 3080 * k, peak * 0.48, pan, far, 0, envBus, 0.008);
  }

  function playWhoosh(t) {
    try {
      const dur = 0.42;
      const src = ctx.createBufferSource();
      src.buffer = white;
      const nodes = [src];
      const bp = ctx.createBiquadFilter();
      nodes.push(bp);
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(0.6, t);
      bp.frequency.setValueAtTime(280, t);
      bp.frequency.exponentialRampToValueAtTime(1680, t + 0.16);
      bp.frequency.exponentialRampToValueAtTime(520, t + dur);
      const g = ctx.createGain();
      nodes.push(g);
      shapeGain(g, t, 0.08, 0.06, dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(mix);
      const off = offsetFor(white, dur);
      src.start(t, off, dur);
      armCleanup(t + dur + 0.08, nodes);
    } catch (e) {}
  }

  function playLand(t) {
    try {
      thump(t, 92, 44, 0.2, 0.1, mix);
      noiseBurst(t, brown, 0.16, 'lowpass', 170, 0.45, 0.055, 0, mix);
    } catch (e) {}
  }

  function playSparkle(t) {
    try {
      let i = 0;
      while (i < 5) {
        const tt = t + i * 0.06;
        const f = 1500 + Math.random() * 2700;
        const glide = 0.96 + Math.random() * 0.06;
        const pan = (Math.random() * 2 - 1) * 0.55;
        tone(tt, 0.18 + Math.random() * 0.08, f, f * glide, 0.016 + Math.random() * 0.008, pan, false, 0, mix, 0.008);
        i++;
      }
    } catch (e) {}
  }

  function playStone(t) {
    try {
      noiseBurst(t, white, 0.03, 'highpass', 1700, 0.6, 0.04, 0, mix);
      thump(t, 920, 610, 0.055, 0.028, mix);
      noiseBurst(t + 0.008, pink, 0.09, 'bandpass', 1300, 1.4, 0.03, 0, mix);
    } catch (e) {}
  }

  function playPick(t) {
    try {
      noiseBurst(t, white, 0.028, 'bandpass', 640, 1.3, 0.035, 0, mix);
    } catch (e) {}
  }

  function playNo(t) {
    try {
      tone(t, 0.26, 392, 368, 0.04, 0, false, 0, mix, 0.04);
      tone(t + 0.28, 0.32, 330, 294, 0.036, 0, false, 0, mix, 0.045);
    } catch (e) {}
  }

  function playHappy(t) {
    try {
      // G3 B3 D4 G4, legato, ends by ~1.2 s. One shot, not a loop.
      const f0 = 196;
      const f1 = 246.94;
      const f2 = 293.66;
      const f3 = 392;
      happyNote(t, f0);
      happyNote(t + 0.26, f1);
      happyNote(t + 0.52, f2);
      happyNote(t + 0.78, f3);
    } catch (e) {}
  }

  function happyNote(t, f) {
    tone(t, 0.4, f, f * 1.012, 0.042, 0, false, 0, mix, 0.05);
    tone(t, 0.36, f * 2, f * 2.01, 0.01, 0, false, 0, mix, 0.05);
  }

  function playLeather(t) {
    try {
      const dur = 0.52;
      const src = ctx.createBufferSource();
      src.buffer = brown;
      const nodes = [src];
      const bp = ctx.createBiquadFilter();
      nodes.push(bp);
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(6.5, t);
      bp.frequency.setValueAtTime(860, t);
      bp.frequency.exponentialRampToValueAtTime(410, t + 0.15);
      bp.frequency.exponentialRampToValueAtTime(720, t + 0.28);
      bp.frequency.exponentialRampToValueAtTime(330, t + dur);
      const g = ctx.createGain();
      nodes.push(g);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.055, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.01, t + 0.16);
      g.gain.exponentialRampToValueAtTime(0.048, t + 0.27);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      g.gain.linearRampToValueAtTime(0, t + dur + 0.02);
      src.connect(bp);
      bp.connect(g);
      g.connect(mix);
      src.start(t, offsetFor(brown, dur), dur);
      armCleanup(t + dur + 0.08, nodes);
    } catch (e) {}
  }

  // Soft hoof in shallow water. The wet hit is short; a few drops follow, and the
  // whole thing is about 0.7 s. Calls every 0.27 s share one bus so they do not stack.
  function playSplash(t) {
    try {
      const end = t + 0.78;
      const share = splashShare(t, end);
      raiseSplashCeil(t, share);
      const vary = 0.9 + Math.random() * 0.2;
      const pan = (Math.random() * 2 - 1) * 0.36;
      const body = 0.034 + Math.random() * 0.01;
      const fCup = (128 + Math.random() * 34) * vary;
      thump(t, fCup, fCup * 0.42, 0.16 + Math.random() * 0.05, body * 0.82, splashBus);
      splashSheet(t, vary, pan, body);
      noiseBurst(t, white, 0.08, 'bandpass', (980 + Math.random() * 280) * vary, 0.65, body * 0.36, pan * 0.5, splashBus);
      const drops = 2 + ((Math.random() * 3) | 0);
      const ladder = [1976, 1568, 1319, 1047];
      const first = 0.24 + Math.random() * 0.03;
      let i = 0;
      while (i < drops) {
        const u = (i + 1) / (drops + 0.35);
        const tt = t + first + u * 0.34 + (Math.random() - 0.5) * 0.02;
        const f = ladder[i] * vary * (0.97 + Math.random() * 0.06);
        const dropPan = pan * 0.4 + (Math.random() * 2 - 1) * 0.2;
        const pk = body * (0.52 - i * 0.08);
        const d = 0.1 + Math.random() * 0.04;
        noiseBurst(tt, white, 0.04, 'bandpass', f * 0.48, 1.45, pk, dropPan, splashBus);
        tone(tt, d, f, f * 0.6, pk * 0.42, dropPan, false, 0, splashBus, 0.006);
        if (i === 0) tone(tt, d * 0.8, f * 1.26, f * 0.72, pk * 0.26, dropPan, false, 0, splashBus, 0.006);
        i++;
      }
    } catch (e) {}
  }

  function splashSheet(t, vary, pan, body) {
    const dur = 0.2 + Math.random() * 0.06;
    const nodes = [];
    try {
      const src = ctx.createBufferSource();
      nodes.push(src);
      src.buffer = Math.random() < 0.75 ? pink : white;
      const bp = ctx.createBiquadFilter();
      nodes.push(bp);
      bp.type = 'bandpass';
      bp.Q.setValueAtTime(0.5 + Math.random() * 0.35, t);
      let top = (440 + Math.random() * 360) * vary;
      let bot = top * (0.4 + Math.random() * 0.18);
      top = hz(top);
      bot = hz(bot);
      if (bot > top - 1 && bot < top + 1) bot = top * 0.5;
      if (!(bot > 48)) bot = 48;
      bp.frequency.setValueAtTime(top, t);
      bp.frequency.exponentialRampToValueAtTime(bot, t + dur);
      const g = ctx.createGain();
      nodes.push(g);
      shapeGain(g, t, body * 0.75, 0.012, dur);
      src.connect(bp);
      bp.connect(g);
      const panner = connectPan(g, pan, splashBus, t);
      if (panner) nodes.push(panner);
      src.start(t, offsetFor(src.buffer, dur), dur);
      armCleanup(t + dur + 0.08, nodes);
    } catch (e) {
      drop(nodes);
    }
  }

  function splashShare(t, end) {
    splashAt[splashSlot] = end;
    splashSlot++;
    if (splashSlot > 15) splashSlot = 0;
    let n = 0;
    let i = 0;
    while (i < 16) {
      if (splashAt[i] > t) n++;
      i++;
    }
    if (!(n > 0)) n = 1;
    return 1 / Math.sqrt(n);
  }

  function raiseSplashCeil(t, g) {
    if (!splashBus) return;
    try {
      splashBus.gain.cancelScheduledValues(t);
      splashBus.gain.setValueAtTime(splashBus.gain.value, t);
      splashBus.gain.linearRampToValueAtTime(g, t + 0.04);
    } catch (e) {}
  }

  function beak(t, peak, pan, far) {
    noiseBurst(t, white, 0.025, 'highpass', far ? 1200 : 2400, 0.7, peak * 0.28, pan, envBus);
  }

  function tone(t, dur, f0, f1, peak, pan, far, fMid, dest, attack) {
    const nodes = [];
    try {
      const osc = ctx.createOscillator();
      nodes.push(osc);
      osc.type = 'sine';
      const aHz = hz(f0);
      let bHz = hz(f1);
      bHz = apart(aHz, bHz);
      osc.frequency.setValueAtTime(aHz, t);
      let used = dur;
      if (!(used > 0.03)) used = 0.03;
      if (fMid && fMid > 60) {
        const mid = hz(fMid);
        const midT = t + used * 0.42;
        osc.frequency.exponentialRampToValueAtTime(apart(aHz, mid), midT);
        osc.frequency.exponentialRampToValueAtTime(apart(mid, bHz), t + used);
      } else {
        osc.frequency.exponentialRampToValueAtTime(bHz, t + used);
      }
      const g = ctx.createGain();
      nodes.push(g);
      const voiced = shapeGain(g, t, peak, attack || 0.01, used);
      osc.connect(g);
      let last = g;
      if (far) {
        const lp = ctx.createBiquadFilter();
        nodes.push(lp);
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(1900 + Math.random() * 500, t);
        lp.Q.setValueAtTime(0.45, t);
        g.connect(lp);
        last = lp;
      }
      const panner = connectPan(last, pan, dest, t);
      if (panner) nodes.push(panner);
      osc.start(t);
      osc.stop(t + voiced + 0.03);
      armCleanup(t + voiced + 0.07, nodes);
    } catch (e) {
      drop(nodes);
    }
  }

  function thump(t, f0, f1, dur, peak, dest) {
    const nodes = [];
    try {
      const osc = ctx.createOscillator();
      nodes.push(osc);
      osc.type = 'sine';
      const aHz = hz(f0);
      const bHz = apart(aHz, hz(f1));
      let used = dur;
      if (!(used > 0.04)) used = 0.04;
      osc.frequency.setValueAtTime(aHz, t);
      osc.frequency.exponentialRampToValueAtTime(bHz, t + used);
      const g = ctx.createGain();
      nodes.push(g);
      const voiced = shapeGain(g, t, peak, 0.006, used);
      osc.connect(g);
      g.connect(dest);
      osc.start(t);
      osc.stop(t + voiced + 0.03);
      armCleanup(t + voiced + 0.07, nodes);
    } catch (e) {
      drop(nodes);
    }
  }

  function noiseBurst(t, buffer, dur, type, freq, q, peak, pan, dest) {
    const nodes = [];
    try {
      let used = dur;
      if (!(used > 0.02)) used = 0.02;
      const src = ctx.createBufferSource();
      nodes.push(src);
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      nodes.push(filter);
      filter.type = type;
      const f = freq < 40 ? 40 : freq;
      filter.frequency.setValueAtTime(f, t);
      filter.Q.setValueAtTime(q > 0 ? q : 0.5, t);
      const g = ctx.createGain();
      nodes.push(g);
      const voiced = shapeGain(g, t, peak, used < 0.05 ? 0.004 : 0.008, used);
      src.connect(filter);
      filter.connect(g);
      const panner = connectPan(g, pan, dest, t);
      if (panner) nodes.push(panner);
      src.start(t, offsetFor(buffer, used), used);
      armCleanup(t + voiced + 0.06, nodes);
    } catch (e) {
      drop(nodes);
    }
  }

  function shapeGain(g, t, peak, attack, dur) {
    let pk = peak;
    if (!(pk > 0.001)) pk = 0.001;
    if (pk > 0.2) pk = 0.2;
    let a = attack;
    if (!(a > 0.003)) a = 0.003;
    let d = dur;
    if (!(d > 0.02)) d = 0.02;
    if (a > d * 0.4) a = d * 0.4;
    if (!(d > a + 0.012)) d = a + 0.012;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(pk, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    g.gain.linearRampToValueAtTime(0, t + d + 0.018);
    return d;
  }

  function hz(f) {
    if (!(f > 48)) return 48;
    if (f > 7200) return 7200;
    return f;
  }

  function apart(a, b) {
    const d = b - a;
    if (d < 0.6 && d > -0.6) return a + 0.6;
    return b;
  }

  function offsetFor(buffer, dur) {
    const room = buffer.duration - dur - 0.01;
    if (!(room > 0)) return 0;
    return Math.random() * room;
  }

  function connectPan(node, pan, dest, t) {
    let p = pan || 0;
    if (p > 1) p = 1;
    else if (p < -1) p = -1;
    if (p < 0.02 && p > -0.02) {
      node.connect(dest);
      return null;
    }
    if (typeof ctx.createStereoPanner === 'function') {
      const sp = ctx.createStereoPanner();
      sp.pan.setValueAtTime(p, t);
      node.connect(sp);
      sp.connect(dest);
      return sp;
    }
    const merger = ctx.createChannelMerger(2);
    const gL = ctx.createGain();
    const gR = ctx.createGain();
    const x = (p + 1) * 0.5;
    const angle = x * 1.5707963267948966;
    gL.gain.setValueAtTime(Math.cos(angle), t);
    gR.gain.setValueAtTime(Math.sin(angle), t);
    node.connect(gL);
    node.connect(gR);
    gL.connect(merger, 0, 0);
    gR.connect(merger, 0, 1);
    merger.connect(dest);
    return {
      disconnect: function () {
        try { gL.disconnect(); } catch (e) {}
        try { gR.disconnect(); } catch (e2) {}
        try { merger.disconnect(); } catch (e3) {}
      }
    };
  }

  function bedPan(node, pan, dest) {
    try {
      connectPan(node, pan, dest, ctx.currentTime);
    } catch (e) {
      try { node.connect(dest); } catch (e2) {}
    }
  }

  function armCleanup(endTime, nodes) {
    let killer = null;
    let z = null;
    try {
      if (typeof ctx.createConstantSource === 'function') killer = ctx.createConstantSource();
      else {
        killer = ctx.createOscillator();
        killer.frequency.value = 40;
      }
      z = ctx.createGain();
      z.gain.value = 0;
      killer.connect(z);
      z.connect(mix);
      const start = ctx.currentTime + 0.01;
      let end = endTime;
      if (!(end > start + 0.03)) end = start + 0.03;
      killer.start(start);
      killer.stop(end);
    } catch (e) {
      try { if (killer && killer.disconnect) killer.disconnect(); } catch (e2) {}
      try { if (z) z.disconnect(); } catch (e3) {}
      return;
    }
    let done = false;
    killer.onended = function () {
      if (done) return;
      done = true;
      let i = 0;
      while (i < nodes.length) {
        try { nodes[i].disconnect(); } catch (e) {}
        i++;
      }
      try { killer.disconnect(); } catch (e) {}
      try { z.disconnect(); } catch (e) {}
    };
  }

  function drop(nodes) {
    let i = 0;
    while (i < nodes.length) {
      try {
        if (nodes[i].stop) nodes[i].stop();
      } catch (e) {}
      try { nodes[i].disconnect(); } catch (e2) {}
      i++;
    }
  }

  function resumeCtx(byTouch) {
    if (!ctx || !unlocked) return;
    if (ctx.state === 'running' || ctx.state === 'closed') return;
    if (resumePending && !byTouch) return;
    resumePending = true;
    let p = null;
    try {
      p = ctx.resume();
    } catch (e) {
      resumePending = false;
      return;
    }
    if (p && p.then) p.then(function () { resumePending = false; }, function () { resumePending = false; });
    else resumePending = false;
  }

  function suspendCtx() {
    if (!ctx) return;
    if (ctx.state !== 'running') return;
    try {
      const p = ctx.suspend();
      if (p && p.then) p.then(noop, noop);
    } catch (e) {}
  }

  function onVis() {
    if (!ctx || !unlocked) return;
    if (pageHidden()) suspendCtx();
    else resumeCtx();
  }

  function onHide() {
    suspendCtx();
  }

  function onShow() {
    if (!ctx || !unlocked) return;
    resumeCtx();
  }

  function onGesture() {
    if (!ctx || !unlocked) return;
    if (ctx.state !== 'running') resumeCtx(true);
  }

  function onState() {
    if (!ctx || !unlocked || pageHidden()) return;
    if (ctx.state === 'interrupted') {
      interruptLatch = true;
      resumeCtx();
    } else if (ctx.state === 'suspended' && interruptLatch) {
      resumeCtx();
    } else if (ctx.state === 'running') {
      interruptLatch = false;
    }
  }

  function listenPage() {
    if (listened) return;
    listened = true;
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVis);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', onHide);
      window.addEventListener('pageshow', onShow);
      window.addEventListener('touchend', onGesture, false);
      window.addEventListener('click', onGesture, false);
    }
  }

  function build() {
    mix = ctx.createGain();
    mix.gain.value = muted ? 0 : 1;

    envBus = ctx.createGain();
    envBus.gain.value = 1;

    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 12;
    comp.ratio.value = 2;
    comp.attack.value = 0.004;
    comp.release.value = 0.28;

    envBus.connect(mix);
    mix.connect(comp);
    comp.connect(ctx.destination);

    splashBus = ctx.createGain();
    splashBus.gain.value = 1;
    const splashLp = ctx.createBiquadFilter();
    splashLp.type = 'lowpass';
    splashLp.frequency.value = 4600;
    splashLp.Q.value = 0.45;
    splashBus.connect(splashLp);
    splashLp.connect(mix);

    const rate = ctx.sampleRate || 44100;
    white = makeBuf(4, rate);
    pink = makeBuf(4, rate);
    brown = makeBuf(4, rate);
    writeWhite(white.getChannelData(0));
    writePink(pink.getChannelData(0));
    writeBrown(brown.getChannelData(0));

    const bubbles = makeBuf(12, rate);
    writeBubbles(bubbles.getChannelData(0), rate);

    const sparkle = makeBuf(9, rate);
    writeSparkle(sparkle.getChannelData(0), rate);

    const wander = makeBuf(16, rate);
    writeWander(wander.getChannelData(0), true);

    const gust = makeBuf(16, rate);
    writeWander(gust.getChannelData(0), false);

    // Stream: softened noise, slow filter drift, a few quiet bubbles.
    const streamIn = looping(pink, 0.2);
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 170;
    hp.Q.value = 0.7;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 980;
    lp.Q.value = 0.45;
    const bodyTrim = ctx.createGain();
    bodyTrim.gain.value = 0.1;
    streamGain = ctx.createGain();
    streamGain.gain.value = 0;
    streamIn.connect(hp);
    hp.connect(lp);
    lp.connect(bodyTrim);
    bodyTrim.connect(streamGain);

    const streamDrift = looping(wander, 1.5);
    streamDrift.playbackRate.value = 0.35;
    const streamDepth = ctx.createGain();
    streamDepth.gain.value = 220;
    streamDrift.connect(streamDepth);
    streamDepth.connect(lp.frequency);

    const bubbleNoise = looping(white, 0.8);
    const bubbleBp = ctx.createBiquadFilter();
    bubbleBp.type = 'bandpass';
    bubbleBp.frequency.value = 1480;
    bubbleBp.Q.value = 4.5;
    const bubbleGain = ctx.createGain();
    bubbleGain.gain.value = 0;
    const bubbleTrim = ctx.createGain();
    bubbleTrim.gain.value = 0.55;
    bubbleNoise.connect(bubbleBp);
    bubbleBp.connect(bubbleGain);
    bubbleGain.connect(bubbleTrim);
    bubbleTrim.connect(streamGain);

    const bubbleEnv = looping(bubbles, 0);
    bubbleEnv.connect(bubbleGain.gain);

    const bubbleDrift = looping(wander, 4);
    bubbleDrift.playbackRate.value = 0.55;
    const bubbleDepth = ctx.createGain();
    bubbleDepth.gain.value = 160;
    bubbleDrift.connect(bubbleDepth);
    bubbleDepth.connect(bubbleBp.frequency);

    streamGain.connect(envBus);

    // River: deeper band than the stream, spread wide left and right.
    riverGain = ctx.createGain();
    riverGain.gain.value = 0;

    const riverLo = looping(brown, 2.4);
    const riverLoHp = ctx.createBiquadFilter();
    riverLoHp.type = 'highpass';
    riverLoHp.frequency.value = 60;
    riverLoHp.Q.value = 0.55;
    const riverLoLp = ctx.createBiquadFilter();
    riverLoLp.type = 'lowpass';
    riverLoLp.frequency.value = 380;
    riverLoLp.Q.value = 0.4;
    const riverLoTrim = ctx.createGain();
    riverLoTrim.gain.value = 0.07;
    riverLo.connect(riverLoHp);
    riverLoHp.connect(riverLoLp);
    riverLoLp.connect(riverLoTrim);
    riverLoTrim.connect(riverGain);

    const riverLeft = looping(pink, 0.9);
    const riverRight = looping(pink, 3.1);
    const riverLeftF = ctx.createBiquadFilter();
    riverLeftF.type = 'bandpass';
    riverLeftF.frequency.value = 430;
    riverLeftF.Q.value = 0.55;
    const riverRightF = ctx.createBiquadFilter();
    riverRightF.type = 'bandpass';
    riverRightF.frequency.value = 560;
    riverRightF.Q.value = 0.5;
    const riverLeftTrim = ctx.createGain();
    riverLeftTrim.gain.value = 0.05;
    const riverRightTrim = ctx.createGain();
    riverRightTrim.gain.value = 0.05;
    riverLeft.connect(riverLeftF);
    riverLeftF.connect(riverLeftTrim);
    riverRight.connect(riverRightF);
    riverRightF.connect(riverRightTrim);
    bedPan(riverLeftTrim, -0.82, riverGain);
    bedPan(riverRightTrim, 0.82, riverGain);

    const riverDrift = looping(wander, 6.5);
    riverDrift.playbackRate.value = 0.2;
    const riverDepth = ctx.createGain();
    riverDepth.gain.value = 48;
    riverDrift.connect(riverDepth);
    riverDepth.connect(riverLoLp.frequency);

    const riverSideDrift = looping(wander, 11.5);
    riverSideDrift.playbackRate.value = 0.27;
    const riverSideDepthL = ctx.createGain();
    riverSideDepthL.gain.value = 36;
    const riverSideDepthR = ctx.createGain();
    riverSideDepthR.gain.value = 28;
    riverSideDrift.connect(riverSideDepthL);
    riverSideDrift.connect(riverSideDepthR);
    riverSideDepthL.connect(riverLeftF.frequency);
    riverSideDepthR.connect(riverRightF.frequency);

    const riverPop = looping(white, 2.5);
    const riverPopBp = ctx.createBiquadFilter();
    riverPopBp.type = 'bandpass';
    riverPopBp.frequency.value = 420;
    riverPopBp.Q.value = 2.2;
    const riverPopGain = ctx.createGain();
    riverPopGain.gain.value = 0;
    const riverPopTrim = ctx.createGain();
    riverPopTrim.gain.value = 0.26;
    riverPop.connect(riverPopBp);
    riverPopBp.connect(riverPopGain);
    riverPopGain.connect(riverPopTrim);
    riverPopTrim.connect(riverGain);

    const riverPopEnv = looping(bubbles, 4.2);
    riverPopEnv.playbackRate.value = 0.36;
    riverPopEnv.connect(riverPopGain.gain);

    riverGain.connect(envBus);

    // Waterfall: a broad softened roar, plus a few quiet glints on top.
    fallGain = ctx.createGain();
    fallGain.gain.value = 0;

    const fallRoar = looping(brown, 0.7);
    const fallHp = ctx.createBiquadFilter();
    fallHp.type = 'highpass';
    fallHp.frequency.value = 80;
    fallHp.Q.value = 0.5;
    const fallLp = ctx.createBiquadFilter();
    fallLp.type = 'lowpass';
    fallLp.frequency.value = 480;
    fallLp.Q.value = 0.35;
    const fallLp2 = ctx.createBiquadFilter();
    fallLp2.type = 'lowpass';
    fallLp2.frequency.value = 900;
    fallLp2.Q.value = 0.3;
    const fallTrim = ctx.createGain();
    fallTrim.gain.value = 0.062;
    fallRoar.connect(fallHp);
    fallHp.connect(fallLp);
    fallLp.connect(fallLp2);
    fallLp2.connect(fallTrim);
    fallTrim.connect(fallGain);

    const fallAirL = looping(pink, 3.5);
    const fallAirR = looping(pink, 1.2);
    const fallAirHpL = ctx.createBiquadFilter();
    fallAirHpL.type = 'highpass';
    fallAirHpL.frequency.value = 280;
    fallAirHpL.Q.value = 0.4;
    const fallAirLpL = ctx.createBiquadFilter();
    fallAirLpL.type = 'lowpass';
    fallAirLpL.frequency.value = 1400;
    fallAirLpL.Q.value = 0.32;
    const fallAirHpR = ctx.createBiquadFilter();
    fallAirHpR.type = 'highpass';
    fallAirHpR.frequency.value = 320;
    fallAirHpR.Q.value = 0.4;
    const fallAirLpR = ctx.createBiquadFilter();
    fallAirLpR.type = 'lowpass';
    fallAirLpR.frequency.value = 1250;
    fallAirLpR.Q.value = 0.32;
    const fallAirTrimL = ctx.createGain();
    fallAirTrimL.gain.value = 0.026;
    const fallAirTrimR = ctx.createGain();
    fallAirTrimR.gain.value = 0.026;
    fallAirL.connect(fallAirHpL);
    fallAirHpL.connect(fallAirLpL);
    fallAirLpL.connect(fallAirTrimL);
    fallAirR.connect(fallAirHpR);
    fallAirHpR.connect(fallAirLpR);
    fallAirLpR.connect(fallAirTrimR);
    bedPan(fallAirTrimL, -0.5, fallGain);
    bedPan(fallAirTrimR, 0.5, fallGain);

    const fallDrift = looping(wander, 13.2);
    fallDrift.playbackRate.value = 0.15;
    const fallDepth = ctx.createGain();
    fallDepth.gain.value = 55;
    fallDrift.connect(fallDepth);
    fallDepth.connect(fallLp.frequency);

    const fallBreath = looping(gust, 5.5);
    fallBreath.playbackRate.value = 0.28;
    const fallBreathDepth = ctx.createGain();
    fallBreathDepth.gain.value = 0.01;
    fallBreath.connect(fallBreathDepth);
    fallBreathDepth.connect(fallTrim.gain);

    const fallGlint = looping(pink, 1.6);
    const fallGlintBp = ctx.createBiquadFilter();
    fallGlintBp.type = 'bandpass';
    fallGlintBp.frequency.value = 2500;
    fallGlintBp.Q.value = 3.2;
    const fallGlintGain = ctx.createGain();
    fallGlintGain.gain.value = 0;
    const fallGlintTrim = ctx.createGain();
    fallGlintTrim.gain.value = 0.42;
    fallGlint.connect(fallGlintBp);
    fallGlintBp.connect(fallGlintGain);
    fallGlintGain.connect(fallGlintTrim);
    fallGlintTrim.connect(fallGain);

    const fallGlintEnv = looping(sparkle, 0.3);
    fallGlintEnv.connect(fallGlintGain.gain);

    const fallGlintDrift = looping(wander, 9.4);
    fallGlintDrift.playbackRate.value = 0.4;
    const fallGlintDepth = ctx.createGain();
    fallGlintDepth.gain.value = 160;
    fallGlintDrift.connect(fallGlintDepth);
    fallGlintDepth.connect(fallGlintBp.frequency);

    fallGain.connect(envBus);

    // Very quiet wind in leaves.
    const windSrc = looping(brown, 0.4);
    const windHp = ctx.createBiquadFilter();
    windHp.type = 'highpass';
    windHp.frequency.value = 520;
    windHp.Q.value = 0.6;
    const windLp = ctx.createBiquadFilter();
    windLp.type = 'lowpass';
    windLp.frequency.value = 3600;
    windLp.Q.value = 0.4;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.026;
    windSrc.connect(windHp);
    windHp.connect(windLp);
    windLp.connect(windGain);
    windGain.connect(envBus);

    const gustSrc = looping(gust, 0.3);
    gustSrc.playbackRate.value = 0.45;
    const gustDepth = ctx.createGain();
    gustDepth.gain.value = 0.012;
    gustSrc.connect(gustDepth);
    gustDepth.connect(windGain.gain);

    const rustleSrc = looping(pink, 2.2);
    const rustleBp = ctx.createBiquadFilter();
    rustleBp.type = 'bandpass';
    rustleBp.frequency.value = 2700;
    rustleBp.Q.value = 0.55;
    const rustleGain = ctx.createGain();
    rustleGain.gain.value = 0.014;
    rustleSrc.connect(rustleBp);
    rustleBp.connect(rustleGain);
    rustleGain.connect(envBus);

    const rustleDrift = looping(wander, 8);
    rustleDrift.playbackRate.value = 1.15;
    const rustleDepth = ctx.createGain();
    rustleDepth.gain.value = 480;
    rustleDrift.connect(rustleDepth);
    rustleDepth.connect(rustleBp.frequency);

    birdTimer = 4 + Math.random() * 8;
  }

  function looping(buffer, offset) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    let off = offset;
    if (!(off >= 0)) off = 0;
    if (off >= buffer.duration) off = 0;
    src.start(ctx.currentTime, off);
    return src;
  }

  function makeBuf(seconds, rate) {
    const len = Math.max(1, Math.floor(rate * seconds));
    return ctx.createBuffer(1, len, rate);
  }

  function writeWhite(d) {
    let i = 0;
    while (i < d.length) {
      d[i] = Math.random() * 2 - 1;
      i++;
    }
    normalize(d, 0.55);
    crossfade(d);
  }

  function writePink(d) {
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let i = 0;
    while (i < d.length) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
      i++;
    }
    normalize(d, 0.6);
    crossfade(d);
  }

  function writeBrown(d) {
    let last = 0;
    let i = 0;
    while (i < d.length) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) * 0.996;
      d[i] = last;
      i++;
    }
    normalize(d, 0.65);
    crossfade(d);
  }

  function writeBubbles(d, sampleRate) {
    let i = 0;
    while (i < d.length) {
      d[i] = 0;
      i++;
    }
    let at = Math.floor(sampleRate * 0.25);
    const end = d.length - Math.floor(sampleRate * 0.2);
    while (at < end) {
      const blip = Math.floor((0.012 + Math.random() * 0.03) * sampleRate);
      const amp = 0.03 + Math.random() * 0.05;
      let k = 0;
      while (k < blip && at + k < d.length) {
        const u = k / blip;
        let e;
        if (u < 0.18) e = u / 0.18;
        else {
          const tail = (u - 0.18) / 0.82;
          e = (1 - tail) * (1 - tail);
        }
        d[at + k] = amp * e;
        k++;
      }
      const gap = (0.16 + Math.random() * 0.42) * sampleRate;
      at += blip + Math.floor(gap);
    }
  }

  // Positive bumps only, used as a gain envelope. Both ends stay at 0 so the loop is quiet.
  function writeSparkle(d, sampleRate) {
    let i = 0;
    while (i < d.length) {
      d[i] = 0;
      i++;
    }
    let at = Math.floor(sampleRate * 0.2);
    const end = d.length - Math.floor(sampleRate * 0.2);
    while (at < end) {
      const blip = Math.floor((0.006 + Math.random() * 0.012) * sampleRate);
      const amp = 0.02 + Math.random() * 0.03;
      let k = 0;
      while (k < blip && at + k < d.length) {
        const u = k / blip;
        let e;
        if (u < 0.2) e = u / 0.2;
        else {
          const tail = (u - 0.2) / 0.8;
          e = 1 - tail;
        }
        d[at + k] = amp * e * e;
        k++;
      }
      const gap = (0.28 + Math.random() * 0.55) * sampleRate;
      at += blip + Math.floor(gap);
    }
  }

  function writeWander(d, bipolar) {
    const hops = 28;
    const step = Math.max(1, Math.floor(d.length / hops));
    let prev = Math.random() * 2 - 1;
    let next = Math.random() * 2 - 1;
    let hop = 0;
    let i = 0;
    while (i < d.length) {
      if (i >= (hop + 1) * step && hop < hops - 1) {
        hop++;
        prev = next;
        next = Math.random() * 2 - 1;
      }
      const start = hop * step;
      let u = (i - start) / step;
      if (u < 0) u = 0;
      else if (u > 1) u = 1;
      u = u * u * (3 - 2 * u);
      const v = prev + (next - prev) * u;
      if (bipolar) d[i] = v;
      else d[i] = v * 0.5 + 0.5;
      i++;
    }
    crossfade(d);
  }

  function normalize(d, target) {
    let peak = 0;
    let i = 0;
    while (i < d.length) {
      const a = d[i] < 0 ? -d[i] : d[i];
      if (a > peak) peak = a;
      i++;
    }
    if (!(peak > 0.00001)) return;
    const s = target / peak;
    i = 0;
    while (i < d.length) {
      d[i] *= s;
      i++;
    }
  }

  function crossfade(d) {
    const n = Math.floor(d.length * 0.025);
    if (n < 8) return;
    let i = 0;
    while (i < n) {
      const w = i / n;
      const end = d.length - n + i;
      d[end] = d[end] * (1 - w) + d[i] * w;
      i++;
    }
  }

  return {
    unlock: unlock,
    setMuted: setMuted,
    update: update,
    play: play
  };
}
