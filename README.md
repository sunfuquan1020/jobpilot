# JobPilot — AI-Powered Job Application Assistant

JobPilot is a full-stack web application that helps job seekers manage applications, parse resumes, match to jobs, and get AI coaching — all from a single local dashboard.

---

## Screenshots

| Dashboard | Resume Analysis | AI Agent |
|-----------|----------------|----------|
| ![Dashboard](../image/截屏2026-06-02%2022.55.29.png) | ![Resume](../image/resume-visualization-example.png) | ![Agent](../image/截屏2026-06-02%2022.56.43.png) |

---

## Features

- **Resume Parser** — upload PDF or DOCX; extracts name, skills, education, and experience
- **Job Matching** — TF-IDF cosine similarity + Jaccard skill overlap, scored 0–100
- **Application Tracker** — manage job applications through a Kanban-style pipeline
- **AI Career Coach** — streaming chat assistant (Ollama / Claude / OpenAI, switchable via env var)
- **Resume Visualization** — interactive charts showing skill distribution and score breakdown
- **Job Board** — browseable job listings with per-job match scores against your resume

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 |
| Charts | Recharts · D3.js |
| Backend | Python · FastAPI · SQLAlchemy (async) |
| Database | SQLite (via aiosqlite) |
| AI | Ollama (local) · Claude (Anthropic) · OpenAI |
| ML | scikit-learn (TF-IDF, cosine similarity) |

---

## Prerequisites

| Tool | Version |
|------|---------|
| Node.js | 18+ |
| Python | 3.11+ |
| npm | 9+ |

**For local AI (default):** [Ollama](https://ollama.com) must be running with a model pulled:

```bash
ollama pull gemma4:12b   # or any chat model
```

---

## Quick Start

```bash
# Clone the repo
git clone <repo-url>
cd jobpilot

# Install frontend dependencies
cd frontend && npm install && cd ..

# Create Python virtual environment
cd backend
python3 -m venv venv
./venv/bin/pip install -r requirements.txt
cd ..

# Start both services with one command
chmod +x start.sh
./start.sh
```

Then open:

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:10320
- **API Docs (Swagger):** http://localhost:10320/docs

---

## Configuration

Copy `.env.example` to `.env` inside `backend/` (the start script does this automatically on first run):

```bash
cp backend/.env.example backend/.env
```

| Variable | Default | Description |
|----------|---------|-------------|
| `AI_PROVIDER` | `ollama` | AI backend: `ollama` \| `claude` \| `openai` |
| `OLLAMA_URL` | `http://localhost:11434` | Ollama server URL |
| `OLLAMA_MODEL` | `gemma4:12b` | Model name for Ollama |
| `ANTHROPIC_API_KEY` | _(empty)_ | Required when `AI_PROVIDER=claude` |
| `OPENAI_API_KEY` | _(empty)_ | Required when `AI_PROVIDER=openai` |

**Frontend** reads `NEXT_PUBLIC_API_URL` from `frontend/.env.local` (defaults to `http://localhost:10320`).

---

## Docker (optional)

```bash
# From the jobpilot/ directory
AI_PROVIDER=ollama docker compose up --build
```

For Claude or OpenAI, pass the key:

```bash
AI_PROVIDER=claude ANTHROPIC_API_KEY=sk-... docker compose up --build
```

---

## Project Structure

```
jobpilot/
├── backend/
│   ├── main.py              # FastAPI app, CORS, lifespan seed
│   ├── database.py          # Async SQLAlchemy engine
│   ├── models/              # SQLAlchemy ORM models
│   ├── schemas/             # Pydantic request/response schemas
│   ├── routers/
│   │   ├── jobs.py          # GET /jobs, job listing & detail
│   │   ├── resumes.py       # POST /resumes/upload, resume CRUD
│   │   ├── applications.py  # Application pipeline management
│   │   ├── agent.py         # Streaming AI chat endpoint
│   │   └── profile.py       # User profile
│   ├── services/
│   │   ├── ai_agent.py      # Provider-agnostic streaming AI
│   │   ├── resume_parser.py # PDF/DOCX text & skill extraction
│   │   ├── job_matcher.py   # TF-IDF + Jaccard scoring
│   │   └── visualize_builder.py # Chart data builder
│   └── data/
│       └── jobs_seed.json   # Sample job listings
├── frontend/
│   ├── app/
│   │   ├── page.tsx         # Dashboard / home
│   │   ├── jobs/            # Job board + detail view
│   │   ├── resume/          # Resume list, upload, detail
│   │   ├── applications/    # Application tracker
│   │   ├── agent/           # AI chat interface
│   │   └── profile/         # User profile page
│   ├── components/          # Shared UI components
│   └── lib/                 # API client, utilities
├── docker-compose.yml
└── start.sh                 # One-command local dev launcher
```

---

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Service health check |
| `GET` | `/jobs` | List all jobs |
| `GET` | `/jobs/{id}` | Job detail |
| `POST` | `/resumes/upload` | Upload and parse resume |
| `GET` | `/resumes` | List parsed resumes |
| `GET` | `/resumes/{id}` | Resume detail with scores |
| `POST` | `/agent/chat` | Streaming AI chat (SSE) |
| `GET` | `/applications` | List applications |
| `POST` | `/applications` | Create application |
| `PATCH` | `/applications/{id}` | Update application status |
| `GET` | `/profile` | Get user profile |
| `PUT` | `/profile` | Update user profile |

Full interactive docs at **http://localhost:10320/docs**.

---

## AI Provider Switching

Change `AI_PROVIDER` in `backend/.env` and restart — no code changes required:

```bash
# Use Ollama (free, local, private)
AI_PROVIDER=ollama
OLLAMA_MODEL=gemma4:12b

# Use Claude (best quality)
AI_PROVIDER=claude
ANTHROPIC_API_KEY=sk-ant-...

# Use OpenAI
AI_PROVIDER=openai
OPENAI_API_KEY=sk-...
```

---

## License

MIT
