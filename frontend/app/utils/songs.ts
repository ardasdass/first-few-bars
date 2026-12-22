import type { HintKind, Song, SongGroup } from "~/types/game";

export function groupOf(song: Song): string {
    if (song.kind === "track") {
        return song.mainArtist ?? song.artist ?? "";
    }

    return song.kind === "album" ? song.album : BSIDES_GROUP;
}

export function hintOf(guess: Song, answer: Song): HintKind | null {
    const sameArtist = guess.mainArtist === answer.mainArtist;

    if (sameArtist && guess.album === answer.album) {
        return "album";
    }

    return sameArtist && answer.mainArtist ? "artist" : null;
}

export function dedupeSongs(songs: Song[]): Song[] {
    const seen = new Set<string>();

    return songs.filter(song => {
        const key = `${normalizeKey(song.mainArtist ?? "")}|${normalizeKey(song.title)}`;

        if (!song.id || seen.has(song.id) || seen.has(key)) {
            return false;
        }

        seen.add(song.id);
        seen.add(key);
        return true;
    });
}

export function buildGroups(songs: Song[]): SongGroup[] {
    const groups = new Map<string, { cover: string; songs: Song[] }>();

    for (const song of songs) {
        const name = groupOf(song);
        const group = groups.get(name);

        if (group) {
            group.songs.push(song);
        } else {
            groups.set(name, { cover: song.thumb, songs: [song] });
        }
    }

    const result: SongGroup[] = [...groups].map(([name, group]) => {
        const years = group.songs.map(song => song.year);
        const low = Math.min(...years);
        const high = Math.max(...years);

        return {
            name,
            cover: group.cover,
            songs: group.songs,
            year: low,
            label: low === high ? String(low) : `${low}–${high}`,
        };
    });

    if (songs[0]?.kind === "track") {
        return result.sort((a, b) => b.songs.length - a.songs.length || a.name.localeCompare(b.name, "tr"));
    }

    return result.sort((a, b) => Number(a.name === BSIDES_GROUP) - Number(b.name === BSIDES_GROUP) || a.year - b.year);
}
