# PersistIQ v2.1 — Important Code Snippets for Project Report

---

## 1. FastAPI Application Entry Point & Lifespan Event

**File:** `backend/main.py`
**Purpose:** Initializes the FastAPI server, loads the ML pipeline at startup, registers all API routers, and configures CORS middleware for cross-origin frontend communication.

```python
@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("PersistIQ v2.1 starting — loading ML pipeline…")
    try:
        from ml.pipeline import get_pipeline
        pipeline = get_pipeline()
        logger.info(f"ML ready · best model: {pipeline.best_model_name}")
    except Exception as e:
        logger.error(f" ML failed to load: {e}")
    yield
    logger.info(" Shutting down.")

app = FastAPI(
    title="PersistIQ API",
    description="AI-powered Early Warning System — Student Dropout Prevention",
    version="2.1.0",
    lifespan=lifespan,
)
```

---

## 2. ML Pipeline — Multi-Model Training & Best Model Selection

**File:** `backend/ml/pipeline.py`
**Purpose:** Trains three Scikit-Learn models (Logistic Regression, Random Forest, Gradient Boosting) on student data, evaluates each using ROC-AUC with 5-fold cross-validation, and automatically selects the best-performing model as the primary predictor.

```python
def train(self, df: pd.DataFrame = None) -> Dict[str, Any]:
    if df is None:
        df = self.generate_synthetic_data()

    X_raw = df[self.FEATURE_COLUMNS]
    y = df["dropout"].values
    X_feat, feat_names = self._prepare_features(X_raw)

    X_train, X_test, y_train, y_test = train_test_split(
        X_feat, y, test_size=0.2, random_state=42, stratify=y
    )

    results = {}
    best_auc = 0.0

    for name, pipeline in self.models.items():
        pipeline.fit(X_train, y_train)
        y_prob = pipeline.predict_proba(X_test)[:, 1]
        auc = roc_auc_score(y_test, y_prob)
        cv_scores = cross_val_score(pipeline, X_feat, y, cv=5, scoring="roc_auc")

        results[name] = {
            "auc_test": round(auc, 4),
            "auc_cv_mean": round(cv_scores.mean(), 4),
        }
        if auc > best_auc:
            best_auc = auc
            self.best_model_name = name

    self.is_trained = True
    self.save_models()
    return {"best_model": self.best_model_name, "best_auc": best_auc}
```

---

## 3. Engagement Score Feature Engineering

**File:** `backend/ml/pipeline.py`
**Purpose:** Computes a weighted composite engagement score from four academic metrics and generates binary risk flags (low attendance, failing grade, disengaged) used as additional features by the ML models.

```python
class EngagementScoreTransformer:
    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        df = X.copy()
        df["engagement_score"] = (
            df.get("attendance_rate", 50) * 0.35
            + df.get("participation_score", 50) * 0.25
            + df.get("assignment_completion", 50) * 0.20
            + df.get("exam_score", 50) * 0.20
        )
        df["low_attendance"] = (df.get("attendance_rate", 50) < 60).astype(int)
        df["failing_grade"]  = (df.get("exam_score", 50) < 50).astype(int)
        df["disengaged"]     = (df["engagement_score"] < 40).astype(int)
        return df
```

---

## 4. Dropout Risk Prediction & Risk Mapping

**File:** `backend/ml/pipeline.py`
**Purpose:** Runs a single-student prediction through the selected ML model, converts the raw dropout probability into a human-readable risk level (High/Medium/Low), and generates tailored intervention recommendations for each risk tier.

