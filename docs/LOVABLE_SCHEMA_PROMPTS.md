# Prompts de schema para colar no chat do Lovable

Cole **um por vez**, na ordem. Aguarde o Lovable aplicar a migração antes de colar o próximo.
Depois de cada um, avise o Antigravity para construir as telas correspondentes.

---

## Prompt 1: Produtos e links de pagamento

```
Crie as tabelas abaixo no banco, com RLS ativa e isolamento por vendedor (user_id = auth.uid()). Valores monetários em centavos (bigint). Use o padrão existente (set_updated_at, grants só para authenticated e service_role).

1) products: id uuid pk, user_id uuid not null, name text not null (1 a 120 chars), description text, image_url text, price_cents bigint not null check (> 0), category text, kind enum product_kind ('physical','digital') not null, status enum product_status ('active','inactive') default 'active', created_at, updated_at. Índice em (user_id, created_at desc).
   RLS: o vendedor faz select/insert/update/delete somente dos seus produtos. Admin (has_role) pode select de todos.

2) payment_links: id uuid pk, user_id uuid not null, product_id uuid not null references products(id) on delete restrict, slug text not null unique (a-z0-9-, 6 a 40 chars), price_cents bigint not null check (> 0), active boolean not null default true, sales_count integer not null default 0, created_at, updated_at.
   RLS: o vendedor faz select/insert/update dos seus links (sem delete). Trigger que impede o product_id de pertencer a outro vendedor. sales_count NÃO pode ser alterado pelo cliente (revogue update nessa coluna; só service_role).

3) Bucket de storage "product-images", leitura pública, escrita só do dono (pasta = auth.uid()).

Não crie policies de leitura anônima nessas tabelas: o checkout público vai ler via server function com service role.
```

## Prompt 2: Ledger imutável

```
Crie o ledger financeiro. Ninguém no cliente escreve nele: sem grants de insert/update/delete para authenticated; só service_role escreve.

1) ledger_accounts: id uuid pk, owner_id uuid null (null = conta da plataforma), kind enum ledger_account_kind ('seller_pending','seller_available','platform_revenue','psp_receivable','withdrawal_hold','psp_payout'), currency text default 'BRL', unique (owner_id, kind). Para contas da plataforma garanta unicidade por kind (índice parcial where owner_id is null).

2) ledger_transactions: id uuid pk, idempotency_key text not null unique, payload_hash text not null, kind text not null, reference text, created_at.

3) ledger_entries: id bigint identity pk, transaction_id uuid fk, account_id uuid fk, amount_cents bigint not null check (amount_cents <> 0), created_at. Índice em account_id.

4) Trigger BEFORE UPDATE OR DELETE em ledger_entries e ledger_transactions que levanta exceção ('ledger is immutable').

5) Constraint trigger deferrable initially deferred: a soma de amount_cents por transaction_id deve ser 0 no commit.

6) Função post_ledger_transaction(p_key text, p_kind text, p_reference text, p_payload_hash text, p_legs jsonb) security definer, só service_role: faz lock (select for update) das contas debitadas, valida saldo suficiente para contas seller_pending, seller_available e withdrawal_hold, é idempotente (mesma key + mesmo hash devolve a existente; hash diferente levanta erro) e insere tudo atomicamente.

7) Função get_my_balances() security definer, para authenticated: devolve {pending_cents, available_cents} somando só as contas do auth.uid(). Não existe coluna de saldo.

8) Select em ledger_entries para o vendedor somente das suas contas (via join em ledger_accounts.owner_id), para montar o extrato. Admin vê tudo.
```

## Prompt 3: Pagamentos e webhooks

```
Crie:

1) payments: id uuid pk, seller_id uuid not null, payment_link_id uuid references payment_links(id), amount_cents bigint not null check (> 0), fee_cents bigint not null default 0, status enum payment_status ('pending','approved','declined','refunded','expired') default 'pending', method enum ('pix','card'), psp text not null, psp_payment_id text, buyer_name text, buyer_email text, buyer_document text (CPF, só quando exigido), buyer_phone text, pix_qr_code text, pix_copy_paste text, expires_at timestamptz, created_at, updated_at. Unique (psp, psp_payment_id).
   RLS: vendedor lê só os seus (seller_id = auth.uid()); admin lê todos; ninguém no cliente escreve (só service_role).

2) webhook_events: id uuid pk, psp text not null, event_id text not null, received_at timestamptz default now(), payload jsonb, processed_at timestamptz, unique (psp, event_id). Sem acesso de cliente (só service_role). Serve como proteção contra replay.

Estas tabelas substituem o uso de "transactions" no checkout novo; mantenha "transactions" como está.
```

## Prompt 4: Saques

```
Crie:

1) payout_keys: id uuid pk, user_id uuid not null, key_type enum ('cpf','cnpj','email','phone','random'), key_value text not null, created_at. RLS: vendedor lê e insere só as suas; sem update.

2) withdrawals: id uuid pk, user_id uuid not null, payout_key_id uuid references payout_keys(id), amount_cents bigint not null check (> 0), fee_cents bigint not null default 0, status enum withdrawal_status ('requested','processing','paid','rejected') default 'requested', expected_at timestamptz, rejected_reason text, psp_payout_id text, created_at, updated_at. RLS: vendedor lê só os seus; admin lê todos; inserção e mudança de status só via service_role (a server function chama o ledger primeiro).
```

## Prompt 5: Administração e auditoria

```
Crie:

1) Em profiles, adicione: seller_status enum ('pending','approved','suspended') default 'pending' e kyc_status text default 'not_started'. O vendedor NÃO pode alterar essas colunas (revogue update nelas; só service_role e admin via server function).

2) platform_settings: key text pk, value jsonb not null, updated_by uuid, updated_at. Linha inicial 'fees' com {"pix_percent":0,"pix_fixed_cents":0,"card_percent":0,"card_fixed_cents":0,"release_days_pix":1,"release_days_card":30} (valores a definir pelo admin). Leitura para authenticated; escrita só admin via server function.

3) audit_logs: id uuid pk, actor_id uuid, action text not null, target_type text, target_id text, meta jsonb default '{}', ip text, created_at. Imutável (trigger bloqueando update/delete). Select só para admin; insert só service_role.

4) suspicious_events: id uuid pk, user_id uuid, kind text not null, severity text, meta jsonb default '{}', created_at, resolved_at. Select só admin.
```
