/*
 * Sons sintetizados com Web Audio API (sem arquivos). Só tocam depois de um gesto do usuário
 * (política dos navegadores) e podem ser desligados; a preferência fica no localStorage.
 */
const STORAGE_KEY = "pixora:sound";

export type SoundName = "click" | "tick" | "nav" | "on" | "off" | "success" | "error";

let context: AudioContext | null = null;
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

function getContext(): AudioContext | null {
  try {
    context ??= new AudioContext();
    if (context.state === "suspended") {
      void context.resume();
    }
    return context;
  } catch {
    return null;
  }
}

function tone(
  ctx: AudioContext,
  { freq, to, dur, type, vol, delay }: { freq: number; to?: number; dur: number; type: OscillatorType; vol: number; delay?: number },
): void {
  const start = ctx.currentTime + (delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (to !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(to, start + dur);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(vol, start + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(start + dur + 0.02);
}

export function playSound(name: SoundName, force = false): void {
  if (!force && !readEnabled()) {
    return;
  }
  const ctx = getContext();
  if (ctx === null) {
    return;
  }
  switch (name) {
    case "tick":
      tone(ctx, { freq: 2200, to: 1600, dur: 0.03, type: "triangle", vol: 0.015 });
      break;
    case "click":
      tone(ctx, { freq: 900, to: 420, dur: 0.07, type: "sine", vol: 0.05 });
      break;
    case "nav":
      tone(ctx, { freq: 320, to: 980, dur: 0.16, type: "sine", vol: 0.04 });
      tone(ctx, { freq: 1500, to: 600, dur: 0.1, type: "triangle", vol: 0.012, delay: 0.04 });
      break;
    case "on":
      tone(ctx, { freq: 660, dur: 0.09, type: "sine", vol: 0.05 });
      tone(ctx, { freq: 990, dur: 0.14, type: "sine", vol: 0.05, delay: 0.08 });
      break;
    case "off":
      tone(ctx, { freq: 660, to: 330, dur: 0.16, type: "sine", vol: 0.05 });
      break;
    case "success":
      tone(ctx, { freq: 523, dur: 0.12, type: "sine", vol: 0.05 });
      tone(ctx, { freq: 659, dur: 0.12, type: "sine", vol: 0.05, delay: 0.09 });
      tone(ctx, { freq: 784, dur: 0.22, type: "sine", vol: 0.05, delay: 0.18 });
      break;
    case "error":
      tone(ctx, { freq: 220, to: 140, dur: 0.22, type: "sawtooth", vol: 0.035 });
      break;
  }
}
