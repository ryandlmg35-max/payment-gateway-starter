import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { PendingModule } from "@/components/app/pending-module";

export const Route = createFileRoute("/_authenticated/produtos")({
  component: ProdutosPage,
  head: () => ({
    meta: [
      { title: "Produtos — Pixora" },
      { name: "description", content: "Cadastre produtos físicos e digitais." },
      { property: "og:title", content: "Produtos — Pixora" },
      { property: "og:description", content: "Cadastre produtos físicos e digitais." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function ProdutosPage(): ReactElement {
  return <PendingModule title="Produtos" description="Cadastre produtos físicos e digitais." detail="Depende da tabela de produtos no banco, que precisa ser criada pelo Lovable." />;
}
