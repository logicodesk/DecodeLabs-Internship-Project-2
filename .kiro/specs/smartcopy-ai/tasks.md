# Implementation Plan: SmartCopy AI

## Overview

This plan implements SmartCopy AI as a full-stack SaaS platform: a Next.js 15 (TypeScript) frontend on Vercel communicating with a FastAPI (Python) backend on Railway, backed by PostgreSQL via Prisma Client Python, with Clerk for authentication and OpenAI for content generation. Tasks are ordered so each step integrates cleanly with previous work — infrastructure first, then domain logic, then UI, then wiring, then export and analytics.

## Tasks

- [x] 1. Set up project structure, tooling, and environment
  - Initialise the Next.js 15 app with TypeScript, Tailwind CSS, and shadcn/ui
  - Initialise the FastAPI backend with the folder layout defined in the design (`main.py`, `auth/`, `routers/`, `services/`, `models/`, `db/`)
  - Add Prisma schema (`schema.prisma`) with `Users`, `Campaigns`, and `BrandProfiles` models, indexes, and cascade-delete rules
  - Set up `.env` files for `DATABASE_URL`, `CLERK_SECRET_KEY`, `CLERK_PUBLISHABLE_KEY`, `OPENAI_API_KEY`, and `BACKEND_URL`
  - Install Python dependencies: `fastapi`, `uvicorn`, `prisma`, `openai`, `fastapi-clerk-auth`, `reportlab`, `python-docx`, `hypothesis`, `pytest`, `httpx`
  - Install Node dependencies: `@clerk/nextjs`, `swr`, `react-hook-form`, `zod`, `framer-motion`, `recharts`, `fast-check`, `vitest`, `@testing-library/react`
  - Configure `vitest.config.ts` for the frontend test runner
  - Configure `pytest.ini` and `pyproject.toml` for the backend test runner
  - _Requirements: 15.1, 16.1, 16.2, 16.3, 16.4, 16.5_

- [ ] 2. Implement Clerk authentication and route protection
  - [x] 2.1 Add Clerk provider and middleware to Next.js
    - Wrap `app/layout.tsx` with `<ClerkProvider>`
    - Create `middleware.ts` using `clerkMiddleware` and `createRouteMatcher` to protect all `/dashboard(.*)` routes
    - Add Clerk sign-in page at `app/sign-in/[[...sign-in]]/page.tsx` and sign-up page at `app/sign-up/[[...sign-up]]/page.tsx`
    - _Requirements: 1.1, 1.5, 1.6_

  - [-] 2.2 Write property test for protected route authentication enforcement
    - **Property 2: Protected route authentication enforcement**
    - **Validates: Requirements 1.5, 15.6**
    - File: `__tests__/property/authRedirect.property.test.ts`
    - Use `fast-check` to generate arbitrary unauthenticated request scenarios and assert that dashboard routes redirect to sign-in

  - [-] 2.3 Implement `verify_clerk_token` FastAPI dependency
    - Create `backend/auth/clerk.py` using `fastapi-clerk-auth` to verify the `Authorization: Bearer` JWT against Clerk's JWKS endpoint
    - Extract and return the `user_id` (`sub` claim) for use in route handlers
    - Return HTTP 401 for missing or invalid tokens
    - _Requirements: 1.5, 15.6_

  - [~] 2.4 Write unit tests for Clerk JWT verification
    - File: `backend/tests/unit/test_auth.py`
    - Test: valid token accepted, expired token rejected, missing token returns 401, tampered token rejected
    - _Requirements: 1.5, 15.6_

- [~] 3. Checkpoint — Auth foundation complete
  - Ensure middleware redirects unauthenticated requests and backend returns 401 without a valid token. Ask the user if questions arise.

- [ ] 4. Implement database client and Prisma models
  - [x] 4.1 Set up Prisma async client singleton
    - Create `backend/db/client.py` exposing a shared async `prisma` instance
    - Wire `prisma.connect()` and `prisma.disconnect()` into the FastAPI `lifespan` context manager in `main.py`
    - Run `prisma generate` and `prisma db push` to apply the schema
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5_

  - [-] 4.2 Write unit tests for database CRUD operations
    - File: `backend/tests/unit/test_campaigns.py` and `test_brand_profiles.py`
    - Test create, read, list, delete operations using an in-memory Prisma mock or a test database
    - Test cascade-delete: deleting a user removes campaigns and brand profiles
    - _Requirements: 16.5_

