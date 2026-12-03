import logging
from typing import Any

import structlog

SENSITIVE = {
    "password", "password_hash", "token", "access_token", "authorization",
    "cookie", "cpf", "card_number", "cvv", "pix_key", "secret", "signature",
}


def redact(_: Any, __: str, event: dict[str, Any]) -> dict[str, Any]:
    for key in list(event):
        if key.lower() in SENSITIVE:
            event[key] = "[REDACTED]"
    return event


def configure_logging() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    structlog.configure(
        processors=[
            structlog.contextvars.merge_contextvars,
            structlog.processors.add_log_level,
            structlog.processors.TimeStamper(fmt="iso", utc=True),
            redact,
            structlog.processors.JSONRenderer(),
        ],
        wrapper_class=structlog.make_filtering_bound_logger(logging.INFO),
    )
