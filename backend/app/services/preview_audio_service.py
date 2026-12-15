import logging
import time
from typing import Optional
import httpx

from app.schemas.wrapped import PreviewAudioResponse

logger = logging.getLogger(__name__)

DEEZER_SEARCH_URL = "https://api.deezer.com/search"
CACHE_TTL_SECONDS = 6 * 60 * 60  # 6 horas
MAX_CACHE_ENTRIES = 1000
REQUEST_TIMEOUT_SECONDS = 3.0


class PreviewAudioService:
    _cache: dict[tuple[str, str], tuple[float, Optional[str]]] = {}

    @classmethod
    def clear_cache(cls) -> None:
        cls._cache.clear()

    @classmethod
    def _get_cached(cls, key: tuple[str, str]) -> tuple[bool, Optional[str]]:
        entry = cls._cache.get(key)
        if not entry:
            return False, None
        expires_at, preview_url = entry
        if time.monotonic() >= expires_at:
            cls._cache.pop(key, None)
            return False, None
        return True, preview_url

    @classmethod
    def _set_cached(cls, key: tuple[str, str], preview_url: Optional[str]) -> None:
        if len(cls._cache) >= MAX_CACHE_ENTRIES:
            now = time.monotonic()
            expired_keys = [k for k, (exp, _) in cls._cache.items() if now >= exp]
            for k in expired_keys:
                cls._cache.pop(k, None)
            if len(cls._cache) >= MAX_CACHE_ENTRIES:
                oldest_key = next(iter(cls._cache))
                cls._cache.pop(oldest_key, None)
        cls._cache[key] = (time.monotonic() + CACHE_TTL_SECONDS, preview_url)

    @classmethod
    async def _buscar_deezer(cls, client: httpx.AsyncClient, query: str) -> Optional[str]:
        resp = await client.get(DEEZER_SEARCH_URL, params={"q": query, "limit": 1})
        resp.raise_for_status()
        payload = resp.json()
        items = payload.get("data") or []
        if not items:
            return None
        preview = items[0].get("preview")
        return preview if isinstance(preview, str) and preview.strip() else None

    @classmethod
    async def obter_preview(cls, artist: str, track: str) -> PreviewAudioResponse:
        artist_clean = artist.strip()
        track_clean = track.strip()
        if not artist_clean or not track_clean:
            return PreviewAudioResponse(
                artist=artist_clean,
                track=track_clean,
                preview_url=None,
                source="deezer",
                cached=False,
            )

        key = (artist_clean.lower(), track_clean.lower())
        hit, cached_url = cls._get_cached(key)
        if hit:
            return PreviewAudioResponse(
                artist=artist_clean,
                track=track_clean,
                preview_url=cached_url,
                source="deezer",
                cached=True,
            )

        preview_url: Optional[str] = None
        try:
            async with httpx.AsyncClient(timeout=REQUEST_TIMEOUT_SECONDS) as client:
                preview_url = await cls._buscar_deezer(
                    client, f'artist:"{artist_clean}" track:"{track_clean}"'
                )
                if not preview_url:
                    preview_url = await cls._buscar_deezer(
                        client, f"{artist_clean} {track_clean}"
                    )
        except Exception as exc:
            logger.warning("Falha ao buscar prévia no Deezer para %s - %s: %s", artist_clean, track_clean, exc)
            preview_url = None

        cls._set_cached(key, preview_url)
        return PreviewAudioResponse(
            artist=artist_clean,
            track=track_clean,
            preview_url=preview_url,
            source="deezer",
            cached=False,
        )
