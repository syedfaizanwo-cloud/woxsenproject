from pydantic import BaseModel, Field


class ReviewRequest(BaseModel):
    reviewer_id: str = Field(
        min_length=1,
        max_length=100,
    )

    reason: str = Field(
        min_length=3,
        max_length=1000,
    )