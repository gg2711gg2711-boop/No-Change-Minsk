export const captions = {
  coin: 'Звон мелочи', roll: 'Монета катится', snow: 'Хруст снега', step: 'Шаги', hinge: 'Скрип рамы',
  click: 'Щелчок', water: 'Струя воды', sip: 'Глоток', rustle: 'Шорох за окном', paper: 'Шелест бумаги',
  talk: 'Голоса', dream: 'Звон за стеклом', boom: 'Хлопок салюта', hum: 'Гул', breath: 'Резкий вдох',
};
export function synth(ctx, out, name) {
  const start = ctx.currentTime;
  function voice(hz, end, length, volume, delay = 0, noise = false) {
    const t = start + delay;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(.0001, t);
    gain.gain.exponentialRampToValueAtTime(volume, t + length * (noise ? .23 : .035));
    gain.gain.exponentialRampToValueAtTime(.0001, t + length);
    gain.connect(out);
    const src = noise ? ctx.createBufferSource() : ctx.createOscillator();
    const filter = noise ? ctx.createBiquadFilter() : src;
    if (noise) {
      const buffer = ctx.createBuffer(1, Math.ceil(length * ctx.sampleRate), ctx.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
      src.buffer = buffer;
      src.connect(filter);
    }
    filter.frequency.setValueAtTime(hz, t);
    filter.frequency.exponentialRampToValueAtTime(end, t + length);
    filter.connect(gain);
    src.start(t);
    src.stop(t + length);
    return src;
  }
  const strike = (delay, sustain) => [1520, 2310, 3850].forEach((hz, i) =>
    voice(hz, hz * .98, sustain, .09 / (i + 1), delay + i * .007));
  switch (name) {
    case 'coin': strike(0, .4); break;
    case 'dream': strike(.3, 4); strike(1, 3); break;
    case 'roll': [0, .32, .56, .72, .82].forEach(t => strike(t, .27)); break;
    case 'hinge': voice(214, 640, .77, .075); voice(395, 1280, .65, .025, .06); break;
    case 'talk': voice(310, 418, .25, .04); voice(416, 366, .35, .04, .17); break;
    case 'hum': {
      const drone = ctx.createOscillator();
      const volume = ctx.createGain();
      volume.gain.value = .085;
      drone.frequency.value = 51;
      drone.connect(volume).connect(out);
      drone.start();
      return drone;
    }
    case 'boom': voice(96, 31, 1.45, .32); voice(670, 60, 1.6, .55, 0, true); break;
    case 'snow': voice(3900, 440, .36, .21, 0, true); break;
    case 'step': voice(150, 52, .21, .14); break;
    case 'rustle': voice(2700, 4200, 1.4, .09, .38, true); break;
    case 'water': voice(6700, 1900, 2.1, .24, 0, true); break;
    case 'sip': voice(540, 116, .6, .1); voice(340, 690, .27, .25, .25, true); break;
    case 'paper': voice(3400, 900, .5, .17, 0, true); break;
    case 'breath': voice(460, 2900, 1, .34, 0, true); break;
    case 'click': voice(810, 248, .08, .16); break;
    default: throw new Error('Неизвестный звук');
  }
}
export function sound() {
  let ctx, bus, drone, muted = false, failed = false;
  function clear() {
    drone?.stop();
    drone = null;
    bus?.disconnect();
    if (!ctx) return;
    bus = ctx.createGain();
    bus.gain.value = muted ? 0 : .65;
    bus.connect(ctx.destination);
  }
  function unavailable(error) { console.warn('Остаются субтитры', error); failed = true; }
  function unlock() {
    if (failed) return;
    try {
      if (!ctx) { ctx = new AudioContext(); clear(); }
      if (ctx.state !== 'running') ctx.resume().catch(unavailable);
    } catch (error) { unavailable(error); }
  }
  function play(name) {
    if (!ctx || failed) return;
    try {
      const source = synth(ctx, bus, name);
      if (source) drone = source;
    } catch (error) { unavailable(error); }
  }
  function toggle() {
    muted = !muted;
    if (bus) bus.gain.value = muted ? 0 : .65;
  }
  return { play, clear, unlock, toggle, label: () => failed ? 'Только субтитры' : muted ? 'Звук выключен' : 'Звук включён' };
}
