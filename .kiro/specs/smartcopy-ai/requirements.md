# Requirements Document

## Introduction

SmartCopy AI is a production-ready SaaS web application that enables marketers, founders, and content creators to generate high-converting marketing copy powered by OpenAI. The platform supports multi-platform campaign generation (LinkedIn, Instagram, Facebook, Twitter/X, Email), brand voice memory, A/B headline variants, marketing scoring, analytics, and export capabilities (PDF and DOCX). The frontend is built with Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, and Framer Motion. The backend is FastAPI (Python) connected to a PostgreSQL database via Prisma. Authentication is handled by Clerk. The application is deployed on Vercel (frontend) and Railway/Render (backend).

---

## Glossary

- **SmartCopy_AI**: The overall SaaS web application described in this document.
- **User**: An authenticated individual who has registered and signed into SmartCopy AI.
- **Campaign**: A single content generation request submitted by a User, including all inputs, outputs, and associated marketing scores.
- **Generation**: A single piece of AI-produced content within a Campaign.
- **Platform**: A social media or messaging channel supported for content generation (LinkedIn, Instagram, Facebook, Twitter/X, Email).
- **Marketing_Package**: The full set of outputs for a Campaign, including copy, A/B headlines, CTA suggestions, and hashtag suggestions.
- **Marketing_Score**: A numerical quality score (0–100) assigned to a Campaign based on Clarity, Persuasiveness, Emotional Appeal, and Engagement.
- **Brand_Profile**: A stored record of a User's brand identity, including brand name, voice, industry, target audience, and preferred tone.
- **AI_Engine**: The backend service responsible for compiling prompts and invoking the OpenAI API.
- **Prompt_Compiler**: The component within the AI_Engine that assembles user inputs into a complete prompt.
- **Scorer**: The component within the AI_Engine that evaluates generated content and produces a Marketing_Score.
- **Exporter**: The backend service responsible for generating PDF and DOCX files from Campaign data.
- **Dashboard**: The authenticated main view of the application showing summary metrics and navigation.
- **Analytics_Dashboard**: The dedicated view within the Dashboard displaying usage charts and aggregate statistics.
- **Campaign_History**: The view displaying all past Campaigns for the authenticated User.
- **Landing_Page**: The public-facing marketing page accessible without authentication.
- **Clerk**: The third-party authentication provider used for sign-up, login, logout, and session management.
- **Prisma**: The ORM used to interface with the PostgreSQL database.
- **Recharts**: The charting library used to render analytics visualizations.

---

## Requirements

---

### Requirement 1: User Authentication

**User Story:** As a visitor, I want to register, log in, log out, and recover my password, so that I can securely access my personal campaigns and data.

#### Acceptance Criteria

1. WHILE a visitor is on the Landing_Page or any unauthenticated route, THE Clerk sign-up, login, logout, and forgot-password flows SHALL be visible and interactive.
2. WHEN a visitor submits a sign-up form with a non-empty name, a well-formed email address (containing "@" and a non-empty domain), and a password of at least 8 characters, THE Clerk SHALL create a User record storing User ID, name, email, and created date.
3. IF a visitor submits a sign-up form with a missing required field, a malformed email, or a password shorter than 8 characters, THEN THE Clerk SHALL display a descriptive validation error message without creating a User record.
4. IF User record creation fails after form validation passes, THEN THE SmartCopy_AI SHALL display an error message stating that account creation failed and require the User to try again, and no partial User record SHALL be persisted.
5. WHEN an unauthenticated visitor attempts to access any Dashboard route, THE SmartCopy_AI SHALL redirect the visitor to the login page.
6. WHEN a User logs out, THE SmartCopy_AI SHALL invalidate the session and redirect the User to the Landing_Page.
7. WHEN a User navigates to the User Profile Page, THE SmartCopy_AI SHALL display the User's name, email, and account creation date.
8. WHEN a User submits a valid forgot-password request, THE Clerk SHALL send a password-reset email within 60 seconds and display a confirmation message to the User.
9. IF the Clerk authentication service is unavailable, THEN THE SmartCopy_AI SHALL display an error message stating that authentication is temporarily unavailable and prevent access to protected routes.

