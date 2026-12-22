export const ARTISTS = ["muse", "teoman"] as const;

export type ArtistId = (typeof ARTISTS)[number];

export function isArtist(value: string): value is ArtistId {
    return (ARTISTS as readonly string[]).includes(value);
}
