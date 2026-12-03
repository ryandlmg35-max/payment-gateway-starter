import uuid

from fastapi import Depends, HTTPException, Request
from sqlalchemy.orm import Session

from app.core.security import decode_access_token
from app.db.session import get_db
from app.models.user import Role, SellerStatus, User

COOKIE_NAME = "session"


def current_user(request: Request, db: Session = Depends(get_db)) -> User:
    token = request.cookies.get(COOKIE_NAME)
    claims = decode_access_token(token) if token else None
    if claims is None:
        raise HTTPException(status_code=401, detail="Não autenticado")
    user = db.get(User, uuid.UUID(claims["sub"]))
    if user is None or user.status == SellerStatus.suspended:
        raise HTTPException(status_code=401, detail="Não autenticado")
    return user


def require_role(*roles: Role):
    def _dep(user: User = Depends(current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Acesso negado")
        return user

    return _dep
