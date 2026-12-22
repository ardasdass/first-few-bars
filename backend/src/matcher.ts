import { deezer, isEmbeddable, REQUEST_TIMEOUT_MS, sleep, ytmSearch } from "./providers.ts";
import type { Song } from "./types.ts";

interface DeezerHit {
    id: number;
    title: string;
    duration: number;
    artist: { name: string };
}

export interface SpotifyTrack {
    id: string;
    title: string;
    artists: string[];
    album: string;
    year: number;
    duration: number;
    image: string;
}

type Flavor = "studio" | "live" | "acoustic" | "remix";

const MAX_DRIFT = 6;
const ARTIST_ALIASES: Record<string, string> = { "华晨宇": "Hua Chen Yu" };

const VERSION = /\b(live|konseri?|acoustic|akustik|remix|remaster(ed)?|sessions?|version|versiyon(u)?|edit|demo|mix|feat\.?|ft\.?|with)(?!\p{L})|canlı/iu;
const LATIN = /\p{Script=Latin}/u;

function keyOf(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/ı/g, "i")
        .replace(/&/g, "and")
        .replace(/[^\p{L}\p{N}]+/gu, "");
}

function cleanTitle(title: string): string {
    const clean = title
        .replace(/\s*[\[(]([^\])]*)[\])]/g, (match: string, inner: string) => (VERSION.test(inner) ? "" : match))
        .replace(/\s+-\s+(.*)$/, (match: string, suffix: string) => (VERSION.test(suffix) ? "" : match))
        .trim();

    return clean || title;
}

function flavorOf(title: string): Flavor {
    const extra = title.slice(cleanTitle(title).length);

    if (/\blive\b|konser|canlı/i.test(extra)) {
        return "live";
    }

    if (/acoustic|akustik/i.test(extra)) {
        return "acoustic";
    }

    return /remix|\bmix\b/i.test(extra) ? "remix" : "studio";
}

export function mainArtistOf(track: SpotifyTrack): string {
    return ARTIST_ALIASES[track.artists[0]] ?? track.artists[0];
}

function decodeHtml(text: string): string {
    return text
        .replace(/&#x([0-9a-f]+);/gi, (_, code: string) => String.fromCodePoint(parseInt(code, 16)))
        .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Number(code)))
        .replace(/&quot;/g, '"')
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&amp;/g, "&");
}

async function fetchPage(url: string): Promise<string | null> {
    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch(url, {
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                headers: { "user-agent": "curl/8.0" },
            });

            if (response.ok) {
                return await response.text();
            }
        } catch {
            await sleep(500);
        }

        await sleep(1500 * (attempt + 1));
    }

    return null;
}

export async function readPlaylist(playlistId: string): Promise<string[]> {
    const page = await fetchPage(`https://open.spotify.com/embed/playlist/${playlistId}`);
    const matches = page?.matchAll(/spotify:track:([A-Za-z0-9]{22})/g) ?? [];

    return [...new Set([...matches].map(match => match[1]))];
}

export async function fetchTrack(id: string): Promise<SpotifyTrack | null> {
    const page = await fetchPage(`https://open.spotify.com/track/${id}`);

    if (!page) {
        return null;
    }

    const read = (name: string): string => {
        const match = new RegExp(`<meta (?:property|name)="${name}" content="([^"]*)"`).exec(page);
        return decodeHtml(match?.[1] ?? "");
    };

    const title = read("og:title");
    const artist = read("music:musician_description");
    const artistCount = page.match(/name="music:musician" /g)?.length ?? 1;
    const description = read("og:description");

    if (!title || !artist) {
        return null;
    }

    return {
        id,
        title,
        artists: artistCount > 1 ? artist.split(", ") : [artist],
        album: description.slice(artist.length + 3).replace(/ · [^·]+ · \d{4}$/, ""),
        year: Number(read("music:release_date").slice(0, 4)),
        duration: Number(read("music:duration")),
        image: read("og:image"),
    };
}

export async function findYouTube(track: SpotifyTrack): Promise<string | null> {
    const titleKey = keyOf(cleanTitle(track.title));
    const flavor = flavorOf(track.title);
    const artistKeys = [...track.artists, mainArtistOf(track)].map(keyOf);
    const isLatin = LATIN.test(track.artists[0]);

    for (const query of [`${track.artists[0]} ${track.title}`, `${mainArtistOf(track)} ${cleanTitle(track.title)}`]) {
        const matches = (await ytmSearch(query))
            .map(result => ({
                ...result,
                key: keyOf(cleanTitle(result.title)),
                drift: Math.abs(result.seconds - track.duration),
                sameFlavor: flavorOf(result.title) === flavor,
                sameArtist: artistKeys.some(key => keyOf(result.artist).includes(key)),
            }))
            .filter(result => result.key === titleKey && result.drift <= MAX_DRIFT)
            .filter(result => result.sameFlavor || result.drift <= 2)
            .filter(result => result.sameArtist || (!isLatin && result.drift <= 3))
            .sort((a, b) => Number(b.sameFlavor) - Number(a.sameFlavor) || a.drift - b.drift);

        for (const match of matches.slice(0, 4)) {
            if (await isEmbeddable(match.videoId)) {
                return match.videoId;
            }
        }

        await sleep(200);
    }

    return null;
}

export async function findDeezer(track: SpotifyTrack): Promise<number | undefined> {
    const title = cleanTitle(track.title);
    const query = encodeURIComponent(`artist:"${track.artists[0]}" track:"${title}"`);
    const hits = (await deezer<DeezerHit>(`/search?q=${query}&limit=15`)).data;

    return hits
        .filter(hit => keyOf(cleanTitle(hit.title)) === keyOf(title) && keyOf(hit.artist.name) === keyOf(track.artists[0]))
        .sort((a, b) => Math.abs(a.duration - track.duration) - Math.abs(b.duration - track.duration))[0]?.id;
}

export function toSong(track: SpotifyTrack, yt: string | null, dz: number | undefined): Song {
    return {
        id: track.id,
        title: cleanTitle(track.title),
        artist: track.artists.map(name => ARTIST_ALIASES[name] ?? name).join(", "),
        mainArtist: mainArtistOf(track),
        album: track.album,
        kind: "track",
        year: track.year,
        duration: track.duration,
        yt: yt ?? undefined,
        dz,
        cover: track.image,
        thumb: track.image.replace("ab67616d0000b273", "ab67616d00001e02"),
    };
}

export function matchKey(artist: string, title: string): string {
    return `${keyOf(artist)}|${keyOf(cleanTitle(title))}`;
}
