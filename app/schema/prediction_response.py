from typing import Literal
from pydantic import BaseModel, Field


class RiskFactor(BaseModel):
    feature: str
    impact: float


class CreditRiskOutput(BaseModel):
    default_probability: float = Field(..., ge=0.0, le=1.0)
    default_prediction: Literal[0, 1]
    threshold: float = Field(..., ge=0.0, le=1.0)
    result: Literal["High default risk", "Low default risk"]
    factors: list[RiskFactor]