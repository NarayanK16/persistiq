"""
PersistIQ Backend Tests
Run with: pytest tests/ -v
"""

import pytest
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))


# ─── ML Pipeline Tests ───────────────────────────────────────────────────────

class TestMLPipeline:
    """Tests for the core ML pipeline."""

    def setup_method(self):
        from ml.pipeline import PersistIQMLPipeline
        self.pipeline = PersistIQMLPipeline()

    def test_synthetic_data_generation(self):
        df = self.pipeline.generate_synthetic_data(n_samples=500)
        assert len(df) == 500
        assert "dropout" in df.columns
        assert df["attendance_rate"].between(0, 100).all()
        assert df["exam_score"].between(0, 100).all()

    def test_training_runs_successfully(self):
        df = self.pipeline.generate_synthetic_data(n_samples=300)
        results = self.pipeline.train(df)
        assert "best_model" in results
        assert "best_auc" in results
        assert results["best_auc"] > 0.6, "AUC should be above 0.6 for the test dataset"

    def test_predict_high_risk_student(self):
        self.pipeline.train(self.pipeline.generate_synthetic_data(200))
        bad_student = {
            "attendance_rate": 35, "exam_score": 30,
            "assignment_completion": 25, "participation_score": 30,
            "num_absences": 60, "failed_subjects": 4,
            "socioeconomic_index": 15, "distance_from_school": 35,
            "age": 16, "study_hours_per_week": 2,
        }
        result = self.pipeline.predict(bad_student)
        assert result.risk_level == "High"
        assert result.probability >= 70
        assert len(result.interventions) >= 3

    def test_predict_low_risk_student(self):
        self.pipeline.train(self.pipeline.generate_synthetic_data(200))
        good_student = {
            "attendance_rate": 95, "exam_score": 92,
            "assignment_completion": 98, "participation_score": 90,
            "num_absences": 2, "failed_subjects": 0,
            "socioeconomic_index": 85, "distance_from_school": 3,
            "age": 16, "study_hours_per_week": 25,
        }
        result = self.pipeline.predict(good_student)
        assert result.risk_level == "Low"
        assert result.probability < 40

    def test_risk_mapping(self):
        self.pipeline.train(self.pipeline.generate_synthetic_data(200))
        high_r, high_b, high_iv  = self.pipeline._map_risk(0.85)
        med_r,  med_b,  med_iv   = self.pipeline._map_risk(0.55)
        low_r,  low_b,  low_iv   = self.pipeline._map_risk(0.20)

        assert high_r == "High"   and "🔴" in high_b
        assert med_r  == "Medium" and "🟡" in med_b
        assert low_r  == "Low"    and "🟢" in low_b

    def test_engagement_score_engineering(self):
        import pandas as pd
        df = pd.DataFrame([{
            "attendance_rate": 80, "participation_score": 70,
            "assignment_completion": 75, "exam_score": 85,
        }])
        result = self.pipeline.engagement_transformer.transform(df)
        expected = 80*0.35 + 70*0.25 + 75*0.20 + 85*0.20
        assert abs(result["engagement_score"].iloc[0] - expected) < 0.01

    def test_all_three_models_train(self):
        self.pipeline.train(self.pipeline.generate_synthetic_data(200))
        for name in ["logistic_regression", "random_forest", "gradient_boosting"]:
            assert name in self.pipeline.models
            # Each should be able to predict
            from ml.pipeline import PersistIQMLPipeline
            dummy = {"attendance_rate": 70, "exam_score": 60, "assignment_completion": 65,
                     "participation_score": 60, "num_absences": 20, "failed_subjects": 1,
                     "socioeconomic_index": 50, "distance_from_school": 8, "age": 16,
                     "study_hours_per_week": 10}
            r = self.pipeline.predict(dummy, model_name=name)
            assert r.risk_level in ("High", "Medium", "Low")


# ─── Schema Tests ─────────────────────────────────────────────────────────────

class TestSchemas:
    """Tests for Pydantic schema validation."""

    def test_valid_student_input(self):
        from schemas import StudentInput
        s = StudentInput(
            age=16, attendance_rate=75.5, exam_score=68.0,
            assignment_completion=72.0, participation_score=65.0,
            num_absences=12, failed_subjects=0,
        )
        assert s.age == 16
        assert s.attendance_rate == 75.5

    def test_invalid_attendance_rate(self):
        from schemas import StudentInput
        from pydantic import ValidationError
        with pytest.raises(ValidationError):
            StudentInput(
                age=16, attendance_rate=150,  # > 100 — invalid
                exam_score=70, assignment_completion=70,
                participation_score=65, num_absences=10,
            )

    def test_role_enum_excludes_admin(self):
        from schemas import RoleEnum
        valid_roles = [r.value for r in RoleEnum]
        assert "admin" not in valid_roles
        assert "student" in valid_roles
        assert "teacher" in valid_roles

    def test_batch_student_input(self):
        from schemas import BatchStudentInput, StudentInput
        batch = BatchStudentInput(students=[
            StudentInput(age=15, attendance_rate=70, exam_score=60,
                        assignment_completion=65, participation_score=55, num_absences=20),
            StudentInput(age=17, attendance_rate=90, exam_score=85,
                        assignment_completion=88, participation_score=82, num_absences=5),
        ])
        assert len(batch.students) == 2


# ─── Risk Mapping Edge Cases ──────────────────────────────────────────────────

class TestRiskBoundaries:
    """Tests for edge cases in risk probability boundaries."""

    def setup_method(self):
        from ml.pipeline import PersistIQMLPipeline
        self.pipeline = PersistIQMLPipeline()

    def test_exactly_70_percent_is_high(self):
        level, _, _ = self.pipeline._map_risk(0.70)
        assert level == "High"

    def test_just_below_70_is_medium(self):
        level, _, _ = self.pipeline._map_risk(0.699)
        assert level == "Medium"

    def test_exactly_40_percent_is_medium(self):
        level, _, _ = self.pipeline._map_risk(0.40)
        assert level == "Medium"

    def test_just_below_40_is_low(self):
        level, _, _ = self.pipeline._map_risk(0.399)
        assert level == "Low"

    def test_confidence_levels(self):
        assert self.pipeline._confidence_label(0.95) == "High"
        assert self.pipeline._confidence_label(0.55) == "Moderate"
        assert self.pipeline._confidence_label(0.45) == "Low"
