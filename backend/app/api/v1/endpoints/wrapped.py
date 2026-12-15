from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.core.security import obter_usuario_atual
from app.models.user import User
from app.schemas.wrapped import (
    PreviewAudioResponse,
    Wrapped2026Response,
    WrappedStatusResponse,
    WrappedTop200Response,
)
from app.services.preview_audio_service import PreviewAudioService
from app.services.wrapped_service import WrappedService

router = APIRouter()


@router.get("/2026/status", response_model=WrappedStatusResponse)
def obter_status_wrapped_2026(
    usuario: User = Depends(obter_usuario_atual),
    db: Session = Depends(get_db),
):
    return WrappedService.obter_status_2026(
        db,
        usuario,
        settings.WRAPPED_2026_STAGE,
        settings.WRAPPED_2026_ALLOWED_USERS,
    )


@router.get("/2026", response_model=Wrapped2026Response)
def obter_wrapped_2026(
    usuario: User = Depends(obter_usuario_atual),
    db: Session = Depends(get_db),
):
    WrappedService.verificar_acesso_wrapped_2026(
        usuario, settings.WRAPPED_2026_STAGE, settings.WRAPPED_2026_ALLOWED_USERS
    )
    return WrappedService.gerar_wrapped_2026(db, usuario)


@router.get("/2026/top200", response_model=WrappedTop200Response)
def obter_top200_wrapped_2026(
    usuario: User = Depends(obter_usuario_atual),
    db: Session = Depends(get_db),
):
    WrappedService.verificar_acesso_wrapped_2026(
        usuario, settings.WRAPPED_2026_STAGE, settings.WRAPPED_2026_ALLOWED_USERS
    )
    return WrappedService.obter_top200_2026(db, usuario)


@router.get("/preview-audio", response_model=PreviewAudioResponse)
async def obter_preview_audio(
    artist: str = Query(..., min_length=1),
    track: str = Query(..., min_length=1),
    usuario: User = Depends(obter_usuario_atual),
):
    WrappedService.verificar_acesso_wrapped_2026(
        usuario, settings.WRAPPED_2026_STAGE, settings.WRAPPED_2026_ALLOWED_USERS
    )
    return await PreviewAudioService.obter_preview(artist, track)
