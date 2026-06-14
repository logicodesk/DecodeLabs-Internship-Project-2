# Design Document — SmartCopy AI

## Overview

SmartCopy AI is a production-grade SaaS platform that generates high-converting marketing copy powered by OpenAI. The system follows a decoupled full-stack architecture: a Next.js 15 frontend deployed on Vercel communicates with a FastAPI backend deployed on Railway, backed by a PostgreSQL database managed through Prisma Client Python. Authentication is delegated entirely to Clerk, which issues JWTs the FastAPI backend verifies cryptographically on every protected request.

The key design goals are:

- **Separation of concerns** — AI orchestration, export, scoring, and data persistence live in discrete FastAPI service modules; the Next.js layer is responsible only for rendering and API proxying.
- **Reliability at the AI boundary** — the OpenAI call is the single highest-latency and highest-cost operation; the design wraps it with structured outputs, timeout enforcement (30 s), and a clear retry contract.
- **Correctness of generated content** — platform formatting constraints (character limits, hashtag counts) are enforced in the Prompt_Compiler and validated again on the parsed response before saving.
- **Observable failure** — every async operation surfaces loading skeletons, inline error states, and retry actions so the user is never left wondering.

### Key Research Findings

- **Clerk + FastAPI**: Clerk's [Python Backend SDK](https://clerk.com/changelog/2024-10-08-python-backend-sdk-beta) (`clerk-backend-api`) and the community `fastapi-clerk-auth` package both verify JWTs against Clerk's JWKS endpoint. We use `fastapi-clerk-auth` as a FastAPI dependency to validate the `Authorization: Bearer <token>` header on every protected route.
- **OpenAI Structured Outputs**: Using `response_format: { type: "json_schema" }` with `gpt-4o` guarantees a 100 % schema-conformant JSON response, eliminating ad-hoc parsing and retry loops for malformed AI output.
- **Prisma Client Python**: The async variant of `prisma-client-py` integrates cleanly with FastAPI's async request handlers via `await prisma.connect()` on startup, enabling fully non-blocking DB access.
- **ReportLab + python-docx**: ReportLab's `platypus` module generates A4 PDFs with margin control; `python-docx` applies Heading 1 / Normal styles natively. Both produce in-memory `BytesIO` buffers returned as `StreamingResponse` from FastAPI.

---

## Architecture

The system is composed of four deployment units:

```
┌──────────────────────────────────────────────────────┐
│                   Vercel (CDN/Edge)                   │
│  ┌────────────────────────────────────────────────┐  │
│  │           Next.js 15  (App Router)              │  │
│  │  ┌──────────┐  ┌─────────────┐  ┌──────────┐  │  │
│  │  │  Pages   │  │  Components │  │  Hooks   │  │  │
│  │  │ /app/…   │  │ shadcn/ui   │  │  SWR /   │  │  │
│  │  │          │  │ Framer Mot. │  │  fetch   │  │  │
│  │  └──────────┘  └─────────────┘  └──────────┘  │  │
│  │          ▲ Clerk session token                  │  │
│  └──────────┼───────────────────────────────────  │  │
└─────────────┼────────────────────────────────────  ┘
              │  HTTPS / JSON  (Authorization: Bearer)
┌─────────────▼────────────────────────────────────────┐
│                 Railway  (FastAPI)                     │
│  ┌───────────┐ ┌──────────────┐ ┌──────────────────┐ │
│  │  Routers  │ │  AI Engine   │ │    Exporter       │ │
│  │ /generate │ │PromptCompiler│ │  PDF (ReportLab)  │ │
│  │ /score    │ │  Scorer      │ │  DOCX (python-    │ │
│  │ /campaigns│ │  OpenAI SDK  │ │        docx)      │ │
│  │ /brand-…  │ └──────────────┘ └──────────────────┘ │
│  │ /export-… │                                        │
│  │ /analytics│       ▼ Clerk JWKS verification        │
│  └───────────┘                                        │
│         ▲  async Prisma Client Python                 │
└─────────┼─────────────────────────────────────────────┘
          │  TLS / DATABASE_URL
┌─────────▼──────────┐    ┌────────────────────────────┐
│  Railway PostgreSQL │    │        Clerk               │
│  (managed DB)       │    │  (Auth & JWT issuer)       │
└────────────────────┘    └────────────────────────────┘
```

