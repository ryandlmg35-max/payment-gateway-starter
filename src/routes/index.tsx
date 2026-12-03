import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
  head: () => ({
    meta: [
      { title: "Gateway" },
      { name: "description", content: "Gateway de pagamento" },
      { property: "og:title", content: "Gateway" },
      { property: "og:description", content: "Gateway de pagamento" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});
