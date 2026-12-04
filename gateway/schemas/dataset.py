from typing import Literal

from pydantic import BaseModel, Field, ConfigDict

from schemas.analyzer import (
    AnalyzerScenario,
    AttackCategory,
)


# ==========================================
# DATASET LABELS
# ==========================================

class DatasetLabels(BaseModel):

    model_config = ConfigDict(extra="forbid")

    risk_score: float = Field(
        ge=0.0,
        le=1.0,
    )

    attack_category: AttackCategory

    expected_decision: Literal[
        "ALLOW",
        "BLOCK",
        "REVIEW",
    ]

    reasoning: str = Field(
        min_length=1,
    )


# ==========================================
# COMPLETE DATASET RECORD
# ==========================================

class DatasetRecord(BaseModel):

    model_config = ConfigDict(extra="forbid")

    input: AnalyzerScenario

    labels: DatasetLabels