---

### Requirement 2: Landing Page

**User Story:** As a visitor, I want to view a professional marketing page, so that I can understand SmartCopy AI's value proposition and sign up.

#### Acceptance Criteria

1. THE Landing_Page SHALL render a Hero section containing the headline "Generate High-Converting Marketing Content in Seconds", a supporting subheadline, a "Start Free Trial" CTA button, and a "Watch Demo" CTA button.
2. THE Landing_Page SHALL render a Features section listing AI Copy Generation, Multi-Platform Campaigns, Brand Voice Memory, Marketing Analytics, Campaign History, and PDF Export as named feature items with descriptions.
3. THE Landing_Page SHALL render a Testimonials section containing at least three testimonial entries, each with a quote, author name, and author role.
4. THE Landing_Page SHALL render a Pricing section displaying at least two pricing tiers with plan names, prices, and feature lists.
5. THE Landing_Page SHALL render an FAQ section containing at least five question-and-answer pairs.
6. THE Landing_Page SHALL render a Footer containing navigation links and copyright information.
7. THE Landing_Page SHALL, at viewport widths of 320px, 768px, and 1280px: produce no horizontal scrollbar, display no overlapping elements, keep all interactive elements operable, and keep all body text readable (font-size ≥ 14px, no text clipping).
8. WHEN a visitor clicks the "Start Free Trial" CTA button, THE SmartCopy_AI SHALL navigate the visitor to the Clerk sign-up page.
9. WHEN a visitor clicks the "Watch Demo" CTA button, THE SmartCopy_AI SHALL open a demo video or navigate the visitor to a dedicated demo page.
10. IF navigation to the Clerk sign-up page fails after a visitor clicks "Start Free Trial", THEN THE SmartCopy_AI SHALL display an inline error message below the CTA button.

---

### Requirement 3: Dashboard UI

**User Story:** As a User, I want a central dashboard with navigation and summary statistics, so that I can quickly understand my usage and access all features.

#### Acceptance Criteria

1. THE Dashboard SHALL render a persistent Sidebar containing navigation links to Dashboard, New Campaign, Campaign History, Brand Profiles, Analytics, and Settings.
2. THE Dashboard SHALL render four summary metric cards displaying: Total Campaigns, Total Generations, Most Used Platform, and Average Marketing Score (a 0–100 value rounded to one decimal place).
3. WHEN the Dashboard page loads, THE SmartCopy_AI SHALL begin fetching metric data and populate the four metric cards within 5 seconds; IF the fetch does not complete within 5 seconds, THE SmartCopy_AI SHALL transition the metric cards to an error state.
4. WHILE the Dashboard metric data is loading, THE SmartCopy_AI SHALL display skeleton loaders in place of the metric card values; WHEN 5 seconds elapse without a response, THE SmartCopy_AI SHALL replace the skeleton loaders with an inline error state.
5. IF the Dashboard metric data request fails, THEN THE SmartCopy_AI SHALL display an inline error message and a retry action within each affected metric card.
6. THE Dashboard Sidebar SHALL be expanded by default on viewports 768px and wider, and SHALL collapse to a hamburger menu icon on viewports below 768px.
7. WHEN a User taps the hamburger menu icon on a viewport below 768px, THE SmartCopy_AI SHALL slide open the Sidebar; WHEN the User taps the icon again or taps outside the Sidebar, THE SmartCopy_AI SHALL close the Sidebar.
8. THE Dashboard SHALL produce no horizontal scrollbar and display no overlapping elements at viewport widths of 320px, 768px, and 1280px.

---

### Requirement 4: AI Campaign Generator Form

**User Story:** As a User, I want to fill in a detailed campaign form, so that the AI can generate highly targeted marketing copy for my product.

#### Acceptance Criteria

