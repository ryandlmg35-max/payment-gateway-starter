import type { ReactElement } from "react";

export function Logo({ size = 32 }: { size?: number }): ReactElement {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className="neon-glow flex items-center justify-center rounded-xl btn-neon"
        style={{ width: size, height: size }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" width={size * 0.55} height={size * 0.55} fill="none">
          <path d="M5 4h7a5 5 0 0 1 0 10H9v6H5V4Zm4 3.5V10.5h3a1.5 1.5 0 0 0 0-3H9Z" fill="currentColor" />
        </svg>
      </span>
      <span className="text-lg font-semibold tracking-tight text-foreground">
        Pixora<span className="neon-text">.</span>
      </span>
    </span>
  );
}