### Communication Patterns

- **Frontend → Backend**: All API calls are proxied through Next.js Route Handlers (`/api/*`) to avoid exposing the Railway URL to the browser and to attach the Clerk session token server-side. The route handler calls `auth()` from `@clerk/nextjs`, retrieves the JWT, and forwards it in the `Authorization` header.
- **Backend auth**: Every FastAPI route declares a `Depends(verify_clerk_token)` dependency. `verify_clerk_token` uses `fastapi-clerk-auth` to decode and verify the JWT against Clerk's JWKS endpoint. The decoded `user_id` (Clerk's `sub` claim) is passed into each handler.
- **OpenAI call**: A single `POST /generate` handler calls `openai.chat.completions.create()` with `response_format={"type": "json_schema", "json_schema": MARKETING_PACKAGE_SCHEMA}` and a 30 s `timeout`. Structured outputs ensure the response always matches `MarketingPackage`.

---

## Components and Interfaces

### Frontend Components

#### Pages (Next.js App Router)

| Route | File | Description |
|-------|------|-------------|
| `/` | `app/page.tsx` | Landing page (public) |
| `/sign-in` | `app/sign-in/[[...sign-in]]/page.tsx` | Clerk-hosted sign-in |
| `/sign-up` | `app/sign-up/[[...sign-up]]/page.tsx` | Clerk-hosted sign-up |
| `/dashboard` | `app/dashboard/page.tsx` | Dashboard overview |
| `/dashboard/new-campaign` | `app/dashboard/new-campaign/page.tsx` | Campaign creation form |
| `/dashboard/campaigns` | `app/dashboard/campaigns/page.tsx` | Campaign history |
| `/dashboard/campaigns/[id]` | `app/dashboard/campaigns/[id]/page.tsx` | Campaign result detail |
| `/dashboard/brand-profiles` | `app/dashboard/brand-profiles/page.tsx` | Brand profiles CRUD |
| `/dashboard/analytics` | `app/dashboard/analytics/page.tsx` | Analytics dashboard |
| `/dashboard/settings` | `app/dashboard/settings/page.tsx` | User settings / profile |

#### Key UI Components

```
components/
  layout/
    Sidebar.tsx          – persistent nav with collapse/hamburger on mobile
    DashboardShell.tsx   – layout wrapper (sidebar + main content area)
  landing/
    Hero.tsx
    Features.tsx
    Testimonials.tsx
    Pricing.tsx
    FAQ.tsx
    Footer.tsx
  campaign/
    CampaignForm.tsx     – multi-field form with React Hook Form + Zod
    PlatformTabs.tsx     – tabbed display of per-platform generated copy
    MarketingPackage.tsx – A/B headlines, CTAs, hashtags with copy buttons
    ScoreCard.tsx        – overall score + dimension progress bars
    ExportButtons.tsx    – PDF / DOCX download triggers
  analytics/
    BarChart.tsx         – Recharts bar chart (campaigns by platform)
    LineChart.tsx        – Recharts line chart (avg score over 12 weeks)
    PieChart.tsx         – Recharts pie chart (distribution by platform)
  shared/
    SkeletonCard.tsx
    ErrorBoundary.tsx
    ConfirmDialog.tsx
    CopyButton.tsx
    Toast.tsx
```

#### State Management & Data Fetching

