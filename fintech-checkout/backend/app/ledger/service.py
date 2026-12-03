"""Serviço do ledger. Única porta de escrita financeira.

Regras:
- soma dos lançamentos de uma transação == 0;
- idempotência por chave; mesma chave + payload diferente => erro;
- saldo sempre derivado por SUM, nunca armazenado;
- débito em conta de vendedor exige lock da conta e saldo suficiente.
"""
import hashlib
import json
import uuid
from dataclasses import dataclass

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.ledger import AccountKind, LedgerAccount, LedgerEntry, LedgerTransaction

SELLER_KINDS = {AccountKind.seller_pending, AccountKind.seller_available}


class LedgerError(Exception):
    pass


class InsufficientFunds(LedgerError):
    pass


class IdempotencyConflict(LedgerError):
    pass


@dataclass(frozen=True)
class Leg:
    account_id: uuid.UUID
    amount_cents: int


def get_or_create_account(db: Session, kind: AccountKind, owner_id: uuid.UUID | None = None) -> LedgerAccount:
    q = select(LedgerAccount).where(LedgerAccount.kind == kind, LedgerAccount.owner_id == owner_id)
    acc = db.execute(q).scalar_one_or_none()
    if acc is None:
        acc = LedgerAccount(kind=kind, owner_id=owner_id)
        db.add(acc)
        db.flush()
    return acc


def balance(db: Session, account_id: uuid.UUID) -> int:
    total = db.execute(
        select(func.coalesce(func.sum(LedgerEntry.amount_cents), 0)).where(LedgerEntry.account_id == account_id)
    ).scalar_one()
    return int(total)


def _hash(kind: str, reference: str | None, legs: list[Leg]) -> str:
    body = json.dumps(
        [kind, reference, sorted((str(l.account_id), l.amount_cents) for l in legs)], separators=(",", ":")
    )
    return hashlib.sha256(body.encode()).hexdigest()


def post_transaction(
    db: Session, *, idempotency_key: str, kind: str, legs: list[Leg], reference: str | None = None
) -> LedgerTransaction:
    """Posta uma transação balanceada. Faz commit. Reexecução idempotente."""
    if len(legs) < 2:
        raise LedgerError("transação precisa de ao menos dois lançamentos")
    if any(l.amount_cents == 0 for l in legs):
        raise LedgerError("lançamento com valor zero")
    if sum(l.amount_cents for l in legs) != 0:
        raise LedgerError("transação desbalanceada")

    phash = _hash(kind, reference, legs)
    existing = db.execute(
        select(LedgerTransaction).where(LedgerTransaction.idempotency_key == idempotency_key)
    ).scalar_one_or_none()
    if existing is not None:
        if existing.payload_hash != phash:
            raise IdempotencyConflict("chave de idempotência já usada com outro conteúdo")
        return existing

    # Lock das contas de vendedor que serão debitadas (no-op fora do PostgreSQL).
    debited = [l.account_id for l in legs if l.amount_cents < 0]
    if debited:
        accounts = db.execute(
            select(LedgerAccount).where(LedgerAccount.id.in_(debited)).order_by(LedgerAccount.id).with_for_update()
        ).scalars().all()
        for acc in accounts:
            if acc.kind in SELLER_KINDS or acc.kind == AccountKind.withdrawal_hold:
                need = -sum(l.amount_cents for l in legs if l.account_id == acc.id)
                if balance(db, acc.id) < need:
                    db.rollback()
                    raise InsufficientFunds("saldo insuficiente")

    tx = LedgerTransaction(idempotency_key=idempotency_key, payload_hash=phash, kind=kind, reference=reference)
    try:
        db.add(tx)
        db.flush()
        for leg in legs:
            db.add(LedgerEntry(transaction_id=tx.id, account_id=leg.account_id, amount_cents=leg.amount_cents))
        db.commit()
    except IntegrityError:
        # corrida: outro worker postou a mesma chave primeiro
        db.rollback()
        winner = db.execute(
            select(LedgerTransaction).where(LedgerTransaction.idempotency_key == idempotency_key)
        ).scalar_one()
        if winner.payload_hash != phash:
            raise IdempotencyConflict("chave de idempotência já usada com outro conteúdo")
        return winner
    return tx