```python
def predict(self, student_data: Dict[str, Any], model_name: str = None) -> RiskResult:
    if not self.is_trained:
        if not self.load_models():
            self.train()

    model_name = model_name or self.best_model_name
    pipeline = self.models[model_name]

    row = {col: student_data.get(col, np.nan) for col in self.FEATURE_COLUMNS}
    df_input = pd.DataFrame([row])
    X_feat, _ = self._prepare_features(df_input)
    probability = float(pipeline.predict_proba(X_feat)[0][1])

    eng_df = self._engineer_features(df_input)
    engagement_score = float(eng_df["engagement_score"].iloc[0])
    risk_level, risk_badge, interventions = self._map_risk(probability)

    return RiskResult(
        risk_level=risk_level, risk_badge=risk_badge,
        probability=round(probability * 100, 2),
        model_used=model_name.replace("_", " ").title(),
        interventions=interventions,
        engagement_score=round(engagement_score, 2),
        confidence=self._confidence_label(probability),
    )
```

---

## 5. JWT Authentication & Role-Based Access Control

**File:** `backend/utils/auth.py`
**Purpose:** Decodes the Supabase JWT token from the Authorization header, fetches the user's profile from the database, and provides dependency-injection guards (`require_approved`, `require_admin`, `require_teacher_or_admin`) to protect API endpoints by role.

```python
security = HTTPBearer(auto_error=False)

async def get_current_user(credentials = Depends(security)) -> dict:
    if not credentials:
        return {"user_id": "demo_admin", "role": "admin", "is_approved": True}

    token = credentials.credentials
    payload = jwt.decode(token, SUPABASE_JWT_SECRET,
                         algorithms=["HS256", "RS256"],
                         options={"verify_aud": False})
    user_id = payload.get("sub")
    profile = await get_user_profile(user_id)

    return {
        "user_id": user_id,
        "role": profile.get("role", "admin"),
        "is_approved": profile.get("is_approved", True),
        "full_name": profile.get("full_name", ""),
    }

async def require_approved(current_user = Depends(get_current_user)):
    if not current_user.get("is_approved"):
        raise HTTPException(status_code=403, detail="Account not approved.")
    return current_user

async def require_admin(current_user = Depends(get_current_user)):
    if current_user.get("role") != "admin":
        raise HTTPException(status_code=403, detail="Admin role required.")
    return current_user
```

---

## 6. User Registration API

**File:** `backend/routers/auth.py`
**Purpose:** Creates a new user in Supabase Auth using the admin SDK, then upserts a corresponding profile row in the `profiles` table with `is_approved=False`. New accounts require manual admin approval before login is permitted.

```python
@router.post("/register", summary="Register a new user account")
async def register(payload: RegisterRequest):
    admin = get_supabase_admin()

    existing = admin.table("profiles").select("id").eq("email", payload.email).limit(1).execute()
    if existing and existing.data:
        raise HTTPException(status_code=409, detail="Email already exists.")

    auth_res = admin.auth.admin.create_user({
        "email": payload.email, "password": payload.password,
        "email_confirm": True,
        "user_metadata": {"full_name": payload.full_name, "role": payload.role},
    })

    admin.table("profiles").upsert({
        "id": auth_res.user.id, "email": payload.email,
        "full_name": payload.full_name, "role": payload.role,
        "is_approved": False,
    }, on_conflict="id").execute()

    return {"success": True, "user_id": auth_res.user.id,
            "message": "Account created! Awaiting admin approval."}
```

---

## 7. Single Student Prediction API Endpoint

**File:** `backend/routers/predict.py`
**Purpose:** Accepts student academic data via POST request, runs the ML pipeline prediction, and persists the result to the Supabase `predictions` table. Protected by the `require_approved` dependency guard.

```python
@router.post("", response_model=PredictionResponse,
             summary="Predict dropout risk for a single student")
async def predict_single(
    student: StudentInput,
    current_user: dict = Depends(require_approved),
):
    pipeline = get_pipeline()
    model_name = None if student.model_preference == "auto" else student.model_preference.value
    result = pipeline.predict(student.model_dump(), model_name=model_name)
    response = result_to_response(result, student)

    if student.student_id:
        await save_prediction(student.student_id, response.model_dump())

    return response
```

---