- **React Hook Form + Zod** for campaign form validation (client-side enforcement of required fields, Temperature/Top-P range [0,1]).
- **SWR** for all data-fetching hooks (`useCampaigns`, `useAnalytics`, `useBrandProfiles`, `useDashboardMetrics`) — provides automatic revalidation, loading/error states, and retry logic.
- **`useToast`** (shadcn/ui) for success and error toasts.
- **Framer Motion** for page transitions and micro-animations (sidebar slide, skeleton shimmer).

#### Next.js Middleware (Clerk)

```typescript
// middleware.ts
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

const isProtectedRoute = createRouteMatcher(['/dashboard(.*)'])

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect()
  }
})
```

#### Next.js API Route Handlers (proxy layer)

All frontend → backend calls go through `/api/*` Route Handlers that:
1. Call `await auth()` from `@clerk/nextjs/server` to retrieve the Clerk JWT.
2. Forward the request to `BACKEND_URL` with `Authorization: Bearer <token>`.
3. Stream binary responses (PDF, DOCX) directly to the browser.

### Backend Components (FastAPI)

#### Application Structure

```
backend/
  main.py                – FastAPI app instantiation, CORS, lifespan (Prisma connect/disconnect)
  auth/
    clerk.py             – verify_clerk_token dependency (fastapi-clerk-auth)
  routers/
    generate.py          – POST /generate
    score.py             – POST /score
    campaigns.py         – GET /campaigns, POST /save-campaign, DELETE /campaigns/{id}
    brand_profiles.py    – GET /brand-profiles, POST /brand-profile, DELETE /brand-profiles/{id}
    analytics.py         – GET /analytics
    export_pdf.py        – POST /export-pdf
    export_docx.py       – POST /export-docx
  services/
    ai_engine.py         – PromptCompiler, OpenAI call, response parser
    scorer.py            – Scorer (second OpenAI call for score dimensions)
    exporter_pdf.py      – ReportLab PDF builder
    exporter_docx.py     – python-docx DOCX builder
  models/
    schemas.py           – Pydantic request/response schemas
  db/
    client.py            – Prisma client singleton (async)
```

#### FastAPI Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `POST` | `/generate` | ✅ | Compile prompt, call OpenAI, parse MarketingPackage |
| `POST` | `/score` | ✅ | Score generated content, return MarketingScore |
| `POST` | `/save-campaign` | ✅ | Persist Campaign to DB |
| `GET` | `/campaigns` | ✅ | Paginated campaign list (filter, search) |
| `DELETE` | `/campaigns/{id}` | ✅ | Delete campaign (user-scoped) |
| `GET` | `/analytics` | ✅ | Aggregate analytics for user |
| `POST` | `/brand-profile` | ✅ | Create brand profile (max 20) |
| `GET` | `/brand-profiles` | ✅ | List brand profiles for user |
| `DELETE` | `/brand-profiles/{id}` | ✅ | Delete brand profile |
| `POST` | `/export-pdf` | ✅ | Generate and stream PDF |
| `POST` | `/export-docx` | ✅ | Generate and stream DOCX |

#### AI Engine (`ai_engine.py`)

```
PromptCompiler.compile(input: CampaignInput) -> str
  - Iterates all fields; omits null/empty optional fields
  - Injects platform-specific constraints per selected platform
  - Appends words-to-avoid exclusion instruction if list is non-empty
  - Requests labelled per-platform sections when multiple platforms selected

AIEngine.generate(input: CampaignInput) -> MarketingPackage
  - Calls openai.chat.completions.create() with:
      model="gpt-4o"
      response_format={"type": "json_schema", "json_schema": MARKETING_PACKAGE_SCHEMA}
      temperature=input.temperature
      top_p=input.top_p
      timeout=30
  - Validates returned JSON against MarketingPackage Pydantic model
  - Raises HTTP 504 if OpenAI does not respond within 30 s
```

#### Scorer (`scorer.py`)

