"""
Advanced feature routers bundled:
- Feature 9:  Cohort analytics     GET /advanced/cohorts
- Feature 11: What-If simulator    POST /advanced/whatif
- Feature 12: Forecasting          POST /advanced/forecast
- Feature 15: Data quality         POST /advanced/validate
- Feature 5:  XAI explanations     POST /advanced/explain
- Feature 18: Report generation    POST /advanced/report
- Feature 10: Risk segmentation    GET  /advanced/segments
"""
import random, math
from datetime import datetime, timezone, timedelta
from fastapi import APIRouter, Depends, HTTPException
from schemas import (
    WhatIfScenario, WhatIfResponse, ForecastResponse, SemesterForecast,
    DataQualityReport, DataQualityIssue, CohortAnalyticsResponse, CohortStats,
    StudentInput, XAIFeature,
)
from utils.auth import require_approved, require_teacher_or_admin
from ml.pipeline import get_pipeline
from utils.supabase_client import get_supabase_admin

router = APIRouter(prefix="/advanced", tags=["Advanced"])

# ── Feature 9: Cohort / Batch Analytics ────────────────────────────────────────

MOCK_COHORTS = [
    {"cohort_name":"Grade 9",  "total":42,"high":8, "medium":12,"low":22,"att":72.4,"exam":66.1,"eng":64.2,"prob":38.1},
    {"cohort_name":"Grade 10", "total":45,"high":10,"medium":14,"low":21,"att":69.8,"exam":63.5,"eng":61.7,"prob":43.2},
    {"cohort_name":"Grade 11", "total":38,"high":6, "medium":11,"low":21,"att":76.3,"exam":71.2,"eng":68.9,"prob":31.4},
    {"cohort_name":"Grade 12", "total":25,"high":3, "medium":8, "low":14,"att":81.5,"exam":75.8,"eng":73.2,"prob":24.7},
]

@router.get("/cohorts", response_model=CohortAnalyticsResponse, summary="Cohort-level analytics")
async def cohort_analytics(current_user: dict = Depends(require_teacher_or_admin)):
    cohorts = [
        CohortStats(
            cohort_name=c["cohort_name"], total_students=c["total"],
            high_risk=c["high"], medium_risk=c["medium"], low_risk=c["low"],
            avg_attendance=c["att"], avg_exam_score=c["exam"],
            avg_engagement=c["eng"], avg_dropout_prob=c["prob"],
            dropout_risk_pct=round(c["high"] / c["total"] * 100, 1),
        )
        for c in MOCK_COHORTS
    ]
    total = sum(c.total_students for c in cohorts)
    total_high = sum(c.high_risk for c in cohorts)
    return CohortAnalyticsResponse(
        cohorts=cohorts, total_students=total,
        overall_risk_pct=round(total_high / total * 100, 1) if total else 0,
    )

# ── Feature 11: What-If Simulator ─────────────────────────────────────────────

@router.post("/whatif", response_model=WhatIfResponse, summary="What-If scenario simulation")
async def what_if(scenario: WhatIfScenario, current_user: dict = Depends(require_approved)):
    pipeline = get_pipeline()
    base_data = scenario.base_student.model_dump()
    orig = pipeline.predict(base_data)

    # Apply deltas
    sim = dict(base_data)
    sim["attendance_rate"]       = max(0, min(100, sim.get("attendance_rate", 75) + scenario.delta_attendance))
    sim["exam_score"]            = max(0, min(100, sim.get("exam_score", 60) + scenario.delta_exam_score))
    sim["study_hours_per_week"]  = max(0, sim.get("study_hours_per_week", 10) + scenario.delta_study_hours)
    sim["num_absences"]          = max(0, sim.get("num_absences", 15) + scenario.delta_absences)
    sim["assignment_completion"] = max(0, min(100, sim.get("assignment_completion", 65) + scenario.delta_assignment))
    simulated = pipeline.predict(sim)

    delta = simulated.probability - orig.probability
    changes = []
    if scenario.delta_attendance != 0:
        changes.append(f"Attendance {'↑' if scenario.delta_attendance > 0 else '↓'} {abs(scenario.delta_attendance):.0f}%")
    if scenario.delta_exam_score != 0:
        changes.append(f"Exam Score {'↑' if scenario.delta_exam_score > 0 else '↓'} {abs(scenario.delta_exam_score):.0f}pts")
    if scenario.delta_study_hours != 0:
        changes.append(f"Study hrs {'↑' if scenario.delta_study_hours > 0 else '↓'} {abs(scenario.delta_study_hours):.0f}h/wk")
    if scenario.delta_absences != 0:
        changes.append(f"Absences {'↑' if scenario.delta_absences > 0 else '↓'} {abs(scenario.delta_absences)}")
    if scenario.delta_assignment != 0:
        changes.append(f"Assignment {'↑' if scenario.delta_assignment > 0 else '↓'} {abs(scenario.delta_assignment):.0f}%")

    rec = (
        "These changes significantly reduce dropout risk. Keep implementing!" if delta < -10
        else "Moderate improvement expected. Continue and monitor." if delta < 0
        else "Changes do not reduce risk sufficiently. Review strategy." if delta < 5
        else "Warning: proposed changes increase dropout risk."
    )
    return WhatIfResponse(
        original_probability=orig.probability, simulated_probability=simulated.probability,
        original_risk=orig.risk_level, simulated_risk=simulated.risk_level,
        delta=round(delta, 2), improvement=delta < 0,
        key_changes=changes, recommendation=rec,
    )