- [ ] 5. Implement Pydantic schemas and API validation
  - [x] 5.1 Define all Pydantic request/response schemas
    - Create `backend/models/schemas.py` with `CampaignInput`, `MarketingPackage`, `PlatformContent`, `ABHeadline`, `MarketingScore`, `DimensionScore`, `BrandProfileCreate`, `CampaignRecord`, `AnalyticsResponse`, `PaginatedCampaigns`, and related enums
    - Add global `RequestValidationError` exception handler to `main.py` returning `{ detail: [{ field, msg }] }`
    - _Requirements: 15.7, 4.4, 4.5_

  - [-] 5.2 Write property test for API request validation enforcement
    - **Property 12: API request validation enforcement**
    - **Validates: Requirements 15.7**
    - File: `backend/tests/property/test_api_validation.py`
    - Use `hypothesis` to generate malformed/missing-field request bodies for each endpoint and assert HTTP 422 with per-field error detail

  - [ ] 5.3 Write property test for form field range validation
    - **Property 1: Form field range validation**
    - **Validates: Requirements 4.4, 4.5, 17.3**
    - File: `backend/tests/property/test_form_validation.py` and `__tests__/property/campaignForm.property.test.ts`
    - Backend: use `hypothesis` to generate Temperature/Top-P values outside [0.0, 1.0] and assert rejection with validation error
    - Frontend: use `fast-check` to generate out-of-range floats and assert the Zod schema returns an error

- [ ] 6. Implement Prompt Compiler
  - [~] 6.1 Create `PromptCompiler` class in `backend/services/ai_engine.py`
    - Accept a `CampaignInput` and compile a complete prompt string
    - Inject all non-null, non-empty optional fields; silently omit null/empty ones
    - Apply per-platform formatting constraints (Twitter/X ≤280 chars, LinkedIn ≤3000 chars, Email subject ≤150 chars, Instagram/Facebook 3–30 hashtags)
    - When multiple platforms are selected, structure the prompt to request labelled per-platform sections
    - When `words_to_avoid` is non-empty, append an explicit exclusion instruction listing all words
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 5.3_

  - [~] 6.2 Write property test for prompt compilation field inclusion/exclusion
    - **Property 13: Prompt compilation field inclusion/exclusion**
    - **Validates: Requirements 17.1, 17.2**
    - File: `backend/tests/property/test_prompt_compilation.py`
    - Use `hypothesis` strategies to generate `CampaignInput` with arbitrary combinations of null/non-null optional fields and assert compiled prompt includes all non-null fields and excludes all null ones; assert `words_to_avoid` triggers exclusion instruction

  - [~] 6.3 Write unit tests for PromptCompiler
    - File: `backend/tests/unit/test_ai_engine.py`
    - Test prompt structure with all fields provided, with only required fields, with multiple platforms, and with `words_to_avoid`
    - _Requirements: 17.1, 17.2, 17.4, 17.5_

