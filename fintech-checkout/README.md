# Fintech Checkout

Plataforma de checkout e pagamentos para vendedores (Pix, cartão, saques), com ledger imutável e camada de integração plugável com PSPs.

- Arquitetura, ledger, segurança e riscos: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Estado atual: Etapa 1 (fundação) concluída

| Pronto | Onde |
|---|---|
| Config por env, logs estruturados com redação | `backend/app/core` |
| Auth: registro, login, logout, `me`, Argon2id, JWT em cookie HttpOnly, RBAC, rate limit, checagem de Origin (CSRF), headers de segurança | `backend/app/modules/auth` |
| Ledger de partidas dobradas: venda, taxa, liberação, saque (solicitar/pagar/recusar), estorno; idempotência; imutável (ORM + trigger PostgreSQL) | `backend/app/ledger`, `backend/app/models/ledger.py` |
| Interface `PSPGateway` (Pix, cartão, consulta, webhook, reembolso, liquidação, repasse) | `backend/app/psp/base.py` |
| Auditoria (tabela + registros de auth) | `backend/app/models/audit.py` |
| Docker Compose (Postgres, Redis, API), `.env.example` | raiz |
| 18 testes automatizados | `backend/tests` |

## Rodando

```powershell
cd backend
python -m venv ..\.venv
..\.venv\Scripts\python -m pip install -r requirements.txt
copy ..\.env.example ..\.env     # preencha JWT_SECRET
..\.venv\Scripts\python -m pytest -q
..\.venv\Scripts\uvicorn app.main:app --reload     # docs em http://localhost:8000/docs
```

Com Docker: `docker compose up --build`.

## Pendente de configuração externa

| Item | Quando |
|---|---|
| `JWT_SECRET` (≥ 32 caracteres) | agora |
| Docker instalado | para subir o compose |
| Credenciais sandbox do Mercado Pago (`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`) | etapa de integração PSP |
| Confirmar com o PSP: subcontas, split, repasses Pix | antes de saques reais |
| KYC/antifraude (fornecedor) | etapa admin |
| Revisão jurídica/regulatória | antes de produção |

## Limitações conhecidas desta etapa

- Rate limiter em memória (trocar por Redis em multi-instância).
- Tabelas criadas via `create_all` nos testes; migrações Alembic entram junto do primeiro deploy de banco.
- Testes rodam em SQLite: o trigger de imutabilidade e `FOR UPDATE` só atuam em PostgreSQL e precisam de teste de integração com Postgres (via Docker).
- Neste ambiente, o pytest precisa rodar fora do sandbox (TestClient exige socket loopback).
