import type { ArtistId } from "./artists.ts";
import { modifiedAt, readSongs } from "./storage.ts";
import type { Catalog } from "./types.ts";

const cache = new Map<ArtistId, { mtime: number; catalog: Catalog }>();

export async function getCatalog(artist: ArtistId): Promise<Catalog> {
    const mtime = await modifiedAt(artist);
    const cached = cache.get(artist);

    if (cached && cached.mtime === mtime) {
        return cached.catalog;
    }

    const songs = await readSongs(artist);
    const catalog: Catalog = {
        songs,
        byId: new Map(songs.map(song => [song.id, song])),
        json: JSON.stringify(songs),
        etag: `"${artist}-${songs.length}-${Math.floor(mtime)}"`,
    };

    cache.set(artist, { mtime, catalog });
    return catalog;
}