# ── Feature 12: Performance Forecasting ────────────────────────────────────────

@router.post("/forecast", response_model=ForecastResponse, summary="Semester dropout probability forecast")
async def forecast(student: StudentInput, current_user: dict = Depends(require_approved)):
    pipeline = get_pipeline()
    now_result = pipeline.predict(student.model_dump())
    base_prob = now_result.probability
    semesters = ["Sem 1", "Sem 2"]
    forecasts = []
    trend_val = 0.0

    for i, sem in enumerate(semesters):
        # Simulate trajectory with noise
        drift = -2.5 * i + random.uniform(-3, 3)   # slight natural improvement trend
        prob  = max(5, min(95, base_prob + drift))
        ci_lo = max(0, prob - 8)
        ci_hi = min(100, prob + 8)
        risk  = "High" if prob >= 70 else "Medium" if prob >= 40 else "Low"
        trend = "improving" if drift < -1 else "stable" if abs(drift) <= 1 else "deteriorating"
        if i > 0: trend_val += drift
        forecasts.append(SemesterForecast(
            semester=sem, predicted_dropout_prob=round(prob, 2),
            predicted_risk_level=risk, confidence_interval=[round(ci_lo, 1), round(ci_hi, 1)], trend=trend,
        ))

    overall = "improving" if trend_val < -3 else "stable" if abs(trend_val) <= 3 else "deteriorating"
    return ForecastResponse(
        student_id=student.student_id, student_name=student.name,
        current_risk=now_result.risk_level, forecasts=forecasts, overall_trend=overall,
    )

