from datetime import datetime, timezone
from typing import Set
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.models.history import MinutesListened, MonthlyHistory, TopTwoHundred
from app.models.user import User
from app.schemas.wrapped import WrappedStage, WrappedStatusResponse
from app.services.listening_history import BRAZIL_TZ

WRAPPED_YEAR = 2026
VALID_STAGES = ("OFF", "TEASER", "LIVE")

RELEASE_LABELS = {
    "OFF": "",
    "TEASER": "Antes da virada do ano",
    "LIVE": "Disponível agora",
}


def _normalizar_stage(stage_raw: str | None) -> WrappedStage:
    stage = (stage_raw or "OFF").strip().upper()
    if stage in VALID_STAGES:
        return stage  # type: ignore[return-value]
    return "OFF"


def _to_brazil_dt(dt: datetime | str) -> datetime:
    if isinstance(dt, str):
        dt = datetime.fromisoformat(dt)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(BRAZIL_TZ)


def _month_bounds_utc(year: int, month: int) -> tuple[datetime, datetime]:
    start_br = datetime(year, month, 1, 0, 0, tzinfo=BRAZIL_TZ)
    if month == 12:
        end_br = datetime(year + 1, 1, 1, 0, 0, tzinfo=BRAZIL_TZ)
    else:
        end_br = datetime(year, month + 1, 1, 0, 0, tzinfo=BRAZIL_TZ)
    return start_br.astimezone(timezone.utc), end_br.astimezone(timezone.utc)


class WrappedService:
    @staticmethod
    def listar_meses_ativos_2026(db: Session, user_id: int) -> list[str]:
        """Retorna os meses (YYYY-MM) de 2026 em que o usuário possui histórico."""
        prefixo = f"{WRAPPED_YEAR}-"
        active_months: Set[str] = set()

        for (mes,) in db.query(MinutesListened.mes_referencia).filter(
            MinutesListened.user_id == user_id,
            MinutesListened.mes_referencia.like(f"{prefixo}%"),
        ).distinct().all():
            if mes and len(mes) == 7 and mes[:4] == str(WRAPPED_YEAR):
                active_months.add(mes)

        for (mes,) in db.query(TopTwoHundred.mes_referencia).filter(
            TopTwoHundred.user_id == user_id,
            TopTwoHundred.mes_referencia.like(f"{prefixo}%"),
        ).distinct().all():
            if mes and len(mes) == 7 and mes[:4] == str(WRAPPED_YEAR):
                active_months.add(mes)

        inicio_ano_utc, fim_ano_utc = (
            datetime(WRAPPED_YEAR, 1, 1, 0, 0, tzinfo=BRAZIL_TZ).astimezone(timezone.utc),
            datetime(WRAPPED_YEAR + 1, 1, 1, 0, 0, tzinfo=BRAZIL_TZ).astimezone(timezone.utc),
        )

        bounds = db.query(
            func.min(MonthlyHistory.played_at),
            func.max(MonthlyHistory.played_at),
        ).filter(
            MonthlyHistory.user_id == user_id,
            MonthlyHistory.played_at >= inicio_ano_utc,
            MonthlyHistory.played_at < fim_ano_utc,
        ).first()

        if bounds and bounds[0] is not None and bounds[1] is not None:
            min_br = _to_brazil_dt(bounds[0])
            max_br = _to_brazil_dt(bounds[1])

            if (min_br.year, min_br.month) == (max_br.year, max_br.month):
                if min_br.year == WRAPPED_YEAR:
                    active_months.add(f"{min_br.year}-{min_br.month:02d}")
            else:
                start_month = min_br.month if min_br.year == WRAPPED_YEAR else 1
                end_month = max_br.month if max_br.year == WRAPPED_YEAR else 12
                for m in range(start_month, end_month + 1):
                    mes_str = f"{WRAPPED_YEAR}-{m:02d}"
                    if mes_str in active_months:
                        continue
                    m_start_utc, m_end_utc = _month_bounds_utc(WRAPPED_YEAR, m)
                    existe = db.query(MonthlyHistory.id).filter(
                        MonthlyHistory.user_id == user_id,
                        MonthlyHistory.played_at >= m_start_utc,
                        MonthlyHistory.played_at < m_end_utc,
                    ).first()
                    if existe is not None:
                        active_months.add(mes_str)

        return sorted(active_months)

    @staticmethod
    def obter_status_2026(
        db: Session,
        usuario: User,
        stage_raw: str | None,
    ) -> WrappedStatusResponse:
        stage = _normalizar_stage(stage_raw)
        meses = WrappedService.listar_meses_ativos_2026(db, usuario.id)
        return WrappedStatusResponse(
            year=WRAPPED_YEAR,
            stage=stage,
            release_label=RELEASE_LABELS[stage],
            eligible=len(meses) > 0,
            first_month=meses[0] if meses else None,
            active_months_count=len(meses),
        )
