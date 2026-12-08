import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeftRight,
  Banknote,
  Link2,
  LayoutDashboard,
  LogOut,
  MoreHorizontal,
  Package,
  ReceiptText,
  Settings,
  Shield,
  Trophy,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { Logo } from "@/components/brand/logo";
import { supabase } from "@/integrations/supabase/client";
import { getMyAccountMeta } from "@/lib/admin.functions";

interface NavItem {
  to:
    | "/dashboard"
    | "/produtos"
    | "/links"
    | "/transacoes"
    | "/saques"
    | "/extrato"
    | "/conquistas"
    | "/configuracoes"
    | "/admin";
  label: string;
  short: string;
  icon: LucideIcon;
}

const NAV: ReadonlyArray<NavItem> = [
  { to: "/dashboard", label: "Dashboard", short: "Início", icon: LayoutDashboard },
  { to: "/produtos", label: "Produtos", short: "Produtos", icon: Package },
  { to: "/links", label: "Links de pagamento", short: "Links", icon: Link2 },
  { to: "/transacoes", label: "Transações", short: "Vendas", icon: ArrowLeftRight },
  { to: "/saques", label: "Saques", short: "Saques", icon: Banknote },
  { to: "/extrato", label: "Extrato", short: "Extrato", icon: ReceiptText },
  { to: "/conquistas", label: "Placas & Ranking", short: "Placas", icon: Trophy },
  { to: "/configuracoes", label: "Configurações", short: "Ajustes", icon: Settings },
];
const DOCK = NAV.slice(0, 4);

function useCurrentEmail(): string {
  const { data } = useQuery({
    queryKey: ["me"],
    queryFn: async (): Promise<string> => {
      const { data: auth } = await supabase.auth.getUser();
      return auth.user?.email ?? "";
    },
    staleTime: 5 * 60_000,
  });
  return data ?? "";
}

export function AppShell({ children }: { children: ReactNode }): ReactElement {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const email = useCurrentEmail();
  const { data: meta } = useQuery({
    queryKey: ["account-meta"],
    queryFn: () => getMyAccountMeta(),
    staleTime: 5 * 60_000,
  });
  const navItems: ReadonlyArray<NavItem> =
    meta?.isAdmin === true
      ? [...NAV, { to: "/admin", label: "Administração", short: "Admin", icon: Shield }]
      : NAV;
  const current = navItems.find((n) => n.to === pathname);

  async function handleSignOut(): Promise<void> {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  const sidebar = (
    <nav className="flex h-full flex-col p-4" aria-label="Navegação principal">
      <div className="mb-8 px-2 pt-2">
        <Link to="/">
          <Logo />
        </Link>
      </div>
      <p className="mb-2 px-3 font-mono text-[10px] uppercase tracking-[0.25em] text-muted-foreground">Menu</p>
      <div className="flex flex-col gap-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              data-active={pathname === item.to}
              onClick={() => {
                setOpen(false);
              }}
              className="nav-link flex items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <span className="nav-icon grid size-8 place-items-center rounded-lg bg-secondary">
                <Icon className="size-4" />
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>

      <div className="mt-auto space-y-3">
        <div className="glass glass-lit flex items-center gap-3 rounded-2xl p-3">
          <span className="btn-neon grid size-9 shrink-0 place-items-center rounded-xl text-sm font-semibold uppercase">
            {email === "" ? "?" : email.charAt(0)}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-foreground">{email === "" ? "Carregando…" : email}</p>
            <p className="flex items-center gap-1 text-[10px] text-muted-foreground">
              <span className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" /> Sessão ativa
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="nav-link flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <span className="nav-icon grid size-8 place-items-center rounded-lg bg-secondary">
            <LogOut className="size-4" />
          </span>
          Sair
        </button>
      </div>
    </nav>
  );

  return (
    <div className="bg-aurora min-h-screen">
      <div className="scanlines" aria-hidden="true" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-sidebar-border bg-sidebar/80 backdrop-blur-xl lg:block">
        {sidebar}
      </aside>

      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border bg-background/70 px-4 py-3 backdrop-blur-xl lg:ml-64 lg:px-10">
        <div className="flex items-center gap-3">
          <span className="lg:hidden">
            <Logo size={28} />
          </span>
          <p className="hidden font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground lg:block">
            VEXLI <span className="text-primary">/</span> {current?.label ?? "Painel"}
          </p>
        </div>
      </header>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Fechar menu"
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => {
              setOpen(false);
            }}
          />
          <aside className="animate-page absolute inset-y-0 left-0 w-72 border-r border-sidebar-border bg-sidebar">
            <button
              type="button"
              aria-label="Fechar menu"
              onClick={() => {
                setOpen(false);
              }}
              className="absolute right-3 top-3 rounded-lg p-2 text-muted-foreground hover:bg-secondary"
            >
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      ) : null}

      <main className="px-4 pb-32 pt-8 lg:ml-64 lg:px-10 lg:pb-12">
        <div key={pathname} className="animate-page mx-auto max-w-6xl">
          {children}
        </div>
      </main>

      <nav
        aria-label="Navegação rápida"
        className="dock fixed inset-x-4 bottom-4 z-40 mx-auto flex max-w-md items-end justify-around rounded-3xl px-2 pb-2 pt-3 lg:hidden"
      >
        {DOCK.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              data-active={pathname === item.to}
              className="dock-item flex w-16 flex-col items-center gap-1 text-[10px] text-muted-foreground"
            >
              <span className="dock-icon grid size-10 place-items-center rounded-2xl transition-all duration-300">
                <Icon className="size-5" />
              </span>
              {item.short}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => {
            setOpen(true);
          }}
          className="dock-item flex w-16 flex-col items-center gap-1 text-[10px] text-muted-foreground"
        >
          <span className="dock-icon grid size-10 place-items-center rounded-2xl">
            <MoreHorizontal className="size-5" />
          </span>
          Mais
        </button>
      </nav>
    </div>
  );
}