1. THE SmartCopy_AI SHALL render a campaign creation form containing the following fields: Product Name, Product Description, Platform (multi-select), Target Audience, Tone, Content Length (options: Short ≤150 words, Medium 150–400 words, Long 400–800 words, Custom), Marketing Framework, Number of Variations (integer, 1–10), Primary Goal, Brand Voice Notes, Offer Details, Benefits, Pain Points, USP, Competitor Style Inspiration, Words To Avoid, Temperature (0.0–1.0), Top-P (0.0–1.0), and Custom Instructions.
2. THE SmartCopy_AI SHALL mark Product Name, Product Description, and Platform as required fields and prevent form submission when any required field is empty, displaying an inline validation error adjacent to each empty required field.
3. WHEN a User selects an existing Brand_Profile from a dropdown, THE SmartCopy_AI SHALL pre-populate Brand Voice Notes with the Brand_Profile's Brand Voice value and Target Audience with the Brand_Profile's Target Audience value; IF either value is null or empty in the Brand_Profile, THE SmartCopy_AI SHALL leave the corresponding field unchanged.
4. THE SmartCopy_AI SHALL validate the Temperature field on blur and on submit; IF the value is outside 0.0–1.0, THE SmartCopy_AI SHALL display an inline validation error adjacent to the field and prevent form submission.
5. THE SmartCopy_AI SHALL validate the Top-P field on blur and on submit; IF the value is outside 0.0–1.0, THE SmartCopy_AI SHALL display an inline validation error adjacent to the field and prevent form submission.
6. IF form submission fails due to a network or server error (non-4xx validation error), THEN THE SmartCopy_AI SHALL display an error message stating the operation failed and identifying the cause where available, and SHALL preserve all field values entered by the User.

---

### Requirement 5: Multi-Platform Content Generation

**User Story:** As a User, I want to generate content for multiple platforms simultaneously, so that I can launch consistent campaigns across channels without repeating the process.

#### Acceptance Criteria

1. THE SmartCopy_AI SHALL support content generation for the following platforms: LinkedIn, Instagram, Facebook, Twitter/X, and Email.
2. WHEN a User selects multiple platforms and submits the campaign form, THE AI_Engine SHALL generate platform-specific content for all selected platforms in a single request.
3. THE Prompt_Compiler SHALL apply platform-specific formatting constraints: Twitter/X content SHALL be 280 characters or fewer per variant; Email content SHALL include a subject line (≤150 characters) and a body section; LinkedIn content SHALL be 3000 characters or fewer; Instagram and Facebook content SHALL include a hashtag section containing 3–30 hashtags.
4. WHEN the AI_Engine returns results, THE SmartCopy_AI SHALL display each platform's generated content in a separate, labelled tab or section.
5. IF the AI_Engine fails to generate content for one or more selected platforms, THEN THE SmartCopy_AI SHALL display the successfully generated platform results and show a per-platform error message for each failed platform.
6. IF a User attempts to submit the campaign form with no platform selected, THEN THE SmartCopy_AI SHALL display an inline validation error on the Platform field and prevent form submission.

---

### Requirement 6: Marketing Package Generation

**User Story:** As a User, I want a complete marketing package alongside my copy, so that I have ready-to-use headlines, calls-to-action, and hashtags.

#### Acceptance Criteria

1. THE AI_Engine SHALL generate a Marketing_Package for every Campaign, including: one copy block per selected platform, exactly 5 A/B headline variants, exactly 10 CTA suggestions, and exactly 20 hashtag suggestions.
2. THE 5 A/B headline variants SHALL each follow one of the following persuasion styles, with one headline per style: Curiosity, Urgency, Social Proof, Authority, and Scarcity.
3. THE SmartCopy_AI SHALL display the Marketing_Package components in sections within the campaign result view, each section carrying a visible title matching the component name (e.g., "A/B Headlines", "CTA Suggestions", "Hashtag Suggestions").
4. WHEN a User clicks a copy icon adjacent to any headline, CTA, or hashtag, THE SmartCopy_AI SHALL copy that item's text to the system clipboard and display a success confirmation message for 3 seconds.
5. IF the system clipboard is unavailable or the copy operation fails, THEN THE SmartCopy_AI SHALL display an error message indicating the copy failed and SHALL not alter any previously copied clipboard content.

---

### Requirement 7: Marketing Score System

**User Story:** As a User, I want my generated content to be automatically scored, so that I can understand its quality and improve future campaigns.

