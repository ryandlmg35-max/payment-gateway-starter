import type { ReactElement } from "react";

export function Logo({ size = 32 }: { size?: number }): ReactElement {
  return (
    <span className="inline-flex items-center">
      <img
        src="/vexli-logo.png"
        alt="VEXLI"
        height={size}
        style={{ height: size, width: "auto" }}
        className="select-none object-contain drop-shadow-[0_0_16px_rgba(255,45,141,0.35)]"
      />
    </span>
  );
}
