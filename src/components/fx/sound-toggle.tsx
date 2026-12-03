import { Volume2, VolumeX } from "lucide-react";
import { useSyncExternalStore } from "react";
import type { ReactElement } from "react";
import { getServerSoundEnabled, getSoundEnabled, setSoundEnabled, subscribeSound } from "@/lib/sound";

export function SoundToggle(): ReactElement {
  const on = useSyncExternalStore(subscribeSound, getSoundEnabled, getServerSoundEnabled);
  return (
    <button
      type="button"
      aria-label={on ? "Desativar sons" : "Ativar sons"}
      aria-pressed={on}
      title={on ? "Sons ligados" : "Sons desligados"}
      onClick={() => {
        setSoundEnabled(!on);
      }}
      className="glass grid size-10 place-items-center rounded-xl text-muted-foreground transition-all hover:text-accent-foreground hover:neon-glow active:scale-95"
    >
      {on ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
    </button>
  );
}
