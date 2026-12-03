/*
 * Feedback tátil sutil (Web Audio API, sem arquivos e sem notas de "jogos").
 * Todos os sons são transientes mecânicos/hápticos graves (< 900 Hz), sem melodias nem bips finos.
 */
const STORAGE_KEY = "pixora:sound";

export type SoundName = "click" | "nav" | "on" | "off" | "success" | "error";

interface AudioRig {
  ctx: AudioContext;
  out: AudioNode;
  noise: AudioBuffer;
}

let rig: AudioRig | null = null;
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
  if (value) {
    playSound("on", true);
  }
}

function createRig(): AudioRig | null {
  try {
    const ctx = new AudioContext();
    const master = ctx.createGain();
    master.gain.value = 0.65;

    // Corte firme em 950 Hz: impossível soar fino ou estridente.
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = "lowpass";
    lowpass.frequency.value = 950;
    lowpass.Q.value = 0.7;

    master.connect(lowpass).connect(ctx.destination);

    // Buffer curto de ruído marrom (filtrado) para textura orgânica de toque mecânico.
    const length = Math.floor(ctx.sampleRate * 0.25);
    const noise = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = noise.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.08 * white) / 1.08;
      data[i] = last * 3.5;
    }

    return { ctx, out: master, noise };
  } catch {
    return null;
  }
}

function getRig(): AudioRig | null {
  rig ??= createRig();
  if (rig !== null && rig.ctx.state === "suspended") {
    void rig.ctx.resume();
  }
  return rig;
}

// Pulso háptico: queda rápida de sub-grave (ex: 120 Hz -> 48 Hz em 25 ms), sem soar como nota musical.
function thud(
  r: AudioRig,
  { from, to, dur, vol, delay = 0 }: { from: number; to: number; dur: number; vol: number; delay?: number },
): void {
  const start = r.ctx.currentTime + delay;
  const osc = r.ctx.createOscillator();
  const gain = r.ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(from, start);
  osc.frequency.exponentialRampToValueAtTime(to, start + dur);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  osc.connect(gain).connect(r.out);
  osc.start(start);
  osc.stop(start + dur + 0.01);
}

// Transiente curto de ruído marrom filtrado (sensação física de botão/papel).
function tap(
  r: AudioRig,
  { freq, dur, vol, delay = 0 }: { freq: number; dur: number; vol: number; delay?: number },
): void {
  const start = r.ctx.currentTime + delay;
  const src = r.ctx.createBufferSource();
  src.buffer = r.noise;

  const filter = r.ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = 1.1;

  const gain = r.ctx.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(vol, start + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

  src.connect(filter).connect(gain).connect(r.out);
  src.start(start);
  src.stop(start + dur + 0.01);
}

export function playSound(name: SoundName, force = false): void {
  if (!force && !readEnabled()) {
    return;
  }
  const r = getRig();
  if (r === null) {
    return;
  }

  switch (name) {
    case "click":
      // Toque mecânico seco e grave (22 ms).
      thud(r, { from: 125, to: 52, dur: 0.024, vol: 0.28 });
      tap(r, { freq: 520, dur: 0.016, vol: 0.22 });
      break;
    case "nav":
      // Deslize abafado de baixa frequência (como virar uma camada).
      thud(r, { from: 95, to: 44, dur: 0.055, vol: 0.22 });
      tap(r, { freq: 340, dur: 0.075, vol: 0.28 });
      break;
    case "on":
      // Dois toques táteis bem curtos.
      thud(r, { from: 110, to: 55, dur: 0.025, vol: 0.22 });
      thud(r, { from: 145, to: 72, dur: 0.03, vol: 0.22, delay: 0.045 });
      break;
    case "off":
      thud(r, { from: 90, to: 42, dur: 0.035, vol: 0.2 });
      break;
    case "success":
      // Confirmação grave e encorpada (sem arpejo agudo).
      thud(r, { from: 130, to: 82, dur: 0.06, vol: 0.25 });
      thud(r, { from: 196, to: 146, dur: 0.14, vol: 0.22, delay: 0.055 });
      break;
    case "error":
      // Dois baques surdos.
      thud(r, { from: 82, to: 38, dur: 0.07, vol: 0.32 });
      thud(r, { from: 72, to: 34, dur: 0.09, vol: 0.32, delay: 0.08 });
      break;
  }
}
