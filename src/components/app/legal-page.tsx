import { Link } from "@tanstack/react-router";
import type { ReactElement, ReactNode } from "react";
import { Logo } from "@/components/brand/logo";

export function LegalPage({ title, children }: { title: string; children: ReactNode }): ReactElement {
  return (
    <div className="bg-aurora min-h-screen px-5 py-8">
      <div className="mx-auto max-w-3xl">
        <Link to="/">
          <Logo />
        </Link>
        <article className="glass glass-lit mt-10 rounded-3xl p-8">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground">{title}</h1>
          <p className="mt-3 rounded-xl bg-accent px-4 py-3 text-sm text-accent-foreground">
            Rascunho: este texto precisa de revisão jurídica antes da operação com pagamentos reais.
          </p>
          <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">{children}</div>
        </article>
      </div>
    </div>
  );
}