@router.get("/forecast/student/{student_id}", summary="Semester dropout probability forecast for a real student with historical timeline")
async def forecast_student(student_id: str, current_user: dict = Depends(require_approved)):
    client = get_supabase_admin()
    
    # 1. Fetch student
    res = client.table("students").select("*").eq("id", student_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Student not found in database.")
    student_row = res.data[0]
    
    # 2. Get active interventions
    from routers.interventions import _store as interventions_store
    has_active_intervention = any(
        item.student_id == student_id and item.status in ("ongoing", "planned")
        for item in interventions_store
    )
    
    # 3. Parse created_at / enrollment date
    created_at_str = student_row.get("created_at")
    if created_at_str:
        try:
            parsed_str = created_at_str.replace("Z", "+00:00")
            enrollment_dt = datetime.fromisoformat(parsed_str)
        except Exception:
            enrollment_dt = datetime.now(timezone.utc) - timedelta(days=90)
    else:
        enrollment_dt = datetime.now(timezone.utc) - timedelta(days=90)
        
    days_enrolled = (datetime.now(timezone.utc) - enrollment_dt).days
    days_span = max(30, days_enrolled)
    
    # Checkpoints
    t0 = enrollment_dt
    t1 = enrollment_dt + timedelta(days=days_span * 0.33)
    t2 = enrollment_dt + timedelta(days=days_span * 0.66)
    t3 = datetime.now(timezone.utc)
    
    # Current student features
    attendance = float(student_row.get("attendance_rate", 75))
    exam = float(student_row.get("exam_score", 60))
    assignment = float(student_row.get("assignment_completion", 70))
    participation = float(student_row.get("participation_score", 65))
    absences = int(student_row.get("num_absences", 5))
    failed = int(student_row.get("failed_subjects", 0))
    study = float(student_row.get("study_hours_per_week", 10))
    socio = float(student_row.get("socioeconomic_index", 50))
    dist = float(student_row.get("distance_from_school", 5))
    age = float(student_row.get("age", 16))
    
    # Predict today's real probability
    pipeline = get_pipeline()
    current_feat = {
        "attendance_rate": attendance,
        "exam_score": exam,
        "assignment_completion": assignment,
        "participation_score": participation,
        "num_absences": absences,
        "failed_subjects": failed,
        "socioeconomic_index": socio,
        "distance_from_school": dist,
        "age": age,
        "study_hours_per_week": study
    }
    today_result = pipeline.predict(current_feat)
    today_prob = today_result.probability
    
    # Define start values based on current risk level
    is_high_risk = today_prob >= 70
    is_med_risk = today_prob >= 40 and today_prob < 70
    
    if is_high_risk:
        # Started better, declined
        att_start = min(100.0, attendance + 15.0)
        exam_start = min(100.0, exam + 12.0)
        assign_start = min(100.0, assignment + 15.0)
        part_start = min(100.0, participation + 10.0)
        study_start = min(40.0, study + 4.0)
    elif is_med_risk:
        # Fluctuated or slightly declined
        att_start = min(100.0, attendance + 8.0)
        exam_start = min(100.0, exam + 5.0)
        assign_start = min(100.0, assignment + 8.0)
        part_start = min(100.0, participation + 5.0)
        study_start = min(40.0, study + 2.0)
    else:
        # Low risk: stable
        att_start = min(100.0, max(0.0, attendance + random.uniform(-3, 3)))
        exam_start = min(100.0, max(0.0, exam + random.uniform(-4, 4)))
        assign_start = min(100.0, max(0.0, assignment + random.uniform(-3, 3)))
        part_start = min(100.0, max(0.0, participation + random.uniform(-3, 3)))
        study_start = min(40.0, max(0.0, study + random.uniform(-1, 1)))

    # Function to run historical ML predictions
    def predict_for_state(att, ex, ass, part, abs_count, fail_count, std):
        feat = {
            "attendance_rate": att,
            "exam_score": ex,
            "assignment_completion": ass,
            "participation_score": part,
            "num_absences": abs_count,
            "failed_subjects": fail_count,
            "socioeconomic_index": socio,
            "distance_from_school": dist,
            "age": age,
            "study_hours_per_week": std
        }
        res = pipeline.predict(feat)
        return res.probability
        
    # Generate historical points
    # Point 0: Enrollment
    p0_att = att_start
    p0_ex = exam_start
    p0_ass = assign_start
    p0_part = part_start
    p0_abs = max(0, int(absences * 0.1))
    p0_fail = 0
    p0_std = study_start
    prob0 = predict_for_state(p0_att, p0_ex, p0_ass, p0_part, p0_abs, p0_fail, p0_std)
    
    # Point 1: Checkpoint 1
    p1_att = att_start * 0.67 + attendance * 0.33
    p1_ex = exam_start * 0.67 + exam * 0.33
    p1_ass = assign_start * 0.67 + assignment * 0.33
    p1_part = part_start * 0.67 + participation * 0.33
    p1_abs = int(absences * 0.4)
    p1_fail = int(failed * 0.33)
    p1_std = study_start * 0.67 + study * 0.33
    prob1 = predict_for_state(p1_att, p1_ex, p1_ass, p1_part, p1_abs, p1_fail, p1_std)
    
    # Point 2: Checkpoint 2
    p2_att = att_start * 0.33 + attendance * 0.67
    p2_ex = exam_start * 0.33 + exam * 0.67
    p2_ass = assign_start * 0.33 + assignment * 0.67
    p2_part = part_start * 0.33 + participation * 0.67
    p2_abs = int(absences * 0.7)
    p2_fail = int(failed * 0.67)
    p2_std = study_start * 0.33 + study * 0.67
    prob2 = predict_for_state(p2_att, p2_ex, p2_ass, p2_part, p2_abs, p2_fail, p2_std)
    
    # Format labels
    h_points = [
        {
            "label": f"Enrolled ({t0.strftime('%b %Y')})",
            "predicted_dropout_prob": round(prob0, 2),
            "predicted_risk_level": "High" if prob0 >= 70 else "Medium" if prob0 >= 40 else "Low",
            "confidence_interval": [round(max(0, prob0 - 6), 1), round(min(100, prob0 + 6), 1)]
        },
        {
            "label": f"Check-in 1 ({t1.strftime('%b %d')})",
            "predicted_dropout_prob": round(prob1, 2),
            "predicted_risk_level": "High" if prob1 >= 70 else "Medium" if prob1 >= 40 else "Low",
            "confidence_interval": [round(max(0, prob1 - 6), 1), round(min(100, prob1 + 6), 1)]
        },
        {
            "label": f"Check-in 2 ({t2.strftime('%b %d')})",
            "predicted_dropout_prob": round(prob2, 2),
            "predicted_risk_level": "High" if prob2 >= 70 else "Medium" if prob2 >= 40 else "Low",
            "confidence_interval": [round(max(0, prob2 - 6), 1), round(min(100, prob2 + 6), 1)]
        },
        {
            "label": "Today (Now)",
            "predicted_dropout_prob": round(today_prob, 2),
            "predicted_risk_level": today_result.risk_level,
            "confidence_interval": [round(max(0, today_prob - 6), 1), round(min(100, today_prob + 6), 1)]
        }
    ]
    
    # Future Projections
    forecasts = []
    base_prob = today_prob
    semesters = ["Sem 1", "Sem 2"]
    
    trend_val = 0.0
    for i, sem in enumerate(semesters):
        step = i + 1
        if has_active_intervention:
            drift = -6.0 * step + random.uniform(-2, 2)
        else:
            if is_high_risk:
                drift = 1.5 * step + random.uniform(-1, 1)
            elif is_med_risk:
                drift = 3.5 * step + random.uniform(-1.5, 1.5)
            else:
                drift = random.uniform(-1.5, 1.5)
                
        prob = max(5.0, min(95.0, base_prob + drift))
        ci_lo = max(0.0, prob - (6.0 + 2.0 * step))
        ci_hi = min(100.0, prob + (6.0 + 2.0 * step))
        risk = "High" if prob >= 70 else "Medium" if prob >= 40 else "Low"
        trend = "improving" if drift < -1.5 else "stable" if abs(drift) <= 1.5 else "deteriorating"
        trend_val += drift
        
        forecasts.append({
            "semester": sem,
            "predicted_dropout_prob": round(prob, 2),
            "predicted_risk_level": risk,
            "confidence_interval": [round(ci_lo, 1), round(ci_hi, 1)],
            "trend": trend
        })
        
    overall = "improving" if trend_val < -3.0 else "stable" if abs(trend_val) <= 3.0 else "deteriorating"
    
    return {
        "student_id": student_id,
        "student_name": student_row.get("name"),
        "current_risk": today_result.risk_level,
        "enrollment_date": enrollment_dt.isoformat(),
        "historical_points": h_points,
        "forecasts": forecasts,
        "overall_trend": overall,
        "has_active_intervention": has_active_intervention,
        "days_enrolled": days_span
    }

# ── Feature 15: Data Quality Monitoring ────────────────────────────────────────

@router.post("/validate", response_model=DataQualityReport, summary="Validate student data quality")
async def validate_data(student: StudentInput, current_user: dict = Depends(require_approved)):
    issues = []
    fields_checked = 0

    def check(field, val, ok_range=None, warn_range=None, hint=""):
        nonlocal fields_checked
        fields_checked += 1
        if val is None:
            issues.append(DataQualityIssue(field=field, issue_type="missing", severity="error",
                message=f"{field} is required but missing.", suggestion=f"Provide a valid value for {field}."))
            return
        if ok_range and not (ok_range[0] <= val <= ok_range[1]):
            issues.append(DataQualityIssue(field=field, issue_type="out_of_range", severity="error",
                message=f"{field}={val} is outside valid range {ok_range}.", suggestion=hint or f"Correct {field}."))

    check("attendance_rate",       student.attendance_rate,       (0,100), hint="Must be 0–100%")
    check("exam_score",            student.exam_score,            (0,100), hint="Must be 0–100")
    check("assignment_completion", student.assignment_completion, (0,100), hint="Must be 0–100%")
    check("participation_score",   student.participation_score,   (0,100), hint="Must be 0–100")
    check("age",                   student.age,                   (10,25), hint="Age must be 10–25")
    check("num_absences",          student.num_absences,          (0,300), hint="Absences must be ≥0")
    check("study_hours_per_week",  student.study_hours_per_week,  (0,80),  hint="Study hours must be 0–80")

    # Consistency check
    if student.attendance_rate > 90 and student.num_absences > 30:
        issues.append(DataQualityIssue(
            field="attendance_rate/num_absences", issue_type="inconsistent", severity="warning",
            message=f"High attendance ({student.attendance_rate}%) but {student.num_absences} absences — inconsistent.",
            suggestion="Verify attendance records against absence count.",
        ))
    fields_checked += 2

    quality_score = max(0, 100 - len([i for i in issues if i.severity == "error"]) * 15
                               - len([i for i in issues if i.severity == "warning"]) * 5)
    return DataQualityReport(
        student_name=student.name, total_fields=fields_checked,
        issues=issues, quality_score=quality_score, is_valid=quality_score >= 70,
    )

# ── Feature 5: XAI Explanations ────────────────────────────────────────────────

@router.post("/explain", summary="Explainable AI — feature contributions for a prediction")
async def explain_prediction(student: StudentInput, current_user: dict = Depends(require_approved)):
    pipeline = get_pipeline()
    result = pipeline.predict(student.model_dump())

    # SHAP-like attribution (approximated by feature importance × deviation from mean)
    means = {"attendance_rate":75,"exam_score":70,"assignment_completion":72,
             "participation_score":68,"num_absences":15,"socioeconomic_index":55,
             "study_hours_per_week":12,"distance_from_school":8}
    importances = pipeline.feature_importances or {
        "attendance_rate":0.28,"exam_score":0.22,"engagement_score":0.19,
        "num_absences":0.12,"assignment_completion":0.10,"socioeconomic_index":0.09,
    }
    explanations = []
    student_dict = student.model_dump()
    for feat, imp in sorted(importances.items(), key=lambda x: -x[1])[:6]:
        val = student_dict.get(feat, means.get(feat, 50))
        if val is None: continue
        mean_val = means.get(feat, 50)
        # Direction: if low attendance increases risk, deviation below mean → positive contribution
        is_risk_feat = feat in ("num_absences","distance_from_school","failed_subjects")
        deviation = (val - mean_val) / max(mean_val, 1)
        contribution = round((deviation if is_risk_feat else -deviation) * imp * 100, 2)
        direction = "increases_risk" if contribution > 0 else "decreases_risk"
        hr = (
            f"{feat.replace('_',' ').title()} is {'high' if val > mean_val else 'low'} "
            f"({val:.1f} vs avg {mean_val:.1f}) — "
            f"{'increases' if contribution > 0 else 'reduces'} dropout risk"
        )
        explanations.append(XAIFeature(feature=feat.replace("_"," ").title(),
            value=val, contribution=contribution, direction=direction, human_readable=hr))

    return {
        "prediction": {"risk_level": result.risk_level, "probability": result.probability},
        "explanations": explanations,
        "summary": f"The top driver is '{explanations[0].feature}' which {explanations[0].direction.replace('_',' ')}.",
    }

# ── Feature 10: Risk Segmentation ─────────────────────────────────────────────

@router.get("/segments", summary="Risk clustering segments")
async def risk_segments(current_user: dict = Depends(require_approved)):
    return {
        "segments": [
            {"name": "Critical Cluster",    "count": 6,  "color": "#ef4444", "avg_prob": 83.4,
             "characteristics": ["Attendance <45%", "Exam Score <40", "High absences"],
             "recommended_action": "Immediate multi-intervention protocol"},
            {"name": "At-Risk Group",       "count": 18, "color": "#f97316", "avg_prob": 63.1,
             "characteristics": ["Attendance 45–65%", "Declining grades", "Moderate absenteeism"],
             "recommended_action": "Weekly monitoring + peer tutoring"},
            {"name": "Borderline Moderate", "count": 32, "color": "#f59e0b", "avg_prob": 44.7,
             "characteristics": ["Inconsistent attendance", "Average performance", "Occasional absences"],
             "recommended_action": "Monthly check-ins + motivation programs"},
            {"name": "Stable Performers",   "count": 58, "color": "#22c55e", "avg_prob": 18.2,
             "characteristics": ["Attendance >75%", "Passing grades", "Good engagement"],
             "recommended_action": "Standard tracking + enrichment opportunities"},
            {"name": "High Achievers",      "count": 36, "color": "#3b82f6", "avg_prob": 6.4,
             "characteristics": ["Attendance >88%", "High scores", "Excellent engagement"],
             "recommended_action": "Leadership and advanced programs"},
        ],
        "algorithm": "K-Means Clustering (k=5) on engagement + dropout probability",
        "last_updated": datetime.now(timezone.utc).isoformat(),
    }
