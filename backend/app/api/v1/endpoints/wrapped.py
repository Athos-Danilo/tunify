from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import obter_usuario_atual
from app.models.user import User
from app.schemas.wrapped import WrappedStatusResponse
from app.services.wrapped_service import WrappedService

router = APIRouter()


@router.get("/2026/status", response_model=WrappedStatusResponse)
def obter_status_wrapped_2026(
    usuario: User = Depends(obter_usuario_atual),
    db: Session = Depends(get_db),
):
    return WrappedService.obter_status_2026(db, usuario, settings.WRAPPED_2026_STAGE)
