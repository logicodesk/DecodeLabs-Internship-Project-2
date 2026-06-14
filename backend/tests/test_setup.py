"""
Smoke tests to verify the pytest + hypothesis setup is working.
"""
import pytest
from hypothesis import given, settings
import hypothesis.strategies as st


def test_pytest_is_configured():
    """Verify pytest is running correctly."""
    assert True


def test_hypothesis_is_importable():
    """Verify hypothesis can be imported."""
    import hypothesis
    assert hypothesis is not None


@given(st.integers(min_value=0, max_value=100))
@settings(max_examples=50)
def test_hypothesis_property_works(n: int):
    """Verify a basic Hypothesis property test runs."""
    assert 0 <= n <= 100


def test_httpx_is_importable():
    """Verify httpx is available for integration tests."""
    import httpx
    assert httpx is not None
