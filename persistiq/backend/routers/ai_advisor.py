"""
Feature 2: AI-Based Personalized Recommendation System
POST /ai/recommend  — generate intervention strategy using Gemini AI
POST /ai/analyze    — deep student analysis using Gemini AI

Uses Google Gemini 2.0 Flash via the new google-genai SDK.
Falls back to rule-based logic if API key is missing or quota exceeded.
"""

import os
import json
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, Depends
from schemas import AIRecommendation, AIAdvisorRequest
from utils.auth import require_approved

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/ai", tags=["AI Advisor"])

# ── Gemini client setup ────────────────────────────────────────────────────────

def _get_gemini_client():
    """Returns a configured Gemini client, or None if not configured."""
    api_key = os.getenv("GEMINI_API_KEY", "")
    if not api_key or api_key == "your_gemini_api_key_here":
        return None
    try:
        from google import genai
        client = genai.Client(api_key=api_key)
        return client
    except Exception as e:
        logger.warning(f"Gemini client init failed: {e}")
        return None


# ── Gemini prompt builder ──────────────────────────────────────────────────────

def _build_prompt(req: AIAdvisorRequest) -> str:
    name = req.name or req.student_id or "this student"
    return f"""You are an expert educational psychologist and student dropout prevention specialist working with a school in India.

Analyze the following student data and generate a highly personalized intervention strategy.

STUDENT PROFILE:
- Name: {name}
- Risk Level: {req.risk_level}
- Dropout Probability: {req.dropout_probability:.1f}%
- Attendance Rate: {req.attendance_rate:.1f}%
- Exam Score: {req.exam_score:.1f}/100
- Engagement Score: {req.engagement_score:.1f}/100
- Assignment Completion: {req.assignment_completion:.1f}%

TASK:
Based on this data, provide a response in the following EXACT JSON format (no markdown, no extra text, just raw JSON):

{{
  "strategy_title": "A concise, specific title (include relevant emoji)",
  "strategy_body": "A 2-3 sentence personalized analysis mentioning the student's name and specific metrics",
  "action_items": [
    "Specific action item 1 tailored to this student's data",
    "Specific action item 2",
    "Specific action item 3",
    "Specific action item 4",
    "Specific action item 5",
    "Specific action item 6",
    "Specific action item 7"
  ],
  "priority": "immediate or short_term or long_term",
  "confidence": "High or Moderate or Low",
  "primary_risk_drivers": ["driver 1", "driver 2", "driver 3"],
  "protective_factors": ["factor 1", "factor 2"],
  "estimated_recovery_timeline": "e.g. 4-6 weeks with intensive support",
  "escalation_required": true or false
}}

Rules:
- action_items must be concrete, actionable, and specific to this student's numbers
- If attendance < 60%, the first action item must address attendance specifically
- If exam_score < 50, include subject-specific tutoring in the items
- priority must be "immediate" if dropout_probability >= 70, "short_term" if >= 40, else "long_term"
- escalation_required must be true if dropout_probability >= 70
- Keep it realistic for an Indian school context
"""


# ── Call Gemini and parse response ─────────────────────────────────────────────

async def _call_gemini(req: AIAdvisorRequest) -> dict | None:
    """Calls Gemini API and returns parsed JSON dict, or None on failure."""
    client = _get_gemini_client()
    if not client:
        return None

    try:
        from google.genai import types
        prompt = _build_prompt(req)

        response = client.models.generate_content(
            model="gemini-2.0-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.4,
                max_output_tokens=1024,
            ),
        )
        raw = response.text.strip()

        # Strip markdown code fences just in case
        if raw.startswith("```"):
            raw = raw.split("```")[1]
            if raw.startswith("json"):
                raw = raw[4:]
            raw = raw.strip()

        data = json.loads(raw)
        logger.info(f"Gemini response received for {req.name}")
        return data

    except json.JSONDecodeError as e:
        logger.warning(f"Gemini returned non-JSON: {e}")
        return None
    except Exception as e:
        logger.warning(f"Gemini API call failed: {e}")
        return None


# ── Rule-based fallback ────────────────────────────────────────────────────────

