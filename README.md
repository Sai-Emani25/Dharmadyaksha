<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Dharmadyaksha

Dharmadyaksha is a multilingual justice-as-a-service platform focused on Indian legal workflows. The app now uses a single root codebase with:

- `src/` for the Vite/React frontend
- `server.js` and `server/` for the Express backend
- `supabase/schema.sql` for persistent storage setup
- Docker support for running the built app as one service

## Features implemented

- Multilingual and code-mixed legal intake
- Voice-to-legal complaint input
- Legal analysis with mapped laws, reasoning, rights, and next steps
- FIR, legal notice, and complaint draft generation
- Digital evidence engine with SHA-256, MD5 placeholder, and BSA certificate note
- Similar case explorer, scam detection, case strength, hyperlocal support
- Legal journey tracker and digital case locker
- Supabase-backed persistence for users, cases, evidence, and documents

## Supabase setup

1. Create a `.env` file from `.env.example`
2. In the Supabase SQL editor, run [schema.sql](/d:/My%20stuff/Passion%20work/Websites%20I%20made/Dharmadyaksha/supabase/schema.sql)
3. The backend will automatically use Supabase when `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_DEFAULT_KEY` are present

Note:
The included SQL uses permissive `anon` policies because only a publishable key was provided. That is enough to make the app work end to end, but it is not production-safe. Tighten RLS before a real deployment.

## Local development

1. Install dependencies with `npm install`
2. Copy `.env.example` to `.env`
3. Start the backend with `npm run server`
4. Start the frontend with `npm run dev`
5. Open `http://localhost:3000/`

## Docker

1. Ensure `.env` exists
2. Build and run with `docker compose up --build`
3. Open `http://localhost:3001/`