```
Scorer.score(content: str) -> MarketingScore
  - Second OpenAI call with structured output schema: {clarity, persuasiveness, emotional_appeal, engagement} each [0,100]
  - Computes overall = round(mean([clarity, persuasiveness, emotional_appeal, engagement]))
  - Clamps each dimension to [0, 100] before returning
  - Raises HTTP 504 if no response within 30 s
```

---

## Data Models

### Pydantic Schemas (FastAPI)

```python
class PlatformEnum(str, Enum):
    LINKEDIN = "LinkedIn"
    INSTAGRAM = "Instagram"
    FACEBOOK = "Facebook"
    TWITTER_X = "Twitter/X"
    EMAIL = "Email"

class ContentLength(str, Enum):
    SHORT = "Short"      # ≤150 words
    MEDIUM = "Medium"    # 150–400 words
    LONG = "Long"        # 400–800 words
    CUSTOM = "Custom"

class CampaignInput(BaseModel):
    product_name: str
    product_description: str
    platforms: List[PlatformEnum]          # 1+ required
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

class ABHeadline(BaseModel):
    style: Literal["Curiosity", "Urgency", "Social Proof", "Authority", "Scarcity"]
    text: str

class PlatformContent(BaseModel):
    platform: PlatformEnum
    copy: str
    hashtags: Optional[List[str]] = None  # Instagram/Facebook: 3–30
    subject_line: Optional[str] = None    # Email: ≤150 chars

class MarketingPackage(BaseModel):
    platform_content: List[PlatformContent]
    ab_headlines: List[ABHeadline]         # exactly 5
    cta_suggestions: List[str]             # exactly 10
    hashtag_suggestions: List[str]         # exactly 20

class DimensionScore(BaseModel):
    score: int = Field(ge=0, le=100)
    explanation: str

class MarketingScore(BaseModel):
    clarity: DimensionScore
    persuasiveness: DimensionScore
    emotional_appeal: DimensionScore
    engagement: DimensionScore
    overall: int  # computed: round(mean of four dimensions)

class BrandProfileCreate(BaseModel):
    brand_name: str = Field(max_length=100)
    brand_voice: str = Field(max_length=500)
    industry: Optional[str] = Field(default=None, max_length=100)
    target_audience: Optional[str] = Field(default=None, max_length=200)
    preferred_tone: Optional[str] = Field(default=None, max_length=100)

class CampaignRecord(BaseModel):
    id: str
    user_id: str
    product_name: str
    platform: str
    prompt: str
    generated_output: Optional[dict]
    marketing_score: Optional[dict]
    created_at: datetime

class AnalyticsResponse(BaseModel):
    total_campaigns: int
    campaigns_per_platform: Dict[str, int]
    average_marketing_score: float
    most_used_tone: Optional[str]
    most_used_framework: Optional[str]
    score_over_12_weeks: List[WeeklyScore]  # [{week_start, avg_score}]

class PaginatedCampaigns(BaseModel):
    items: List[CampaignRecord]
    total: int
    page: int
    page_size: int
```

### Prisma Schema (PostgreSQL)

```prisma
generator client {
  provider             = "prisma-client-py"
  interface            = "asyncio"
  recursive_type_depth = 5
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

model Users {
  id           String         @id @default(cuid())
  clerkId      String         @unique
  name         String
  email        String         @unique
  createdAt    DateTime       @default(now())
  campaigns    Campaigns[]
  brandProfiles BrandProfiles[]
}

model Campaigns {
  id               String    @id @default(cuid())
  userId           String
  productName      String
  platform         String
  prompt           String
  generatedOutput  Json?
  marketingScore   Json?
  createdAt        DateTime  @default(now())
  user             Users     @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([createdAt])
}

model BrandProfiles {
  id              String   @id @default(cuid())
  userId          String
  brandName       String
  brandVoice      String
  industry        String?
  targetAudience  String?
  preferredTone   String?
  user            Users    @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
}
```

### Key Design Decisions