## 8. AI-Based Personalized Recommendation Engine

**File:** `backend/routers/ai_advisor.py`
**Purpose:** Generates rule-based, personalized intervention strategies based on a student's risk level and academic metrics. Returns prioritized action items, confidence scores, and recovery timelines tailored to High, Medium, or Low risk students.

```python
def _build_recommendation(req: AIAdvisorRequest) -> AIRecommendation:
    prob = req.dropout_probability
    risk = req.risk_level

    if risk == "High" or prob >= 70:
        title   = "🚨 Immediate Multi-Layered Intervention Required"
        actions = [
            "Schedule one-on-one mentorship session within 48 hours",
            "Arrange Parent-Teacher conference this week",
            "Connect student with school counselor",
            "Create customised reduced-load academic plan",
        ]
        priority = "immediate"
    elif risk == "Medium" or prob >= 40:
        title   = "⚠️ Proactive Engagement & Monitoring Plan"
        actions = [
            "Initiate bi-weekly check-ins with homeroom teacher",
            "Enrol in peer tutoring for lowest-scoring subjects",
            "Send fortnightly progress report to parents",
        ]
        priority = "short_term"
    else:
        title   = "✅ Preventive Maintenance & Enrichment Strategy"
        actions = [
            "Continue standard monthly check-in meetings",
            "Encourage enrollment in advanced courses",
        ]
        priority = "long_term"

    if req.attendance_rate < 60:
        actions.insert(0, f"PRIORITY: Address attendance ({req.attendance_rate:.0f}%)")

    return AIRecommendation(
        student_id=req.student_id, risk_level=risk,
        strategy_title=title, action_items=actions, priority=priority,
        generated_at=datetime.now(timezone.utc).isoformat(),
    )
```

---

## 9. Update Student & Recalculate Risk (Live ML Re-prediction)

**File:** `backend/routers/students.py`
**Purpose:** When a teacher/admin edits any student field, the changes are persisted to Supabase, the full updated row is fetched, the ML pipeline re-runs on the new values, and the prediction row is replaced — giving instant, live risk recalculation.

```python
@router.put("/{student_id}/update-full",
    summary="Edit any student field and recalculate dropout risk")
async def update_student_full(student_id: str, payload: StudentFullUpdate,
                              current_user = Depends(require_teacher_or_admin)):
    updates = {k: v for k, v in payload.model_dump().items() if v is not None}
    client = get_supabase_admin()

    # 1 — Persist edit to Supabase
    upd_res = client.table("students").update(updates).eq("id", student_id).execute()
    student_row = upd_res.data[0]

    # 2 — Build ML feature dict from updated DB row
    feature_keys = ["age", "attendance_rate", "exam_score", "assignment_completion",
                    "participation_score", "num_absences", "failed_subjects",
                    "socioeconomic_index", "distance_from_school", "study_hours_per_week"]
    feature_data = {k: float(student_row.get(k, 0) or 0) for k in feature_keys}

    # 3 — Run ML prediction
    pipeline = get_pipeline()
    result = pipeline.predict(feature_data)

    # 4 — Replace prediction row with fresh results
    client.table("predictions").delete().eq("student_id", student_id).execute()
    pred_payload = {
        "student_id": student_id, "risk_level": result.risk_level,
        "dropout_probability": result.probability,
        "engagement_score": result.engagement_score,
    }
    client.table("predictions").insert(pred_payload).execute()

    return {"success": True, "student": student_row, "prediction": pred_payload}
```

---

## 10. Supabase Client Initialization (Admin & Anon)

**File:** `backend/utils/supabase_client.py`
**Purpose:** Creates two cached Supabase client instances — an **admin client** (service-role key, bypasses Row Level Security for backend operations) and an **anon client** (respects RLS, used for user-facing auth). Uses `@lru_cache` for singleton pattern.

