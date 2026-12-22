import { ARTISTS, isArtist, type ArtistId } from "../src/artists.ts";
import { deezer, isEmbeddable, mapPool, sleep, ytmSearch } from "../src/providers.ts";
import { readSongs, writeSongs } from "../src/storage.ts";
import type { Song, SongKind } from "../src/types.ts";
import { SOURCES, type ArtistSource } from "./sources.ts";

interface DeezerAlbum {
    id: number;
    title: string;
    record_type: string;
    release_date: string;
    cover_big: string;
    cover_medium: string;
}

interface DeezerTrack {
    id: number;
    title: string;
    duration: number;
    artist?: { name: string };
}

interface AlbumTrack {
    track: DeezerTrack;
    album: DeezerAlbum;
}

interface AlbumInfo {
    rank: number;
    year: number;
    album: string;
    kind: SongKind;
}

type Variant = "hard" | "soft" | null;

interface Candidate {
    key: string;
    title: string;
    variant: Variant;
    info: AlbumInfo;
    duration: number;
    deezerId: number;
    artist: string;
    cover: string;
    coverSmall: string;
    yt: string | null;
}

const MIN_SECONDS = 60;
const DEEZER_WORKERS = 4;
const YOUTUBE_WORKERS = 4;
const HARD_VARIANT = /\b(live|remix|remixx|\w*mix|edit|demo|acoustic|instrumental|acapella|a cappella|session|recorded|only|performance|reinterpretation|extended|alternate|alternative|b-side|ghost town|remaster(ed)?|konser|akustik|miks|remiks|enstr[uü]mental|versiyon(u)?)\b|canlı/i;
const SOFT_VARIANT = /\b(version|soundtrack)\b/i;
const YEAR_SUFFIX = /\s+20\d\d$/;
const BONUS = /\s*[\[(]\s*bonus track\s*[\])]/gi;
const FEAT = /\s*[\[(]\s*(feat\.?|ft\.?|featuring|with|prodüktör|bir tanju okan)\s[^\])]*[\])]/gi;

function splitTitle(raw: string): { clean: string; variant: Variant } {
    let variant: Variant = null;
    let title = raw.replace(FEAT, "").replace(BONUS, "");

    title = title.replace(/\s*[\[(]([^\])]*)[\])]/g, (match: string, inner: string) => {
        if (HARD_VARIANT.test(inner)) {
            variant = variant ?? "hard";
            return "";
        }

        if (SOFT_VARIANT.test(inner)) {
            variant = variant ?? "soft";
            return "";
        }

        return match;
    });

    title = title.replace(/\s+-\s+(live|remaster|.*version).*$/i, () => {
        variant = "hard";
        return "";
    });

    title = title.trim().replace(YEAR_SUFFIX, () => {
        variant = "hard";
        return "";
    });

    return { clean: title.replace(/\s+/g, " ").trim(), variant };
}

