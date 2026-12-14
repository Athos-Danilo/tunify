from typing import Literal, Optional
from pydantic import BaseModel

WrappedStage = Literal["OFF", "TEASER", "LIVE"]


class WrappedStatusResponse(BaseModel):
    year: int = 2026
    stage: WrappedStage
    release_label: str
    eligible: bool
    first_month: Optional[str] = None
    active_months_count: int = 0
