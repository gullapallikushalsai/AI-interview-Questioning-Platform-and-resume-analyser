# SaInterview — AI-Powered Mock Interview Platform

A full-stack web app that interviews you for a **specific job role** across two rounds,
with a **real coding compiler** (test cases, multiple languages, instant execution — like
Amazon/HackerRank-style OA platforms), grades every answer live using an LLM on **Groq**,
and gives you a hiring-style report.

- **Round 1 — Technical**: a configurable number of real coding questions (with a live
  compiler, sample + hidden test cases, and a language of your choice) plus 5 role-knowledge
  questions.
- **Round 2 — Fit & scenarios**: 8 questions covering personal fit and job-related situations.
- Answer non-coding questions by **typing or speaking** (live browser speech-to-text).
- **Strict anti-cheat**: copy/paste, right-click, dev-tools shortcuts are blocked; the very
  first tab-switch or copy/paste attempt **immediately auto-submits the assessment** with an
  on-screen notice, and it's logged into your final report. The interview runs in fullscreen
  focus mode.
- **Dashboard** with score trend chart, history, and stats.
- **Results page** with per-question scores/feedback, strengths, weaknesses, a hiring
  recommendation, and an integrity report — exportable to PDF via the browser print dialog.
- **Resume Analyzer**: upload a resume (PDF/DOCX/TXT) against a target role and get a
  match score, matched vs. missing skills, a step-by-step learning path, resume-wording
  tips, and suggested next-step job titles — with history of past analyses.
- Clean **light green & white** design, fully responsive from mobile to desktop.

---

## Tech stack

| Layer     | Tech |
|-----------|------|
| Frontend  | React 18 (Vite), React Router, Framer Motion, Recharts, lucide-react, Axios |
| Backend   | Python, FastAPI, SQLAlchemy, JWT auth (python-jose), Passlib/bcrypt |
| Database  | SQLite (file-based, zero setup) |
| AI        | Groq API (`groq` python SDK) — question generation, answer grading, code review, resume analysis |
| Code exec | Public [Piston API](https://github.com/engineer-man/piston) — free, sandboxed, no key needed |
| Voice     | Browser Web Speech API (no audio ever leaves the browser) |

---

## Project structure

```
sainterview/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app entrypoint
│   │   ├── config.py          # env-based settings
│   │   ├── database.py        # SQLAlchemy engine/session
│   │   ├── models.py          # User, InterviewSession, Question, Answer, ResumeAnalysis
│   │   ├── schemas.py         # Pydantic request/response models
│   │   ├── auth.py            # password hashing + JWT
│   │   ├── groq_client.py     # Groq prompts: questions, grading, code review, resume analysis
│   │   ├── code_executor.py   # Piston API client for running submitted code
│   │   └── routers/
│   │       ├── auth.py        # /api/auth/*
│   │       ├── interview.py   # /api/interview/*  (incl. /code/run, /code/submit)
│   │       ├── results.py     # /api/results/*
│   │       └── resume.py      # /api/resume/* (resume analyzer)
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── pages/              # Landing, Login, Register, Dashboard, Interview, Results, ResumeAnalyzer
    │   ├── components/         # AICore orb, AnswerBox, CodeCompiler, integrity guard, voice hook, etc.
    │   ├── context/AuthContext.jsx
    │   └── styles/theme.css    # light green/white design system
    ├── index.html
    └── package.json
```

---

## 1. Get a free Groq API key

1. Go to https://console.groq.com/keys
2. Sign up (free) and create an API key.

No key is needed for code execution — the compiler uses the public Piston API, which is
free and keyless.

---

## 2. Backend setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

pip install -r requirements.txt

cp .env.example .env
# now open .env and paste your GROQ_API_KEY, and set a random JWT_SECRET_KEY

uvicorn app.main:app --reload --port 8000
```

The API now runs at `http://localhost:8000`. SQLite database file `interview.db` is
created automatically in `backend/` on first run — no manual DB setup needed.

Health check: `http://localhost:8000/api/health` → `{"status":"ok","groq_configured":true}`

> If `GROQ_API_KEY` is missing, the app still runs using built-in fallback questions and a
> neutral scoring fallback, so you can test the full flow without a key. Add the key for
> real AI-generated, role-specific questions, grading, and code review feedback.
> Code **execution** (Run/Submit in the compiler) works either way, since it doesn't use Groq.

---

## 3. Frontend setup

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. The Vite dev server proxies `/api/*` to the backend on
port 8000 (see `vite.config.js`), so no CORS configuration is needed in development.

---

## 4. Using the app

1. **Register** with your name, email, password, target job role and experience level.
2. From the **Dashboard**, start an interview: pick the job role, experience level, how
   many **coding questions** you want (0–5), and the **programming language**.
3. **Round 1** — real coding questions run in an in-browser compiler: read the problem,
   sample test cases and constraints, write your solution, hit **Run code** to check it
   against sample tests, then **Submit & next** to grade against all test cases (including
   hidden ones). The 5 knowledge questions can be answered by typing or the mic.
4. **Round 2** automatically starts after round 1 — 8 personal/job-related questions.
5. On finishing, you're taken to the **Results** page: overall score, round breakdown,
   strengths, weaknesses, a recommendation, every Q&A with AI feedback, and your
   integrity report.
6. Use **Export / Print** on the results page to save a PDF copy.

### Anti-cheat behavior

While an interview is active:
- Copy, cut, paste, and the right-click menu are disabled.
- `Ctrl/Cmd + C/V/X/U/S/P` and `F12` are blocked.
- The **very first** tab switch, window-focus loss, or copy/paste attempt **immediately
  auto-submits the assessment** — a full-screen notice explains why, then you're taken to
  your results with whatever was answered so far.
- The page requests fullscreen for focus; re-enter it anytime via the icon in the top bar.

---

## 5. Building for production

```bash
cd frontend
npm run build      # outputs static files to frontend/dist
```

Serve `frontend/dist` with any static host (Nginx, Vercel, Netlify…), and deploy
`backend/` (FastAPI + Uvicorn/Gunicorn) behind it. Update `FRONTEND_ORIGIN` in the
backend `.env` to your deployed frontend URL, and point the frontend's API base URL
at your deployed backend (edit `src/api.js` and remove reliance on the Vite dev proxy).

---

## Notes & ideas for extending this further

- Swap SQLite for Postgres by changing `DATABASE_URL` in `.env` — the SQLAlchemy models
  need no changes.
- Add an admin role to review flagged sessions across all candidates.
- Add a "retry weakest topic" mode that regenerates questions targeting your lowest-scoring
  question types from past sessions.
- Add email delivery of the PDF report on completion.
- Swap the public Piston API for a self-hosted Judge0/Piston instance for higher throughput
  and no rate limits.
