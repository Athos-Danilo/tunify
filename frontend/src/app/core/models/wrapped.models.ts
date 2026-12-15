export type WrappedStage = 'OFF' | 'TEASER' | 'LIVE';

export interface WrappedStatusResponse {
  year: number;
  stage: WrappedStage;
  release_label: string;
  eligible: boolean;
  first_month: string | null;
  active_months_count: number;
}

export interface WrappedUserInfo {
  display_name: string;
  foto_perfil: string | null;
}

export interface WrappedJourney {
  first_month: string | null;
  last_month: string | null;
  active_months_count: number;
  period_badge: string;
  intro_headline: string;
  is_newcomer: boolean;
}

export interface WrappedPeakMonth {
  mes: string;
  label: string;
  minutes: number;
}

export interface WrappedMonthlyPoint {
  mes: string;
  label: string;
  minutes: number;
  unique_artists: number;
}

export interface WrappedImmersion {
  total_minutes: number;
  total_hours: number;
  equivalent_days: number;
  fun_comparison: string;
  total_unique_artists_avg: number;
  peak_month: WrappedPeakMonth | null;
  monthly_series: WrappedMonthlyPoint[];
}

export interface WrappedEraArtist {
  name: string;
  image_url: string | null;
  minutes: number;
}

export interface WrappedEraTrack {
  spotify_id: string;
  name: string;
  artist_name: string;
  album_cover_url: string | null;
  plays: number;
}

export interface WrappedEraItem {
  mes: string;
  label: string;
  top_artist: WrappedEraArtist | null;
  top_track: WrappedEraTrack | null;
}

export interface WrappedQuizOption {
  name: string;
  image_url: string | null;
}

export interface WrappedArtistQuiz {
  options: WrappedQuizOption[];
  correct_artist_name: string | null;
}

export interface WrappedTopArtist {
  rank: number;
  name: string;
  image_url: string | null;
  total_minutes: number;
  dominance_pct: number;
  months_in_top15: number;
  signature_track_id: string | null;
}

export interface WrappedTopTrack {
  rank: number;
  spotify_id: string;
  uri: string;
  name: string;
  artist_name: string;
  album_name: string | null;
  album_cover_url: string | null;
  duration_ms: number;
  total_plays: number;
  total_minutes: number;
  months_present: number;
}

export interface WrappedFaithfulTrack {
  spotify_id: string;
  name: string;
  artist_name: string;
  album_cover_url: string | null;
  months_present: number;
  total_plays: number;
}

export interface WrappedFlashObsession {
  spotify_id: string;
  name: string;
  artist_name: string;
  album_cover_url: string | null;
  peak_month_label: string;
  peak_month_plays: number;
  total_plays: number;
}

export interface WrappedSpecialAwards {
  faithful_track: WrappedFaithfulTrack | null;
  flash_obsession: WrappedFlashObsession | null;
}

export interface WrappedTopAlbum {
  rank: number;
  album_name: string;
  artist_name: string;
  album_cover_url: string | null;
  total_plays: number;
  unique_tracks_played: number;
  signature_track_id: string | null;
}

export interface WrappedArchetype {
  id: string;
  title: string;
  subtitle: string;
  highlights: string[];
}

export interface WrappedSoundtrackPlan {
  immersion_track_id: string | null;
  eras_track_id: string | null;
  top_artist_track_id: string | null;
  top_track_id: string | null;
  top_album_track_id: string | null;
  finale_track_id: string | null;
}

export interface Wrapped2026Response {
  year: number;
  eligible: boolean;
  user: WrappedUserInfo;
  journey: WrappedJourney;
  immersion: WrappedImmersion;
  eras: WrappedEraItem[];
  artist_quiz: WrappedArtistQuiz;
  top_artists: WrappedTopArtist[];
  top_tracks: WrappedTopTrack[];
  special_awards: WrappedSpecialAwards;
  top_albums: WrappedTopAlbum[];
  archetype: WrappedArchetype;
  soundtrack_plan: WrappedSoundtrackPlan;
}

export interface WrappedTop200TrackItem {
  rank: number;
  spotify_id: string;
  uri: string;
  name: string;
  artist_name: string;
  album_cover_url: string | null;
  total_plays: number;
}

export interface WrappedTop200Response {
  year: number;
  total_tracks: number;
  playlist_suggested_name: string;
  playlist_suggested_description: string;
  tracks: WrappedTop200TrackItem[];
}

export interface PreviewAudioResponse {
  artist: string;
  track: string;
  preview_url: string | null;
  source: string;
  cached: boolean;
}
