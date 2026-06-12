"""
PersistIQ ML Pipeline
Multi-model dropout prediction system using Scikit-Learn.
Models: Logistic Regression (baseline), Random Forest, Gradient Boosting
"""

import logging
import numpy as np
import pandas as pd
import joblib
import os
from typing import Dict, Any, Tuple
from dataclasses import dataclass

from sklearn.pipeline import Pipeline
from sklearn.preprocessing import StandardScaler, LabelEncoder
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.metrics import classification_report, roc_auc_score

logger = logging.getLogger(__name__)

MODELS_DIR = os.path.join(os.path.dirname(__file__), "saved_models")
os.makedirs(MODELS_DIR, exist_ok=True)


@dataclass
class RiskResult:
    risk_level: str
    risk_badge: str
    probability: float
    model_used: str
    interventions: list[str]
    engagement_score: float
    confidence: str


class EngagementScoreTransformer:
    """Engineers a composite engagement score from student features."""

    def fit(self, X: pd.DataFrame) -> "EngagementScoreTransformer":
        return self

    def transform(self, X: pd.DataFrame) -> pd.DataFrame:
        df = X.copy()

        # Weighted engagement formula
        attendance_w = 0.35
        participation_w = 0.25
        assignment_w = 0.20
        exam_w = 0.20

        df["engagement_score"] = (
            df.get("attendance_rate", pd.Series(50, index=df.index)) * attendance_w
            + df.get("participation_score", pd.Series(50, index=df.index)) * participation_w
            + df.get("assignment_completion", pd.Series(50, index=df.index)) * assignment_w
            + df.get("exam_score", pd.Series(50, index=df.index)) * exam_w
        )

        # Binary flags
        df["low_attendance"] = (df.get("attendance_rate", 50) < 60).astype(int)
        df["failing_grade"] = (df.get("exam_score", 50) < 50).astype(int)
        df["disengaged"] = (df["engagement_score"] < 40).astype(int)

        return df


