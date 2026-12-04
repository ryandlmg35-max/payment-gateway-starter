CREATE TYPE public.ledger_account_kind AS ENUM ('seller_pending','seller_available','platform_revenue','psp_receivable','withdrawal_hold','psp_payout');
CREATE TYPE public.pix_key_type AS ENUM ('cpf','cnpj','email','phone','random');
CREATE TYPE public.withdrawal_status AS ENUM ('requested','processing','paid','rejected');
CREATE TYPE public.seller_status AS ENUM ('pending','approved','suspended');

CREATE TABLE public.ledger_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid,
  kind public.ledger_account_kind NOT NULL,
  currency text NOT NULL DEFAULT 'BRL',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_id, kind)
);
CREATE UNIQUE INDEX ledger_accounts_platform_kind_uq ON public.ledger_accounts(kind) WHERE owner_id IS NULL;

CREATE TABLE public.ledger_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  payload_hash text NOT NULL,
  kind text NOT NULL,
  reference text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.ledger_entries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  transaction_id uuid NOT NULL REFERENCES public.ledger_transactions(id),
  account_id uuid NOT NULL REFERENCES public.ledger_accounts(id),
  amount_cents bigint NOT NULL CHECK (amount_cents <> 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ledger_entries_account_created_idx ON public.ledger_entries(account_id, created_at DESC);
CREATE INDEX ledger_entries_tx_idx ON public.ledger_entries(transaction_id);

GRANT SELECT ON public.ledger_accounts, public.ledger_entries TO authenticated;
GRANT ALL ON public.ledger_accounts, public.ledger_transactions, public.ledger_entries TO service_role;
ALTER TABLE public.ledger_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Own accounts select" ON public.ledger_accounts FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Own entries select" ON public.ledger_entries FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR EXISTS (
    SELECT 1 FROM public.ledger_accounts a WHERE a.id = account_id AND a.owner_id = auth.uid()));

CREATE FUNCTION public.ledger_block_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'ledger is immutable'; END; $$;
CREATE TRIGGER ledger_entries_immutable BEFORE UPDATE OR DELETE ON public.ledger_entries
  FOR EACH ROW EXECUTE FUNCTION public.ledger_block_mutation();
CREATE TRIGGER ledger_transactions_immutable BEFORE UPDATE OR DELETE ON public.ledger_transactions
  FOR EACH ROW EXECUTE FUNCTION public.ledger_block_mutation();

CREATE FUNCTION public.ledger_check_balanced() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE s bigint;
BEGIN
  SELECT COALESCE(SUM(amount_cents),0) INTO s FROM public.ledger_entries WHERE transaction_id = NEW.transaction_id;
  IF s <> 0 THEN RAISE EXCEPTION 'ledger transaction % is unbalanced (sum=%)', NEW.transaction_id, s; END IF;
  RETURN NULL;
END; $$;
CREATE CONSTRAINT TRIGGER ledger_entries_balanced AFTER INSERT ON public.ledger_entries
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION public.ledger_check_balanced();

CREATE FUNCTION public.post_ledger_transaction(p_key text, p_kind text, p_reference text, p_payload_hash text, p_legs jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing public.ledger_transactions%ROWTYPE;
  v_tx uuid;
  v_leg record;
  v_kind public.ledger_account_kind;
  v_bal bigint;
BEGIN
  IF p_legs IS NULL OR jsonb_typeof(p_legs) <> 'array' OR jsonb_array_length(p_legs) < 2 THEN
    RAISE EXCEPTION 'p_legs must be an array with at least 2 legs';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext(p_key));
  SELECT * INTO v_existing FROM public.ledger_transactions WHERE idempotency_key = p_key;
  IF FOUND THEN
    IF v_existing.payload_hash <> p_payload_hash THEN
      RAISE EXCEPTION 'idempotency key reused with different payload';
    END IF;
    RETURN v_existing.id;
  END IF;

  -- lock debited accounts in deterministic order
  PERFORM 1 FROM public.ledger_accounts
   WHERE id IN (SELECT (l->>'account_id')::uuid FROM jsonb_array_elements(p_legs) l WHERE (l->>'amount_cents')::bigint < 0)
   ORDER BY id FOR UPDATE;

  FOR v_leg IN
    SELECT (l->>'account_id')::uuid AS account_id, SUM((l->>'amount_cents')::bigint) AS delta
    FROM jsonb_array_elements(p_legs) l GROUP BY 1
  LOOP
    SELECT kind INTO v_kind FROM public.ledger_accounts WHERE id = v_leg.account_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'account % not found', v_leg.account_id; END IF;
    IF v_leg.delta < 0 AND v_kind IN ('seller_pending','seller_available','withdrawal_hold') THEN
      SELECT COALESCE(SUM(amount_cents),0) INTO v_bal FROM public.ledger_entries WHERE account_id = v_leg.account_id;
      IF v_bal + v_leg.delta < 0 THEN
        RAISE EXCEPTION 'insufficient balance on account %', v_leg.account_id;
      END IF;
    END IF;
  END LOOP;

  INSERT INTO public.ledger_transactions(idempotency_key, payload_hash, kind, reference)
  VALUES (p_key, p_payload_hash, p_kind, p_reference) RETURNING id INTO v_tx;

  INSERT INTO public.ledger_entries(transaction_id, account_id, amount_cents)
  SELECT v_tx, (l->>'account_id')::uuid, (l->>'amount_cents')::bigint FROM jsonb_array_elements(p_legs) l;

  RETURN v_tx;
