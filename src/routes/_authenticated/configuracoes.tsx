import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { PendingModule } from "@/components/app/pending-module";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  component: ConfiguracoesPage,
  head: () => ({
    meta: [
      { title: "Configurações — Pixora" },
      { name: "description", content: "Perfil, verificação e preferências." },
      { property: "og:title", content: "Configurações — Pixora" },
      { property: "og:description", content: "Perfil, verificação e preferências." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ConfiguracoesPage(): ReactElement {
  return <PendingModule title="Configurações" description="Perfil, verificação e preferências." detail="Perfil e verificação de identidade chegam na próxima etapa." />;
}