- **`generatedOutput` and `marketingScore` as `Json?`**: Avoids a rigid sub-table structure for evolving AI output shapes while still allowing Postgres JSON operators for analytics queries.
- **Cascade delete on Users**: A single `DELETE FROM users WHERE id = ?` removes all child Campaigns and BrandProfiles atomically, satisfying Requirement 16.5.
- **`platform` stored as `String` on Campaign**: Campaigns can target multiple platforms; the full `MarketingPackage` JSON (in `generatedOutput`) contains per-platform content. The `platform` string stores a comma-joined list for filter query compatibility.
- **Brand voice captured at Campaign creation**: The `prompt` field stores the fully compiled prompt including brand voice at submission time, so later brand profile deletions do not affect historical output (Requirement 8.8).

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Form field range validation

*For any* Temperature or Top-P value submitted through the campaign form that is outside the range [0.0, 1.0], the validation layer SHALL reject the submission and return an error identifying the out-of-range field; the rejection must hold for all floating-point values in the domains (−∞, 0.0) ∪ (1.0, +∞).

**Validates: Requirements 4.4, 4.5, 17.3**

---

### Property 2: Protected route authentication enforcement

*For any* request to a Dashboard route or any protected API endpoint made without a valid Clerk JWT in the Authorization header, the system SHALL deny access — the Next.js middleware SHALL redirect unauthenticated browser requests to the sign-in page and the FastAPI layer SHALL return HTTP 401.

**Validates: Requirements 1.5, 15.6**

---

### Property 3: Sign-up input validation correctness

*For any* combination of sign-up form inputs, if the input is valid (non-empty name, well-formed email containing "@" and a non-empty domain, password ≥ 8 characters), it SHALL be accepted; if any field is invalid, it SHALL be rejected with a descriptive per-field error message and no User record SHALL be created.

**Validates: Requirements 1.2, 1.3**

---

### Property 4: Platform content format constraints

*For any* piece of generated content for a given platform, the Prompt_Compiler and AI_Engine SHALL enforce that:
- Twitter/X content is ≤ 280 characters per variant
- LinkedIn content is ≤ 3000 characters
- Email content has a subject line ≤ 150 characters
- Instagram and Facebook content includes a hashtag section with 3–30 hashtags

**Validates: Requirements 5.3**

---

### Property 5: Marketing package structural completeness

*For any* campaign generation request, the returned MarketingPackage SHALL contain exactly 5 A/B headline variants (one for each of: Curiosity, Urgency, Social Proof, Authority, Scarcity), exactly 10 CTA suggestions, and exactly 20 hashtag suggestions.

**Validates: Requirements 6.1, 6.2**

---

### Property 6: Marketing score arithmetic correctness

*For any* set of four dimension scores (clarity, persuasiveness, emotional_appeal, engagement), the computed overall Marketing Score SHALL equal the arithmetic mean of those four values, rounded to the nearest integer.

**Validates: Requirements 7.2**

---

### Property 7: Marketing score clamping

*For any* raw dimension score value returned by the Scorer, the value stored and displayed SHALL be clamped to the interval [0, 100] — values below 0 become 0 and values above 100 become 100.

**Validates: Requirements 7.7**

---

### Property 8: Campaign search and filter correctness

*For any* search term or platform filter applied to the Campaign History, every campaign in the returned list SHALL satisfy the filter criterion — search results SHALL contain the term (case-insensitively) in either Product Name or Generated Output; platform-filtered results SHALL match the selected platform. No campaign violating the filter criterion SHALL appear in results.

**Validates: Requirements 9.3, 9.4**

---

### Property 9: Campaign list ordering invariant

*For any* set of campaigns belonging to a user, the paginated Campaign History list SHALL be ordered by `createdAt` descending — for any two adjacent campaigns in the list, the earlier entry SHALL have a `createdAt` ≥ the later entry's `createdAt`.

**Validates: Requirements 9.2**

