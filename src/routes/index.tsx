import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Award, BarChart3, Crown, Link2, QrCode, ShieldCheck, Trophy, Wallet, Zap } from "lucide-react";
import type { ReactElement } from "react";
import { Logo } from "@/components/brand/logo";
import { Hero3D } from "@/components/fx/hero-3d";
import { TiltCard } from "@/components/fx/tilt-card";
import { AwardPlaqueCard } from "@/components/gamification/award-plaque";
import { SellerRanking } from "@/components/gamification/seller-ranking";
import { AWARD_TIERS } from "@/lib/awards";

export const Route = createFileRoute("/")({
  component: Landing,
  head: () => ({
    meta: [
      { title: "VEXLI — Checkout e pagamentos via Pix" },
      { name: "description", content: "Crie produtos, gere links de pagamento, conquiste placas VEXLI e receba por Pix com um checkout rápido e seguro." },
      { property: "og:title", content: "VEXLI — Checkout e pagamentos via Pix" },
      { property: "og:description", content: "Crie produtos, gere links de pagamento, conquiste placas VEXLI e receba por Pix com um checkout rápido e seguro." },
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
  ["Escale e conquiste", "Saque via Pix e desbloqueie placas VEXLI."],
] as const;

function Landing(): ReactElement {
  return (
    <div className="bg-aurora relative min-h-screen overflow-x-clip">
      <div className="scanlines" aria-hidden="true" />
      <div className="bg-grid pointer-events-none absolute inset-0" />

      <header className="sticky top-4 z-50 mx-auto mt-4 max-w-5xl px-4">
        <div className="glass flex items-center justify-between rounded-2xl px-4 py-2.5">
          <Link to="/">
            <Logo size={30} />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Seções">
            <a href="#recursos" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">
              Recursos
            </a>
            <a href="#placas" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">
              Placas
            </a>
            <a href="#ranking" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">
              Ranking
            </a>
            <a href="#como-funciona" className="rounded-lg px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground">
              Como funciona
            </a>
          </nav>
          <div className="flex items-center gap-2">
            <Link to="/auth" className="btn-neon rounded-xl px-4 py-2 text-sm font-medium">
              Entrar
            </Link>
          </div>
        </div>
      </header>

      <section className="relative z-10 mx-auto grid max-w-6xl items-center gap-10 px-5 pb-28 pt-16 lg:grid-cols-2 lg:pt-24">
        <div className="animate-fade-up">
          <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-accent-foreground">
            <span className="size-1.5 animate-pulse rounded-full bg-primary shadow-[0_0_10px_var(--neon)]" /> Checkout e pagamentos
          </span>
          <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-foreground sm:text-6xl">
            Receba por Pix com um checkout <span className="neon-text">que converte</span>
          </h1>
          <p className="mt-5 max-w-lg text-base text-muted-foreground sm:text-lg">
            Cadastre produtos, gere links de pagamento, suba no ranking e desbloqueie placas exclusivas com benefícios reais conforme você fatura.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/auth" className="btn-neon inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-semibold">
              Criar conta grátis <ArrowRight className="size-4" />
            </Link>
            <a href="#placas" className="glass inline-flex items-center gap-2 rounded-2xl px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-white/10">
              <Award className="size-4 text-accent-foreground" /> Ver placas VEXLI
            </a>
          </div>
        </div>
        <Hero3D />
        <div className="grid-floor" aria-hidden="true" />
      </section>

      <section id="recursos" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-5 pb-24">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <TiltCard key={f.title} className="glass glass-lit rounded-3xl">
                <div className="p-6">
                  <span className="neon-glow grid size-11 place-items-center rounded-2xl bg-accent text-accent-foreground [transform:translateZ(30px)]">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-4 text-base font-semibold text-foreground [transform:translateZ(20px)]">{f.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{f.text}</p>
                </div>
              </TiltCard>
            );
          })}
        </div>
      </section>

      {/* Vitrine 3D de Placas e Benefícios */}
      <section id="placas" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-5 pb-28">
        <div className="mx-auto max-w-3xl text-center">
          <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-accent-foreground">
            <Trophy className="size-3.5 text-primary" /> Programa de Premiação VEXLI
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Bata metas e ganhe <span className="neon-text">placas, Apple, Rolex e viagens</span>
          </h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Aqui quem fatura leva prêmio pesado de verdade: placas físicas de 10K a 5M, saque D+0 taxa zero, cashback no Pix e experiências VIP.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {["AirPods Max", "iPhone 16 Pro Max", "MacBook Pro M4 Max", "Rolex Datejust", "Viagem Dubai 1ª Classe", "Bônus R$ 100K"].map((item) => (
              <span
                key={item}
                className="glass rounded-full border border-primary/35 px-3.5 py-1 font-mono text-[11px] font-medium text-accent-foreground"
              >
                {item}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {AWARD_TIERS.map((tier) => (
            <AwardPlaqueCard key={tier.id} tier={tier} />
          ))}
        </div>
      </section>

      {/* Ranking de Vendedores */}
      <section id="ranking" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-5 pb-28">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <span className="glass inline-flex items-center gap-2 rounded-full px-3.5 py-1 font-mono text-[11px] uppercase tracking-[0.2em] text-accent-foreground">
            <Crown className="size-3.5 text-amber-400" /> Hall da Fama VEXLI
          </span>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Top Vendedores da <span className="neon-text">Comunidade</span>
          </h2>
          <p className="mt-3 text-sm text-muted-foreground sm:text-base">
            Veja quem está dominando o topo do ranking e colecionando placas na plataforma.
          </p>
        </div>

        <SellerRanking compact />
      </section>

      <section id="como-funciona" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-5 pb-24">
        <h2 className="text-center text-3xl font-semibold tracking-tight text-foreground">Como funciona</h2>
        <ol className="mt-10 grid gap-4 md:grid-cols-4">
          {STEPS.map(([title, text], i) => (
            <li key={title}>
              <TiltCard className="glass h-full rounded-3xl">
                <div className="p-6">
                  <span className="neon-text font-mono text-4xl font-semibold">{String(i + 1).padStart(2, "0")}</span>
                  <h3 className="mt-3 font-semibold text-foreground">{title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{text}</p>
                </div>
              </TiltCard>
            </li>
          ))}
        </ol>
      </section>

      {/* CTA Final */}
      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-24">
        <div className="glass glass-lit neon-glow relative overflow-hidden rounded-3xl px-6 py-12 text-center sm:px-12">
          <div className="pointer-events-none absolute -right-20 -top-20 size-64 rounded-full bg-primary/25 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 -left-20 size-64 rounded-full bg-fuchsia-600/20 blur-3xl" />
          <h2 className="relative text-2xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Sua primeira placa começa na <span className="neon-text">primeira venda</span>
          </h2>
          <p className="relative mx-auto mt-3 max-w-xl text-sm text-muted-foreground sm:text-base">
            Crie sua conta em segundos, cadastre seu produto e comece a faturar com o checkout Pix mais rápido do mercado.
          </p>
          <div className="relative mt-7 flex justify-center">
            <Link to="/auth" className="btn-neon inline-flex items-center gap-2 rounded-2xl px-7 py-3.5 text-sm font-semibold">
              Começar agora na VEXLI <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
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