function keyOf(title: string): string {
    return splitTitle(title).clean
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/ı/g, "i")
        .replace(/&/g, " and ")
        .replace(/\bpt\b\.?/g, "part")
        .replace(/[’']/g, "")
        .replace(/[^a-z0-9]+/g, "");
}

async function collectDeezer(source: ArtistSource): Promise<AlbumTrack[]> {
    const albums = (await deezer<DeezerAlbum>(`/artist/${source.deezerId}/albums?limit=300`)).data
        .filter(album => !source.skipAlbum.test(album.title));

    const lists = await mapPool(albums, DEEZER_WORKERS, async album => {
        const list = (await deezer<DeezerTrack>(`/album/${album.id}/tracks?limit=300`)).data;
        await sleep(400);
        return list.map(track => ({ track, album }));
    });

    return lists.flat();
}

function albumInfo(source: ArtistSource, album: DeezerAlbum): AlbumInfo {
    const studio = source.studio[album.title];

    if (studio) {
        return {
            rank: studio.bsides ? 1 : 0,
            year: studio.year,
            album: studio.name,
            kind: studio.bsides ? "bside" : "album",
        };
    }

    const deezerYear = Number(album.release_date.slice(0, 4));

    if (/anniversary/i.test(album.title)) {
        return { rank: 3, year: deezerYear, album: album.title, kind: "album" };
    }

    const kinds: Record<string, SongKind> = { ep: "ep", single: "single" };
    const kind = kinds[album.record_type] ?? "compilation";

    return {
        rank: kind === "compilation" ? 3 : 2,
        year: source.singleYears[album.title] ?? deezerYear,
        album: album.title.replace(FEAT, "").replace(/\s*\[.*\]$/, ""),
        kind,
    };
}

function candidateScore(candidate: Candidate): number {
    return (candidate.variant ? 100 : 0) + candidate.info.rank * 10 + (candidate.info.year - 1990) / 100;
}

function dedupe(source: ArtistSource, tracks: AlbumTrack[]): { songs: Candidate[]; removedCount: number } {
    const groups = new Map<string, Candidate[]>();

    for (const { track, album } of tracks) {
        if (track.duration < MIN_SECONDS) {
            continue;
        }

        const rawKey = keyOf(track.title);
        const key = source.aliases[rawKey] ?? rawKey;

        if (!key || source.excludeKeys.has(key)) {
            continue;
        }

        const { clean, variant } = splitTitle(track.title);
        const candidate: Candidate = {
            key,
            title: clean,
            variant,
            info: albumInfo(source, album),
            duration: track.duration,
            deezerId: track.id,
            artist: track.artist?.name || source.name,
            cover: album.cover_big,
            coverSmall: album.cover_medium,
            yt: null,
        };
        const group = groups.get(key);

        if (group) {
            group.push(candidate);
        } else {
            groups.set(key, [candidate]);
        }
    }

    const songs: Candidate[] = [];
    let removedCount = 0;

    for (const group of groups.values()) {
        const usable = group.filter(candidate => candidate.variant !== "hard");

        if (!usable.length) {
            removedCount += group.length;
            continue;
        }

        usable.sort((a, b) => candidateScore(a) - candidateScore(b));
        songs.push(usable[0]);
        removedCount += group.length - 1;
    }

    return { songs, removedCount };
}

function isNearMatch(key: string, target: string): boolean {
    const contains = (key.includes(target) || target.includes(key)) && Math.min(key.length, target.length) >= 4;
    const samePrefix = key.slice(0, 10) === target.slice(0, 10) && key.length >= 10;

    return contains || samePrefix;
}

async function findYouTube(source: ArtistSource, song: Candidate): Promise<string | null> {
    const queries = [`${source.name} ${song.title}`, `${source.name} ${song.title} ${song.info.album}`];

    for (const query of queries) {
        const matches = (await ytmSearch(query))
            .filter(result => result.artist.toLowerCase().includes(source.name.toLowerCase()))
            .filter(result => !YEAR_SUFFIX.test(result.title))
            .filter(result => !HARD_VARIANT.test(result.title.replace(/remaster(ed)?/gi, "")))
            .map(result => {
                const key = keyOf(result.title);
                const exact = key === song.key;

                return {
                    ...result,
                    exact,
                    near: !exact && isNearMatch(key, song.key),
                    drift: Math.abs(result.seconds - song.duration),
                };
            })
            .filter(result => (result.exact && result.drift <= 8) || (result.near && result.drift <= 3))
            .sort((a, b) => Number(b.exact) - Number(a.exact) || a.drift - b.drift);

        for (const match of matches) {
            if (await isEmbeddable(match.videoId)) {
                return match.videoId;
            }
        }

        await sleep(150);
    }

    return null;
}

async function matchYouTube(source: ArtistSource, song: Candidate, previous: Song[]): Promise<string | null> {
    const known = previous.find(item => item.id === song.key || item.dz === song.deezerId);

    if (known?.yt && Math.abs(known.duration - song.duration) <= 3 && await isEmbeddable(known.yt)) {
        return known.yt;
    }

    try {
        return await findYouTube(source, song);
    } catch (error) {
        if (known && !known.yt) {
            return null;
        }

        throw error;
    }
}

function toSong(source: ArtistSource, candidate: Candidate, starts: Map<string, number>): Song {
    return {
        id: candidate.key,
        title: candidate.title,
        artist: candidate.artist === source.name ? undefined : `${candidate.artist} & ${source.name}`,
        album: candidate.info.album,
        kind: candidate.info.kind,
        year: candidate.info.year,
        duration: candidate.duration,
        yt: candidate.yt ?? undefined,
        start: candidate.yt ? starts.get(candidate.yt) : undefined,
        dz: candidate.deezerId,
        cover: candidate.cover,
        thumb: candidate.coverSmall,
    };
}

async function buildArtist(artist: ArtistId): Promise<void> {
    const source = SOURCES[artist];

    console.log(`${source.name}: downloading the Deezer discography...`);
    const tracks = await collectDeezer(source);
    const { songs, removedCount } = dedupe(source, tracks);
    console.log(`${songs.length} unique songs from ${tracks.length} tracks (${removedCount} duplicates and variants removed).`);

    const previous = await readSongs(artist);
    let done = 0;

    await mapPool(songs, YOUTUBE_WORKERS, async song => {
        song.yt = await matchYouTube(source, song, previous);
        done++;

        if (done % 25 === 0 || done === songs.length) {
            console.log(`YouTube matches: ${done}/${songs.length}`);
        }

        await sleep(120);
    });

    const missing = songs.filter(song => !song.yt).map(song => song.title);

    if (missing.length) {
        console.log("No YouTube recording found (the Deezer preview will be used):\n  " + missing.join("\n  "));
    }

    songs.sort((a, b) => a.info.year - b.info.year || a.info.rank - b.info.rank || a.title.localeCompare(b.title));

    const starts = new Map(previous.flatMap(song => (song.yt && song.start !== undefined ? [[song.yt, song.start] as const] : [])));

    await writeSongs(artist, songs.map(song => toSong(source, song, starts)));
    console.log(`Saved ${songs.length} songs.`);
}

const requested = process.argv.slice(2);
const unknown = requested.filter(name => !isArtist(name));

if (unknown.length) {
    throw new Error(`Unknown artist: ${unknown.join(", ")}`);
}

for (const artist of requested.length ? requested.filter(isArtist) : ARTISTS) {
    await buildArtist(artist);
}
