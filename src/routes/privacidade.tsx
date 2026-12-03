import { createFileRoute } from "@tanstack/react-router";
import type { ReactElement } from "react";
import { LegalPage } from "@/components/app/legal-page";

export const Route = createFileRoute("/privacidade")({
  component: Privacy,
  head: () => ({
    meta: [
      { title: "Política de privacidade — Pixora" },
      { name: "description", content: "Como tratamos seus dados pessoais (LGPD)" },
      { property: "og:title", content: "Política de privacidade — Pixora" },
      { property: "og:description", content: "Como tratamos seus dados pessoais (LGPD)" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

function Privacy(): ReactElement {
  return (
    <LegalPage title="Política de privacidade">
      <p>Coletamos apenas os dados necessários para operar a plataforma: dados de conta (nome, e-mail), dados de vendas e, quando exigido, documentos para verificação de identidade.</p>
      <p>Dados de cartão não são armazenados por nós: a captura é feita pelo provedor de pagamento.</p>
      <p>Você pode solicitar acesso, correção ou exclusão dos seus dados, conforme a LGPD.</p>
      <p>Compartilhamos dados com provedores de pagamento, verificação de identidade e prevenção a fraude, somente para executar o serviço.</p>
    </LegalPage>
  );
}