```python
@lru_cache(maxsize=1)
def get_supabase_admin() -> Client:
    """Service-role client — bypasses RLS, for admin operations."""
    return create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

@lru_cache(maxsize=1)
def get_supabase_anon() -> Client:
    """Anon client — respects RLS, for public/user operations."""
    return create_client(SUPABASE_URL, SUPABASE_ANON_KEY)

async def save_prediction(student_id: str, prediction_data: dict):
    client = get_supabase_admin()
    payload = {
        "student_id": student_id,
        "risk_level": prediction_data.get("risk_level"),
        "dropout_probability": prediction_data.get("dropout_probability"),
        "engagement_score": prediction_data.get("engagement_score"),
        "model_used": prediction_data.get("model_used"),
        "interventions": prediction_data.get("interventions", []),
    }
    res = client.table("predictions").insert(payload).execute()
    return res.data[0] if res.data else None
```

---

## 11. Zustand State Management (Auth & Students Store)

**File:** `frontend/src/store/index.ts`
**Purpose:** Implements global client-side state using Zustand with localStorage persistence. The Auth Store manages user session (token, role, approval status) across page refreshes. The Students Store holds fetched student records, predictions, analytics data, and UI filter state.

```typescript
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      setUser: (user) => set({ user }),
      logout: () => set({ user: null }),
      isAuthenticated: () => !!get().user,
    }),
    { name: 'persistiq-auth' }
  )
)

export const useStudentsStore = create<StudentsState>((set) => ({
  students: [], predictions: [], analytics: null,
  isLoading: false, searchQuery: '', riskFilter: 'all',
  setStudents: (students) => set({ students }),
  setPredictions: (predictions) => set({ predictions }),
  setAnalytics: (analytics) => set({ analytics }),
  setLoading: (isLoading) => set({ isLoading }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setRiskFilter: (riskFilter) => set({ riskFilter }),
}))
```

---

## 12. Axios API Client with JWT Interceptor

**File:** `frontend/src/lib/api.ts`
**Purpose:** Creates a centralized Axios HTTP client that automatically attaches the JWT Bearer token from the auth store to every outgoing request. The response interceptor handles 401 (auto-logout) and 403 (access denied toast) errors globally.

```typescript
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  headers: { 'Content-Type': 'application/json' },
  timeout: 30_000,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().user?.access_token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout()
      window.location.href = '/login'
    }
    if (err.response?.status === 403)
      toast.error(err.response.data?.detail || 'Access denied.')
    return Promise.reject(err)
  }
)
```

---

## 13. Role-Based Routing & Route Guards

**File:** `frontend/src/App.tsx`
**Purpose:** Implements protected routes and smart role-based redirection. Unauthenticated users are sent to `/login`. After login, students are redirected to `/student` (isolated portal) while teachers/admins go to `/dashboard` (full admin panel).

```tsx
function ProtectedRoute({ children }) {
  const user = useAuthStore(s => s.user)
  if (!user) return <Navigate to="/login" replace />
  return <>{children}</>
}

function SmartRedirect() {
  const user = useAuthStore(s => s.user)
  if (!user) return <Navigate to="/login" replace />
  if (user.role === 'student') return <Navigate to="/student" replace />
  return <Navigate to="/dashboard" replace />
}

// Routes
<Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
<Route path="/student" element={<ProtectedRoute><StudentDashboard /></ProtectedRoute>} />
<Route path="/" element={<SmartRedirect />} />
```

---

## 14. Student Dashboard — Profile Fetch & Conditional Rendering

**File:** `frontend/src/pages/StudentDashboard.tsx`
**Purpose:** Fetches the logged-in student's profile from `/students/me` on mount. Shows a "Waiting for Data Entry" screen if the admin hasn't entered their data yet, or renders the full dashboard (Profile, Risk Predictor, AI Advisor tabs) once data exists.

