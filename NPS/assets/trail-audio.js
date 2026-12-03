// Local synthesis keeps the soundscape available without downloads or autoplay.
export function trailAudio(button) {
  let footfall, context, wind, swells, surf, enabled = false, visible = true, region = -1;
  function initialize() {
    context = new AudioContext();
    const buffer = context.createBuffer(1, context.sampleRate * 5, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < samples.length; i++) {
      last = (last + .06 * (Math.random() * 2 - 1)) / 1.025;
      samples[i] = last * 2;
    }
    footfall = buffer;
    const bed = context.createBufferSource();
    bed.buffer = buffer;
    bed.loop = true;
    wind = context.createBiquadFilter();
    wind.type = 'lowpass';
    surf = context.createGain();
    swells = context.createGain();
    const wave = context.createOscillator();
    wave.frequency.value = .12;
    wave.connect(swells).connect(surf.gain);
    bed.connect(wind).connect(surf).connect(context.destination);
    wave.start();
    bed.start();
  }
  function tune() {
    if (!context) return;
    const coast = region >= 1 && region <= 4;
    const now = context.currentTime;
    wind.frequency.setTargetAtTime(coast ? 2100 : region === 7 ? 680 : 1050, now, .5);
    surf.gain.setTargetAtTime(coast ? .43 : .22, now, .6);
    swells.gain.setTargetAtTime(coast ? .30 : .07, now, .6);
  }
  function sync() {
    if (!context) return;
    const play = enabled && visible && !document.hidden;
    (play ? context.resume() : context.suspend()).catch(() => {});
  }
  button.hidden = typeof AudioContext !== 'function';
  button.onclick = () => {
    if (!context) initialize();
    enabled = !enabled;
    tune();
    sync();
    button.textContent = enabled ? 'Sound on' : 'Sound off';
    button.setAttribute('aria-pressed', String(enabled));
  };
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', () => context?.suspend());
  window.addEventListener('pageshow', sync);
  return {
    step() {
      if (!enabled || !visible || context?.state !== 'running') return;
      const crunch = context.createBufferSource(), envelope = context.createGain();
      crunch.buffer = footfall;
      crunch.playbackRate.value = region === 7 ? 1.5 : .8;
      const now = context.currentTime;
      envelope.gain.setValueAtTime(.001, now);
      envelope.gain.exponentialRampToValueAtTime(.42, now+.022);
      envelope.gain.exponentialRampToValueAtTime(.001, now+.19);
      crunch.connect(envelope).connect(context.destination);
      crunch.onended = () => { crunch.disconnect(); envelope.disconnect(); };
      crunch.start(now, Math.random()*3, .24);
    },
    region(index) { if (region !== index) { region = index; tune(); } },
    visible(value) { visible = value; sync(); }
  };
}