END; $$;
REVOKE EXECUTE ON FUNCTION public.post_ledger_transaction(text,text,text,text,jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.post_ledger_transaction(text,text,text,text,jsonb) TO service_role;

CREATE FUNCTION public.get_my_balances() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT jsonb_build_object(
    'pending_cents', COALESCE(SUM(e.amount_cents) FILTER (WHERE a.kind = 'seller_pending'),0),
    'available_cents', COALESCE(SUM(e.amount_cents) FILTER (WHERE a.kind = 'seller_available'),0))
  FROM public.ledger_accounts a LEFT JOIN public.ledger_entries e ON e.account_id = a.id
  WHERE a.owner_id = auth.uid() AND auth.uid() IS NOT NULL;
$$;
REVOKE EXECUTE ON FUNCTION public.get_my_balances() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_my_balances() TO authenticated, service_role;

CREATE TABLE public.webhook_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  psp text NOT NULL,
  event_id text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  payload jsonb,
  processed_at timestamptz,
  UNIQUE (psp, event_id)
);
GRANT ALL ON public.webhook_events TO service_role;
ALTER TABLE public.webhook_events ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.payout_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  key_type public.pix_key_type NOT NULL,
  key_value text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX payout_keys_user_idx ON public.payout_keys(user_id);
GRANT SELECT, INSERT ON public.payout_keys TO authenticated;
GRANT ALL ON public.payout_keys TO service_role;
ALTER TABLE public.payout_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own payout keys select" ON public.payout_keys FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own payout keys insert" ON public.payout_keys FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  payout_key_id uuid NOT NULL REFERENCES public.payout_keys(id),
  amount_cents bigint NOT NULL CHECK (amount_cents > 0),
  fee_cents bigint NOT NULL DEFAULT 0,
  status public.withdrawal_status NOT NULL DEFAULT 'requested',
  expected_at timestamptz,
  rejected_reason text,
  psp_payout_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX withdrawals_user_created_idx ON public.withdrawals(user_id, created_at DESC);
CREATE INDEX withdrawals_payout_key_idx ON public.withdrawals(payout_key_id);
GRANT SELECT ON public.withdrawals TO authenticated;
GRANT ALL ON public.withdrawals TO service_role;
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own withdrawals select" ON public.withdrawals FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER withdrawals_set_updated_at BEFORE UPDATE ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.profiles
  ADD COLUMN seller_status public.seller_status NOT NULL DEFAULT 'pending',
  ADD COLUMN kyc_status text NOT NULL DEFAULT 'not_started';
REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (display_name, avatar_url) ON public.profiles TO authenticated;

CREATE TABLE public.platform_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.platform_settings TO authenticated;
GRANT ALL ON public.platform_settings TO service_role;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Settings select" ON public.platform_settings FOR SELECT TO authenticated USING (true);
CREATE TRIGGER platform_settings_set_updated_at BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
INSERT INTO public.platform_settings(key, value) VALUES ('fees',
  '{"pix_percent":0,"pix_fixed_cents":0,"card_percent":0,"card_fixed_cents":0,"release_days_pix":1,"release_days_card":30,"withdrawal_fee_cents":0}'::jsonb);

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid,
  action text NOT NULL,
  target_type text,
  target_id text,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_created_idx ON public.audit_logs(created_at DESC);
GRANT SELECT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin audit select" ON public.audit_logs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE FUNCTION public.audit_block_mutation() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN RAISE EXCEPTION 'audit log is immutable'; END; $$;
CREATE TRIGGER audit_logs_immutable BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW EXECUTE FUNCTION public.audit_block_mutation();

CREATE TABLE public.suspicious_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  kind text NOT NULL,
  severity text NOT NULL DEFAULT 'medium',
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz
);
GRANT SELECT ON public.suspicious_events TO authenticated;
GRANT ALL ON public.suspicious_events TO service_role;
ALTER TABLE public.suspicious_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin suspicious select" ON public.suspicious_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'));