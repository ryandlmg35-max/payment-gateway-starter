import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { PendingModule } from "@/components/app/pending-module";

export const Route = createFileRoute("/_authenticated/links")({
  component: LinksPage,
  head: () => ({
    meta: [
      { title: "Links de pagamento — Pixora" },
      { name: "description", content: "Gere URLs exclusivas de checkout." },
      { property: "og:title", content: "Links de pagamento — Pixora" },
      { property: "og:description", content: "Gere URLs exclusivas de checkout." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function LinksPage(): ReactElement {
  return <PendingModule title="Links de pagamento" description="Gere URLs exclusivas de checkout." detail="Depende das tabelas de produtos e links no banco." />;
}
