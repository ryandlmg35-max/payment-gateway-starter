from fastapi import APIRouter, Depends, HTTPException, Request, Response
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.ratelimit import RateLimiter
from app.core.security import create_access_token, hash_password, verify_password
from app.db.session import get_db
from app.models.audit import AuditLog
from app.models.user import Role, SellerStatus, User
from app.modules.auth.deps import COOKIE_NAME, current_user

router = APIRouter(prefix="/auth", tags=["auth"])

login_limiter = RateLimiter(limit=10, window_seconds=60)
register_limiter = RateLimiter(limit=5, window_seconds=60)


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(max_length=128)


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    role: Role
    status: SellerStatus
    kyc_status: str


def _out(u: User) -> UserOut:
    return UserOut(id=str(u.id), name=u.name, email=u.email, role=u.role, status=u.status, kyc_status=u.kyc_status)


def _ip(request: Request) -> str | None:
    return request.client.host if request.client else None


def _set_cookie(response: Response, user: User) -> None:
    s = get_settings()
    response.set_cookie(
        COOKIE_NAME, create_access_token(user.id, user.role.value),
        max_age=s.jwt_ttl_minutes * 60, httponly=True, secure=s.cookie_secure, samesite="lax", path="/",
    )


@router.post("/register", status_code=201, response_model=UserOut,
             dependencies=[Depends(register_limiter.dependency("register"))])
def register(body: RegisterIn, request: Request, response: Response, db: Session = Depends(get_db)) -> UserOut:
    email = body.email.lower()
    if db.execute(select(User).where(User.email == email)).scalar_one_or_none() is not None:
        raise HTTPException(status_code=409, detail="E-mail já cadastrado")
    user = User(email=email, name=body.name.strip(), password_hash=hash_password(body.password), role=Role.seller)
    db.add(user)
    db.flush()
    db.add(AuditLog(actor_id=user.id, action="auth.register", target_type="user", target_id=str(user.id), ip=_ip(request)))
    db.commit()
    _set_cookie(response, user)
    return _out(user)


@router.post("/login", response_model=UserOut, dependencies=[Depends(login_limiter.dependency("login"))])
def login(body: LoginIn, request: Request, response: Response, db: Session = Depends(get_db)) -> UserOut:
    user = db.execute(select(User).where(User.email == body.email.lower())).scalar_one_or_none()
    ok = verify_password(body.password, user.password_hash if user else None)
    if not ok or user is None or user.status == SellerStatus.suspended:
        db.add(AuditLog(actor_id=user.id if user else None, action="auth.login_failed", ip=_ip(request)))
        db.commit()
        raise HTTPException(status_code=401, detail="Credenciais inválidas")
    db.add(AuditLog(actor_id=user.id, action="auth.login", ip=_ip(request)))
    db.commit()
    _set_cookie(response, user)
    return _out(user)


@router.post("/logout", status_code=204)
def logout(response: Response) -> None:
    response.delete_cookie(COOKIE_NAME, path="/")


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)) -> UserOut:
    return _out(user)