# ---- operações de negócio -------------------------------------------------

def record_sale(db: Session, *, seller_id: uuid.UUID, payment_id: str, gross_cents: int, fee_cents: int) -> LedgerTransaction:
    if gross_cents <= 0 or not 0 <= fee_cents < gross_cents:
        raise LedgerError("valores inválidos")
    recv = get_or_create_account(db, AccountKind.psp_receivable)
    pend = get_or_create_account(db, AccountKind.seller_pending, seller_id)
    rev = get_or_create_account(db, AccountKind.platform_revenue)
    legs = [Leg(recv.id, -gross_cents), Leg(pend.id, gross_cents - fee_cents)]
    if fee_cents:
        legs.append(Leg(rev.id, fee_cents))
    return post_transaction(db, idempotency_key=f"sale:{payment_id}", kind="sale", legs=legs, reference=payment_id)


def release_pending(db: Session, *, seller_id: uuid.UUID, payment_id: str, amount_cents: int) -> LedgerTransaction:
    pend = get_or_create_account(db, AccountKind.seller_pending, seller_id)
    avail = get_or_create_account(db, AccountKind.seller_available, seller_id)
    return post_transaction(
        db, idempotency_key=f"release:{payment_id}", kind="release",
        legs=[Leg(pend.id, -amount_cents), Leg(avail.id, amount_cents)], reference=payment_id,
    )


def request_withdrawal(db: Session, *, seller_id: uuid.UUID, withdrawal_id: str, amount_cents: int) -> LedgerTransaction:
    avail = get_or_create_account(db, AccountKind.seller_available, seller_id)
    hold = get_or_create_account(db, AccountKind.withdrawal_hold)
    return post_transaction(
        db, idempotency_key=f"withdraw:{withdrawal_id}", kind="withdrawal_request",
        legs=[Leg(avail.id, -amount_cents), Leg(hold.id, amount_cents)], reference=withdrawal_id,
    )


def settle_withdrawal(db: Session, *, withdrawal_id: str, amount_cents: int) -> LedgerTransaction:
    hold = get_or_create_account(db, AccountKind.withdrawal_hold)
    out = get_or_create_account(db, AccountKind.psp_payout)
    return post_transaction(
        db, idempotency_key=f"withdraw-paid:{withdrawal_id}", kind="withdrawal_paid",
        legs=[Leg(hold.id, -amount_cents), Leg(out.id, amount_cents)], reference=withdrawal_id,
    )


def reject_withdrawal(db: Session, *, seller_id: uuid.UUID, withdrawal_id: str, amount_cents: int) -> LedgerTransaction:
    avail = get_or_create_account(db, AccountKind.seller_available, seller_id)
    hold = get_or_create_account(db, AccountKind.withdrawal_hold)
    return post_transaction(
        db, idempotency_key=f"withdraw-rejected:{withdrawal_id}", kind="withdrawal_rejected",
        legs=[Leg(hold.id, -amount_cents), Leg(avail.id, amount_cents)], reference=withdrawal_id,
    )


def refund_sale(db: Session, *, seller_id: uuid.UUID, payment_id: str, gross_cents: int, fee_cents: int) -> LedgerTransaction:
    """Estorno: lançamentos reversos, debitando o saldo pendente (ou disponível, se já liberado)."""
    recv = get_or_create_account(db, AccountKind.psp_receivable)
    pend = get_or_create_account(db, AccountKind.seller_pending, seller_id)
    avail = get_or_create_account(db, AccountKind.seller_available, seller_id)
    rev = get_or_create_account(db, AccountKind.platform_revenue)
    net = gross_cents - fee_cents
    source = pend if balance(db, pend.id) >= net else avail
    legs = [Leg(recv.id, gross_cents), Leg(source.id, -net)]
    if fee_cents:
        legs.append(Leg(rev.id, -fee_cents))
    return post_transaction(db, idempotency_key=f"refund:{payment_id}", kind="refund", legs=legs, reference=payment_id)