def _build_fallback(req: AIAdvisorRequest) -> dict:
    """Used when Gemini is unavailable or quota exceeded."""
    prob = req.dropout_probability
    risk = req.risk_level
    name = req.name or "this student"

    if risk == "High" or prob >= 70:
        title   = "🚨 Immediate Multi-Layered Intervention Required"
        body    = (
            f"{name} is showing critical dropout risk indicators. "
            f"With a {prob:.1f}% dropout probability and attendance of {req.attendance_rate:.0f}%, "
            "urgent coordinated action is needed across academic, social, and family dimensions."
        )
        actions = [
            "Schedule one-on-one mentorship session within 48 hours",
            "Arrange Parent-Teacher conference this week",
            "Connect student with school counselor for psychosocial support",
            "Assign a dedicated peer study buddy from top-performing cohort",
            "Create customised reduced-load academic plan",
            "Set up daily attendance tracking with SMS alerts to parents",
            "Offer catch-up classes for missed syllabus (2–3 hrs/week)",
        ]
        priority   = "immediate"
        confidence = "High"
        drivers    = [f"Low attendance ({req.attendance_rate:.0f}%)", f"Exam score {req.exam_score:.0f}/100", "Critical dropout probability"]
        timeline   = "4–6 weeks with intensive support"
        escalate   = True

    elif risk == "Medium" or prob >= 40:
        title   = "⚠️ Proactive Engagement & Monitoring Plan"
        body    = (
            f"{name} is at moderate risk of dropping out (probability: {prob:.1f}%). "
            f"Exam score of {req.exam_score:.0f}/100 and engagement of {req.engagement_score:.1f}/100 "
            "indicate declining academic motivation. Early intervention now can prevent escalation."
        )
        actions = [
            "Initiate bi-weekly check-ins with homeroom teacher",
            "Enrol in peer tutoring for lowest-scoring subjects",
            "Send fortnightly progress report to parents/guardians",
            "Encourage participation in one extracurricular activity",
            "Review and adjust study schedule with academic advisor",
            "Monitor assignment submission rate weekly",
            "Set short-term academic goals with monthly review",
        ]
        priority   = "short_term"
        confidence = "Moderate"
        drivers    = [f"Engagement score {req.engagement_score:.0f}/100", f"Exam score {req.exam_score:.0f}/100"]
        timeline   = "6–8 weeks with moderate support"
        escalate   = False

    else:
        title   = "✅ Preventive Maintenance & Enrichment Strategy"
        body    = (
            f"{name} is currently performing well (dropout risk: {prob:.1f}%). "
            "Maintaining consistent engagement and providing enrichment opportunities "
            "will help sustain and improve academic trajectory."
        )
        actions = [
            "Continue standard monthly check-in meetings",
            "Encourage enrollment in advanced or elective courses",
            "Offer leadership/mentoring opportunities to high performers",
            "Celebrate academic achievements in class to reinforce motivation",
            "Provide access to scholarship or enrichment programs",
            "Peer mentoring — pair with at-risk students to build leadership",
        ]
        priority   = "long_term"
        confidence = "High"
        drivers    = ["No critical risk factors detected"]
        timeline   = "Ongoing maintenance"
        escalate   = False

    # Prepend urgent priority flags
    if req.attendance_rate < 60:
        actions.insert(0, f"PRIORITY: Address attendance ({req.attendance_rate:.0f}%) — explore barriers (transport, health, finance)")
    if req.assignment_completion < 50:
        actions.insert(1, f"PRIORITY: Assignment completion at {req.assignment_completion:.0f}% — implement structured homework club")

    return {
        "strategy_title":              title,
        "strategy_body":               body,
        "action_items":                actions[:7],
        "priority":                    priority,
        "confidence":                  confidence,
        "primary_risk_drivers":        drivers,
        "protective_factors":          [
            f"Attendance {req.attendance_rate:.0f}%" if req.attendance_rate >= 70 else None,
            f"Exam score {req.exam_score:.0f}/100"   if req.exam_score >= 60        else None,
        ],
        "estimated_recovery_timeline": timeline,
        "escalation_required":         escalate,
    }


# ── Build AIRecommendation from data dict ──────────────────────────────────────

def _build_recommendation(req: AIAdvisorRequest, data: dict) -> AIRecommendation:
    return AIRecommendation(
        student_id=req.student_id,
        student_name=req.name,
        risk_level=req.risk_level,
        strategy_title=data.get("strategy_title", "Intervention Strategy"),
        strategy_body=data.get("strategy_body", ""),
        action_items=data.get("action_items", [])[:7],
        priority=data.get("priority", "short_term"),
        confidence=data.get("confidence", "Moderate"),
        generated_at=datetime.now(timezone.utc).isoformat(),
    )


# ── POST /ai/recommend ─────────────────────────────────────────────────────────

@router.post("/recommend", response_model=AIRecommendation, summary="Generate AI-powered intervention strategy")
async def get_recommendation(req: AIAdvisorRequest, current_user: dict = Depends(require_approved)):
    gemini_data = await _call_gemini(req)
    data = gemini_data if gemini_data else _build_fallback(req)
    return _build_recommendation(req, data)


# ── POST /ai/analyze ───────────────────────────────────────────────────────────

@router.post("/analyze", summary="Deep student analysis with AI insights")
async def deep_analyze(req: AIAdvisorRequest, current_user: dict = Depends(require_approved)):
    gemini_data = await _call_gemini(req)
    used_gemini = gemini_data is not None
    data = gemini_data if used_gemini else _build_fallback(req)

    rec = _build_recommendation(req, data)

    # Risk drivers — use Gemini's or derive from metrics
    drivers = [d for d in data.get("primary_risk_drivers", []) if d]
    if not drivers:
        if req.attendance_rate < 60:       drivers.append(f"Low attendance ({req.attendance_rate:.0f}%)")
        if req.exam_score < 50:            drivers.append(f"Below-pass exam score ({req.exam_score:.0f})")
        if req.engagement_score < 45:      drivers.append(f"Poor engagement ({req.engagement_score:.1f}/100)")
        if req.assignment_completion < 55: drivers.append(f"Low assignment completion ({req.assignment_completion:.0f}%)")
        if not drivers:                    drivers = ["No critical risk factors detected"]

    protective = [f for f in data.get("protective_factors", []) if f]

    return {
        "recommendation":              rec,
        "primary_risk_drivers":        drivers,
        "protective_factors":          protective,
        "escalation_required":         data.get("escalation_required", req.dropout_probability >= 70),
        "estimated_recovery_timeline": data.get("estimated_recovery_timeline", "Ongoing maintenance"),
        "ai_powered":                  used_gemini,
        "model":                       "gemini-2.0-flash" if used_gemini else "rule-based-fallback",
    }
