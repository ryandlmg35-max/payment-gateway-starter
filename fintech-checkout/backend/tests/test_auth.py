PW = "correct-horse-battery"


def _register(client, email="a@x.com"):
    return client.post("/auth/register", json={"name": "Ana", "email": email, "password": PW})


def test_register_login_me(client):
    r = _register(client)
    assert r.status_code == 201 and r.json()["role"] == "seller"
    assert "password" not in r.text
    assert client.get("/auth/me").json()["email"] == "a@x.com"
    cookie = r.headers["set-cookie"].lower()
    assert "httponly" in cookie and "samesite=lax" in cookie


def test_duplicate_email_rejected(client):
    _register(client)
    assert _register(client).status_code == 409


def test_weak_password_rejected(client):
    r = client.post("/auth/register", json={"name": "Ana", "email": "b@x.com", "password": "short"})
    assert r.status_code == 422


def test_login_wrong_password(client):
    _register(client)
    client.cookies.clear()
    r = client.post("/auth/login", json={"email": "a@x.com", "password": "wrong-password-1"})
    assert r.status_code == 401
    assert client.get("/auth/me").status_code == 401


def test_login_unknown_email_same_error(client):
    r = client.post("/auth/login", json={"email": "nobody@x.com", "password": "whatever-123456"})
    assert r.status_code == 401 and r.json()["detail"] == "Credenciais inválidas"


def test_login_rate_limited(client):
    codes = [client.post("/auth/login", json={"email": "z@x.com", "password": "nope-nope-nope"}).status_code
             for _ in range(12)]
    assert codes[-1] == 429


def test_csrf_origin_blocked_with_cookie(client):
    _register(client)
    client.headers["Origin"] = "http://evil.example"
    assert client.post("/auth/logout").status_code == 403


def test_sql_injection_attempt_is_inert(client):
    r = client.post("/auth/login", json={"email": "a@x.com", "password": "' OR '1'='1"})
    assert r.status_code == 401


def test_security_headers(client):
    r = client.get("/health")
    assert r.headers["x-frame-options"] == "DENY"
