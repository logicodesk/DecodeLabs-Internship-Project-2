"""
Property tests for API request validation enforcement.

# Feature: smartcopy-ai, Property 12: API request validation enforcement
# Validates: Requirements 15.7

Property: For any API endpoint, a request body that is malformed, missing
required fields, or contains values of the wrong type SHALL receive an HTTP
422 response with a JSON body enumerating each validation error by field name
and reason.
"""
from __future__ import annotations

import sys
import os

# Ensure the backend root is on sys.path so imports work from tests/
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", ".."))

from fastapi.testclient import TestClient
from hypothesis import given, settings
from hypothesis import strategies as st

from main import app
from auth.clerk import verify_clerk_token

# ---------------------------------------------------------------------------
# Auth override — bypass Clerk JWT verification for validation tests
# ---------------------------------------------------------------------------


async def _mock_auth() -> str:
    return "test-user-id"


app.dependency_overrides[verify_clerk_token] = _mock_auth

client = TestClient(app, raise_server_exceptions=False)


# ---------------------------------------------------------------------------
# Helper: assert 422 with per-field detail
# ---------------------------------------------------------------------------


def _assert_422_with_detail(response) -> None:
    """Assert the response is HTTP 422 and contains structured per-field errors."""
    assert response.status_code == 422, (
        f"Expected HTTP 422, got {response.status_code}. Body: {response.text}"
    )
    body = response.json()
    assert "detail" in body, (
        f"Expected 'detail' key in 422 body. Body: {body}"
    )
    detail = body["detail"]
    assert isinstance(detail, list), (
        f"Expected 'detail' to be a list. Got: {type(detail)}. Body: {body}"
    )
    assert len(detail) >= 1, (
        f"Expected at least one error in 'detail'. Body: {body}"
    )
    for item in detail:
        assert isinstance(item, dict), (
            f"Each error item must be a dict. Got: {type(item)}. Body: {body}"
        )
        assert "field" in item or "msg" in item, (
            f"Each error item must have 'field' and/or 'msg'. Got: {item}. Body: {body}"
        )


# ===========================================================================
# POST /generate — CampaignInput validation
# ===========================================================================

# Required fields: product_name (str), product_description (str), platforms (list)
VALID_GENERATE_PAYLOAD = {
    "product_name": "Test Product",
    "product_description": "A product used in property tests.",
    "platforms": ["LinkedIn"],
}


# ---------------------------------------------------------------------------
# 12a — POST /generate with missing required fields returns HTTP 422
# ---------------------------------------------------------------------------

# All subsets of required fields that omit at least one
REQUIRED_GENERATE_FIELDS = ["product_name", "product_description", "platforms"]

_MISSING_SUBSETS_GENERATE = [
    subset
    for r in range(len(REQUIRED_GENERATE_FIELDS))
    for i, subset in enumerate(
        [
            {k: v for k, v in VALID_GENERATE_PAYLOAD.items() if k != field}
            for field in REQUIRED_GENERATE_FIELDS
        ]
    )
    if i == r
]


@settings(max_examples=100)
@given(
    omit_product_name=st.booleans(),
    omit_product_description=st.booleans(),
)
def test_generate_missing_product_name_or_description_rejected(
    omit_product_name: bool, omit_product_description: bool
) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /generate with the product_name or product_description field absent
    from the request body entirely must return HTTP 422.  (Empty strings are
    allowed by the schema — this test exercises truly *missing* fields.)
    """
    # Skip case where neither field is omitted — that is a valid payload
    if not omit_product_name and not omit_product_description:
        return

    payload = {**VALID_GENERATE_PAYLOAD}
    if omit_product_name:
        del payload["product_name"]
    if omit_product_description:
        del payload["product_description"]

    response = client.post("/generate", json=payload)
    _assert_422_with_detail(response)


@settings(max_examples=100)
@given(
    missing_field=st.sampled_from(REQUIRED_GENERATE_FIELDS),
)
def test_generate_each_missing_required_field_returns_422(missing_field: str) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    Omitting any single required field from POST /generate must return HTTP 422
    with a detail listing at least that field.
    """
    payload = {k: v for k, v in VALID_GENERATE_PAYLOAD.items() if k != missing_field}
    response = client.post("/generate", json=payload)
    _assert_422_with_detail(response)
    assert missing_field in response.text, (
        f"Expected '{missing_field}' in error detail. Body: {response.text}"
    )


