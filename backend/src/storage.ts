import { readFile, rename, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import type { ArtistId } from "./artists.ts";
import type { Song } from "./types.ts";

export type SongList = ArtistId | "library";

export function songsFile(list: SongList): string {
    return fileURLToPath(new URL(`../data/${list}.json`, import.meta.url));
}

export async function modifiedAt(list: SongList): Promise<number> {
    try {
        return (await stat(songsFile(list))).mtimeMs;
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") {
            return 0;
        }

        throw error;
    }
}

export async function readSongs<T extends Song = Song>(list: SongList): Promise<T[]> {
    if (!(await modifiedAt(list))) {
        return [];
    }

    return JSON.parse(await readFile(songsFile(list), "utf8")) as T[];
}

export async function writeSongs(list: SongList, songs: Song[]): Promise<void> {
    const file = songsFile(list);
    const lines = songs.map(song => "    " + JSON.stringify(song));

    await writeFile(`${file}.tmp`, `[\n${lines.join(",\n")}\n]\n`);
    await rename(`${file}.tmp`, file);
}