- [ ] 7. Implement AI Engine and `POST /generate` endpoint
  - [~] 7.1 Implement `AIEngine.generate()` in `backend/services/ai_engine.py`
    - Call `openai.chat.completions.create()` with `model="gpt-4o"`, structured output schema `MARKETING_PACKAGE_SCHEMA`, user-supplied `temperature` and `top_p`, and `timeout=30`
    - Parse and validate the JSON response against the `MarketingPackage` Pydantic model
    - Raise `HTTPException(504)` on `asyncio.TimeoutError`
    - _Requirements: 15.2, 5.1, 5.2, 17.3_

  - [~] 7.2 Create `POST /generate` router in `backend/routers/generate.py`
    - Apply `Depends(verify_clerk_token)`, call `PromptCompiler.compile()` then `AIEngine.generate()`
    - Return the `MarketingPackage` JSON response
    - _Requirements: 15.1, 15.2_

  - [~] 7.3 Write property test for platform content format constraints
    - **Property 4: Platform content format constraints**
    - **Validates: Requirements 5.3**
    - File: `backend/tests/property/test_platform_constraints.py`
    - Use `hypothesis` to generate valid `CampaignInput` for each platform and assert compiled prompt contains the correct per-platform constraint instructions

  - [~] 7.4 Write property test for marketing package structural completeness
    - **Property 5: Marketing package structural completeness**
    - **Validates: Requirements 6.1, 6.2**
    - File: `backend/tests/property/test_marketing_package.py`
    - Use `hypothesis` to generate `MarketingPackage` instances and assert exactly 5 A/B headlines (one per style), exactly 10 CTAs, exactly 20 hashtags

  - [~] 7.5 Write integration test for `POST /generate`
    - File: `backend/tests/integration/test_generate_endpoint.py`
    - Test full request/response cycle with mocked OpenAI; verify Marketing_Package structure, 504 on timeout, 422 on invalid input
    - _Requirements: 15.2, 5.3_

- [ ] 8. Implement Scorer and `POST /score` endpoint
  - [~] 8.1 Implement `Scorer.score()` in `backend/services/scorer.py`
    - Make a second OpenAI call with structured output schema for `{clarity, persuasiveness, emotional_appeal, engagement}` each in [0, 100] with explanations
    - Compute `overall = round(mean([clarity, persuasiveness, emotional_appeal, engagement]))`
    - Clamp each dimension to [0, 100] post-parse; log anomalies via `logger.error()`
    - Raise `HTTPException(504)` on 30 s timeout
    - _Requirements: 7.1, 7.2, 7.7, 7.8_

  - [~] 8.2 Create `POST /score` router in `backend/routers/score.py`
    - Apply `Depends(verify_clerk_token)`, call `Scorer.score()`, return `MarketingScore`
    - _Requirements: 15.1, 15.3_

  - [~] 8.3 Write property test for marketing score arithmetic correctness
    - **Property 6: Marketing score arithmetic correctness**
    - **Validates: Requirements 7.2**
    - File: `backend/tests/property/test_score_calculation.py`
    - Use `hypothesis` to generate four integer dimension scores and assert `overall == round(mean(scores))`

  - [~] 8.4 Write property test for marketing score clamping
    - **Property 7: Marketing score clamping**
    - **Validates: Requirements 7.7**
    - File: `backend/tests/property/test_score_calculation.py`
    - Use `hypothesis` to generate out-of-range raw dimension values and assert they are clamped to [0, 100]

  - [~] 8.5 Write unit tests for Scorer
    - File: `backend/tests/unit/test_scorer.py`
    - Test with mocked OpenAI responses; test overall calculation, clamping edge cases, timeout raises 504
    - _Requirements: 7.1, 7.2, 7.7, 7.8_

- [~] 9. Checkpoint — Core AI pipeline complete
  - Ensure `POST /generate` and `POST /score` return correct structures with mocked OpenAI. Ask the user if questions arise.

- [ ] 10. Implement Campaign CRUD endpoints
  - [~] 10.1 Create campaign routers in `backend/routers/campaigns.py`
    - `POST /save-campaign`: persist `CampaignRecord` to DB linked to authenticated `user_id`
    - `GET /campaigns`: paginated list (default 10/page) ordered by `createdAt` DESC; accept optional `platform` filter and `search` query params (case-insensitive match on `productName` or `generatedOutput`)
    - `DELETE /campaigns/{id}`: delete campaign scoped to authenticated user; raise 404 if not found
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.7, 15.4_

  - [~] 10.2 Write property test for campaign search and filter correctness
    - **Property 8: Campaign search and filter correctness**
    - **Validates: Requirements 9.3, 9.4**
    - File: `backend/tests/property/test_campaign_filtering.py`
    - Use `hypothesis` to generate campaign sets with arbitrary product names and platforms; assert every returned item matches the filter and no non-matching item appears

  - [~] 10.3 Write property test for campaign list ordering invariant
    - **Property 9: Campaign list ordering invariant**
    - **Validates: Requirements 9.2**
    - File: `backend/tests/property/test_campaign_filtering.py`
    - Use `hypothesis` to generate campaign sets with arbitrary `createdAt` values and assert adjacent items in the paginated response are ordered descending

  - [~] 10.4 Write integration tests for campaign endpoints
    - File: `backend/tests/integration/test_campaigns_endpoint.py`
    - Test pagination, search filter, platform filter, delete, and unauthenticated access (401)
    - _Requirements: 9.1–9.7, 15.4_

