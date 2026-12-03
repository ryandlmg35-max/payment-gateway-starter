import time
from collections import defaultdict, deque
from threading import Lock

from fastapi import HTTPException, Request


class RateLimiter:
    """Janela deslizante em memória. Em produção multi-instância, trocar o
    backend por Redis (INCR + EXPIRE) mantendo esta interface."""

    def __init__(self, limit: int, window_seconds: int) -> None:
        self.limit = limit
        self.window = window_seconds
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        with self._lock:
            q = self._hits[key]
            while q and now - q[0] > self.window:
                q.popleft()
            if len(q) >= self.limit:
                raise HTTPException(status_code=429, detail="Muitas tentativas. Tente novamente em instantes.")
            q.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def dependency(self, scope: str):
        def _dep(request: Request) -> None:
            ip = request.client.host if request.client else "unknown"
            self.check(f"{scope}:{ip}")

        return _dep
