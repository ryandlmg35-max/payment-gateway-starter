import { BarChart3, QrCode, Wallet } from "lucide-react";
import { useRef } from "react";
import type { PointerEvent, ReactElement } from "react";

// Cena 3D em CSS puro: camadas em profundidade, anel giratório, orbes e parallax pelo mouse.
export function Hero3D(): ReactElement {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(event: PointerEvent<HTMLDivElement>): void {
    const el = ref.current;
    if (el === null || event.pointerType !== "mouse") {
      return;
    }
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--px", (((event.clientX - rect.left) / rect.width) * 2 - 1).toFixed(3));
    el.style.setProperty("--py", (((event.clientY - rect.top) / rect.height) * 2 - 1).toFixed(3));
  }

  function handleLeave(): void {
    const el = ref.current;
    if (el !== null) {
      el.style.setProperty("--px", "0");
      el.style.setProperty("--py", "0");
    }
  }

  return (
    <div
      ref={ref}
      aria-hidden="true"
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      className="scene relative mx-auto h-[460px] w-full max-w-lg"
    >
      <div className="absolute inset-x-10 top-10 h-72 rounded-full bg-primary/30 blur-3xl" />
      <div className="hero-stage absolute inset-0">
        <div className="ring-spin [--z:-80px] absolute left-1/2 top-1/2 size-[380px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-primary/40 shadow-[0_0_60px_-10px_var(--neon)]" />
        <div className="ring-spin-rev [--z:-30px] absolute left-1/2 top-1/2 size-[300px] -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/20" />

        <div className="glass glass-lit absolute left-2 top-14 w-[340px] rounded-3xl p-5 [transform:translateZ(0px)]">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <BarChart3 className="size-3.5" /> Faturamento
            </span>
            <span className="font-mono">14d</span>
          </div>
          <div className="mt-4 flex h-28 items-end gap-1.5">
            {[28, 40, 34, 55, 48, 70, 62, 85, 74, 96, 80, 100].map((h, i) => (
              <span
                key={i}
                className="bar-rise w-full rounded-t-md bg-gradient-to-t from-primary/20 to-primary"
                style={{ height: `${h}%`, animationDelay: `${i * 70}ms` }}
              />
            ))}
          </div>
        </div>

        <div className="glass glass-lit animate-float-z [--z:90px] absolute right-0 top-0 w-60 rounded-3xl p-5">
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">Checkout</p>
          <div className="mt-3 flex items-center gap-3">
            <div className="grid size-[72px] place-items-center rounded-xl bg-white p-1.5">
              <QrCode className="size-full text-[#080808]" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pague com Pix</p>
              <p className="neon-text mt-1 text-lg font-semibold">Escaneie</p>
            </div>
          </div>
          <div className="btn-neon mt-4 rounded-xl py-2 text-center text-xs font-medium">Copiar código</div>
        </div>

        <div className="glass animate-float-z-slow [--z:150px] absolute bottom-6 right-6 w-56 rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <span className="neon-glow grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground">
              <Wallet className="size-4" />
            </span>
            <div>
              <p className="text-[11px] text-muted-foreground">Saldo disponível</p>
              <p className="font-mono text-sm font-semibold text-foreground">Ledger em tempo real</p>
            </div>
          </div>
        </div>

        <span className="orb animate-float-z [--z:120px] absolute left-0 top-4 size-10" />
        <span className="orb animate-float-z-slow [--z:170px] absolute bottom-16 left-10 size-6" />
        <span className="orb animate-float-z [--z:60px] absolute right-2 top-[52%] size-4" />
      </div>
    </div>
  );
}