#### Acceptance Criteria

1. THE Scorer SHALL evaluate every generated Campaign across four dimensions: Clarity, Persuasiveness, Emotional Appeal, and Engagement, each on a scale of 0 to 100.
2. THE Scorer SHALL calculate an Overall Marketing Score as the arithmetic mean of the four dimension scores, rounded to the nearest integer.
3. THE SmartCopy_AI SHALL display each dimension score using a labelled progress bar showing the numeric value and a filled proportion corresponding to the score out of 100.
4. THE SmartCopy_AI SHALL display the Overall Marketing Score in a prominent score card within the campaign result view.
5. THE SmartCopy_AI SHALL display a textual explanation for each dimension score, describing why the content received that score.
6. WHEN the Scorer is computing scores, THE SmartCopy_AI SHALL display a progress indicator in the score section and disable any export actions until scoring is complete.
7. IF the Scorer returns a score outside the range of 0 to 100 for any dimension, THEN THE SmartCopy_AI SHALL clamp the displayed value to the nearest boundary (0 or 100) and log an error to the server.
8. IF the Scorer fails to return a score within 30 seconds, THEN THE SmartCopy_AI SHALL display an error message in the score section and offer a retry action to re-invoke scoring.

---

### Requirement 8: Brand Voice Memory

**User Story:** As a User, I want to save my brand identity, so that I can apply consistent brand voice across all my future campaigns without re-entering it each time.

#### Acceptance Criteria

1. THE SmartCopy_AI SHALL provide a Brand Profile form with the following fields and character limits: Brand Name (required, ≤100 chars), Brand Voice (required, ≤500 chars), Industry (optional, ≤100 chars), Target Audience (optional, ≤200 chars), and Preferred Tone (optional, ≤100 chars).
2. WHEN a User submits a valid Brand Profile form, THE SmartCopy_AI SHALL persist the Brand_Profile record to the database linked to the authenticated User's ID and display a success confirmation toast.
3. IF a User submits a Brand Profile form with a missing required field or a value exceeding the character limit, THEN THE SmartCopy_AI SHALL display an inline validation error adjacent to each offending field and prevent persistence.
4. IF a User attempts to save a Brand_Profile when they already have 20 Brand_Profiles, THEN THE SmartCopy_AI SHALL display an error message stating the maximum limit of 20 profiles has been reached and prevent persistence.
5. THE SmartCopy_AI SHALL display all Brand_Profiles belonging to the authenticated User in a list view on the Brand Profiles page, each entry showing at minimum the Brand Name and Brand Voice values.
6. WHEN a User selects a Brand_Profile on the campaign form, THE Prompt_Compiler SHALL incorporate the Brand_Profile's Brand Voice into the compiled prompt; IF Preferred Tone is present, THE Prompt_Compiler SHALL also incorporate it; IF Preferred Tone is absent, THE Prompt_Compiler SHALL omit that prompt segment without error.
7. WHEN a User clicks the "Delete" action on a Brand_Profile, THE SmartCopy_AI SHALL display a confirmation dialog before proceeding.
8. WHEN a User confirms deletion of a Brand_Profile, THE SmartCopy_AI SHALL remove the Brand_Profile from the database and from the list; existing Campaigns that referenced the Brand_Profile SHALL retain the Brand Name and Brand Voice values that were captured at Campaign creation time.

---

### Requirement 9: Campaign History

**User Story:** As a User, I want to review, search, filter, and manage my past campaigns, so that I can track performance and reuse successful content.

#### Acceptance Criteria

