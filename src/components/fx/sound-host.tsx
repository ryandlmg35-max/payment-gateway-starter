import { useEffect } from "react";
import type { ReactElement } from "react";
import { playSound } from "@/lib/sound";

// Delegação global: links tocam "nav", botões tocam "click", itens com data-tick tocam um tique no hover.
export function SoundHost(): ReactElement | null {
  useEffect(() => {
    let lastTick: Element | null = null;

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

    function onMouseOver(event: MouseEvent): void {
      const target = document.elementFromPoint(event.clientX, event.clientY);
      const tick = target === null ? null : target.closest("[data-tick]");
      if (tick !== null && tick !== lastTick) {
        lastTick = tick;
        playSound("tick");
      } else if (tick === null) {
        lastTick = null;
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("mouseover", onMouseOver);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("mouseover", onMouseOver);
    };
  }, []);

  return null;
}
