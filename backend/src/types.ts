export type SongKind = "album" | "bside" | "ep" | "single" | "compilation" | "track";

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

export interface Catalog {
    songs: Song[];
    byId: Map<string, Song>;
    json: string;
    etag: string;
}