---

### Property 10: Analytics aggregation correctness

*For any* set of campaigns for a user, the analytics endpoint SHALL compute: average marketing score as the arithmetic mean of all campaign scores; most used tone and most used framework as the most frequent value, with ties broken by returning the alphabetically first value.

**Validates: Requirements 10.1**

---

### Property 11: Export filename pattern invariant

*For any* campaign export request (PDF or DOCX), the downloaded filename SHALL match the pattern `smartcopy-{product-name}-{YYYY-MM-DD}.{ext}` where `product-name` is the slug of the campaign's product name, the date is the export date in ISO format, and `ext` is `pdf` or `docx`.

**Validates: Requirements 11.2, 12.2**

---

### Property 12: API request validation enforcement

*For any* API endpoint, a request body that is malformed, missing required fields, or contains values of the wrong type SHALL receive an HTTP 422 response with a JSON body enumerating each validation error by field name and reason.

**Validates: Requirements 15.7**

---

### Property 13: Prompt compilation field inclusion/exclusion

*For any* CampaignInput where some optional fields are null or empty, the compiled prompt SHALL contain all non-null, non-empty field values and SHALL omit all null/empty optional fields without raising an error; furthermore, if a `words_to_avoid` list is provided, the compiled prompt SHALL contain an explicit exclusion instruction listing all words in that list.

**Validates: Requirements 17.1, 17.2**

---

### Property 14: Brand profile field validation

*For any* Brand Profile submission, the system SHALL reject the request if any required field (brand_name, brand_voice) is empty or if any field value exceeds its character limit (brand_name > 100, brand_voice > 500, industry > 100, target_audience > 200, preferred_tone > 100); rejection SHALL produce a per-field validation error.

**Validates: Requirements 8.1, 8.3**

---

## Error Handling

### Error Classification

| Category | HTTP Status | Frontend Behavior |
|----------|-------------|-------------------|
| Validation error | 422 | Inline field error adjacent to offending field |
| Unauthenticated | 401 | Redirect to sign-in |
| Not found | 404 | "Not found" inline message |
| Timeout (AI call) | 504 | "Generation timed out" error + retry button |
| Server error | 500 | Error card + retry button (except 400/401) |
| Client error (bad input) | 400 | Inline error, no retry |

### Frontend Error Handling Strategy

- **React Error Boundary** (`ErrorBoundary.tsx`) wraps every page-level component. On unhandled JS error it shows a friendly message and a "Reload" button; stack traces are never exposed to the user.
- **SWR `onError`** callbacks display inline error states (not toasts) within the affected card or section, with a retry button that calls `mutate()`.
- **Form submission errors**: Caught in the `onSubmit` handler; field values are preserved (Requirement 4.6). The specific cause is shown where available.
- **4xx/5xx from API**: The proxy Route Handler normalises all errors to `{ error: string, code: number }`. The frontend reads `code` to decide whether to offer a retry (skip retry for 400, 401).
- **Clipboard failure** (Requirement 6.5): `navigator.clipboard.writeText()` is wrapped in try/catch; failure shows an error toast and does not mutate previously copied content.

### Backend Error Handling Strategy

- **FastAPI exception handlers**: A global `@app.exception_handler(RequestValidationError)` formats 422 errors as `{ detail: [{ field, msg }] }`.
- **OpenAI timeouts**: `asyncio.wait_for(openai_call(), timeout=30)` raises `asyncio.TimeoutError`, caught and re-raised as `HTTPException(504)`.
- **Scorer timeout** (Requirement 7.8): Same pattern — 30 s timeout on the scorer OpenAI call.
- **Score out-of-range** (Requirement 7.7): Post-parse `clamp(score, 0, 100)` applied to all four dimensions; a `logger.error()` call records the anomaly.
- **Brand profile limit** (Requirement 8.4): Before insert, query `COUNT(*) WHERE userId = ?`; if ≥ 20, raise `HTTPException(400, "Maximum 20 brand profiles reached")`.
- **Campaign deletion failure** (Requirement 9.7): Prisma exceptions bubble up as 500; frontend retains the campaign row and shows error toast.
- **Export not found** (Requirement 15.8): If `campaign_id` does not resolve to a campaign owned by the requesting user, raise `HTTPException(404)`.