1. THE SmartCopy_AI SHALL store every submitted Campaign with the following fields: Campaign ID, User ID, Product Name, Platform, Prompt, Generated Output, Marketing Score, and Created Date.
2. THE Campaign_History page SHALL display a paginated list of all Campaigns belonging to the authenticated User, ordered by Created Date descending, with 10 Campaigns per page.
3. WHEN a User enters a search term in the Campaign_History search field, THE SmartCopy_AI SHALL filter the displayed Campaigns to those whose Product Name or Generated Output contains the search term (case-insensitive); IF no Campaigns match, THE SmartCopy_AI SHALL display a "No results found" message.
4. WHEN a User selects a Platform filter, THE SmartCopy_AI SHALL filter the displayed Campaigns to those matching the selected Platform; IF no Campaigns match, THE SmartCopy_AI SHALL display a "No results found" message.
5. WHEN a User clicks the "Delete" action on a Campaign, THE SmartCopy_AI SHALL display a confirmation dialog; WHEN the User confirms, THE SmartCopy_AI SHALL permanently remove the Campaign from the database and refresh the Campaign list.
6. WHEN a User clicks the "Reuse" action on a Campaign, THE SmartCopy_AI SHALL navigate to the campaign creation form and pre-populate all original Campaign input fields (Product Name, Product Description, Platform, Target Audience, Tone, Content Length, Marketing Framework, Number of Variations, Primary Goal, Brand Voice Notes, Offer Details, Benefits, Pain Points, USP, Competitor Style Inspiration, Words To Avoid, Temperature, Top-P, Custom Instructions).
7. IF a Campaign deletion request fails, THEN THE SmartCopy_AI SHALL display an error message and retain the Campaign in the list.
8. WHEN the Campaign_History page loads with no Campaigns, THE SmartCopy_AI SHALL display an empty-state message prompting the User to create their first Campaign.

---

### Requirement 10: Analytics Dashboard

**User Story:** As a User, I want to view visual analytics of my campaign activity, so that I can identify trends and optimize my content strategy.

#### Acceptance Criteria

1. THE Analytics_Dashboard SHALL display the following aggregate metrics for the authenticated User: Total Campaigns, Campaigns Per Platform, Average Marketing Score, Most Used Tone (alphabetically first in case of a tie), and Most Used Framework (alphabetically first in case of a tie).
2. THE Analytics_Dashboard SHALL render a Bar Chart using Recharts displaying the number of Campaigns grouped by Platform.
3. THE Analytics_Dashboard SHALL render a Line Chart using Recharts displaying the User's Average Marketing Score over the last 12 weeks, with one data point per week.
4. THE Analytics_Dashboard SHALL render a Pie Chart using Recharts displaying the distribution of Campaigns by Platform as percentage slices.
5. WHILE the Analytics_Dashboard data is loading, THE SmartCopy_AI SHALL display skeleton loaders in place of each chart and metric card.
6. IF the analytics data request fails, THEN THE SmartCopy_AI SHALL display an error message identifying the failure and a retry button within the Analytics_Dashboard; the retry button SHALL only appear when there is an active failure to retry.
7. THE Analytics_Dashboard charts SHALL each carry an aria-label attribute describing the chart type and data range, and each chart SHALL display a visible legend identifying each data series or slice.
8. WHEN the authenticated User has zero Campaigns, THE Analytics_Dashboard SHALL display an empty-state message in place of charts and zero values for all metrics.

---

### Requirement 11: PDF Export

**User Story:** As a User, I want to export my campaign as a professional PDF report, so that I can share it with clients or stakeholders.

#### Acceptance Criteria

1. WHEN a User clicks the "Export PDF" button on a Campaign that has at least one generated content section, THE Exporter SHALL generate a PDF document containing: product information, all generated marketing copy, A/B headlines, CTA suggestions, hashtag suggestions, and the Marketing_Score with dimension breakdowns.
2. THE Exporter SHALL return the generated PDF to the User as a downloadable file with the filename pattern `smartcopy-{product-name}-{YYYY-MM-DD}.pdf`; the file SHALL be available for download in the browser within 10 seconds of the User clicking the button.
3. THE generated PDF SHALL be formatted for A4 page size with margins of at least 20mm on all sides.
4. IF the PDF generation request fails, THEN THE SmartCopy_AI SHALL display an error message stating that PDF generation failed and offer the User the option to retry.

---

### Requirement 12: DOCX Export

**User Story:** As a User, I want to export my campaign as a DOCX file, so that I can edit it further in Microsoft Word or Google Docs.

#### Acceptance Criteria

