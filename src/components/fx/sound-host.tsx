import { useEffect } from "react";
import type { ReactElement } from "react";
import { playSound } from "@/lib/sound";

// Delegação global: links tocam "nav" e botões tocam "click". Sem som no hover.
export function SoundHost(): ReactElement | null {
  useEffect(() => {
    function onPointerDown(event: PointerEvent): void {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (target === null) {
        return;
      }
      if (target.closest("a[href]") !== null) {
        playSound("nav");
      } else if (target.closest("button, [role='button'], select, summary") !== null) {
        playSound("click");
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, []);

  return null;
}