- [ ] 11. Implement Brand Profile endpoints
  - [~] 11.1 Create brand profile routers in `backend/routers/brand_profiles.py`
    - `POST /brand-profile`: validate fields + char limits; check `COUNT(*) WHERE userId = user_id` ≥ 20 → raise `HTTPException(400)`; persist to DB
    - `GET /brand-profiles`: list all brand profiles for authenticated user
    - `DELETE /brand-profiles/{id}`: delete brand profile scoped to authenticated user
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.7, 8.8_

  - [~] 11.2 Write property test for brand profile field validation
    - **Property 14: Brand profile field validation**
    - **Validates: Requirements 8.1, 8.3**
    - File: `backend/tests/property/test_brand_profile_validation.py`
    - Use `hypothesis` to generate brand profile submissions with fields at/over character limits and assert rejection with per-field errors; assert valid submissions are accepted

  - [~] 11.3 Write unit tests for brand profile endpoints
    - File: `backend/tests/unit/test_brand_profiles.py`
    - Test CRUD operations, 20-profile limit enforcement, deletion confirmation
    - _Requirements: 8.1–8.8_

- [ ] 12. Implement Analytics endpoint
  - [~] 12.1 Create analytics router in `backend/routers/analytics.py`
    - `GET /analytics`: compute and return `AnalyticsResponse` — total campaigns, campaigns per platform, average marketing score, most used tone (alphabetically first on tie), most used framework (alphabetically first on tie), and `score_over_12_weeks`
    - _Requirements: 10.1, 15.5_

  - [~] 12.2 Write property test for analytics aggregation correctness
    - **Property 10: Analytics aggregation correctness**
    - **Validates: Requirements 10.1**
    - File: `backend/tests/property/test_analytics_aggregation.py`
    - Use `hypothesis` to generate campaign sets and assert average score equals arithmetic mean; most used tone/framework equals mode with alphabetical tie-breaking

  - [~] 12.3 Write integration tests for analytics endpoint
    - File: `backend/tests/integration/test_analytics_endpoint.py`
    - Test with seeded DB (zero campaigns, single campaign, multiple campaigns with ties)
    - _Requirements: 10.1_

- [ ] 13. Implement Export endpoints
  - [~] 13.1 Implement PDF exporter in `backend/services/exporter_pdf.py`
    - Use ReportLab `platypus` to build an A4 PDF (margins ≥ 20mm) containing product info, all platform copy, A/B headlines, CTAs, hashtags, and marketing score with dimension breakdowns
    - Return a `BytesIO` buffer
    - _Requirements: 11.1, 11.3_

  - [~] 13.2 Implement DOCX exporter in `backend/services/exporter_docx.py`
    - Use `python-docx` to build a DOCX with Heading 1 style for section titles and Normal style for body content; each section on a new line
    - Return a `BytesIO` buffer
    - _Requirements: 12.1, 12.3, 12.5_

  - [~] 13.3 Create export routers in `backend/routers/export_pdf.py` and `export_docx.py`
    - `POST /export-pdf`: resolve campaign by ID scoped to user (404 if not found); call exporter; stream response with `Content-Disposition: attachment; filename="smartcopy-{slug}-{YYYY-MM-DD}.pdf"` and `Content-Type: application/pdf`
    - `POST /export-docx`: same pattern; `Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document`
    - _Requirements: 11.2, 12.2, 15.8_

  - [~] 13.4 Write property test for export filename pattern invariant
    - **Property 11: Export filename pattern invariant**
    - **Validates: Requirements 11.2, 12.2**
    - File: `backend/tests/property/test_export_filenames.py`
    - Use `hypothesis` to generate product names with arbitrary characters and export dates; assert filename matches `smartcopy-{slug}-{YYYY-MM-DD}.{ext}`

  - [~] 13.5 Write unit tests for PDF and DOCX exporters
    - File: `backend/tests/unit/test_export_pdf.py` and `test_export_docx.py`
    - Test A4 page size, ≥20mm margins for PDF; Heading 1 / Normal styles for DOCX; 404 when campaign ID not found
    - _Requirements: 11.1, 11.3, 12.3, 12.5, 15.8_

  - [~] 13.6 Write integration tests for export endpoints
    - File: `backend/tests/integration/test_export_endpoints.py`
    - Test binary download responses, correct Content-Type and Content-Disposition headers, 404 for unknown campaign
    - _Requirements: 11.2, 12.2, 15.8_