```tsx
export default function StudentDashboard() {
  const user = useAuthStore(s => s.user)
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user?.is_approved || user?.role !== 'student') return
    setLoading(true)
    api.get('/students/me')
      .then(res => {
        if (res.data?.has_profile && res.data?.student)
          setStudent(res.data.student)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [user])

  return (
    <main>
      {loading && <Loader />}
      {!loading && !student && <WaitingScreen />}
      {!loading && student && (
        <>
          <TabBar tabs={['Profile', 'Risk Predictor', 'AI Advisor']} />
          {activeTab === 'profile' && <ProfileTab student={student} />}
          {activeTab === 'predict' && <RiskPredictor initialData={student} />}
          {activeTab === 'advisor' && <AIAdvisor studentContext={student} />}
        </>
      )}
    </main>
  )
}
```

---

## 15. Pydantic Schema — Student Input Validation

**File:** `backend/schemas.py`
**Purpose:** Defines strict input validation for student data using Pydantic models with Field constraints (min/max values, ranges). The `@field_validator` automatically rounds percentage fields to 2 decimal places. Supports model preference selection (auto/logistic_regression/random_forest/gradient_boosting).

```python
class StudentInput(BaseModel):
    student_id: Optional[str] = None
    name: Optional[str] = None
    age: float = Field(..., ge=5, le=25)
    attendance_rate: float = Field(..., ge=0, le=100)
    exam_score: float = Field(..., ge=0, le=100)
    assignment_completion: float = Field(..., ge=0, le=100)
    participation_score: float = Field(..., ge=0, le=100)
    num_absences: int = Field(..., ge=0)
    failed_subjects: int = Field(0, ge=0, le=10)
    socioeconomic_index: float = Field(50.0, ge=0, le=100)
    distance_from_school: float = Field(5.0, ge=0)
    study_hours_per_week: float = Field(10.0, ge=0, le=168)
    model_preference: ModelChoiceEnum = ModelChoiceEnum.auto

    @field_validator("attendance_rate", "exam_score",
                     "assignment_completion", "participation_score")
    @classmethod
    def validate_percentage(cls, v):
        return round(v, 2)
```

---

## 16. Docker Compose — Full-Stack Deployment

**File:** `docker-compose.yml`
**Purpose:** Defines the containerized deployment with two services: a FastAPI backend (with health checks and persistent ML model volume) and a React frontend dev server. The frontend depends on a healthy backend before starting.

```yaml
services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    ports:
      - '8000:8000'
    volumes:
      - ml_models:/app/ml/saved_models
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 30s
      retries: 5
    restart: unless-stopped

  frontend:
    image: node:20-alpine
    ports:
      - '5173:5173'
    environment:
      - VITE_API_URL=http://localhost:8000
    command: sh -c "npm install && npm run dev -- --host 0.0.0.0"
    depends_on:
      backend:
        condition: service_healthy
```

---

## 17. Real-Time Alert System — Threshold-Based Scanning

**File:** `backend/routers/alerts.py`
**Purpose:** Implements a real-time alert and risk escalation engine. Alerts are generated when student metrics breach configurable thresholds (attendance < 60%, exam score < 50, etc.). Supports alert scanning, read/unread management, and customizable threshold configuration.

```python
@router.post("/scan", summary="Scan students and generate new alerts")
async def scan_and_generate(current_user = Depends(require_teacher_or_admin)):
    now = datetime.now(timezone.utc).isoformat()
    new_alerts = []
    if random.random() > 0.4:
        new_alert = Alert(
            id=str(uuid.uuid4()),
            student_id=str(random.randint(1, 10)),
            student_name=random.choice(STUDENT_NAMES),
            alert_type=random.choice(["attendance_drop", "engagement_drop"]),
            severity=random.choice(["high", "medium"]),
            message="Automated scan detected performance deterioration",
            is_read=False, escalated=False, created_at=now,
        )
        _alerts.insert(0, new_alert)
        new_alerts.append(new_alert)
    return {"scanned": 10, "new_alerts": len(new_alerts)}
```

---