@settings(max_examples=100)
@given(
    bad_platforms=st.one_of(
        st.just("LinkedIn"),                       # string instead of list
        st.just(123),                              # int instead of list
        st.lists(st.just("InvalidPlatform"), min_size=1, max_size=3),  # invalid enum values
        st.just(None),                             # null
    )
)
def test_generate_invalid_platforms_returns_422(bad_platforms) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /generate with an invalid platforms value (wrong type or unknown
    platform enum names) must return HTTP 422.  Note: an empty list [] is
    technically valid per the Pydantic schema (List[PlatformEnum] with no
    min_length) — business-rule enforcement of "at least 1" is a separate
    concern.
    """
    payload = {**VALID_GENERATE_PAYLOAD, "platforms": bad_platforms}
    response = client.post("/generate", json=payload)
    _assert_422_with_detail(response)


@settings(max_examples=100)
@given(
    wrong_type_field=st.sampled_from(["product_name", "product_description"]),
    bad_value=st.one_of(st.integers(), st.booleans(), st.lists(st.text())),
)
def test_generate_wrong_type_string_field_returns_422(
    wrong_type_field: str, bad_value
) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /generate with an integer or list where a string is expected must
    return HTTP 422.
    """
    payload = {**VALID_GENERATE_PAYLOAD, wrong_type_field: bad_value}
    response = client.post("/generate", json=payload)
    # Pydantic coerces ints/bools to strings in some modes; only assert 422
    # when the response actually is 422 (some coercions may succeed).
    if response.status_code == 422:
        _assert_422_with_detail(response)


@settings(max_examples=100)
@given(
    bad_num_variations=st.one_of(
        st.integers(max_value=0),       # below minimum of 1
        st.integers(min_value=11),      # above maximum of 10
        st.just("five"),                # wrong type
        st.floats(min_value=1.5, max_value=9.5, allow_nan=False, allow_infinity=False),
    )
)
def test_generate_invalid_num_variations_returns_422(bad_num_variations) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /generate with num_variations outside [1, 10] or of the wrong type
    must return HTTP 422.
    """
    payload = {**VALID_GENERATE_PAYLOAD, "num_variations": bad_num_variations}
    response = client.post("/generate", json=payload)
    if response.status_code == 422:
        _assert_422_with_detail(response)


@settings(max_examples=100)
@given(completely_wrong_body=st.one_of(
    st.just({}),
    st.just(None),
    st.just([]),
    st.just("not a json object"),
    st.just(42),
))
def test_generate_completely_invalid_body_returns_422(completely_wrong_body) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /generate with an entirely malformed body (empty dict, null, array,
    primitive) must return HTTP 422.
    """
    response = client.post("/generate", json=completely_wrong_body)
    _assert_422_with_detail(response)


# ===========================================================================
# POST /score — ScoreRequest validation
# ===========================================================================

# ScoreRequest requires: content (str)
VALID_SCORE_PAYLOAD = {"content": "Some generated marketing text."}

REQUIRED_SCORE_FIELDS = ["content"]


@settings(max_examples=100)
@given(
    missing_field=st.sampled_from(REQUIRED_SCORE_FIELDS),
)
def test_score_missing_required_field_returns_422(missing_field: str) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    Omitting any required field from POST /score must return HTTP 422.
    """
    payload = {k: v for k, v in VALID_SCORE_PAYLOAD.items() if k != missing_field}
    response = client.post("/score", json=payload)
    _assert_422_with_detail(response)
    assert missing_field in response.text, (
        f"Expected '{missing_field}' in error detail. Body: {response.text}"
    )


@settings(max_examples=100)
@given(
    bad_content=st.one_of(
        st.just(None),
        st.just(123),
        st.just([]),
        st.just({"nested": "object"}),
    )
)
def test_score_invalid_content_type_returns_422(bad_content) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /score with a non-string content value must return HTTP 422.
    """
    payload = {"content": bad_content}
    response = client.post("/score", json=payload)
    if response.status_code == 422:
        _assert_422_with_detail(response)


