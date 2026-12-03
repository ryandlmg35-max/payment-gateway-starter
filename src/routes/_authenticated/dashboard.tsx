import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import type { ReactElement } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/dashboard")({
  component: Dashboard,
  head: () => ({
    meta: [
      { title: "Painel — Gateway" },
      { name: "description", content: "Painel do gateway de pagamento" },
      { property: "og:title", content: "Painel — Gateway" },
      { property: "og:description", content: "Painel do gateway de pagamento" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Dashboard(): ReactElement {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function handleSignOut(): Promise<void> {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background">
      <h1 className="text-2xl font-semibold text-foreground">Você está conectado</h1>
      <Button type="button" variant="outline" onClick={() => void handleSignOut()}>
        Sair
      </Button>
    </main>
  );
}
