from pydantic import BaseModel, ConfigDict, Field
from typing import Optional


class PredictRequest(BaseModel):
    user_id: Optional[str] = None
    category: str = "other"
    priority: str = "medium"
    title: str = ""
    description: str = ""
    title_length: int = 0
    description_length: int = 0
    has_deadline: bool = False
    days_until_deadline: int = 0
    day_of_week: int = 0
    hour_of_day: int = 12


class PredictResponse(BaseModel):
    model_config = ConfigDict(protected_namespaces=())

    estimated_minutes: int
    confidence: Optional[float] = None
    confidence_score: Optional[float] = None
    confidence_label: Optional[str] = None
    lower_bound_minutes: Optional[int] = None
    upper_bound_minutes: Optional[int] = None
    out_of_distribution: bool = False
    mention_detected: bool = False
    used_fallback: bool = False
    warnings: list[str] = Field(default_factory=list)
    model_version: str = "1.0.0"


class TrainRequest(BaseModel):
    user_id: Optional[str] = None
    api_base_url: str = "http://localhost:5000"
    auth_token: str = ""


class TrainResponse(BaseModel):
    status: str
    samples_used: int
    mae: Optional[float] = None
    mape: Optional[float] = None