---

## Testing Strategy

### Dual Testing Approach

Both unit/example tests and property-based tests are used. Unit tests cover concrete scenarios, integration points, and error conditions. Property tests verify universal correctness across all valid inputs.

### Property-Based Testing

The feature involves core logic (prompt compilation, score calculation, campaign filtering, format constraint enforcement, export filename generation) that is highly amenable to property-based testing. The Python backend uses **Hypothesis** and the TypeScript frontend uses **fast-check**.

**Configuration**: Every property test runs a minimum of 100 iterations (`@settings(max_examples=100)` in Hypothesis; `fc.property()` with default 100 runs in fast-check).

**Tagging format**: Each property test is tagged with a comment:
`# Feature: smartcopy-ai, Property N: <property text>`

#### Backend Property Tests (Hypothesis)

```
tests/property/
  test_form_validation.py        – Property 1
  test_platform_constraints.py   – Property 4
  test_marketing_package.py      – Property 5
  test_score_calculation.py      – Properties 6, 7
  test_campaign_filtering.py     – Properties 8, 9
  test_analytics_aggregation.py  – Property 10
  test_export_filenames.py       – Property 11
  test_api_validation.py         – Property 12
  test_prompt_compilation.py     – Property 13
  test_brand_profile_validation.py – Property 14
```

#### Frontend Property Tests (fast-check)

```
__tests__/property/
  campaignForm.property.test.ts  – Property 1 (client-side Zod validation)
  authRedirect.property.test.ts  – Property 2 (middleware route protection)
  signupValidation.property.test.ts – Property 3
```

### Unit / Example Tests

```
tests/unit/
  test_auth.py          – Clerk JWT verification (valid token accepted, invalid rejected)
  test_ai_engine.py     – PromptCompiler with mocked OpenAI responses
  test_scorer.py        – Scorer with mocked OpenAI responses
  test_campaigns.py     – CRUD operations with in-memory Prisma mock
  test_brand_profiles.py – CRUD + 20-profile limit
  test_export_pdf.py    – PDF structure, margins, A4 page size
  test_export_docx.py   – DOCX heading styles, section structure
  test_analytics.py     – Aggregation edge cases (zero campaigns, ties)

__tests__/unit/
  CampaignForm.test.tsx – Required field validation, brand profile pre-fill
  ScoreCard.test.tsx    – Dimension score rendering, progress bar proportions
  MarketingPackage.test.tsx – Copy button success/failure
  ExportButtons.test.tsx – Loading state during export, error display
  ErrorBoundary.test.tsx – Error capture and recovery UI
```

### Integration Tests

```
tests/integration/
  test_generate_endpoint.py   – Full POST /generate with mocked OpenAI
  test_export_endpoints.py    – PDF and DOCX binary download responses
  test_campaigns_endpoint.py  – Pagination, search, platform filter
  test_analytics_endpoint.py  – Aggregate metrics with seeded DB
```

### Testing Libraries

| Layer | Library | Rationale |
|-------|---------|-----------|
| Python unit/property | `pytest` + `hypothesis` | Mature, well-integrated with FastAPI TestClient |
| Python integration | `pytest` + `httpx.AsyncClient` | Async-compatible FastAPI testing |
| TypeScript unit | `vitest` + `@testing-library/react` | Native ESM, fast, compatible with Next.js 15 |
| TypeScript property | `fast-check` | Mainstream JS PBT library with TypeScript-first API |
| E2E (optional) | `playwright` | Cross-browser, Clerk session mocking support |
