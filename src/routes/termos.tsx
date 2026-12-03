import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { LegalPage } from "@/components/app/legal-page";

export const Route = createFileRoute("/termos")({
  component: Terms,
  head: () => ({
    meta: [
      { title: "Termos de uso — Pixora" },
      { name: "description", content: "Termos de uso da plataforma Pixora" },
      { property: "og:title", content: "Termos de uso — Pixora" },
      { property: "og:description", content: "Termos de uso da plataforma Pixora" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Terms(): ReactElement {
  return (
    <LegalPage title="Termos de uso">
      <p>
        A Pixora oferece ferramentas para vendedores criarem produtos, gerarem links de pagamento e acompanharem vendas.
        O processamento dos pagamentos é feito por provedores de pagamento parceiros.
      </p>
      <p>O vendedor é responsável pela veracidade das informações, pelos produtos que vende e pelas obrigações fiscais.</p>
      <p>A plataforma pode suspender contas que violem a lei, estes termos ou apresentem risco de fraude.</p>
      <p>Taxas e prazos de liberação são exibidos no painel antes de qualquer operação financeira.</p>
    </LegalPage>
  );
}
