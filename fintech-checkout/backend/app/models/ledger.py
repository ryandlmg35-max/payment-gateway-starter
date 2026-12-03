import enum
import uuid
from datetime import datetime

from sqlalchemy import (
    DDL, BigInteger, CheckConstraint, DateTime, Enum, ForeignKey, Integer, String,
    UniqueConstraint, Uuid, event,
)
from sqlalchemy.orm import Mapped, Session, mapped_column

from app.db.session import Base
from app.models.user import utcnow


class AccountKind(str, enum.Enum):
    seller_pending = "seller_pending"
    seller_available = "seller_available"
    platform_revenue = "platform_revenue"
    psp_receivable = "psp_receivable"
    withdrawal_hold = "withdrawal_hold"
    psp_payout = "psp_payout"


class LedgerAccount(Base):
    __tablename__ = "ledger_accounts"
    __table_args__ = (UniqueConstraint("owner_id", "kind", name="uq_account_owner_kind"),)

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    # NULL = conta da plataforma. Em PostgreSQL, UNIQUE trata NULLs como distintos;
    # a camada de serviço garante uma única conta de plataforma por tipo.
    owner_id: Mapped[uuid.UUID | None] = mapped_column(Uuid, ForeignKey("users.id"), index=True, nullable=True)
    kind: Mapped[AccountKind] = mapped_column(Enum(AccountKind))
    currency: Mapped[str] = mapped_column(String(3), default="BRL")


class LedgerTransaction(Base):
    __tablename__ = "ledger_transactions"

    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    idempotency_key: Mapped[str] = mapped_column(String(128), unique=True)
    payload_hash: Mapped[str] = mapped_column(String(64))
    kind: Mapped[str] = mapped_column(String(40), index=True)
    reference: Mapped[str | None] = mapped_column(String(128), index=True, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True)


class LedgerEntry(Base):
    __tablename__ = "ledger_entries"
    __table_args__ = (CheckConstraint("amount_cents <> 0", name="ck_entry_nonzero"),)

    id: Mapped[int] = mapped_column(Integer().with_variant(BigInteger, "postgresql"), primary_key=True, autoincrement=True)
    transaction_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("ledger_transactions.id"), index=True)
    account_id: Mapped[uuid.UUID] = mapped_column(Uuid, ForeignKey("ledger_accounts.id"), index=True)
    amount_cents: Mapped[int] = mapped_column(BigInteger)  # com sinal
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)


class LedgerImmutableError(Exception):
    pass


@event.listens_for(Session, "before_flush")
def _block_ledger_mutation(session: Session, *_: object) -> None:
    for obj in list(session.dirty) + list(session.deleted):
        if isinstance(obj, (LedgerEntry, LedgerTransaction)) and (
            obj in session.deleted or session.is_modified(obj, include_collections=False)
        ):
            raise LedgerImmutableError("Lançamentos do ledger são imutáveis")


# Segunda camada: trigger no PostgreSQL bloqueia UPDATE/DELETE mesmo fora do ORM.
_TRIGGER_FN = DDL(
    """
    CREATE OR REPLACE FUNCTION ledger_block_mutation() RETURNS trigger AS $$
    BEGIN RAISE EXCEPTION 'ledger is immutable'; END; $$ LANGUAGE plpgsql;
    """
)
event.listen(LedgerTransaction.__table__, "after_create", _TRIGGER_FN.execute_if(dialect="postgresql"))
for _tbl in (LedgerEntry.__table__, LedgerTransaction.__table__):
    event.listen(
        _tbl,
        "after_create",
        DDL(
            f"CREATE TRIGGER {_tbl.name}_immutable BEFORE UPDATE OR DELETE ON {_tbl.name} "
            "FOR EACH ROW EXECUTE FUNCTION ledger_block_mutation()"
        ).execute_if(dialect="postgresql"),
    )
