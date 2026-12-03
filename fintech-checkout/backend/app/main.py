from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.modules.auth.router import router as auth_router

SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def create_app() -> FastAPI:
    configure_logging()
    settings = get_settings()
    app = FastAPI(title="Fintech Checkout API", version="0.1.0", docs_url="/docs", openapi_url="/openapi.json")

    app.add_middleware(
        CORSMiddleware, allow_origins=settings.origins, allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"], allow_headers=["Content-Type", "Idempotency-Key"],
    )

    @app.middleware("http")
    async def origin_check(request: Request, call_next):
        # CSRF: requisições mutáveis com cookie precisam vir de uma origem permitida.
        # Webhooks de PSP (sem cookie) são autenticados por assinatura, em rota própria.
        if request.method not in SAFE_METHODS and request.cookies:
            origin = request.headers.get("origin")
            if origin is None or origin not in settings.origins:
                return JSONResponse({"detail": "Origem não permitida"}, status_code=403)
        response = await call_next(request)
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "no-referrer"
        return response

    @app.get("/health", tags=["meta"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    app.include_router(auth_router)
    return app


app = create_app()