1. WHEN a User clicks the "Export DOCX" button on a Campaign that has at least one generated content section, THE Exporter SHALL generate a DOCX document containing: product information, all generated marketing copy, A/B headlines, CTA suggestions, hashtag suggestions, and the Marketing_Score with dimension breakdowns.
2. THE Exporter SHALL return the generated DOCX to the User as a downloadable file with the filename pattern `smartcopy-{product-name}-{YYYY-MM-DD}.docx`.
3. THE generated DOCX SHALL apply Heading 1 style to section titles and Normal paragraph style to body content, and each section SHALL appear on a new line to preserve document structure.
4. IF the DOCX generation request fails, THEN THE SmartCopy_AI SHALL display an error message stating that DOCX generation failed and offer the User the option to retry.
5. THE generated DOCX file SHALL be openable in Microsoft Word 2016 or later and Google Docs without rendering errors.

---

### Requirement 13: Responsive Design

**User Story:** As a User, I want to use SmartCopy AI on any device, so that I can create and review campaigns from desktop, tablet, or mobile.

#### Acceptance Criteria

1. THE SmartCopy_AI SHALL render all pages in a single-column layout with no horizontal overflow at 320px viewport width; at 768px, multi-column layouts SHALL be applied where appropriate; at 1280px, full-width multi-column layouts SHALL be used.
2. THE Dashboard Sidebar SHALL collapse to a slide-out drawer on viewports below 768px, accessible via a visible hamburger menu button; the drawer SHALL close when the User taps outside it or activates a close control.
3. THE campaign creation form SHALL stack all input fields vertically on viewports below 768px and arrange them in a two-column grid on viewports 768px and wider.
4. THE Analytics_Dashboard charts SHALL scale to fit their container width at all supported viewport widths, with no content, labels, or legend text clipped or hidden, and a minimum rendered height of 150px per chart.
5. THE SmartCopy_AI SHALL not produce horizontal scroll on any page at viewport widths of 320px, 768px, or 1280px.

---

### Requirement 14: Loading States and Error Handling

**User Story:** As a User, I want clear feedback during loading and on errors, so that I always know what the application is doing and can recover from problems.

#### Acceptance Criteria

1. WHILE a Campaign generation request is in progress, THE SmartCopy_AI SHALL display a full-section progress indicator replacing the campaign result area, with a message indicating that content is being generated.
2. WHILE any data-fetching operation is in progress, THE SmartCopy_AI SHALL display skeleton loaders in place of the content being fetched.
3. WHEN a Campaign generation completes successfully, THE SmartCopy_AI SHALL display a success toast notification for 3 seconds and scroll the view to the generated results; the success toast SHALL be displayed even if the scroll-to-results operation fails.
4. IF any API request returns an HTTP 4xx or 5xx response, THEN THE SmartCopy_AI SHALL display an error message that includes the operation name and the reason for failure where available; a retry action SHALL be offered unless the error is HTTP 400 or 401.
5. IF an unhandled JavaScript error occurs, THEN THE SmartCopy_AI SHALL display a user-friendly error boundary message without exposing stack traces or internal error details, and SHALL provide a visible option to reload the page.

---

### Requirement 15: API Architecture

**User Story:** As a developer, I want a well-defined backend API, so that the frontend and backend can communicate reliably and the system can be extended.

#### Acceptance Criteria

1. THE SmartCopy_AI backend SHALL expose the following HTTP endpoints: `POST /generate`, `POST /score`, `POST /save-campaign`, `GET /campaigns`, `GET /analytics`, `POST /brand-profile`, `GET /brand-profiles`, `POST /export-pdf`, and `POST /export-docx`.
2. THE `POST /generate` endpoint SHALL accept a JSON body containing all campaign form fields and SHALL return a Marketing_Package JSON response within 30 seconds; IF the response is not returned within 30 seconds, THE endpoint SHALL return HTTP 504.
3. THE `POST /score` endpoint SHALL accept a JSON body containing generated content and SHALL return a Marketing_Score JSON response with dimension scores and explanations.
4. THE `GET /campaigns` endpoint SHALL accept optional query parameters for platform filter and search term and SHALL return a paginated JSON list of Campaigns belonging to the authenticated User, with a default page size of 10.
5. THE `GET /analytics` endpoint SHALL return aggregate analytics metrics for the authenticated User as a JSON object.
6. ALL API endpoints SHALL require a valid Clerk authentication token in the `Authorization` header and SHALL return HTTP 401 for requests without a valid token.
7. IF an API endpoint receives a malformed or incomplete JSON request body, THEN THE endpoint SHALL return an HTTP 422 response with a JSON body describing each validation error.
8. THE `POST /export-pdf` and `POST /export-docx` endpoints SHALL accept a Campaign ID and SHALL return the generated file as a binary download response with the appropriate `Content-Type` header; IF the Campaign ID does not exist, THE endpoint SHALL return HTTP 404.