class PersistIQMLPipeline:
    """
    Multi-model ML pipeline for student dropout prediction.
    Implements Logistic Regression, Random Forest, and Gradient Boosting.
    The best model (by AUC) is selected as the primary predictor.
    """

    FEATURE_COLUMNS = [
        "attendance_rate",
        "exam_score",
        "assignment_completion",
        "participation_score",
        "num_absences",
        "failed_subjects",
        "socioeconomic_index",
        "distance_from_school",
        "age",
        "study_hours_per_week",
    ]

    def __init__(self):
        self.models: Dict[str, Pipeline] = {}
        self.best_model_name: str = "gradient_boosting"
        self.feature_importances: Dict[str, float] = {}
        self.engagement_transformer = EngagementScoreTransformer()
        self.is_trained = False
        self._build_pipelines()

    def _build_pipelines(self):
        """Construct sklearn Pipelines for each model."""
        preprocessor_steps = [
            ("imputer", SimpleImputer(strategy="median")),
            ("scaler", StandardScaler()),
        ]

        self.models = {
            "logistic_regression": Pipeline([
                *preprocessor_steps,
                ("clf", LogisticRegression(
                    C=1.0, max_iter=1000, class_weight="balanced", random_state=42
                )),
            ]),
            "random_forest": Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("clf", RandomForestClassifier(
                    n_estimators=200,
                    max_depth=8,
                    min_samples_split=5,
                    class_weight="balanced",
                    random_state=42,
                    n_jobs=-1,
                )),
            ]),
            "gradient_boosting": Pipeline([
                ("imputer", SimpleImputer(strategy="median")),
                ("clf", GradientBoostingClassifier(
                    n_estimators=150,
                    learning_rate=0.1,
                    max_depth=4,
                    subsample=0.8,
                    random_state=42,
                )),
            ]),
        }

    def _engineer_features(self, df: pd.DataFrame) -> pd.DataFrame:
        """Apply feature engineering including engagement score."""
        df = self.engagement_transformer.transform(df)
        return df

    def _prepare_features(self, df: pd.DataFrame) -> np.ndarray:
        """Select and prepare feature matrix."""
        df_eng = self._engineer_features(df)
        all_features = self.FEATURE_COLUMNS + ["engagement_score", "low_attendance", "failing_grade", "disengaged"]
        available = [c for c in all_features if c in df_eng.columns]
        return df_eng[available].values, available

    def generate_synthetic_data(self, n_samples: int = 2000) -> pd.DataFrame:
        """Generate realistic synthetic student data for training."""
        np.random.seed(42)

        # Base population — at-risk students (30% of dataset)
        n_atrisk = int(n_samples * 0.30)
        n_normal = n_samples - n_atrisk

        def make_student_group(n, dropout_rate, att_mean, exam_mean, low_se=False):
            data = {
                "attendance_rate": np.clip(np.random.normal(att_mean, 15, n), 0, 100),
                "exam_score": np.clip(np.random.normal(exam_mean, 20, n), 0, 100),
                "assignment_completion": np.clip(np.random.normal(att_mean + 5, 18, n), 0, 100),
                "participation_score": np.clip(np.random.normal(exam_mean - 5, 15, n), 0, 100),
                "num_absences": np.random.poisson(20 - att_mean / 5, n),
                "failed_subjects": np.random.randint(0, 5 if low_se else 3, n),
                "socioeconomic_index": np.clip(np.random.normal(30 if low_se else 65, 20, n), 0, 100),
                "distance_from_school": np.random.exponential(10 if low_se else 5, n),
                "age": np.random.randint(14, 20, n),
                "study_hours_per_week": np.clip(np.random.normal(5 if low_se else 15, 7, n), 0, 40),
                "dropout": np.random.binomial(1, dropout_rate, n),
            }
            return pd.DataFrame(data)

        at_risk_df = make_student_group(n_atrisk, dropout_rate=0.75, att_mean=50, exam_mean=45, low_se=True)
        normal_df = make_student_group(n_normal, dropout_rate=0.08, att_mean=80, exam_mean=72, low_se=False)

        df = pd.concat([at_risk_df, normal_df], ignore_index=True).sample(frac=1, random_state=42)
        return df

    def train(self, df: pd.DataFrame = None) -> Dict[str, Any]:
        """Train all models and select the best one."""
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
            cv_scores = cross_val_score(pipeline, X_feat, y, cv=5, scoring="roc_auc", n_jobs=-1)

            results[name] = {
                "auc_test": round(auc, 4),
                "auc_cv_mean": round(cv_scores.mean(), 4),
                "auc_cv_std": round(cv_scores.std(), 4),
                "classification_report": classification_report(y_test, pipeline.predict(X_test)),
            }

            if auc > best_auc:
                best_auc = auc
                self.best_model_name = name

        # Extract feature importances from RF
        rf_clf = self.models["random_forest"].named_steps["clf"]
        self.feature_importances = dict(zip(feat_names, rf_clf.feature_importances_))

        self.is_trained = True
        self.save_models()

        return {
            "model_results": results,
            "best_model": self.best_model_name,
            "best_auc": best_auc,
            "feature_importances": self.feature_importances,
        }

    def save_models(self):
        """Persist models and metadata to disk."""
        for name, pipeline in self.models.items():
            path = os.path.join(MODELS_DIR, f"{name}.joblib")
            joblib.dump(pipeline, path)

        joblib.dump({
            "best_model": self.best_model_name,
            "feature_importances": self.feature_importances,
        }, os.path.join(MODELS_DIR, "metadata.joblib"))

    def load_models(self) -> bool:
        """Load pre-trained models from disk."""
        
        try:
            model_files = {
                "logistic_regression": os.path.join(MODELS_DIR, "logistic_regression.joblib"),
                "random_forest": os.path.join(MODELS_DIR, "random_forest.joblib"),
                "gradient_boosting": os.path.join(MODELS_DIR, "gradient_boosting.joblib"),
            }

            missing_files = [name for name, path in model_files.items() if not os.path.exists(path)]
            if missing_files:
                logger.warning(f"Missing model files: {missing_files}")
                return False

            for name, path in model_files.items():
                try:
                    model = joblib.load(path)
                    # Validate that the model is actually fitted
                    if hasattr(model, 'steps') and model.steps:
                        clf = model.named_steps.get('clf')
                        if clf is None:
                            logger.warning(f"Model {name} has no 'clf' step")
                            return False
                        # Check if classifier is fitted
                        if not hasattr(clf, 'classes_'):
                            logger.warning(f"Model {name} classifier is not fitted (no classes_ attribute)")
                            return False
                    self.models[name] = model
                    logger.info(f"Loaded {name} successfully")
                except Exception as e:
                    logger.error(f"Failed to load {name}: {e}")
                    return False

            meta_path = os.path.join(MODELS_DIR, "metadata.joblib")
            if os.path.exists(meta_path):
                meta = joblib.load(meta_path)
                self.best_model_name = meta.get("best_model", "gradient_boosting")
                self.feature_importances = meta.get("feature_importances", {})
                logger.info(f"Loaded metadata: best_model={self.best_model_name}")

            self.is_trained = True
            logger.info("All models loaded successfully, is_trained=True")
            return True
        except Exception as e:
            logger.error(f"Unexpected error in load_models: {e}", exc_info=True)
            return False

    def predict(self, student_data: Dict[str, Any], model_name: str = None) -> RiskResult:
        """Run prediction for a single student."""
        
        if not self.is_trained:
            logger.info("Pipeline not trained, attempting to load models...")
            if not self.load_models():
                logger.info("Failed to load models, training new models...")
                self.train()

        model_name = model_name or self.best_model_name
        if model_name not in self.models:
            logger.error(f"Model {model_name} not in self.models: {list(self.models.keys())}")
            model_name = self.best_model_name
            
        pipeline = self.models[model_name]
        
        # Validate pipeline is fitted before prediction
        if hasattr(pipeline, 'named_steps'):
            clf = pipeline.named_steps.get('clf')
            if clf and not hasattr(clf, 'classes_'):
                logger.error(f"Model {model_name} classifier is not fitted! Retraining...")
                self.train()
                pipeline = self.models[self.best_model_name]

        # Build feature DataFrame
        row = {col: student_data.get(col, np.nan) for col in self.FEATURE_COLUMNS}
        df_input = pd.DataFrame([row])

        X_feat, _ = self._prepare_features(df_input)
        probability = float(pipeline.predict_proba(X_feat)[0][1])

        # Calculate engagement score
        eng_df = self._engineer_features(df_input)
        engagement_score = float(eng_df["engagement_score"].iloc[0])

        risk_level, risk_badge, interventions = self._map_risk(probability)
        confidence = self._confidence_label(probability)

        return RiskResult(
            risk_level=risk_level,
            risk_badge=risk_badge,
            probability=round(probability * 100, 2),
            model_used=model_name.replace("_", " ").title(),
            interventions=interventions,
            engagement_score=round(engagement_score, 2),
            confidence=confidence,
        )

    def _map_risk(self, probability: float) -> Tuple[str, str, list]:
        """Convert dropout probability to risk level + interventions."""
        if probability >= 0.70:
            return (
                "High",
                "🔴 High Risk",
                [
                    "Immediate one-on-one mentorship sessions",
                    "Schedule Parent-Teacher Meeting within 1 week",
                    "Assign supplementary exercises & extra assignments",
                    "Connect with school counselor",
                    "Consider modified academic plan",
                ],
            )
        elif probability >= 0.40:
            return (
                "Medium",
                "🟡 Medium Risk",
                [
                    "Weekly academic progress monitoring",
                    "Enroll in peer tutoring program",
                    "Send bi-weekly progress report to parents",
                    "Increase participation in classroom activities",
                ],
            )
        else:
            return (
                "Low",
                "🟢 Low Risk",
                [
                    "Standard academic tracking",
                    "Encourage participation in extracurriculars",
                    "Monthly check-in with homeroom teacher",
                ],
            )

    def _confidence_label(self, probability: float) -> str:
        dist = min(probability, 1 - probability)
        if dist > 0.30:
            return "High"
        elif dist > 0.15:
            return "Moderate"
        return "Low"

    def batch_predict(self, students_data: list[Dict]) -> list[RiskResult]:
        return [self.predict(s) for s in students_data]


# Singleton instance
_pipeline_instance: PersistIQMLPipeline = None


def get_pipeline() -> PersistIQMLPipeline:
    global _pipeline_instance
    if _pipeline_instance is None:
        _pipeline_instance = PersistIQMLPipeline()
        if not _pipeline_instance.load_models():
            _pipeline_instance.train()
    return _pipeline_instance
