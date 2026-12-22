export type SongKind = "album" | "bside" | "ep" | "single" | "compilation" | "track";
export type ArtistId = "muse" | "teoman";
export type GameId = ArtistId | "playlist";

export interface Artist {
    id: ArtistId;
    name: string;
    path: string;
}

export interface PlaylistInput {
    tracks: string[];
    playlist?: string;
}

export interface PlaylistResponse {
    ids: string[];
    songs: Song[];
    pending: number;
    missing: number;
}

export interface Song {
    id: string;
    title: string;
    artist?: string;
    mainArtist?: string;
    album: string;
    kind: SongKind;
    year: number;
    duration: number;
    yt?: string;
    start?: number;
    dz?: number;
    cover: string;
    thumb: string;
}

export type HintKind = "album" | "artist";
export type GuessType = "skip" | "wrong" | "right";

export interface Guess {
    t: GuessType;
    id?: string;
}

export interface Round {
    id: string;
    guesses: Guess[];
    done: boolean;
    won: boolean;
}

export interface Stats {
    played: number;
    won: number;
    streak: number;
    best: number;
    dist: number[];
}

export interface GameStore {
    stats: Stats;
    known: string[];
    bag: string[];
    excluded: string[];
    skipKnown: boolean;
    volume: number;
    round: Round | null;
    seenHelp: boolean;
}

export interface SongGroup {
    name: string;
    cover: string;
    songs: Song[];
    year: number;
    label: string;
}

export interface NormalizedText {
    str: string;
    map: number[];
}

export interface SearchEntry {
    song: Song;
    text: NormalizedText;
    artist: string;
}

export interface SearchHit extends SearchEntry {
    score: number;
    tokens: string[];
}

export interface TextSegment {
    text: string;
    mark: boolean;
}

export type PlayerStatus = "idle" | "loading" | "ready" | "starting" | "playing" | "error";
export type PlayerSource = "yt" | "dz";
export type PlayerNote = "" | "yt" | "missing";

export interface AudioState {
    status: PlayerStatus;
    source: PlayerSource | null;
    note: PlayerNote;
    ended: boolean;
    time: number;
}

export type DialogName = "help" | "stats" | "collection" | "settings";

export type IconName =
    | "help" | "grid" | "stats" | "sliders" | "close" | "search"
    | "play" | "stop" | "pause" | "x" | "check" | "skip" | "chevron";
