"""PersistIQ Pydantic Schemas — v2.0"""
from pydantic import BaseModel, Field, field_validator
from typing import Optional, List, Dict, Any
from enum import Enum

class RoleEnum(str, Enum):
    student = "student"
    teacher = "teacher"

class ModelChoiceEnum(str, Enum):
    logistic_regression = "logistic_regression"
    random_forest = "random_forest"
    gradient_boosting = "gradient_boosting"
    auto = "auto"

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
    login_frequency: Optional[float] = Field(None, ge=0)
    time_on_platform: Optional[float] = Field(None, ge=0)
    interaction_score: Optional[float] = Field(None, ge=0, le=100)
    model_preference: ModelChoiceEnum = ModelChoiceEnum.auto

    @field_validator("attendance_rate","exam_score","assignment_completion","participation_score")
    @classmethod
    def validate_percentage(cls, v): return round(v, 2)

class BatchStudentInput(BaseModel):
    students: List[StudentInput]

class XAIFeature(BaseModel):
    feature: str
    value: float
    contribution: float
    direction: str
    human_readable: str

class PredictionResponse(BaseModel):
    student_id: Optional[str]
    name: Optional[str]
    risk_level: str
    risk_badge: str
    dropout_probability: float
    engagement_score: float
    model_used: str
    confidence: str
    interventions: List[str]
    xai_explanations: Optional[List[XAIFeature]] = None
    timestamp: Optional[str]

class BatchPredictionResponse(BaseModel):
    total: int
    high_risk_count: int
    medium_risk_count: int
    low_risk_count: int
    predictions: List[PredictionResponse]

class Alert(BaseModel):
    id: str
    student_id: str
    student_name: str
    alert_type: str
    severity: str
    message: str
    threshold: Optional[str]
    current_val: Optional[float]
    is_read: bool = False
    escalated: bool = False
    created_at: str

class AlertsResponse(BaseModel):
    total: int
    unread: int
    critical_count: int
    alerts: List[Alert]

class AlertThresholds(BaseModel):
    min_attendance: float = Field(60.0, ge=0, le=100)
    min_exam_score: float = Field(50.0, ge=0, le=100)
    min_engagement: float = Field(40.0, ge=0, le=100)
    max_absences: int = Field(20, ge=0)
    escalation_threshold: float = Field(70.0, ge=0, le=100)

class AIRecommendation(BaseModel):
    student_id: Optional[str]
    student_name: Optional[str]
    risk_level: str
    strategy_title: str
    strategy_body: str
    action_items: List[str]
    priority: str
    confidence: str
    generated_at: str

class AIAdvisorRequest(BaseModel):
    student_id: Optional[str] = None
    name: Optional[str] = None
    risk_level: str
    dropout_probability: float
    engagement_score: float
    attendance_rate: float
    exam_score: float
    assignment_completion: float
    top_risk_factors: List[str] = []
    custom_context: Optional[str] = None

class Intervention(BaseModel):
    id: str
    student_id: str
    student_name: Optional[str]
    intervention_type: str
    status: str
    description: str
    assigned_to: Optional[str]
    started_at: Optional[str]
    completed_at: Optional[str]
    outcome_notes: Optional[str]
    risk_before: Optional[float]
    risk_after: Optional[float]
    created_at: str

class CreateIntervention(BaseModel):
    student_id: str
    student_name: Optional[str]
    intervention_type: str
    description: str
    assigned_to: Optional[str]
    risk_before: Optional[float]

class UpdateIntervention(BaseModel):
    status: Optional[str]
    outcome_notes: Optional[str]
    risk_after: Optional[float]

class InterventionsResponse(BaseModel):
    total: int
    ongoing: int
    completed: int
    interventions: List[Intervention]

class AuditLog(BaseModel):
    id: str
    action: str
    actor_id: Optional[str]
    actor_email: Optional[str]
    actor_role: Optional[str]
    target_id: Optional[str]
    target_type: Optional[str]
    details: Optional[Dict[str, Any]]
    ip_address: Optional[str]
    created_at: str

class AuditLogsResponse(BaseModel):
    total: int
    logs: List[AuditLog]

class CohortStats(BaseModel):
    cohort_name: str
    total_students: int
    high_risk: int
    medium_risk: int
    low_risk: int
    avg_attendance: float
    avg_exam_score: float
    avg_engagement: float
    avg_dropout_prob: float
    dropout_risk_pct: float

class CohortAnalyticsResponse(BaseModel):
    cohorts: List[CohortStats]
    total_students: int
    overall_risk_pct: float

class WhatIfScenario(BaseModel):
    base_student: StudentInput
    delta_attendance: float = Field(0, ge=-50, le=50)
    delta_exam_score: float = Field(0, ge=-50, le=50)
    delta_study_hours: float = Field(0, ge=-20, le=20)
    delta_absences: int = Field(0, ge=-50, le=50)
    delta_assignment: float = Field(0, ge=-50, le=50)

class WhatIfResponse(BaseModel):
    original_probability: float
    simulated_probability: float
    original_risk: str
    simulated_risk: str
    delta: float
    improvement: bool
    key_changes: List[str]
    recommendation: str

class SemesterForecast(BaseModel):
    semester: str
    predicted_dropout_prob: float
    predicted_risk_level: str
    confidence_interval: List[float]
    trend: str

class ForecastResponse(BaseModel):
    student_id: Optional[str]
    student_name: Optional[str]
    current_risk: str
    forecasts: List[SemesterForecast]
    overall_trend: str

class DataQualityIssue(BaseModel):
    field: str
    issue_type: str
    severity: str
    message: str
    suggestion: str

class DataQualityReport(BaseModel):
    student_name: Optional[str]
    total_fields: int
    issues: List[DataQualityIssue]
    quality_score: float
    is_valid: bool

class UserProfile(BaseModel):
    id: str
    email: str
    role: str
    is_approved: bool
    full_name: Optional[str]
    created_at: Optional[str]

class ApprovalUpdate(BaseModel):
    is_approved: bool

class AdminUsersResponse(BaseModel):
    total: int
    pending_count: int
    users: List[UserProfile]

class RiskDistribution(BaseModel):
    high: int
    medium: int
    low: int
    total: int

class PerformanceTrend(BaseModel):
    month: str
    avg_attendance: float
    avg_exam_score: float
    avg_engagement: float
    dropout_count: int

class FeatureImportanceItem(BaseModel):
    feature: str
    importance: float

class StudentUpdate(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = None
    grade: Optional[str] = None
    gender: Optional[str] = None
    attendance_rate: Optional[float] = None
    exam_score: Optional[float] = None
    assignment_completion: Optional[float] = None
    participation_score: Optional[float] = None
    num_absences: Optional[int] = None
    failed_subjects: Optional[int] = None
    study_hours_per_week: Optional[float] = None
    socioeconomic_index: Optional[float] = None
    distance_from_school: Optional[float] = None
    is_verified: Optional[bool] = None

class AnalyticsDashboard(BaseModel):
    risk_distribution: RiskDistribution
    performance_trends: List[PerformanceTrend]
    total_students: int
    avg_engagement_score: float
    high_risk_percentage: float
    feature_importances: List[FeatureImportanceItem]
    recent_predictions: List[PredictionResponse]

class SignUpRequest(BaseModel):
    email: str
    password: str
    full_name: str
    role: RoleEnum = RoleEnum.student

class LoginRequest(BaseModel):
    email: str
    password: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: str
    role: str
    is_approved: bool
    full_name: Optional[str]

class TrainResponse(BaseModel):
    status: str
    best_model: str
    best_auc: float
    model_results: dict
    feature_importances: dict
