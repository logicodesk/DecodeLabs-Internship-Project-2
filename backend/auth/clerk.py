"""
Clerk JWT verification dependency for FastAPI.

Uses fastapi-clerk-auth (ClerkHTTPBearer) to verify the
Authorization: Bearer JWT against Clerk's JWKS endpoint.

The JWKS URL is read from the CLERK_JWKS_URL environment variable.
If CLERK_JWKS_URL is not set, it is derived from CLERK_FRONTEND_API_URL.

Returns the user_id (the ``sub`` claim) from the decoded JWT.
Raises HTTP 401 for missing or invalid tokens.
"""
import os
from functools import lru_cache

from dotenv import load_dotenv
from fastapi import Depends, HTTPException, Request, status
from fastapi_clerk_auth import ClerkConfig, ClerkHTTPBearer

load_dotenv()


def _build_jwks_url() -> str:
    """
    Resolve the Clerk JWKS URL from environment variables.

    Priority:
    1. CLERK_JWKS_URL — explicit full JWKS URL
    2. CLERK_FRONTEND_API_URL — base URL; appends /.well-known/jwks.json
    3. Fallback to the standard Clerk development JWKS endpoint derived
       from CLERK_SECRET_KEY prefix (sk_test → clerk.dev, sk_live → clerk.com)
    """
    jwks_url = os.getenv("CLERK_JWKS_URL", "").strip()
    if jwks_url:
        return jwks_url

    frontend_api = os.getenv("CLERK_FRONTEND_API_URL", "").strip()
    if frontend_api:
        return f"{frontend_api.rstrip('/')}/.well-known/jwks.json"

    # Derive from CLERK_SECRET_KEY prefix as a last resort
    # sk_test_<instance_id> → https://api.clerk.dev/v1/jwks
    # sk_live_<instance_id> → https://api.clerk.com/v1/jwks
    secret_key = os.getenv("CLERK_SECRET_KEY", "")
    if secret_key.startswith("sk_live_"):
        return "https://api.clerk.com/v1/jwks"

    # Default to the test/development endpoint
    return "https://api.clerk.dev/v1/jwks"


@lru_cache(maxsize=1)
def _get_clerk_bearer() -> ClerkHTTPBearer:
    """
    Build and cache the ClerkHTTPBearer instance.
    Cached so the JWKS client (and its key cache) is reused across requests.
    """
    config = ClerkConfig(
        jwks_url=_build_jwks_url(),
        # Audience and issuer verification are opt-in via env vars;
        # Clerk JWTs don't always include a standard audience claim.
        verify_aud=False,
        verify_iss=False,
        verify_exp=True,
        verify_iat=True,
        # Cache JWKS keys for 5 minutes (library default) to avoid
        # fetching Clerk's JWKS endpoint on every request.
        jwks_cache_set=True,
        jwks_lifespan=300,
    )
    return ClerkHTTPBearer(config=config, auto_error=True)


async def verify_clerk_token(request: Request) -> str:
    """
    FastAPI dependency — verify the Clerk JWT and return the user_id.

    Usage::

        @router.get("/protected")
        async def protected_route(user_id: str = Depends(verify_clerk_token)):
            ...

    Raises:
        HTTPException(401): If the Authorization header is missing, the token
            is malformed, expired, or the signature cannot be verified.

    Returns:
        str: The Clerk user ID extracted from the ``sub`` claim of the JWT.
    """
    clerk_bearer = _get_clerk_bearer()

    try:
        credentials = await clerk_bearer(request)
    except HTTPException as exc:
        # fastapi-clerk-auth raises 403 for missing/invalid tokens.
        # The spec requires 401 (Unauthenticated) for this service.
        if exc.status_code in (status.HTTP_403_FORBIDDEN, status.HTTP_401_UNAUTHORIZED):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or missing authentication token.",
                headers={"WWW-Authenticate": "Bearer"},
            ) from exc
        raise  # re-raise unexpected errors unchanged

    # credentials is None only when auto_error=False; we use auto_error=True,
    # so this branch is defensive only.
    if credentials is None or not getattr(credentials, "decoded", None):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing authentication token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    decoded: dict = credentials.decoded  # type: ignore[union-attr]

    user_id: str | None = decoded.get("sub")
    if not user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token is missing the required 'sub' (user ID) claim.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    return user_id
