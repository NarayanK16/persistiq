"""
Bulk prediction router — Feature 4
POST /bulk/predict  — Upload CSV → batch ML predictions → results saved to local files only
GET  /bulk/template — Returns CSV column schema info

NOTE: This endpoint does NOT write to the database.
      Results are saved to local JSON files under /data/bulk/
      Use the Student Registry (manual or Data Validator) to add students to the DB.
"""

import io, uuid
from datetime import datetime
from fastapi import APIRouter, Depends, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse

from utils.auth import require_teacher_or_admin
from utils.local_storage import save_bulk_input_csv, save_bulk_metadata, save_bulk_result
from ml.pipeline import get_pipeline

router = APIRouter(prefix="/bulk", tags=["Bulk"])

# Columns that MUST be present in the uploaded CSV
REQUIRED_COLS = {
    "attendance_rate",
    "exam_score",
    "assignment_completion",
    "participation_score",
    "num_absences",
    "age",
}

# ── GET /bulk/template ─────────────────────────────────────────────────────────

@router.get("/template", summary="Returns the expected CSV column schema")
async def get_template(current_user: dict = Depends(require_teacher_or_admin)):
    return {
        "required_columns": sorted(REQUIRED_COLS),
        "optional_columns": [
            "name", "grade", "gender",
            "failed_subjects", "socioeconomic_index",
            "distance_from_school", "study_hours_per_week",
        ],
        "example_row": {
            "name": "Priya Sharma",
            "age": 16,
            "grade": "10th",
            "gender": "Female",
            "attendance_rate": 42,
            "exam_score": 38,
            "assignment_completion": 35,
            "participation_score": 40,
            "num_absences": 48,
            "failed_subjects": 3,
            "socioeconomic_index": 22,
            "distance_from_school": 18.5,
            "study_hours_per_week": 4,
        },
    }


# ── POST /bulk/predict ─────────────────────────────────────────────────────────

@router.post("/predict", summary="Upload CSV → batch ML predictions → local file only, no DB write")
async def bulk_predict(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_teacher_or_admin),
):
    # ── 1. Validate file type ──────────────────────────────────────────────────
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Only .csv files are accepted.")

    # ── 2. Read and parse CSV ──────────────────────────────────────────────────
    content = await file.read()
    try:
        import pandas as pd
        # Use python engine + disable compression to avoid zstandard version issues
        df = pd.read_csv(
            io.StringIO(content.decode("utf-8")),
            engine='python',
            compression=None,  # Disable compression inference
            on_bad_lines='skip',  # Skip malformed rows
            dtype=str  # Parse all as strings first, convert manually below
        )
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"CSV parse error: {e}")

    # Normalise column names — strip spaces, lowercase, replace spaces with _
    df.columns = [c.strip().lower().replace(" ", "_") for c in df.columns]

    # Check required columns
    missing = REQUIRED_COLS - set(df.columns)
    if missing:
        raise HTTPException(
            status_code=422,
            detail=f"Missing required columns: {sorted(missing)}. "
                   f"Download the template to see the correct format.",
        )

    if len(df) == 0:
        raise HTTPException(status_code=422, detail="CSV has no data rows.")

    if len(df) > 1000:
        raise HTTPException(status_code=400, detail="Batch size limited to 1000 rows per upload.")

    # Save raw input file locally
    upload_id = str(uuid.uuid4())
    raw_path  = save_bulk_input_csv(file.filename, content)
    metadata  = {
        "upload_id":        upload_id,
        "filename":         file.filename,
        "uploaded_at":      datetime.utcnow().isoformat() + "Z",
        "row_count":        len(df),
        "saved_input_path": raw_path,
        "db_write":         False,   # explicitly no DB interaction
    }
    save_bulk_metadata(upload_id, metadata)

    # ── 3. Run ML predictions — NO database writes ─────────────────────────────
    pipeline = get_pipeline()
    results: list[dict] = []
    errors:  list[dict] = []

    for idx, row in df.iterrows():
        row_num = idx + 2  # +2 because row 1 is header, idx is 0-based

        # Build feature dict with safe fallbacks for optional fields
        try:
            feature_data = {
                "age":                   float(row.get("age", 16) or 16),
                "attendance_rate":       float(row["attendance_rate"]),
                "exam_score":            float(row["exam_score"]),
                "assignment_completion": float(row["assignment_completion"]),
                "participation_score":   float(row["participation_score"]),
                "num_absences":          int(float(row["num_absences"])),
                "failed_subjects":       int(float(row.get("failed_subjects", 0) or 0)),
                "socioeconomic_index":   float(row.get("socioeconomic_index", 50) or 50),
                "distance_from_school":  float(row.get("distance_from_school", 5) or 5),
                "study_hours_per_week":  float(row.get("study_hours_per_week", 10) or 10),
            }
        except (KeyError, ValueError, TypeError) as e:
            errors.append({"row": row_num, "error": f"Invalid value in row: {e}"})
            continue

        # Validate ranges
        if not (0 <= feature_data["attendance_rate"] <= 100):
            errors.append({"row": row_num, "error": "attendance_rate must be 0–100"})
            continue
        if not (0 <= feature_data["exam_score"] <= 100):
            errors.append({"row": row_num, "error": "exam_score must be 0–100"})
            continue
        if not (0 <= feature_data["assignment_completion"] <= 100):
            errors.append({"row": row_num, "error": "assignment_completion must be 0–100"})
            continue

        # Run ML prediction
        try:
            pred = pipeline.predict(feature_data)
        except Exception as e:
            errors.append({"row": row_num, "error": f"ML prediction failed: {e}"})
            continue

        results.append({
            "row":         row_num,
            "name":        str(row.get("name", f"Row {row_num}") or f"Row {row_num}"),
            "grade":       str(row.get("grade", "") or ""),
            "risk_level":  pred.risk_level,
            "risk_badge":  pred.risk_badge,
            "probability": round(pred.probability, 2),
            "engagement":  round(pred.engagement_score, 2),
            "saved_to_db": False,   # always false — no DB writes in bulk
        })

    # ── 4. Save results to local file ──────────────────────────────────────────
    summary = {
        "high":   sum(1 for r in results if r["risk_level"] == "High"),
        "medium": sum(1 for r in results if r["risk_level"] == "Medium"),
        "low":    sum(1 for r in results if r["risk_level"] == "Low"),
        "saved":  0,   # no DB saves
    }

    result_path = save_bulk_result(upload_id, results, summary, errors, metadata)
    metadata["saved_result_path"] = result_path
    save_bulk_metadata(upload_id, metadata)

    return JSONResponse({
        "processed":         len(results),
        "errors":            len(errors),
        "error_details":     errors,
        "summary":           summary,
        "results":           results,
        "upload_id":         upload_id,
        "saved_result_path": result_path,
    })
