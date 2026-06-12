"""
Prediction API routes.
POST /predict      — Single student risk prediction
POST /predict/batch — Batch prediction
POST /train        — Retrain models (admin only)
"""

from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime, timezone

from schemas import (
    StudentInput,
    BatchStudentInput,
    PredictionResponse,
    BatchPredictionResponse,
    TrainResponse,
)
from ml.pipeline import get_pipeline, RiskResult
from utils.auth import require_approved, require_admin
from utils.supabase_client import save_prediction

router = APIRouter(prefix="/predict", tags=["Predictions"])


def result_to_response(result: RiskResult, student: StudentInput) -> PredictionResponse:
    return PredictionResponse(
        student_id=student.student_id,
        name=student.name,
        risk_level=result.risk_level,
        risk_badge=result.risk_badge,
        dropout_probability=result.probability,
        engagement_score=result.engagement_score,
        model_used=result.model_used,
        confidence=result.confidence,
        interventions=result.interventions,
        timestamp=datetime.now(timezone.utc).isoformat(),
    )


@router.post("", response_model=PredictionResponse, summary="Predict dropout risk for a single student")
async def predict_single(
    student: StudentInput,
    current_user: dict = Depends(require_approved),
):
    """
    Run dropout risk prediction for a single student.
    Returns risk level, probability, engagement score, and intervention strategies.
    """
    pipeline = get_pipeline()

    model_name = None if student.model_preference == "auto" else student.model_preference.value
    result = pipeline.predict(student.model_dump(), model_name=model_name)
    response = result_to_response(result, student)

    # Persist prediction to Supabase if student_id provided
    if student.student_id:
        try:
            await save_prediction(student.student_id, response.model_dump())
        except Exception:
            pass  # Non-blocking: log but don't fail the request

    return response


@router.post("/batch", response_model=BatchPredictionResponse, summary="Batch dropout risk predictions")
async def predict_batch(
    payload: BatchStudentInput,
    current_user: dict = Depends(require_approved),
):
    """
    Run predictions for multiple students simultaneously.
    Returns aggregated risk counts plus individual predictions.
    """
    if len(payload.students) > 500:
        raise HTTPException(status_code=400, detail="Batch size cannot exceed 500 students.")

    pipeline = get_pipeline()
    predictions = []

    for student in payload.students:
        model_name = None if student.model_preference == "auto" else student.model_preference.value
        result = pipeline.predict(student.model_dump(), model_name=model_name)
        predictions.append(result_to_response(result, student))

    high = sum(1 for p in predictions if p.risk_level == "High")
    medium = sum(1 for p in predictions if p.risk_level == "Medium")
    low = sum(1 for p in predictions if p.risk_level == "Low")

    return BatchPredictionResponse(
        total=len(predictions),
        high_risk_count=high,
        medium_risk_count=medium,
        low_risk_count=low,
        predictions=predictions,
    )


@router.post("/train", response_model=TrainResponse, summary="Retrain ML models (Admin only)")
async def train_models(admin: dict = Depends(require_admin)):
    """
    Trigger model retraining on synthetic/updated data.
    Only accessible to admin users. May take 30–60 seconds.
    """
    pipeline = get_pipeline()
    results = pipeline.train()

    return TrainResponse(
        status="success",
        best_model=results["best_model"],
        best_auc=results["best_auc"],
        model_results=results["model_results"],
        feature_importances=results["feature_importances"],
    )
