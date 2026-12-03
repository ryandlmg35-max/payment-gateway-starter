import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { Logo } from "@/components/brand/logo";
import { SoundToggle } from "@/components/fx/sound-toggle";
import { playSound } from "@/lib/sound";
import { lovable } from "@/integrations/lovable";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/auth")({
  component: AuthPage,
  head: () => ({
    meta: [
      { title: "Entrar — Pixora" },
      { name: "description", content: "Entre ou crie sua conta Pixora" },
      { property: "og:title", content: "Entrar — Pixora" },
      { property: "og:description", content: "Entre ou crie sua conta Pixora" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function AuthPage(): ReactElement {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    async function check(): Promise<void> {
      const { data } = await supabase.auth.getUser();
      if (data.user !== null) {
        await navigate({ to: "/dashboard", replace: true });
      }
    }
    void check();
  }, [navigate]);

  async function handleGoogle(): Promise<void> {
    setError(null);
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: window.location.origin + "/auth",
    });
    if (result.error !== undefined && result.error !== null) {
      setError("Não foi possível entrar com o Google. Tente novamente.");
      playSound("error");
      setLoading(false);
      return;
    }
    if (result.redirected === true) {
      return;
    }
    void navigate({ to: "/dashboard", replace: true });
  }

  return (
    <main className="bg-aurora relative flex min-h-screen items-center justify-center overflow-hidden px-4">
      <div className="bg-grid pointer-events-none absolute inset-0" />
      <div className="grid-floor" aria-hidden="true" />
      <div className="absolute right-4 top-4 z-10">
        <SoundToggle />
      </div>
      <div className="animate-fade-up glass glass-lit relative w-full max-w-sm rounded-3xl p-8 text-center">
        <div className="mb-6 flex justify-center">
          <Logo />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">Entre na sua conta</h1>
        <p className="mt-2 text-sm text-muted-foreground">Novo por aqui? A conta é criada no primeiro acesso.</p>
        <Button
          type="button"
          disabled={loading}
          onClick={() => void handleGoogle()}
          className="mt-6 h-11 w-full rounded-xl border border-[#747775] bg-[#FFFFFF] text-[#1F1F1F] transition-transform hover:bg-[#F2F2F2] active:scale-[0.98]"
        >
          <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
          {loading ? "Conectando..." : "Continuar com o Google"}
        </Button>
        {error === null ? null : <p className="mt-4 text-sm text-destructive">{error}</p>}
        <p className="mt-6 text-xs text-muted-foreground">
          Ao continuar você aceita os <Link to="/termos" className="text-accent-foreground underline">Termos</Link> e a{" "}
          <Link to="/privacidade" className="text-accent-foreground underline">Política de Privacidade</Link>.
        </p>
      </div>
    </main>
  );
}
