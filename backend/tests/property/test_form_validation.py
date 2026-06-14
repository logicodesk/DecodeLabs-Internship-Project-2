"""
Property tests for form field range validation.

# Feature: smartcopy-ai, Property 1: Form field range validation
# Validates: Requirements 4.4, 4.5, 17.3

Property: For any Temperature or Top-P value submitted through the campaign
form that is outside the range [0.0, 1.0], the validation layer SHALL reject
the submission and return an error identifying the out-of-range field; the
rejection must hold for all floating-point values in the domains
(−∞, 0.0) ∪ (1.0, +∞).
"""
from __future__ import annotations

import sys
import os

# Ensure the backend root is on sys.path so imports work from tests/
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

import pytest
from fastapi.testclient import TestClient
from hypothesis import given, settings, assume
from hypothesis import strategies as st
from unittest.mock import patch

from main import app

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

# Minimum valid CampaignInput payload (only required fields present)
VALID_PAYLOAD_BASE: dict = {
    "product_name": "Test Product",
    "product_description": "A product used in property tests.",
    "platforms": ["LinkedIn"],
    "temperature": 0.7,   # valid default
    "top_p": 1.0,          # valid default
}

# Floats that are definitely outside [0.0, 1.0]
OUT_OF_RANGE_FLOATS = st.one_of(
    st.floats(max_value=-0.0001, allow_nan=False, allow_infinity=False),
    st.floats(min_value=1.0001, max_value=1e9, allow_nan=False, allow_infinity=False),
)

# Floats strictly inside [0.0, 1.0]
IN_RANGE_FLOATS = st.floats(
    min_value=0.0,
    max_value=1.0,
    allow_nan=False,
    allow_infinity=False,
)


def make_client() -> TestClient:
    """Return a TestClient with Clerk auth dependency overridden."""
    async def _mock_auth():
        return "test-user-id"

    from auth.clerk import verify_clerk_token
    app.dependency_overrides[verify_clerk_token] = _mock_auth
    return TestClient(app, raise_server_exceptions=False)


# ---------------------------------------------------------------------------
# Property 1a — out-of-range temperature is rejected with HTTP 422
# ---------------------------------------------------------------------------

@settings(max_examples=100)
@given(bad_temp=OUT_OF_RANGE_FLOATS)
def test_out_of_range_temperature_rejected(bad_temp: float) -> None:
    """
    # Feature: smartcopy-ai, Property 1: Form field range validation
    # Validates: Requirements 4.4, 17.3

    For any temperature value outside [0.0, 1.0], POST /generate MUST return
    HTTP 422 and the detail MUST reference the temperature field.
    """
    client = make_client()
    payload = {**VALID_PAYLOAD_BASE, "temperature": bad_temp}
    response = client.post("/generate", json=payload)

    assert response.status_code == 422, (
        f"Expected 422 for temperature={bad_temp!r}, got {response.status_code}. "
        f"Body: {response.text}"
    )
    body = response.json()
    # The structured error handler returns {"detail": [{"field": ..., "msg": ...}]}
    # or Pydantic's default {"detail": [...]}. Either way "temperature" must appear.
    assert "temperature" in response.text, (
        f"Expected 'temperature' in error detail for temperature={bad_temp!r}. "
        f"Body: {body}"
    )


# ---------------------------------------------------------------------------
# Property 1b — out-of-range top_p is rejected with HTTP 422
# ---------------------------------------------------------------------------

@settings(max_examples=100)
@given(bad_top_p=OUT_OF_RANGE_FLOATS)
def test_out_of_range_top_p_rejected(bad_top_p: float) -> None:
    """
    # Feature: smartcopy-ai, Property 1: Form field range validation
    # Validates: Requirements 4.5, 17.3

    For any top_p value outside [0.0, 1.0], POST /generate MUST return HTTP
    422 and the detail MUST reference the top_p field.
    """
    client = make_client()
    payload = {**VALID_PAYLOAD_BASE, "top_p": bad_top_p}
    response = client.post("/generate", json=payload)

    assert response.status_code == 422, (
        f"Expected 422 for top_p={bad_top_p!r}, got {response.status_code}. "
        f"Body: {response.text}"
    )
    body = response.json()
    assert "top_p" in response.text, (
        f"Expected 'top_p' in error detail for top_p={bad_top_p!r}. "
        f"Body: {body}"
    )


# ---------------------------------------------------------------------------
# Property 1c — valid temperature values in [0.0, 1.0] pass schema validation
# ---------------------------------------------------------------------------

@settings(max_examples=100)
@given(good_temp=IN_RANGE_FLOATS)
def test_in_range_temperature_passes_schema(good_temp: float) -> None:
    """
    # Feature: smartcopy-ai, Property 1: Form field range validation
    # Validates: Requirements 4.4, 17.3

    For any temperature value in [0.0, 1.0], Pydantic schema validation must
    NOT reject the field (status code must not be 422 due to temperature).
    Note: The endpoint itself may return other non-422 codes (e.g. 401, 500)
    because the AI call is not wired here; what matters is that 422 errors
    do NOT mention temperature as the offending field.
    """
    client = make_client()
    payload = {**VALID_PAYLOAD_BASE, "temperature": good_temp}
    response = client.post("/generate", json=payload)

    # If a 422 is returned it must NOT be about temperature
    if response.status_code == 422:
        assert "temperature" not in response.text, (
            f"temperature={good_temp!r} is in-range but was reported as invalid. "
            f"Body: {response.text}"
        )


# ---------------------------------------------------------------------------
# Property 1d — valid top_p values in [0.0, 1.0] pass schema validation
# ---------------------------------------------------------------------------

@settings(max_examples=100)
@given(good_top_p=IN_RANGE_FLOATS)
def test_in_range_top_p_passes_schema(good_top_p: float) -> None:
    """
    # Feature: smartcopy-ai, Property 1: Form field range validation
    # Validates: Requirements 4.5, 17.3

    For any top_p value in [0.0, 1.0], Pydantic schema validation must NOT
    reject the field.
    """
    client = make_client()
    payload = {**VALID_PAYLOAD_BASE, "top_p": good_top_p}
    response = client.post("/generate", json=payload)

    if response.status_code == 422:
        assert "top_p" not in response.text, (
            f"top_p={good_top_p!r} is in-range but was reported as invalid. "
            f"Body: {response.text}"
        )
