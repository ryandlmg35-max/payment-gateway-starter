import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { PendingModule } from "@/components/app/pending-module";

export const Route = createFileRoute("/_authenticated/extrato")({
  component: ExtratoPage,
  head: () => ({
    meta: [
      { title: "Extrato — Pixora" },
      { name: "description", content: "Movimentações de saldo detalhadas." },
      { property: "og:title", content: "Extrato — Pixora" },
      { property: "og:description", content: "Movimentações de saldo detalhadas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ExtratoPage(): ReactElement {
  return <PendingModule title="Extrato" description="Movimentações de saldo detalhadas." detail="Depende do ledger financeiro no banco." />;
}
