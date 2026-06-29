import { useRef, useEffect, useCallback } from 'react';

// Web Audio API ambient sound generator
function createAudioContext() {
  return new (window.AudioContext || window.webkitAudioContext)();
}

function makeWhiteNoise(ctx) {
  const bufferSize = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

function makeBrownNoise(ctx) {
  const bufferSize = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < bufferSize; i++) {
    const white = Math.random() * 2 - 1;
    data[i] = (last + 0.02 * white) / 1.02;
    last = data[i];
    data[i] *= 3.5;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

// Rain: layered white noise + low-pass filter + gentle reverb
function buildRain(ctx, masterGain) {
  const nodes = [];

  // Heavy rain layer (high-pass filtered white noise)
  const rain = makeWhiteNoise(ctx);
  const hiPass = ctx.createBiquadFilter();
  hiPass.type = 'highpass';
  hiPass.frequency.value = 800;
  const rainGain = ctx.createGain();
  rainGain.gain.value = 0.18;
  rain.connect(hiPass); hiPass.connect(rainGain); rainGain.connect(masterGain);
  rain.start();
  nodes.push(rain, hiPass, rainGain);

  // Low rumble layer (low-pass filtered brown noise)
  const rumble = makeBrownNoise(ctx);
  const loPass = ctx.createBiquadFilter();
  loPass.type = 'lowpass';
  loPass.frequency.value = 200;
  const rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0.07;
  rumble.connect(loPass); loPass.connect(rumbleGain); rumbleGain.connect(masterGain);
  rumble.start();
  nodes.push(rumble, loPass, rumbleGain);

  return nodes;
}

// Café: brown noise base + high-frequency chatter simulation
function buildCafe(ctx, masterGain) {
  const nodes = [];

  // Base ambient murmur
  const base = makeBrownNoise(ctx);
  const bandPass = ctx.createBiquadFilter();
  bandPass.type = 'bandpass';
  bandPass.frequency.value = 600;
  bandPass.Q.value = 0.5;
  const baseGain = ctx.createGain();
  baseGain.gain.value = 0.12;
  base.connect(bandPass); bandPass.connect(baseGain); baseGain.connect(masterGain);
  base.start();
  nodes.push(base, bandPass, baseGain);

  // Chatter layer
  const chatter = makeWhiteNoise(ctx);
  const chattBp = ctx.createBiquadFilter();
  chattBp.type = 'bandpass';
  chattBp.frequency.value = 2000;
  chattBp.Q.value = 2;
  const chattGain = ctx.createGain();
  chattGain.gain.value = 0.04;
  chatter.connect(chattBp); chattBp.connect(chattGain); chattGain.connect(masterGain);
  chatter.start();
  nodes.push(chatter, chattBp, chattGain);

  // Occasional low rumble (espresso machine feel)
  const rumble = makeBrownNoise(ctx);
  const loPass = ctx.createBiquadFilter();
  loPass.type = 'lowpass';
  loPass.frequency.value = 300;
  const rumGain = ctx.createGain();
  rumGain.gain.value = 0.06;
  rumble.connect(loPass); loPass.connect(rumGain); rumGain.connect(masterGain);
  rumble.start();
  nodes.push(rumble, loPass, rumGain);

  return nodes;
}

// White noise: straight filtered white noise
function buildWhiteNoise(ctx, masterGain) {
  const src = makeWhiteNoise(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 4000;
  const gain = ctx.createGain();
  gain.gain.value = 0.12;
  src.connect(filter); filter.connect(gain); gain.connect(masterGain);
  src.start();
  return [src, filter, gain];
}

const BUILDERS = { rain: buildRain, cafe: buildCafe, white: buildWhiteNoise };

export function useAmbience() {
  const ctxRef = useRef(null);
  const gainRef = useRef(null);
  const nodesRef = useRef([]);
  const typeRef = useRef(null);

  const stop = useCallback(() => {
    nodesRef.current.forEach(n => { try { n.stop?.(); n.disconnect?.(); } catch {} });
    nodesRef.current = [];
    typeRef.current = null;
  }, []);

  const play = useCallback((type, volume = 0.7) => {
    if (typeRef.current === type) { stop(); return; } // toggle off
    stop();

    if (!BUILDERS[type]) return;

    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      ctxRef.current = createAudioContext();
      gainRef.current = ctxRef.current.createGain();
      gainRef.current.connect(ctxRef.current.destination);
    }

    const ctx = ctxRef.current;
    if (ctx.state === 'suspended') ctx.resume();

    gainRef.current.gain.setValueAtTime(0, ctx.currentTime);
    gainRef.current.gain.linearRampToValueAtTime(volume, ctx.currentTime + 1.5);

    nodesRef.current = BUILDERS[type](ctx, gainRef.current);
    typeRef.current = type;
  }, [stop]);

  const setVolume = useCallback((v) => {
    if (gainRef.current && ctxRef.current) {
      gainRef.current.gain.setTargetAtTime(v, ctxRef.current.currentTime, 0.1);
    }
  }, []);

  useEffect(() => () => {
    stop();
    ctxRef.current?.close();
  }, [stop]);

  return { play, stop, setVolume, activeType: typeRef };
}
