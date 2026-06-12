# PersistIQ — Student Dropout Prediction & Intervention System

> **Production-ready student retention intelligence platform** powered by a multi-model ML pipeline, FastAPI backend, React + Tailwind frontend, and Supabase for auth & database.

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Quick Start (Local)](#quick-start-local)
5. [Supabase Setup](#supabase-setup)
6. [Backend (FastAPI)](#backend-fastapi)
7. [ML Pipeline](#ml-pipeline)
8. [Frontend (React)](#frontend-react)
9. [Authentication & Approval Gate](#authentication--approval-gate)
10. [Deployment](#deployment)
11. [API Reference](#api-reference)
12. [Environment Variables](#environment-variables)

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        PersistIQ EWS                            │
│                                                                  │
│  ┌──────────────┐     HTTPS      ┌──────────────────────────┐  │
│  │  React/Vite  │ ◄────────────► │  FastAPI (Render/Docker) │  │
│  │  (Vercel)    │                │                          │  │
│  │  Port 5173   │                │  ┌─────────────────────┐ │  │
│  └──────────────┘                │  │  ML Pipeline        │ │  │
│                                  │  │  • Logistic Reg.    │ │  │
│  ┌──────────────┐                │  │  • Random Forest    │ │  │
│  │  Supabase    │ ◄────────────► │  │  • Gradient Boost   │ │  │
│  │  • Auth      │  service_role  │  └─────────────────────┘ │  │
│  │  • Postgres  │                │                          │  │
│  │  • RLS       │                │  joblib models cached    │  │
│  └──────────────┘                └──────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18, Vite, TypeScript, Tailwind CSS, Recharts, Zustand, React Router |
| **Backend** | FastAPI, Uvicorn, Pydantic v2, Python-JOSE |
| **ML** | Scikit-learn (LR + RF + GB), NumPy, Pandas, Joblib |
| **Database** | Supabase (PostgreSQL) |
| **Auth** | Supabase Auth + JWT validation in FastAPI |
| **Deployment** | Vercel (frontend) · Render / Docker (backend) |

---

## Project Structure

```
persistiq/
├── backend/
│   ├── main.py                    # FastAPI app + lifespan
│   ├── schemas.py                 # Pydantic request/response models
│   ├── requirements.txt
│   ├── Dockerfile
│   ├── .env.example
│   ├── ml/
│   │   ├── pipeline.py            # Multi-model ML training & inference
│   │   └── saved_models/          # joblib artifacts (git-ignored)
│   ├── routers/
│   │   ├── predict.py             # POST /predict, /predict/batch, /predict/train
│   │   ├── admin.py               # GET /admin/users, PATCH /admin/approve/{id}
│   │   └── analytics.py           # GET /analytics
│   ├── utils/
│   │   ├── supabase_client.py     # Supabase admin/anon clients + helpers
│   │   └── auth.py                # JWT decode + role guards (Depends)
│   └── tests/
│       └── test_pipeline.py       # pytest unit tests
│
├── frontend/
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   ├── vercel.json
│   ├── .env.example
│   └── src/
│       ├── main.tsx
│       ├── App.tsx                # Router + Toaster
│       ├── index.css              # Tailwind + CSS variables (light/dark)
│       ├── store/
│       │   └── index.ts           # Zustand: auth, theme, UI, students
│       ├── lib/
│       │   ├── api.ts             # Axios instance + API methods
│       │   ├── supabase.ts        # Supabase client + auth helpers
│       │   └── utils.ts           # cn(), risk helpers, mock data
│       ├── pages/
│       │   ├── AuthPage.tsx       # Login + Signup + Demo login
│       │   └── DashboardPage.tsx  # Main shell (routes between tabs)
│       └── components/
│           ├── dashboard/
│           │   ├── Sidebar.tsx          # Collapsible nav + role-filtered items
│           │   ├── Topbar.tsx           # Theme toggle + user avatar
│           │   ├── StatsCards.tsx       # 4 KPI stat cards
│           │   ├── StudentTable.tsx     # Searchable/sortable/filterable table
│           │   ├── RiskPredictor.tsx    # ML prediction form + result card
│           │   └── StudentDetailModal.tsx
│           ├── admin/
│           │   └── AdminPanel.tsx       # User approval + role management
│           └── charts/
│               └── Charts.tsx           # Pie, Line, Bar charts (Recharts)
│
└── supabase/
    └── migrations/
        ├── 001_initial_schema.sql  # Tables: profiles, students, predictions
        ├── 002_rls_policies.sql    # Row Level Security policies
        └── 003_seed_data.sql       # 20 sample students + predictions
```

---

## Quick Start (Local)

### Prerequisites
- Python 3.11+
- Node.js 20+
- A Supabase project (free tier works)

### 1. Clone & configure

```bash
git clone https://github.com/your-org/persistiq.git
cd persistiq

# Backend env
cp backend/.env.example backend/.env
# Edit backend/.env with your Supabase credentials

# Frontend env
cp frontend/.env.example frontend/.env
# Edit frontend/.env with your Supabase URL and anon key
```

### 2. Backend

```bash
cd backend
python -m venv venv
source venv/bin/activate          # Windows: venv\Scripts\activate
pip install -r requirements.txt

# Train models on first run (takes ~30s)
# Windows: Use .\venv\Scripts\python.exe instead of python
.\venv\Scripts\python.exe -c "from ml.pipeline import get_pipeline; get_pipeline()"

# Start the server
uvicorn main:app --reload --port 8000
```

The API is now live at `http://localhost:8000` — visit `/docs` for Swagger UI.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

### 4. Docker (both services)

```bash
# From project root
docker-compose up --build
```

---

## Supabase Setup

### Step 1 — Run migrations (in order)

In your Supabase dashboard → **SQL Editor**, run each migration file:

```
supabase/migrations/001_initial_schema.sql   ← Tables + auto-profile trigger
supabase/migrations/002_rls_policies.sql     ← Row Level Security
supabase/migrations/003_seed_data.sql        ← Sample data (optional)
```

### Step 2 — Create the Admin account (Narayan)

1. Go to **Supabase → Authentication → Users → Create User**
2. Enter: `email = narayan@persistiq.edu`, set a strong password
3. In **SQL Editor**, run:

```sql
UPDATE public.profiles
SET role = 'admin', is_approved = true
WHERE email = 'narayan@persistiq.edu';
```

> ⚠️ All other accounts have `is_approved = false` by default and are blocked until Narayan approves them in the Admin Panel.

### Step 3 — Collect your credentials

From **Project Settings → API**:

| Variable | Where to find |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | `anon` key |
| `SUPABASE_SERVICE_ROLE_KEY` | `service_role` key (keep secret!) |
| `SUPABASE_JWT_SECRET` | JWT Settings → JWT Secret |

---

## Backend (FastAPI)

### Routes

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| `GET` | `/` | — | Health & version info |
| `GET` | `/health` | — | ML + Supabase status |
| `POST` | `/predict` | ✅ Approved | Single student risk prediction |
| `POST` | `/predict/batch` | ✅ Approved | Batch prediction (≤500 students) |
| `POST` | `/predict/train` | 🔐 Admin | Retrain ML models |
| `GET` | `/analytics` | ✅ Approved | Dashboard analytics data |
| `GET` | `/admin/users` | 🔐 Admin | List all users |
| `PATCH` | `/admin/approve/{id}` | 🔐 Admin | Toggle `is_approved` |
| `PATCH` | `/admin/role/{id}` | 🔐 Admin | Change user role |
| `DELETE` | `/admin/users/{id}` | 🔐 Admin | Delete user |

### Auth flow

```
Client → Bearer JWT → FastAPI → jose.decode(JWT, SUPABASE_JWT_SECRET)
                              → get_user_profile(user_id) from Supabase
                              → check is_approved=true
                              → check role if admin route
```

---

## ML Pipeline

### Models

| Model | Description | Typical AUC |
|-------|-------------|-------------|
| **Logistic Regression** | Baseline linear model, highly interpretable | 0.82–0.86 |
| **Random Forest** | Ensemble, provides feature importances | 0.90–0.93 |
| **Gradient Boosting** | Primary model (best AUC), selected automatically | 0.92–0.96 |

### Features used

```python
FEATURE_COLUMNS = [
    "attendance_rate",        # Weight: 35% in engagement score
    "exam_score",             # Weight: 20%
    "assignment_completion",  # Weight: 20%
    "participation_score",    # Weight: 25%
    "num_absences",
    "failed_subjects",
    "socioeconomic_index",
    "distance_from_school",
    "age",
    "study_hours_per_week",
]

# Engineered features added automatically:
# + engagement_score      (weighted composite)
# + low_attendance        (binary: attendance_rate < 60)
# + failing_grade         (binary: exam_score < 50)
# + disengaged            (binary: engagement_score < 40)
```

### Engagement Score Formula

```
Engagement = (Attendance × 0.35) + (Participation × 0.25)
           + (Assignments × 0.20) + (Exam Score × 0.20)
```

### Risk Mapping

| Probability | Risk Level | Badge |
|---|---|---|
| ≥ 70% | High | 🔴 High Risk |
| 40% – 69% | Medium | 🟡 Medium Risk |
| < 40% | Low | 🟢 Low Risk |

### Intervention Engine

**High Risk** → Mentorship + Parent-Teacher Meeting + Extra Assignments + Counselor  
**Medium Risk** → Weekly Monitoring + Peer Tutoring + Bi-weekly Progress Reports  
**Low Risk** → Standard Tracking + Monthly Check-in + Extracurriculars

---

## Frontend (React)

### Pages & Components

| Component | Purpose |
|---|---|
| `AuthPage` | Login / Signup with manual approval notice |
| `DashboardPage` | Main shell — routes between tabs via Zustand |
| `Sidebar` | Collapsible navigation, role-filtered menu items |
| `Topbar` | ☀️/🌙 theme toggle, notifications, user avatar |
| `StatsCards` | 4 KPI cards: Total Students, High Risk, Avg Engagement, Model |
| `StudentTable` | Searchable, filterable (by risk), sortable, paginated |
| `RiskPredictor` | Full ML prediction form with live result card |
| `AdminPanel` | User approval table + role selector |
| `Charts` | `RiskPieChart`, `PerformanceTrendChart`, `FeatureImportanceChart` |
| `StudentDetailModal` | Metric bars + intervention list overlay |

### Theme System

- **Default**: Light mode (`bg-slate-50` base, `bg-white` cards, `text-blue-600` primary)
- **Dark mode**: Toggle via ☀️/🌙 button in Topbar — persisted in localStorage via Zustand
- **CSS variables**: `--bg-base`, `--bg-card`, `--text-primary`, `--border`, `--accent-blue`

---

## Authentication & Approval Gate

### Registration Flow

```
User signs up ──► Supabase Auth (stores user)
                ──► DB trigger auto-creates profiles row
                    with is_approved = FALSE
                ──► User sees "Pending approval" block
                ──► Narayan (admin) logs into Admin Panel
                ──► Clicks ✓ Approve → PATCH /admin/approve/{id}
                ──► is_approved = TRUE → user can now log in
```

### Security Notes

- Admin role is **excluded from the signup dropdown** — it can only be assigned via the Admin Panel or directly in Supabase SQL
- All FastAPI routes use `Depends(require_approved)` at minimum
- Admin routes use `Depends(require_admin)` which chains through `require_approved`
- The Supabase `service_role` key is never exposed to the frontend

---

## Deployment

### Backend → Render

1. Push `backend/` to a GitHub repo
2. Create a new **Web Service** on [render.com](https://render.com)
3. Set:
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
4. Add all environment variables from `backend/.env.example`
5. Set **ALLOWED_ORIGINS** to your Vercel URL

```bash
# Or deploy via Docker:
docker build -t persistiq-backend ./backend
docker run -p 8000:8000 --env-file ./backend/.env persistiq-backend
```

### Frontend → Vercel

```bash
cd frontend
npx vercel --prod
```

Or connect your GitHub repo to Vercel and set:

| Variable | Value |
|---|---|
| `VITE_SUPABASE_URL` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Your Supabase anon key |
| `VITE_API_URL` | Your Render backend URL (e.g. `https://persistiq-backend.onrender.com`) |

### Connect Backend → Supabase Cloud

In `backend/.env` on Render, set:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # From Supabase Settings > API > service_role
SUPABASE_JWT_SECRET=your-jwt-secret  # From Supabase Settings > API > JWT Settings
```

The backend uses the **service role key** server-side (bypasses RLS for admin operations). This key is **never** sent to the browser.

---

## API Reference

### POST `/predict`

```json
// Request
{
  "name": "Priya Sharma",
  "age": 16,
  "attendance_rate": 42.0,
  "exam_score": 38.5,
  "assignment_completion": 35.0,
  "participation_score": 40.0,
  "num_absences": 48,
  "failed_subjects": 3,
  "socioeconomic_index": 22.0,
  "distance_from_school": 18.5,
  "study_hours_per_week": 4.0,
  "model_preference": "auto"
}

// Response
{
  "student_id": null,
  "name": "Priya Sharma",
  "risk_level": "High",
  "risk_badge": "🔴 High Risk",
  "dropout_probability": 84.21,
  "engagement_score": 38.80,
  "model_used": "Gradient Boosting",
  "confidence": "High",
  "interventions": [
    "Immediate one-on-one mentorship sessions",
    "Schedule Parent-Teacher Meeting within 1 week",
    "Assign supplementary exercises & extra assignments",
    "Connect with school counselor",
    "Consider modified academic plan"
  ],
  "timestamp": "2024-11-15T09:30:00Z"
}
```

---

## Environment Variables

### Backend (`backend/.env`)

```env
SUPABASE_URL=https://xxx.supabase.co
SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...   # Keep secret!
SUPABASE_JWT_SECRET=your-secret
ENV=production
PORT=8000
ALLOWED_ORIGINS=https://persistiq.vercel.app
```

### Frontend (`frontend/.env`)

```env
VITE_SUPABASE_URL=https://xxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJ...
VITE_API_URL=https://persistiq-backend.onrender.com
```

---

## Running Tests

```bash
cd backend
source venv/bin/activate
pytest tests/ -v --tb=short

# Expected output:
# tests/test_pipeline.py::TestMLPipeline::test_training_runs_successfully PASSED
# tests/test_pipeline.py::TestMLPipeline::test_predict_high_risk_student PASSED
# tests/test_pipeline.py::TestSchemas::test_role_enum_excludes_admin PASSED
# tests/test_pipeline.py::TestRiskBoundaries::test_exactly_70_percent_is_high PASSED
# ... 12 tests total
```

---

## License

MIT © PersistIQ 2026
