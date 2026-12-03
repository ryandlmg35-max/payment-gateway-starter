# Arquitetura

## Análise do ambiente

| Item | Estado |
|---|---|
| Node 26 / npm 11 | ok |
| Python 3.12 | ok |
| Git | ok |
| Docker | **ausente** nesta máquina: compose foi escrito mas não executado aqui |
| Starter clonado | TanStack Start + Supabase + Google login (Lovable). Mantido só como referência |

Decisão: projeto novo em monorepo com o stack da especificação (Next.js, FastAPI, PostgreSQL, Redis).
O starter tem regras próprias (não editar `drizzle/`, banco gerido pelo Lovable) que conflitam com o escopo.

## Visão geral

```
Browser ──► Next.js (apps/web) ──REST──► FastAPI (backend) ──► PostgreSQL
                                           │   ▲
                                           │   └── webhooks assinados ◄── PSP
                                           ├──► Redis (filas, rate limit, anti-replay)
                                           └──► PSPGateway (interface) ──► Mercado Pago (sandbox)
```

Princípios:
1. **Backend é a única fonte de verdade.** Pagamento só é confirmado por webhook validado + consulta ao PSP.
2. **Saldo é derivado** do ledger (`SUM(amount_cents)` por conta). Não existe coluna de saldo.
3. **Ledger imutável**: UPDATE/DELETE bloqueados na aplicação e por trigger no PostgreSQL.
4. **Idempotência** por `idempotency_key` único em toda transação financeira.
5. **PSP plugável** via `PSPGateway`. Sem custódia própria; repasses dependem do PSP.

## Módulos do backend (`backend/app`)

| Módulo | Responsabilidade | Etapa |
|---|---|---|
| `core/` | config, logging estruturado, segurança (hash, JWT), rate limit, CSRF/origin | 1 |
| `db/` | engine, sessão, base declarativa | 1 |
| `models/` | users, ledger, audit | 1 |
| `modules/auth` | registro, login, logout, `me`, RBAC | 1 |
| `ledger/` | postagem de lançamentos, saldos, taxas, estornos, saques | 1 |
| `psp/` | interface `PSPGateway`, adaptador sandbox Mercado Pago | 1 (interface) / 8 |
| `modules/products`, `payment_links` | catálogo e links | 5 |
| `modules/checkout` | cobrança Pix/cartão, páginas de resultado | 6 |
| `modules/webhooks` | assinatura, anti-replay, conciliação | 8 |
| `modules/withdrawals` | chave Pix, solicitação, estados | 7 |
| `modules/admin` | vendedores, taxas, auditoria, relatórios | 9 |

## Ledger (partidas dobradas)

Convenção: a soma dos lançamentos de cada transação é **zero**. Saldo de conta do vendedor positivo = valor devido a ele.

| Conta | Tipo | Dono |
|---|---|---|
| `SELLER_PENDING` | passivo | vendedor |
| `SELLER_AVAILABLE` | passivo | vendedor |
| `PLATFORM_REVENUE` | receita | plataforma |
| `PSP_RECEIVABLE` | ativo (contra) | plataforma |
| `WITHDRAWAL_HOLD` | passivo | plataforma |
| `PSP_PAYOUT` | externo | plataforma |

Fluxos:

| Evento | Lançamentos |
|---|---|
| Venda confirmada (bruto G, taxa F) | `PSP_RECEIVABLE −G`, `SELLER_PENDING +(G−F)`, `PLATFORM_REVENUE +F` |
| Liberação (após prazo) | `SELLER_PENDING −N`, `SELLER_AVAILABLE +N` |
| Saque solicitado | `SELLER_AVAILABLE −A`, `WITHDRAWAL_HOLD +A` (falha se saldo insuficiente, com lock da conta) |
| Saque pago | `WITHDRAWAL_HOLD −A`, `PSP_PAYOUT +A` |
| Saque recusado | `WITHDRAWAL_HOLD −A`, `SELLER_AVAILABLE +A` |
| Estorno | reverso dos lançamentos da venda (novos lançamentos, nunca edição) |

Concorrência: `SELECT ... FOR UPDATE` na conta de origem antes de checar saldo (PostgreSQL). Idempotência: unique em `ledger_transactions.idempotency_key`; reenvio com payload diferente retorna erro.

## Segurança

- Senhas: Argon2id.
- Sessão: JWT curto em cookie `HttpOnly; Secure; SameSite=Lax`.
- CSRF: SameSite + verificação de `Origin` em métodos não seguros.
- RBAC: `seller`, `admin`; isolamento por `owner_id` em toda query de vendedor.
- Rate limit em login/registro.
- Logs estruturados com redação de campos sensíveis.
- Webhooks: HMAC do PSP + janela de timestamp + `event_id` único (Redis/DB).
- Cartão: tokenização no PSP; PAN/CVV nunca tocam o servidor.
- KYC/antifraude: delegados a fornecedor (campo `kyc_status`, integração na etapa 9).

## Riscos e dependências externas

| Risco | Mitigação |
|---|---|
| Modelo regulatório (subadquirência/custódia) | Usar subcontas/split do PSP; consultoria jurídica antes de produção |
| Disponibilidade de payout/split varia por PSP | Capacidades declaradas em `PSPGateway.capabilities` |
| LGPD | Minimização de dados, CPF só quando exigido, política de retenção, base legal documentada |
| Sem Docker local | Rodar testes direto com Python; compose validado em CI/outra máquina |
| Credenciais do PSP | Só via variáveis de ambiente, ver `.env.example` |

## Roadmap por etapa

1. **Fundação** (este commit): estrutura, auth, ledger, interface PSP, testes.
2. Frontend base + identidade visual + landing/login/cadastro.
3. Painel do vendedor (dashboard, extrato).
4. Produtos e links.
5. Checkout.
6. Integração Mercado Pago sandbox + webhooks.
7. Saques.
8. Admin e auditoria.
9. Testes E2E e hardening.
