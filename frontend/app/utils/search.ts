import type { Song, SearchEntry, SearchHit, TextSegment } from "~/types/game";

export function buildSearchIndex(songs: Song[]): SearchEntry[] {
    return songs.map(song => ({
        song,
        text: normalizeText(song.title),
        artist: song.kind === "track" ? normalizeText(song.artist ?? "").str : "",
    }));
}

function scoreOf(str: string, query: string, tokens: string[]): number {
    const padded = " " + str;

    if (!tokens.every(token => str.includes(token))) {
        return 4;
    }

    if (str.startsWith(query)) {
        return 0;
    }

    if (padded.includes(" " + query)) {
        return 1;
    }

    if (tokens.every(token => padded.includes(" " + token))) {
        return 2;
    }

    return 3;
}

export function searchSongs(index: SearchEntry[], query: string): SearchHit[] {
    const normalized = normalizeText(query).str.trim();

    if (!normalized) {
        return [];
    }

    const tokens = normalized.split(" ");
    const hits: SearchHit[] = [];

    for (const entry of index) {
        if (!tokens.every(token => entry.text.str.includes(token) || entry.artist.includes(token))) {
            continue;
        }

        hits.push({ ...entry, score: scoreOf(entry.text.str, normalized, tokens), tokens });
    }

    return hits.sort((a, b) =>
        a.score - b.score ||
        a.song.title.length - b.song.title.length ||
        a.song.title.localeCompare(b.song.title));
}

export function highlightSegments(hit: SearchHit): TextSegment[] {
    const { str, map } = hit.text;
    const title = hit.song.title;
    const marked = new Array<boolean>(title.length).fill(false);

    for (const token of hit.tokens) {
        let at = (" " + str).indexOf(" " + token);

        if (at < 0) {
            at = str.indexOf(token);
        }

        if (at < 0) {
            continue;
        }

        for (let i = at; i < at + token.length; i++) {
            const position = map[i];

            if (position !== undefined) {
                marked[position] = true;
            }
        }
    }

    const segments: TextSegment[] = [];

    for (let i = 0; i < title.length; i++) {
        const char = title.charAt(i);
        const mark = marked[i] ?? false;
        const last = segments[segments.length - 1];

        if (last && last.mark === mark) {
            last.text += char;
        } else {
            segments.push({ text: char, mark });
        }
    }

    return segments;
}