- [~] 14. Checkpoint — Backend complete
  - Ensure all backend endpoints return expected responses, all property and unit tests pass. Ask the user if questions arise.

- [ ] 15. Implement Next.js API Route Handler proxy layer
  - [~] 15.1 Create Route Handlers under `app/api/`
    - For each FastAPI endpoint, create a corresponding Next.js Route Handler that calls `await auth()` from `@clerk/nextjs/server`, attaches the Clerk JWT as `Authorization: Bearer <token>`, and forwards the request to `BACKEND_URL`
    - Stream binary responses (PDF, DOCX) directly to the browser using `Response` with the binary buffer
    - Normalise all 4xx/5xx responses to `{ error: string, code: number }` for consistent frontend error handling
    - _Requirements: 15.1, 15.6, 11.2, 12.2_

  - [~] 15.2 Write unit tests for API Route Handlers
    - File: `__tests__/unit/` — test token attachment, error normalisation, binary stream pass-through
    - _Requirements: 15.6_

- [ ] 16. Implement shared UI components
  - [~] 16.1 Create shared components
    - `components/shared/SkeletonCard.tsx` — reusable skeleton loader
    - `components/shared/ErrorBoundary.tsx` — catches unhandled JS errors, shows friendly message + Reload button (no stack trace)
    - `components/shared/ConfirmDialog.tsx` — accessible confirmation dialog using shadcn/ui Dialog
    - `components/shared/CopyButton.tsx` — calls `navigator.clipboard.writeText()`; shows 3-second success confirmation; catches failure and shows error toast
    - `components/shared/Toast.tsx` — wraps shadcn/ui `useToast`
    - _Requirements: 6.4, 6.5, 8.7, 14.5_

  - [~] 16.2 Write unit tests for shared components
    - File: `__tests__/unit/ErrorBoundary.test.tsx`, `MarketingPackage.test.tsx`
    - Test ErrorBoundary captures errors and renders recovery UI; CopyButton success/failure states
    - _Requirements: 6.4, 6.5, 14.5_

- [ ] 17. Implement Landing Page
  - [~] 17.1 Build all Landing Page sections in `app/page.tsx`
    - `components/landing/Hero.tsx` — headline "Generate High-Converting Marketing Content in Seconds", subheadline, "Start Free Trial" CTA (navigates to Clerk sign-up), "Watch Demo" CTA
    - `components/landing/Features.tsx` — 6 named feature items with descriptions
    - `components/landing/Testimonials.tsx` — ≥3 testimonials with quote, author name, role
    - `components/landing/Pricing.tsx` — ≥2 pricing tiers with plan names, prices, feature lists
    - `components/landing/FAQ.tsx` — ≥5 Q&A pairs
    - `components/landing/Footer.tsx` — navigation links and copyright
    - Apply Framer Motion page transition and responsive layout (no horizontal overflow at 320px/768px/1280px)
    - _Requirements: 2.1–2.10, 13.1, 13.5_