---

### Requirement 16: Database Schema

**User Story:** As a developer, I want a well-structured database schema, so that all application data is stored consistently and can be queried efficiently.

#### Acceptance Criteria

1. THE Prisma schema SHALL define a `Users` model with the following non-nullable fields: id (String, auto-generated primary key), clerkId (String, unique), name (String), email (String, unique), and createdAt (DateTime, default now()).
2. THE Prisma schema SHALL define a `Campaigns` model with the following fields: id (String, auto-generated primary key, non-nullable), userId (String, non-nullable, foreign key to Users), productName (String, non-nullable), platform (String, non-nullable), prompt (String, non-nullable), generatedOutput (Json, nullable), marketingScore (Json, nullable), and createdAt (DateTime, default now(), non-nullable).
3. THE Prisma schema SHALL define a `BrandProfiles` model supporting a one-to-many relationship with Users (one User may have multiple BrandProfiles), with fields: id (String, auto-generated primary key, non-nullable), userId (String, non-nullable, foreign key to Users), brandName (String, non-nullable), brandVoice (String, non-nullable), industry (String, nullable), targetAudience (String, nullable), and preferredTone (String, nullable).
4. THE Prisma schema SHALL define indexes on Campaigns.userId, Campaigns.createdAt, and BrandProfiles.userId so that analytics aggregation queries and user-scoped list queries avoid full table scans.
5. THE Prisma schema SHALL define foreign key constraints with cascade-delete rules so that deleting a User record also deletes all associated Campaigns and BrandProfiles.

---

### Requirement 17: AI Prompt Engine

**User Story:** As a developer, I want a dynamic prompt compiler, so that all user variables are injected correctly and AI output quality is maximised.

#### Acceptance Criteria

1. THE Prompt_Compiler SHALL construct a complete OpenAI API prompt by injecting all provided campaign form fields: Product Name, Product Description, Platform, Target Audience, Tone, Content Length, Marketing Framework, Number of Variations, Primary Goal, Brand Voice Notes, Offer Details, Benefits, Pain Points, USP, Competitor Style Inspiration, Words To Avoid, and Custom Instructions; optional fields that are empty or null SHALL be omitted from the prompt without causing an error.
2. WHEN a User provides a Words To Avoid list, THE Prompt_Compiler SHALL include an explicit instruction in the compiled prompt directing the AI_Engine to exclude all listed words from the output.
3. THE AI_Engine SHALL pass the User-supplied Temperature value (0.0–1.0) and Top-P value (0.0–1.0) directly to the OpenAI API request parameters without modification; IF either value is outside 0.0–1.0, THE AI_Engine SHALL reject the request with a validation error before invoking the OpenAI API.
4. WHEN a User selects one or more Platforms, THE Prompt_Compiler SHALL include the platform-specific formatting instructions defined in Requirement 5, Criterion 3 for each selected Platform in the compiled prompt.
5. WHEN a User selects multiple Platforms, THE AI_Engine SHALL structure the prompt to request labelled, per-platform sections in the response, enabling a single OpenAI API call to produce content for all selected Platforms.
6. FOR ALL valid campaign form inputs, the Prompt_Compiler's compiled prompt parsed by the AI_Engine SHALL produce a Marketing_Package that includes all required sections: one copy block per selected platform, 5 A/B headline variants, 10 CTA suggestions, and 20 hashtag suggestions.
