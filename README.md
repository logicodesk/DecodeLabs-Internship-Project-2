# SmartCopy AI

An AI-powered marketing content generation SaaS platform that transforms raw product descriptions into high-converting, platform-specific marketing campaigns using Large Language Models.

## Features
- **Multi-Platform Generation**: Generate tailored marketing copy for LinkedIn, Instagram, Facebook, Twitter/X, and Email simultaneously.
- **Brand Voice Memory**: Save specific brand voices, tones, and target audiences to maintain consistency across all content.
- **Marketing Score Engine**: Deterministically scores generated text on Clarity, Persuasiveness, Emotional Appeal, and Engagement.
- **Export Capabilities**: Export generated campaigns and results directly to high-quality PDF and DOCX formats.
- **Analytics Dashboard**: Monitor campaign performance, platform usage, and historical average scores.

## Tech Stack
- **Frontend**: Next.js 15, React, Tailwind CSS, shadcn/ui, Recharts, Framer Motion
- **Backend**: FastAPI (Python), Prisma ORM
- **Database**: PostgreSQL
- **Authentication**: Clerk
- **AI Integration**: OpenAI (gpt-4o / gpt-4o-mini)

---

## Step-by-Step Setup Guide

### 1. Prerequisites
- Node.js (v18+)
- Python (3.10+)
- PostgreSQL database (Local or hosted like Supabase/Neon)
- Clerk Account
- OpenAI API Key

### 2. Backend Setup
1. Open a terminal and navigate to the `backend` folder:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```bash
   python -m venv .venv
   source .venv/bin/activate  # On Windows use: .venv\Scripts\activate
   ```
3. Install the dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Set up your environment variables. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
5. Update the `.env` file with your credentials:
   ```env
   DATABASE_URL="postgresql://user:password@localhost:5432/smartcopy"
   OPENAI_API_KEY="sk-..."
   CLERK_SECRET_KEY="sk_test_..."
   CLERK_FRONTEND_API_URL="https://clerk.your-domain.com"
   ```
6. Sync the database schema using Prisma:
   ```bash
   prisma db push
   prisma generate
   ```
7. Start the FastAPI development server:
   ```bash
   uvicorn main:app --reload
   ```
   The API will be running on `http://localhost:8000`.

### 3. Frontend Setup
1. Open a new terminal and navigate to the `frontend` folder:
   ```bash
   cd frontend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Set up environment variables. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
4. Update the `.env.local` file with your Clerk Publishable Key:
   ```env
   NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
   NEXT_PUBLIC_API_URL="http://localhost:8000"
   ```
5. Start the Next.js development server:
   ```bash
   npm run dev
   ```
   The frontend will be running on `http://localhost:3000`.

---

## Deployment Instructions

### Deploying the Backend (Render / Railway)
1. Push your code to a GitHub repository.
2. In **Railway** or **Render**, create a new Web Service and link your repository.
3. Set the Root Directory to `backend`.
4. Configure the Build Command:
   ```bash
   pip install -r requirements.txt && prisma generate
   ```
5. Configure the Start Command:
   ```bash
   uvicorn main:app --host 0.0.0.0 --port $PORT
   ```
6. Add the following Environment Variables in the hosting dashboard:
   - `DATABASE_URL` (Use the managed PostgreSQL connection string)
   - `OPENAI_API_KEY`
   - `CLERK_SECRET_KEY`
   - `CLERK_FRONTEND_API_URL`

### Deploying the Frontend (Vercel)
1. In the Vercel dashboard, create a new project and import your repository.
2. Set the Framework Preset to **Next.js**.
3. Set the Root Directory to `frontend`.
4. Add the following Environment Variables:
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_API_URL` (Set to your deployed backend URL from the previous step)
5. Click **Deploy**.

---

## API Architecture Summary

The backend exposes several RESTful endpoints, secured by Clerk JWTs:
- `POST /generate` - Ingests prompt settings, queries OpenAI, and returns a structured `MarketingPackage`.
- `POST /score` - Uses AI to deterministically rate the quality of the generated copy out of 100.
- `GET /campaigns` & `POST /save-campaign` - Manages user campaign history in PostgreSQL.
- `GET /brand-profiles` & `POST /brand-profile` - Persists distinct brand voice settings.
- `GET /analytics` - Aggregates campaign data (platforms used, average score) for the Next.js charts.
- `POST /export-pdf` & `POST /export-docx` - Generates downloadable binary files dynamically via `reportlab` and `python-docx`.