- [ ] 18. Implement Dashboard layout and shell
  - [~] 18.1 Build `DashboardShell.tsx` and `Sidebar.tsx`
    - `components/layout/Sidebar.tsx` — persistent nav with links to Dashboard, New Campaign, Campaign History, Brand Profiles, Analytics, Settings; expanded by default at ≥768px; collapses to hamburger drawer below 768px
    - `components/layout/DashboardShell.tsx` — layout wrapper composing Sidebar + main content
    - Wrap all `/dashboard/*` layout in `app/dashboard/layout.tsx`
    - Apply Framer Motion slide animation for sidebar open/close
    - _Requirements: 3.1, 3.6, 3.7, 3.8, 13.2_

  - [~] 18.2 Build Dashboard overview page (`app/dashboard/page.tsx`)
    - Four metric cards: Total Campaigns, Total Generations, Most Used Platform, Average Marketing Score
    - Use SWR `useDashboardMetrics` hook; show `SkeletonCard` while loading; show inline error + retry on failure; 5-second timeout → error state
    - _Requirements: 3.2, 3.3, 3.4, 3.5_

- [ ] 19. Implement Campaign creation form and result view
  - [~] 19.1 Build `CampaignForm.tsx` with React Hook Form + Zod
    - All fields from design: Product Name (required), Product Description (required), Platform multi-select (required), and all optional fields
    - Inline validation errors adjacent to each invalid field on blur and submit
    - Temperature and Top-P validated as floats in [0.0, 1.0]
    - Brand Profile dropdown pre-populates Brand Voice Notes and Target Audience
    - Preserve all field values on submission failure
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 5.6_

  - [~] 19.2 Write unit tests for CampaignForm
    - File: `__tests__/unit/CampaignForm.test.tsx`
    - Test required field validation, Temperature/Top-P range validation, brand profile pre-fill, field preservation on error
    - _Requirements: 4.2, 4.3, 4.4, 4.5, 4.6_

  - [~] 19.3 Build campaign result view components
    - `components/campaign/PlatformTabs.tsx` — tabbed display, one tab per selected platform
    - `components/campaign/MarketingPackage.tsx` — A/B Headlines, CTA Suggestions, Hashtag Suggestions sections each with visible titles and per-item `CopyButton`
    - `components/campaign/ScoreCard.tsx` — overall score card + four labelled progress bars with numeric values and textual explanations
    - `components/campaign/ExportButtons.tsx` — "Export PDF" and "Export DOCX" buttons; disabled and showing progress indicator while scoring in progress; show error + retry on failure
    - Show full-section progress indicator during generation; success toast for 3 seconds + scroll to results on completion
    - _Requirements: 5.4, 6.3, 6.4, 7.3, 7.4, 7.5, 7.6, 11.4, 12.4, 14.1, 14.3_

  - [~] 19.4 Write unit tests for campaign result components
    - File: `__tests__/unit/ScoreCard.test.tsx`, `ExportButtons.test.tsx`
    - Test progress bar proportions, export button loading/error states, score dimension rendering
    - _Requirements: 7.3, 7.4, 7.5, 7.6_

  - [~] 19.5 Wire campaign form submission to API: `app/dashboard/new-campaign/page.tsx`
    - On submit, call `POST /api/generate`, then `POST /api/score`, then `POST /api/save-campaign`
    - Handle 504 timeout with error + retry; handle 422 with inline field errors; handle network errors with preserved field values
    - _Requirements: 5.1, 5.2, 5.5, 14.1, 14.4_

- [ ] 20. Implement Campaign History page
  - [~] 20.1 Build `app/dashboard/campaigns/page.tsx`
    - `useCampaigns` SWR hook fetching `GET /api/campaigns` with pagination, search, and platform filter params
    - Display paginated list ordered by Created Date DESC, 10 per page
    - Search field triggers case-insensitive filter; "No results found" on empty results
    - Platform filter dropdown
    - Delete action: show `ConfirmDialog` → call `DELETE /api/campaigns/{id}` → refresh list; retain row and show error toast on failure
    - Reuse action: navigate to `/dashboard/new-campaign` with all original input fields pre-populated in URL state or session
    - Empty state message when no campaigns exist
    - Skeleton loaders while loading; inline error + retry on fetch failure
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7, 9.8, 14.2_

  - [~] 20.2 Build campaign detail page `app/dashboard/campaigns/[id]/page.tsx`
    - Fetch campaign by ID and render the full Marketing Package + Score Card + Export Buttons
    - _Requirements: 9.1_

