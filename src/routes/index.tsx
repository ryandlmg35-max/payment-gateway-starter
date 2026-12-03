import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Link2, QrCode, ShieldCheck, Wallet, Zap, BarChart3 } from "lucide-react";
import type { ReactElement } from "react";
import { Logo } from "@/components/brand/logo";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "Pixora — Checkout e pagamentos via Pix" },
      { name: "description", content: "Crie produtos, gere links de pagamento e receba por Pix com um checkout rápido e seguro." },
      { property: "og:title", content: "Pixora — Checkout e pagamentos via Pix" },
      { property: "og:description", content: "Crie produtos, gere links de pagamento e receba por Pix com um checkout rápido e seguro." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const FEATURES = [
  { icon: Link2, title: "Links de pagamento", text: "Escolha um produto, defina o preço e compartilhe uma URL exclusiva de checkout." },
  { icon: QrCode, title: "Pix com QR Code", text: "Checkout otimizado para celular, com QR Code e copia e cola." },
  { icon: Wallet, title: "Saldo transparente", text: "Saldo pendente e disponível separados, com taxas e prazos sempre visíveis." },
  { icon: BarChart3, title: "Painel em tempo real", text: "Vendas, conversão e faturamento em gráficos claros." },
  { icon: ShieldCheck, title: "Segurança primeiro", text: "Dados isolados por vendedor e confirmação de pagamento somente pelo servidor." },
  { icon: Zap, title: "Rápido de configurar", text: "Crie a conta, cadastre o produto e comece a vender em minutos." },
] as const;

const STEPS = [
  ["Crie sua conta", "Entre com o Google em segundos."],
  ["Cadastre produtos", "Nome, preço, imagem e tipo."],
  ["Compartilhe o link", "Seu cliente paga em poucos toques."],
  ["Acompanhe e saque", "Veja o saldo e solicite saques via Pix."],
] as const;

function Landing(): ReactElement {
  return (
    <div className="bg-aurora relative min-h-screen overflow-hidden">
      <div className="bg-grid pointer-events-none absolute inset-0" />

      <header className="relative z-10 mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link to="/auth" className="rounded-xl px-4 py-2 text-sm text-muted-foreground transition-colors hover:text-foreground">
            Entrar
          </Link>
          <Link to="/auth" className="btn-neon rounded-xl px-4 py-2 text-sm font-medium">
            Começar agora
          </Link>
        </nav>
      </header>

      <section className="relative z-10 mx-auto grid max-w-6xl items-center gap-12 px-5 pb-24 pt-14 lg:grid-cols-2 lg:pt-24">
        <div className="animate-fade-up">
          <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs text-accent-foreground">
            <span className="size-1.5 rounded-full bg-primary" /> Checkout e pagamentos
          </span>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
            Receba por Pix com um checkout <span className="neon-text">que converte</span>
          </h1>
          <p className="mt-5 max-w-lg text-base text-muted-foreground sm:text-lg">
            Cadastre produtos, gere links de pagamento e acompanhe suas vendas em um painel feito para quem nunca usou um gateway.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/auth" className="btn-neon inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold">
              Criar conta grátis <ArrowRight className="size-4" />
            </Link>
            <a href="#como-funciona" className="glass rounded-2xl px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-white/10">
              Como funciona
            </a>
          </div>
        </div>

        <div aria-hidden="true" className="relative mx-auto h-[420px] w-full max-w-md">
          <div className="absolute inset-x-6 top-8 h-64 rounded-full bg-primary/25 blur-3xl" />
          <div className="animate-float rot-n4 glass glass-lit absolute left-0 top-6 w-72 rounded-3xl p-5">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">Checkout</p>
            <p className="mt-2 text-lg font-semibold text-foreground">Seu produto</p>
            <div className="mt-4 flex items-center gap-4">
              <div className="grid size-20 place-items-center rounded-xl bg-white p-2">
                <QrCode className="size-full text-[#080808]" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Pague com Pix</p>
                <p className="mt-1 text-xl font-semibold neon-text">Escaneie o QR</p>
              </div>
            </div>
            <div className="btn-neon mt-5 rounded-xl py-2.5 text-center text-sm font-medium">Copiar código Pix</div>
          </div>
          <div className="animate-float-slow rot-p3 glass absolute bottom-4 right-0 w-60 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-xl bg-accent text-accent-foreground neon-glow">
                <Wallet className="size-4" />
              </span>
              <div>
                <p className="text-xs text-muted-foreground">Saldo disponível</p>
                <p className="text-sm font-semibold text-foreground">Atualizado pelo servidor</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="relative z-10 mx-auto max-w-6xl px-5 pb-24">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="glass glass-lit rounded-3xl p-6 transition-transform duration-300 hover:-translate-y-1">
                <span className="grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground">
                  <Icon className="size-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold text-foreground">{f.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{f.text}</p>
              </div>
            );
          })}
        </div>
      </section>

      <section id="como-funciona" className="relative z-10 mx-auto max-w-6xl px-5 pb-24">
        <h2 className="text-center text-3xl font-semibold tracking-tight text-foreground">Como funciona</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="glass rounded-3xl p-6">
              <span className="neon-text text-3xl font-semibold">{String(i + 1).padStart(2, "0")}</span>
              <h3 className="mt-3 font-semibold text-foreground">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <footer className="relative z-10 border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground">
          <Logo size={26} />
          <div className="flex gap-6">
            <Link to="/termos" className="hover:text-foreground">Termos de uso</Link>
            <Link to="/privacidade" className="hover:text-foreground">Privacidade</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