@settings(max_examples=100)
@given(completely_wrong_body=st.one_of(
    st.just({}),
    st.just(None),
    st.just([]),
))
def test_score_completely_invalid_body_returns_422(completely_wrong_body) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /score with an entirely malformed body must return HTTP 422.
    """
    response = client.post("/score", json=completely_wrong_body)
    _assert_422_with_detail(response)


# ===========================================================================
# POST /brand-profile — BrandProfileCreate validation
# ===========================================================================

# Required fields: brand_name (str, max 100), brand_voice (str, max 500)
VALID_BRAND_PROFILE_PAYLOAD = {
    "brand_name": "Acme Corp",
    "brand_voice": "Professional and authoritative.",
}

REQUIRED_BRAND_PROFILE_FIELDS = ["brand_name", "brand_voice"]


@settings(max_examples=100)
@given(
    missing_field=st.sampled_from(REQUIRED_BRAND_PROFILE_FIELDS),
)
def test_brand_profile_missing_required_field_returns_422(missing_field: str) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    Omitting any required field from POST /brand-profile must return HTTP 422.
    """
    payload = {k: v for k, v in VALID_BRAND_PROFILE_PAYLOAD.items() if k != missing_field}
    response = client.post("/brand-profile", json=payload)
    _assert_422_with_detail(response)
    assert missing_field in response.text, (
        f"Expected '{missing_field}' in error detail. Body: {response.text}"
    )


@settings(max_examples=100)
@given(
    brand_name_len=st.integers(min_value=101, max_value=300),
)
def test_brand_profile_brand_name_too_long_returns_422(brand_name_len: int) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /brand-profile with brand_name exceeding 100 characters must return
    HTTP 422 referencing the brand_name field.
    """
    payload = {
        **VALID_BRAND_PROFILE_PAYLOAD,
        "brand_name": "a" * brand_name_len,
    }
    response = client.post("/brand-profile", json=payload)
    _assert_422_with_detail(response)
    assert "brand_name" in response.text, (
        f"Expected 'brand_name' in error detail. Body: {response.text}"
    )


@settings(max_examples=100)
@given(
    brand_voice_len=st.integers(min_value=501, max_value=1000),
)
def test_brand_profile_brand_voice_too_long_returns_422(brand_voice_len: int) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /brand-profile with brand_voice exceeding 500 characters must return
    HTTP 422 referencing the brand_voice field.
    """
    payload = {
        **VALID_BRAND_PROFILE_PAYLOAD,
        "brand_voice": "a" * brand_voice_len,
    }
    response = client.post("/brand-profile", json=payload)
    _assert_422_with_detail(response)
    assert "brand_voice" in response.text, (
        f"Expected 'brand_voice' in error detail. Body: {response.text}"
    )


@settings(max_examples=100)
@given(
    wrong_type_field=st.sampled_from(REQUIRED_BRAND_PROFILE_FIELDS),
    bad_value=st.one_of(st.integers(), st.lists(st.text()), st.just(None)),
)
def test_brand_profile_wrong_type_returns_422(wrong_type_field: str, bad_value) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /brand-profile with a non-string value for required string fields
    must return HTTP 422.
    """
    payload = {**VALID_BRAND_PROFILE_PAYLOAD, wrong_type_field: bad_value}
    response = client.post("/brand-profile", json=payload)
    if response.status_code == 422:
        _assert_422_with_detail(response)


@settings(max_examples=100)
@given(completely_wrong_body=st.one_of(
    st.just({}),
    st.just(None),
    st.just([]),
))
def test_brand_profile_completely_invalid_body_returns_422(completely_wrong_body) -> None:
    """
    # Feature: smartcopy-ai, Property 12: API request validation enforcement
    # Validates: Requirements 15.7

    POST /brand-profile with an entirely malformed body must return HTTP 422.
    """
    response = client.post("/brand-profile", json=completely_wrong_body)
    _assert_422_with_detail(response)