- [ ] 21. Implement Brand Profiles page
  - [~] 21.1 Build `app/dashboard/brand-profiles/page.tsx`
    - Brand Profile form with all fields and character limit validation
    - Display list of existing brand profiles (Brand Name + Brand Voice at minimum)
    - Delete action: `ConfirmDialog` → call `DELETE /api/brand-profiles/{id}` → refresh list
    - Show success toast on save; show inline validation errors on submit
    - Error message when 20-profile limit is reached
    - _Requirements: 8.1–8.8_

- [ ] 22. Implement Analytics Dashboard page
  - [~] 22.1 Build `app/dashboard/analytics/page.tsx`
    - `useAnalytics` SWR hook fetching `GET /api/analytics`
    - Metric cards: Total Campaigns, Campaigns Per Platform, Average Marketing Score, Most Used Tone, Most Used Framework
    - Bar Chart (campaigns by platform), Line Chart (avg score over 12 weeks), Pie Chart (distribution by platform) using Recharts
    - Each chart with `aria-label` and visible legend; charts scale to container width, min height 150px
    - Skeleton loaders while loading; error message + retry button on failure (retry button only when active failure)
    - Empty state when user has zero campaigns
    - _Requirements: 10.1–10.8_

  - [~] 22.2 Write unit tests for analytics charts
    - File: `__tests__/unit/` — BarChart, LineChart, PieChart rendering with sample data
    - _Requirements: 10.2, 10.3, 10.4, 10.7_

- [ ] 23. Implement Settings page
  - [~] 23.1 Build `app/dashboard/settings/page.tsx`
    - Display User's name, email, and account creation date (fetched from Clerk session)
    - _Requirements: 1.7_

- [ ] 24. Implement sign-up validation property tests
  - [~] 24.1 Write property test for sign-up input validation correctness
    - **Property 3: Sign-up input validation correctness**
    - **Validates: Requirements 1.2, 1.3**
    - File: `__tests__/property/signupValidation.property.test.ts`
    - Use `fast-check` to generate combinations of valid/invalid sign-up inputs and assert valid combinations are accepted and invalid combinations produce per-field errors without creating a user record

- [~] 25. Final checkpoint — Full integration
  - Ensure all tests pass (unit, property, integration). Verify end-to-end flows: campaign creation → scoring → save → history → export. Ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP build
- Each task references specific requirements for full traceability
- Backend (Python/FastAPI) and frontend (TypeScript/Next.js) tasks can be developed in parallel after task 1 (project setup)
- Property tests use `hypothesis` (backend) and `fast-check` (frontend) with a minimum of 100 iterations each
- Unit tests use `pytest` (backend) and `vitest` + `@testing-library/react` (frontend)
- Checkpoints ensure incremental validation at key milestones
- The Prisma schema must be pushed (`prisma db push`) before any DB-dependent backend tasks

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "4.1", "5.1"] },
    { "id": 2, "tasks": ["2.2", "2.3", "4.2", "5.2", "5.3"] },
    { "id": 3, "tasks": ["2.4", "6.1", "15.1"] },
    { "id": 4, "tasks": ["6.2", "6.3", "7.1", "16.1"] },
    { "id": 5, "tasks": ["7.2", "7.3", "7.4", "8.1", "17.1"] },
    { "id": 6, "tasks": ["7.5", "8.2", "8.3", "8.4", "18.1"] },
    { "id": 7, "tasks": ["8.5", "10.1", "11.1", "12.1", "18.2"] },
    { "id": 8, "tasks": ["10.2", "10.3", "11.2", "12.2", "13.1", "13.2", "15.2", "16.2"] },
    { "id": 9, "tasks": ["10.4", "11.3", "12.3", "13.3", "19.1", "20.2", "21.1", "22.1"] },
    { "id": 10, "tasks": ["13.4", "13.5", "19.2", "19.3", "22.2", "23.1"] },
    { "id": 11, "tasks": ["13.6", "19.4", "19.5", "20.1", "24.1"] }
  ]
}
```
