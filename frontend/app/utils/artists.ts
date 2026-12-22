import type { Artist, ArtistId } from "~/types/game";

export const ARTISTS: Artist[] = [
    { id: "muse", name: "Muse", path: "/" },
    { id: "teoman", name: "Teoman", path: "/teoman" },
];

export function findArtist(id: string): Artist | undefined {
    return ARTISTS.find(artist => artist.id === id);
}

export function artistOf(id: ArtistId): Artist {
    return ARTISTS.find(artist => artist.id === id) as Artist;
}
