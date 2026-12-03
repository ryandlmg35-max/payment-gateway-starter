"""Contrato de integração com PSPs. Adaptadores concretos implementam esta interface;
o resto do sistema só conhece estes tipos."""
from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime
from enum import Enum


class PaymentStatus(str, Enum):
    pending = "pending"
    approved = "approved"
    declined = "declined"
    refunded = "refunded"
    expired = "expired"


@dataclass(frozen=True)
class Capabilities:
    pix: bool = False
    card: bool = False
    refunds: bool = False
    settlements: bool = False
    payouts: bool = False     # repasse/saque via PSP
    split: bool = False


@dataclass(frozen=True)
class PixCharge:
    psp_payment_id: str
    qr_code_base64: str
    copy_paste: str
    expires_at: datetime | None


@dataclass(frozen=True)
class CardCharge:
    psp_payment_id: str
    status: PaymentStatus


@dataclass(frozen=True)
class PaymentInfo:
    psp_payment_id: str
    status: PaymentStatus
    gross_cents: int
    fee_cents: int | None = None
    external_reference: str | None = None


@dataclass(frozen=True)
class WebhookEvent:
    event_id: str                 # usado para anti-replay
    psp_payment_id: str
    timestamp: datetime
    raw_type: str = ""


@dataclass(frozen=True)
class Settlement:
    psp_payment_id: str
    net_cents: int
    settled_at: datetime


@dataclass(frozen=True)
class PayoutResult:
    psp_payout_id: str
    accepted: bool
    reason: str = ""


class WebhookSignatureError(Exception):
    pass


class PSPUnsupported(Exception):
    pass


class PSPGateway(ABC):
    capabilities: Capabilities = Capabilities()

    @abstractmethod
    def create_pix_charge(self, *, amount_cents: int, external_reference: str, payer_email: str,
                          payer_document: str | None, idempotency_key: str) -> PixCharge: ...

    @abstractmethod
    def create_card_charge(self, *, amount_cents: int, external_reference: str, card_token: str,
                           installments: int, payer_email: str, idempotency_key: str) -> CardCharge: ...

    @abstractmethod
    def get_payment(self, psp_payment_id: str) -> PaymentInfo: ...

    @abstractmethod
    def parse_webhook(self, *, headers: dict[str, str], body: bytes) -> WebhookEvent:
        """Valida assinatura e frescor; levanta WebhookSignatureError se inválido."""

    @abstractmethod
    def refund(self, *, psp_payment_id: str, amount_cents: int | None, idempotency_key: str) -> None: ...

    def list_settlements(self, *, since: datetime) -> list[Settlement]:
        raise PSPUnsupported("settlements")

    def create_payout(self, *, amount_cents: int, pix_key: str, idempotency_key: str) -> PayoutResult:
        raise PSPUnsupported("payouts")
