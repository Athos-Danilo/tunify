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


class WrappedUserInfo(BaseModel):
    display_name: str
    foto_perfil: Optional[str] = None


class WrappedJourney(BaseModel):
    first_month: Optional[str] = None
    last_month: Optional[str] = None
    active_months_count: int = 0
    period_badge: str
    intro_headline: str
    is_newcomer: bool


class WrappedPeakMonth(BaseModel):
    mes: str
    label: str
    minutes: int


class WrappedMonthlyPoint(BaseModel):
    mes: str
    label: str
    minutes: int
    unique_artists: int


class WrappedImmersion(BaseModel):
    total_minutes: int
    total_hours: int
    equivalent_days: float
    fun_comparison: str
    total_unique_artists_avg: int
    peak_month: Optional[WrappedPeakMonth] = None
    monthly_series: list[WrappedMonthlyPoint]


class WrappedEraArtist(BaseModel):
    name: str
    image_url: Optional[str] = None
    minutes: int


class WrappedEraTrack(BaseModel):
    spotify_id: str
    name: str
    artist_name: str
    album_cover_url: Optional[str] = None
    plays: int


class WrappedEraItem(BaseModel):
    mes: str
    label: str
    top_artist: Optional[WrappedEraArtist] = None
    top_track: Optional[WrappedEraTrack] = None


class WrappedQuizOption(BaseModel):
    name: str
    image_url: Optional[str] = None


class WrappedArtistQuiz(BaseModel):
    options: list[WrappedQuizOption]
    correct_artist_name: Optional[str] = None


class WrappedTopArtist(BaseModel):
    rank: int
    name: str
    image_url: Optional[str] = None
    total_minutes: int
    dominance_pct: float
    months_in_top15: int
    signature_track_id: Optional[str] = None


class WrappedTopTrack(BaseModel):
    rank: int
    spotify_id: str
    uri: str
    name: str
    artist_name: str
    album_name: Optional[str] = None
    album_cover_url: Optional[str] = None
    duration_ms: int
    total_plays: int
    total_minutes: int
    months_present: int


class WrappedFaithfulTrack(BaseModel):
    spotify_id: str
    name: str
    artist_name: str
    album_cover_url: Optional[str] = None
    months_present: int
    total_plays: int


class WrappedFlashObsession(BaseModel):
    spotify_id: str
    name: str
    artist_name: str
    album_cover_url: Optional[str] = None
    peak_month_label: str
    peak_month_plays: int
    total_plays: int


class WrappedSpecialAwards(BaseModel):
    faithful_track: Optional[WrappedFaithfulTrack] = None
    flash_obsession: Optional[WrappedFlashObsession] = None


class WrappedTopAlbum(BaseModel):
    rank: int
    album_name: str
    artist_name: str
    album_cover_url: Optional[str] = None
    total_plays: int
    unique_tracks_played: int
    signature_track_id: Optional[str] = None


class WrappedArchetype(BaseModel):
    id: str
    title: str
    subtitle: str
    highlights: list[str]


class WrappedSoundtrackPlan(BaseModel):
    immersion_track_id: Optional[str] = None
    eras_track_id: Optional[str] = None
    top_artist_track_id: Optional[str] = None
    top_track_id: Optional[str] = None
    top_album_track_id: Optional[str] = None
    finale_track_id: Optional[str] = None


class Wrapped2026Response(BaseModel):
    year: int = 2026
    eligible: bool = True
    user: WrappedUserInfo
    journey: WrappedJourney
    immersion: WrappedImmersion
    eras: list[WrappedEraItem]
    artist_quiz: WrappedArtistQuiz
    top_artists: list[WrappedTopArtist]
    top_tracks: list[WrappedTopTrack]
    special_awards: WrappedSpecialAwards
    top_albums: list[WrappedTopAlbum]
    archetype: WrappedArchetype
    soundtrack_plan: WrappedSoundtrackPlan


class WrappedTop200TrackItem(BaseModel):
    rank: int
    spotify_id: str
    uri: str
    name: str
    artist_name: str
    album_cover_url: Optional[str] = None
    total_plays: int


class WrappedTop200Response(BaseModel):
    year: int = 2026
    total_tracks: int
    playlist_suggested_name: str = "Tunify Wrapped 2026 — Top 200"
    playlist_suggested_description: str = (
        "Suas 200 músicas mais ouvidas de 2026 no Tunify, ordenadas da #1 à #200."
    )
    tracks: list[WrappedTop200TrackItem]


class PreviewAudioResponse(BaseModel):
    artist: str
    track: str
    preview_url: Optional[str] = None
    source: str = "deezer"
    cached: bool = False
