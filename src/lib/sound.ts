/*
 * Sons de interface sintetizados com Web Audio API (sem arquivos), no estilo "premium":
 * timbres graves e filtrados, decaimento rápido, sem varreduras de pitch, reverb curto.
 * Só tocam após um gesto do usuário e podem ser desligados (preferência no localStorage).
 */
const STORAGE_KEY = "pixora:sound";

export type SoundName = "click" | "nav" | "on" | "off" | "success" | "error";

interface Chain {
  ctx: AudioContext;
  dry: AudioNode;
  noise: AudioBuffer;
}

let chain: Chain | null = null;
let enabled: boolean | null = null;
const listeners = new Set<() => void>();

function readEnabled(): boolean {
  if (enabled === null) {
    try {
      enabled = window.localStorage.getItem(STORAGE_KEY) !== "off";
    } catch {
      enabled = true;
    }
  }
  return enabled;
}

export function getSoundEnabled(): boolean {
  return readEnabled();
}

export function getServerSoundEnabled(): boolean {
  return true;
}

export function subscribeSound(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setSoundEnabled(value: boolean): void {
  enabled = value;
  try {
    window.localStorage.setItem(STORAGE_KEY, value ? "on" : "off");
  } catch {
    // armazenamento indisponível: mantém só em memória
  }
  for (const listener of listeners) {
    listener();
  }
  playSound(value ? "on" : "off", true);
}

function buildChain(): Chain | null {
  try {
    const ctx = new AudioContext();

    // Master: ganho baixo + low-pass para tirar qualquer brilho "de brinquedo".
    const master = ctx.createGain();
    master.gain.value = 0.7;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 5200;
    lowpass.Q.value = 0.5;
    master.connect(lowpass).connect(ctx.destination);

    // Reverb curto (~0.5s) gerado a partir de ruído com decaimento exponencial.
    const irLength = Math.floor(ctx.sampleRate * 0.5);
    const impulse = ctx.createBuffer(2, irLength, ctx.sampleRate);
    for (let c = 0; c < 2; c += 1) {
      const data = impulse.getChannelData(c);
      for (let i = 0; i < irLength; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / irLength, 3);
      }
    }
    const reverb = ctx.createConvolver();
    reverb.buffer = impulse;
    const wet = ctx.createGain();
    wet.gain.value = 0.22;
    master.connect(reverb).connect(wet).connect(ctx.destination);

    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const noiseData = noise.getChannelData(0);
    for (let i = 0; i < noiseData.length; i += 1) {
      noiseData[i] = Math.random() * 2 - 1;
    }
    return { ctx, dry: master, noise };
  } catch {
    return null;
  }
}

function getChain(): Chain | null {
  chain ??= buildChain();
  if (chain !== null && chain.ctx.state === "suspended") {
    void chain.ctx.resume();
  }
  return chain;
}

// Nota suave: seno com ataque curto e decaimento exponencial (timbre de "gota"/vidro).
function note(
  c: Chain,
  { freq, dur, vol, delay = 0, partial = 0 }: { freq: number; dur: number; vol: number; delay?: number; partial?: number },
): void {
  const start = c.ctx.currentTime + delay;
  const gain = c.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  gain.connect(c.dry);

  const fundamental = c.ctx.createOscillator();
  fundamental.type = "sine";
  fundamental.frequency.value = freq;
  fundamental.connect(gain);
  fundamental.start(start);
  fundamental.stop(start + dur + 0.02);

  if (partial > 0) {
    // Parcial inarmônico leve dá corpo de sino sem soar "chiptune".
    const bell = c.ctx.createOscillator();
    bell.type = "sine";
    bell.frequency.value = freq * 2.76;
    const bellGain = c.ctx.createGain();
    bellGain.gain.value = partial;
    bell.connect(bellGain).connect(gain);
    bell.start(start);
    bell.stop(start + dur + 0.02);
  }
}

// Sopro de ar filtrado (transições e toque seco).
function air(
  c: Chain,
  { dur, vol, from, to, delay = 0, q = 0.8 }: { dur: number; vol: number; from: number; to: number; delay?: number; q?: number },
): void {
  const start = c.ctx.currentTime + delay;
  const source = c.ctx.createBufferSource();
  source.buffer = c.noise;
  const filter = c.ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + dur);
  const gain = c.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + dur * 0.35);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  source.connect(filter).connect(gain).connect(c.dry);
  source.start(start);
  source.stop(start + dur + 0.02);
}

export function playSound(name: SoundName, force = false): void {
  if (!force && !readEnabled()) {
    return;
  }
  const c = getChain();
  if (c === null) {
    return;
  }
  switch (name) {
    case "click":
      // Toque seco e macio: corpo grave curto + estalo de ar.
      note(c, { freq: 170, dur: 0.07, vol: 0.12 });
      air(c, { dur: 0.04, vol: 0.05, from: 2600, to: 1800, q: 1.2 });
      break;
    case "nav":
      // Deslize de ar suave, quase imperceptível, com toque grave de fundo.
      air(c, { dur: 0.22, vol: 0.06, from: 500, to: 2200, q: 0.6 });
      note(c, { freq: 140, dur: 0.12, vol: 0.07 });
      break;
    case "on":
      note(c, { freq: 392, dur: 0.18, vol: 0.06, partial: 0.12 });
      note(c, { freq: 587, dur: 0.3, vol: 0.06, delay: 0.07, partial: 0.12 });
      break;
    case "off":
      note(c, { freq: 587, dur: 0.14, vol: 0.05, partial: 0.1 });
      note(c, { freq: 392, dur: 0.22, vol: 0.05, delay: 0.07, partial: 0.1 });
      break;
    case "success":
      // Sino discreto em quinta justa, com cauda longa.
      note(c, { freq: 523.25, dur: 0.7, vol: 0.07, partial: 0.18 });
      note(c, { freq: 783.99, dur: 0.9, vol: 0.06, delay: 0.1, partial: 0.18 });
      break;
    case "error":
      // Dois toques graves abafados.
      note(c, { freq: 98, dur: 0.16, vol: 0.18 });
      note(c, { freq: 82.4, dur: 0.22, vol: 0.18, delay: 0.12 });
      break;
  }
}
