import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { PendingModule } from "@/components/app/pending-module";

export const Route = createFileRoute("/_authenticated/saques")({
  component: SaquesPage,
  head: () => ({
    meta: [
      { title: "Saques — Pixora" },
      { name: "description", content: "Cadastre sua chave Pix e solicite saques." },
      { property: "og:title", content: "Saques — Pixora" },
      { property: "og:description", content: "Cadastre sua chave Pix e solicite saques." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function SaquesPage(): ReactElement {
  return <PendingModule title="Saques" description="Cadastre sua chave Pix e solicite saques." detail="Depende do ledger e da integração com o provedor de pagamento." />;
}
