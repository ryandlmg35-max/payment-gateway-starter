import uuid

import pytest
from sqlalchemy import text

from app.ledger import service as ledger
from app.models import AccountKind, LedgerEntry, LedgerImmutableError, Role, User


def _seller(db) -> uuid.UUID:
    u = User(email=f"{uuid.uuid4()}@x.com", name="S", password_hash="x", role=Role.seller)
    db.add(u)
    db.commit()
    return u.id


def _bal(db, seller, kind):
    return ledger.balance(db, ledger.get_or_create_account(db, kind, seller).id)


def test_sale_splits_fee_and_goes_to_pending(db):
    s = _seller(db)
    ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=10000, fee_cents=399)
    assert _bal(db, s, AccountKind.seller_pending) == 9601
    assert _bal(db, s, AccountKind.seller_available) == 0
    assert ledger.balance(db, ledger.get_or_create_account(db, AccountKind.platform_revenue).id) == 399


def test_all_transactions_sum_to_zero(db):
    s = _seller(db)
    ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=200)
    ledger.release_pending(db, seller_id=s, payment_id="p1", amount_cents=4800)
    total = db.execute(text("SELECT COALESCE(SUM(amount_cents),0) FROM ledger_entries")).scalar_one()
    assert total == 0


def test_sale_is_idempotent(db):
    s = _seller(db)
    a = ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=200)
    b = ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=200)
    assert a.id == b.id
    assert _bal(db, s, AccountKind.seller_pending) == 4800


def test_idempotency_key_with_different_payload_rejected(db):
    s = _seller(db)
    ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=200)
    with pytest.raises(ledger.IdempotencyConflict):
        ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=9000, fee_cents=200)


def test_withdrawal_requires_available_balance(db):
    s = _seller(db)
    ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=0)
    with pytest.raises(ledger.InsufficientFunds):  # ainda pendente
        ledger.request_withdrawal(db, seller_id=s, withdrawal_id="w1", amount_cents=1000)
    ledger.release_pending(db, seller_id=s, payment_id="p1", amount_cents=5000)
    ledger.request_withdrawal(db, seller_id=s, withdrawal_id="w1", amount_cents=3000)
    assert _bal(db, s, AccountKind.seller_available) == 2000
    with pytest.raises(ledger.InsufficientFunds):
        ledger.request_withdrawal(db, seller_id=s, withdrawal_id="w2", amount_cents=2001)


def test_withdrawal_reject_returns_funds_and_paid_settles(db):
    s = _seller(db)
    ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=0)
    ledger.release_pending(db, seller_id=s, payment_id="p1", amount_cents=5000)
    ledger.request_withdrawal(db, seller_id=s, withdrawal_id="w1", amount_cents=2000)
    ledger.reject_withdrawal(db, seller_id=s, withdrawal_id="w1", amount_cents=2000)
    assert _bal(db, s, AccountKind.seller_available) == 5000
    ledger.request_withdrawal(db, seller_id=s, withdrawal_id="w2", amount_cents=2000)
    ledger.settle_withdrawal(db, withdrawal_id="w2", amount_cents=2000)
    assert _bal(db, s, AccountKind.seller_available) == 3000


def test_refund_reverses_sale(db):
    s = _seller(db)
    ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=200)
    ledger.refund_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=200)
    assert _bal(db, s, AccountKind.seller_pending) == 0
    assert ledger.balance(db, ledger.get_or_create_account(db, AccountKind.platform_revenue).id) == 0


def test_unbalanced_transaction_rejected(db):
    s = _seller(db)
    a = ledger.get_or_create_account(db, AccountKind.seller_pending, s)
    b = ledger.get_or_create_account(db, AccountKind.seller_available, s)
    with pytest.raises(ledger.LedgerError):
        ledger.post_transaction(
            db, idempotency_key="k", kind="x", legs=[ledger.Leg(a.id, 100), ledger.Leg(b.id, -50)]
        )


def test_entries_are_immutable(db):
    s = _seller(db)
    ledger.record_sale(db, seller_id=s, payment_id="p1", gross_cents=5000, fee_cents=0)
    entry = db.query(LedgerEntry).first()
    entry.amount_cents = 1
    with pytest.raises(LedgerImmutableError):
        db.commit()
    db.rollback()
    db.delete(db.query(LedgerEntry).first())
    with pytest.raises(LedgerImmutableError):
        db.commit()
    db.rollback()
