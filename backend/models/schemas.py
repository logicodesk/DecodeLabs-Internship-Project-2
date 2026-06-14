"""
Pydantic request/response schemas for SmartCopy AI.
Task 5.1 — full implementation.
"""
from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Dict, List, Literal, Optional

from pydantic import BaseModel, Field


# ---------------------------------------------------------------------------
# Enumerations
# ---------------------------------------------------------------------------

class PlatformEnum(str, Enum):
    LINKEDIN = "LinkedIn"
    INSTAGRAM = "Instagram"
    FACEBOOK = "Facebook"
    TWITTER_X = "Twitter/X"
    EMAIL = "Email"


class ContentLength(str, Enum):
    SHORT = "Short"    # ≤150 words
    MEDIUM = "Medium"  # 150–400 words
    LONG = "Long"      # 400–800 words
    CUSTOM = "Custom"


# ---------------------------------------------------------------------------
# Request Schemas
# ---------------------------------------------------------------------------

class CampaignInput(BaseModel):
    """Input payload for the POST /generate endpoint."""

    product_name: str
    product_description: str
    platforms: List[PlatformEnum]  # 1+ required
    target_audience: Optional[str] = None
    tone: Optional[str] = None
    content_length: ContentLength = ContentLength.MEDIUM
    marketing_framework: Optional[str] = None
    num_variations: int = Field(default=1, ge=1, le=10)
    primary_goal: Optional[str] = None
    brand_voice_notes: Optional[str] = None
    offer_details: Optional[str] = None
    benefits: Optional[str] = None
    pain_points: Optional[str] = None
    usp: Optional[str] = None
    competitor_style: Optional[str] = None
    words_to_avoid: Optional[List[str]] = None
    temperature: float = Field(default=0.7, ge=0.0, le=1.0)
    top_p: float = Field(default=1.0, ge=0.0, le=1.0)
    custom_instructions: Optional[str] = None


class BrandProfileCreate(BaseModel):
    """Input payload for POST /brand-profile."""

    brand_name: str = Field(max_length=100)
    brand_voice: str = Field(max_length=500)
    industry: Optional[str] = Field(default=None, max_length=100)
    target_audience: Optional[str] = Field(default=None, max_length=200)
    preferred_tone: Optional[str] = Field(default=None, max_length=100)


# ---------------------------------------------------------------------------
# Response Schemas — Marketing Package
# ---------------------------------------------------------------------------

class ABHeadline(BaseModel):
    """One A/B headline variant with its copywriting style label."""

    style: Literal["Curiosity", "Urgency", "Social Proof", "Authority", "Scarcity"]
    text: str


class PlatformContent(BaseModel):
    """Generated copy for a single platform."""

    platform: PlatformEnum
    copy: str
    hashtags: Optional[List[str]] = None   # Instagram / Facebook: 3–30
    subject_line: Optional[str] = None    # Email: ≤150 chars


class MarketingPackage(BaseModel):
    """Full structured output returned by POST /generate."""

    platform_content: List[PlatformContent]
    ab_headlines: List[ABHeadline]      # exactly 5 (one per style)
    cta_suggestions: List[str]          # exactly 10
    hashtag_suggestions: List[str]      # exactly 20


# ---------------------------------------------------------------------------
# Response Schemas — Marketing Score
# ---------------------------------------------------------------------------

class DimensionScore(BaseModel):
    """Score (0–100) and textual explanation for a single scoring dimension."""

    score: int = Field(ge=0, le=100)
    explanation: str


class MarketingScore(BaseModel):
    """Full scoring result returned by POST /score."""

    clarity: DimensionScore
    persuasiveness: DimensionScore
    emotional_appeal: DimensionScore
    engagement: DimensionScore
    overall: int  # computed: round(mean of the four dimensions)


# ---------------------------------------------------------------------------
# Response Schemas — Campaigns
# ---------------------------------------------------------------------------

class CampaignRecord(BaseModel):
    """A persisted campaign as returned from GET /campaigns and GET /campaigns/{id}."""

    id: str
    user_id: str
    product_name: str
    platform: str
    prompt: str
    generated_output: Optional[dict] = None
    marketing_score: Optional[dict] = None
    created_at: datetime


class PaginatedCampaigns(BaseModel):
    """Paginated list of campaign records."""

    items: List[CampaignRecord]
    total: int
    page: int
    page_size: int


# ---------------------------------------------------------------------------
# Response Schemas — Analytics
# ---------------------------------------------------------------------------

class WeeklyScore(BaseModel):
    """Average marketing score for a single calendar week."""

    week_start: str   # ISO 8601 date string, e.g. "2024-01-01"
    avg_score: float


class AnalyticsResponse(BaseModel):
    """Aggregate analytics data returned by GET /analytics."""

    total_campaigns: int
    campaigns_per_platform: Dict[str, int]
    average_marketing_score: float
    most_used_tone: Optional[str] = None
    most_used_framework: Optional[str] = None
    score_over_12_weeks: List[WeeklyScore]


# ---------------------------------------------------------------------------
# OpenAI Structured Output Schema for MarketingPackage
# ---------------------------------------------------------------------------

#: JSON schema dict passed as ``json_schema`` to
#: ``openai.chat.completions.create(response_format={"type": "json_schema", ...})``.
MARKETING_PACKAGE_SCHEMA: dict = {
    "name": "marketing_package",
    "strict": True,
    "schema": {
        "type": "object",
        "properties": {
            "platform_content": {
                "type": "array",
                "description": "Generated copy for each requested platform.",
                "items": {
                    "type": "object",
                    "properties": {
                        "platform": {
                            "type": "string",
                            "enum": [p.value for p in PlatformEnum],
                            "description": "Target social / marketing platform.",
                        },
                        "copy": {
                            "type": "string",
                            "description": "The main marketing copy for this platform.",
                        },
                        "hashtags": {
                            "type": ["array", "null"],
                            "items": {"type": "string"},
                            "description": "Hashtags (Instagram/Facebook: 3–30).",
                        },
                        "subject_line": {
                            "type": ["string", "null"],
                            "description": "Email subject line (≤150 chars).",
                        },
                    },
                    "required": ["platform", "copy", "hashtags", "subject_line"],
                    "additionalProperties": False,
                },
            },
            "ab_headlines": {
                "type": "array",
                "description": "Exactly 5 A/B headline variants, one per style.",
                "minItems": 5,
                "maxItems": 5,
                "items": {
                    "type": "object",
                    "properties": {
                        "style": {
                            "type": "string",
                            "enum": ["Curiosity", "Urgency", "Social Proof", "Authority", "Scarcity"],
                        },
                        "text": {"type": "string"},
                    },
                    "required": ["style", "text"],
                    "additionalProperties": False,
                },
            },
            "cta_suggestions": {
                "type": "array",
                "description": "Exactly 10 call-to-action suggestions.",
                "minItems": 10,
                "maxItems": 10,
                "items": {"type": "string"},
            },
            "hashtag_suggestions": {
                "type": "array",
                "description": "Exactly 20 general hashtag suggestions.",
                "minItems": 20,
                "maxItems": 20,
                "items": {"type": "string"},
            },
        },
        "required": ["platform_content", "ab_headlines", "cta_suggestions", "hashtag_suggestions"],
        "additionalProperties": False,
    },
}