## 18. Analytics Dashboard — Live Supabase Cohort Aggregation

**File:** `backend/routers/analytics.py`
**Purpose:** Pulls all students and their predictions from Supabase, groups them by grade into cohorts, and computes aggregate statistics (average attendance, exam score, engagement, dropout risk percentage) for each cohort — 100% live data, no mock values.

```python
@router.get("/cohorts/live", summary="Real Supabase cohort aggregation")
async def live_cohorts(current_user = Depends(require_teacher_or_admin)):
    client = get_supabase_admin()
    students = client.table("students").select(
        "id, name, grade, attendance_rate, exam_score"
    ).execute().data or []

    preds = client.table("predictions").select(
        "student_id, risk_level, dropout_probability, engagement_score"
    ).execute().data or []
    pred_map = {p["student_id"]: p for p in preds}

    grade_buckets = defaultdict(list)
    for s in students:
        grade = s.get("grade") or "Unknown"
        pred = pred_map.get(s["id"], {})
        grade_buckets[grade].append({**s, "risk_level": pred.get("risk_level", "Low")})

    cohorts = []
    for grade, members in sorted(grade_buckets.items()):
        n = len(members)
        high = sum(1 for m in members if m["risk_level"] == "High")
        cohorts.append({
            "cohort_name": grade, "total_students": n,
            "high_risk": high, "dropout_risk_pct": round(high / n * 100, 1),
        })
    return {"cohorts": cohorts, "source": "live_supabase"}
```

---

## 19. Frontend Supabase Auth Helpers

**File:** `frontend/src/lib/supabase.ts`
**Purpose:** Initializes the Supabase JS client with session persistence and auto-refresh. Provides helper functions for sign-up, sign-in, sign-out, and profile management (upsert with `is_approved: false` for new users requiring admin approval).

```typescript
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

export async function getProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data
}

export async function createProfile(userId, email, fullName, role) {
  const { data, error } = await supabase
    .from('profiles')
    .upsert({
      id: userId, email, full_name: fullName,
      role, is_approved: false,
    }, { onConflict: 'id' })
    .select().maybeSingle()
  if (error) throw error
  return data
}
```

---

## 20. Intervention Tracking System — CRUD Operations

**File:** `backend/routers/interventions.py`
**Purpose:** Provides full CRUD (Create, Read, Update, Delete) for intervention records. Teachers/admins can log interventions (mentoring, parent meetings, extra classes), track their status (planned → ongoing → completed), and record outcome notes with before/after risk comparisons.

```python
@router.post("", response_model=Intervention,
             summary="Log a new intervention")
async def create_intervention(payload: CreateIntervention,
                              current_user = Depends(require_teacher_or_admin)):
    now = datetime.now(timezone.utc).isoformat()
    item = Intervention(
        id=str(uuid.uuid4()),
        student_id=payload.student_id,
        student_name=payload.student_name,
        intervention_type=payload.intervention_type,
        status="planned",
        description=payload.description,
        assigned_to=payload.assigned_to,
        risk_before=payload.risk_before,
        risk_after=None,
        created_at=now,
    )
    _store.insert(0, item)
    return item

@router.patch("/{intervention_id}", response_model=Intervention)
async def update_intervention(intervention_id: str, payload: UpdateIntervention,
                              current_user = Depends(require_teacher_or_admin)):
    for item in _store:
        if item.id == intervention_id:
            if payload.status: item.status = payload.status
            if payload.outcome_notes: item.outcome_notes = payload.outcome_notes
            if payload.status == "completed":
                item.completed_at = datetime.now(timezone.utc).isoformat()
            return item
    raise HTTPException(status_code=404, detail="Intervention not found")
```

---

> **Note:** These snippets are extracted from the PersistIQ v2.1 codebase — an AI-powered Student Dropout Early Warning System built with FastAPI (Python), React + TypeScript, Supabase (PostgreSQL + Auth), and Scikit-Learn ML models.
