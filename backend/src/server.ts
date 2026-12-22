import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { ARTISTS, isArtist, type ArtistId } from "./artists.ts";
import { getCatalog } from "./catalog.ts";
import { getPreviewUrl } from "./deezer.ts";
import { librarySize, librarySong, resolvePlaylist } from "./library.ts";
import { readPlaylist } from "./matcher.ts";
import type { Song } from "./types.ts";

const PORT = Number(process.env.PORT) || 4000;
const MAX_BODY_BYTES = 64 * 1024;
const MAX_TRACKS = 1000;
const SPOTIFY_ID = /^[A-Za-z0-9]{22}$/;

const CORS_HEADERS: Record<string, string> = {
    "access-control-allow-origin": process.env.CORS_ORIGIN ?? "*",
    "access-control-allow-methods": "GET, POST, OPTIONS",
    "access-control-allow-headers": "content-type, if-none-match",
    "access-control-expose-headers": "etag",
};

const SONGS_ROUTE = /^\/api\/([^/]+)\/songs$/;
const PREVIEW_ROUTE = /^\/api\/([^/]+)\/songs\/([^/]+)\/preview$/;

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): void {
    const payload = typeof body === "string" ? body : JSON.stringify(body);

    res.writeHead(status, {
        ...CORS_HEADERS,
        "content-type": "application/json; charset=utf-8",
        ...headers,
    });
    res.end(payload);
}

function decodeSegment(value: string): string | null {
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}

async function handleSongs(req: IncomingMessage, res: ServerResponse, artist: ArtistId): Promise<void> {
    const catalog = await getCatalog(artist);

    if (req.headers["if-none-match"] === catalog.etag) {
        res.writeHead(304, { ...CORS_HEADERS, etag: catalog.etag });
        res.end();
        return;
    }

    send(res, 200, catalog.json, { etag: catalog.etag, "cache-control": "no-cache" });
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown> | null> {
    const chunks: Buffer[] = [];
    let size = 0;

    for await (const chunk of req as AsyncIterable<Buffer>) {
        size += chunk.length;

        if (size <= MAX_BODY_BYTES) {
            chunks.push(chunk);
        }
    }

    if (size > MAX_BODY_BYTES) {
        return null;
    }

    try {
        const body: unknown = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
    } catch {
        return null;
    }
}

function isSpotifyId(value: unknown): value is string {
    return typeof value === "string" && SPOTIFY_ID.test(value);
}

async function handlePlaylist(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const body = await readBody(req);
    const tracks = body?.tracks ?? [];
    const playlist = body?.playlist;

    if (!body || !Array.isArray(tracks) || !tracks.every(isSpotifyId) || (playlist !== undefined && !isSpotifyId(playlist))) {
        send(res, 400, { error: "Expected Spotify track ids or a playlist id" });
        return;
    }

    const listed = playlist ? await readPlaylist(playlist) : [];
    const ids = [...new Set([...tracks, ...listed])].slice(0, MAX_TRACKS);

    if (!ids.length) {
        send(res, 422, { error: "No songs found in this playlist" });
        return;
    }

    send(res, 200, { ids, ...(await resolvePlaylist(ids)) }, { "cache-control": "no-store" });
}

async function findSong(list: string, id: string): Promise<Song | undefined> {
    if (list === "playlist") {
        return librarySong(id);
    }

    return isArtist(list) ? (await getCatalog(list)).byId.get(id) : undefined;
}

async function handlePreview(res: ServerResponse, list: string, rawId: string): Promise<void> {
    const id = decodeSegment(rawId);
    const song = id ? await findSong(list, id) : undefined;

    if (!song) {
        send(res, 404, { error: "Song not found" });
        return;
    }

    const preview = song.dz ? await getPreviewUrl(song.dz) : null;

    if (!preview) {
        send(res, 404, { error: "Preview not found" });
        return;
    }

    send(res, 200, { preview }, { "cache-control": "no-store" });
}

async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const { pathname } = new URL(req.url ?? "/", "http://localhost");

    if (req.method === "OPTIONS") {
        res.writeHead(204, CORS_HEADERS);
        res.end();
        return;
    }

    if (req.method === "POST" && pathname === "/api/playlist") {
        await handlePlaylist(req, res);
        return;
    }

    if (req.method !== "GET") {
        send(res, 405, { error: "Method not allowed" }, { allow: "GET, OPTIONS" });
        return;
    }

    if (pathname === "/api/health") {
        const counts = await Promise.all(ARTISTS.map(async artist => [artist, (await getCatalog(artist)).songs.length] as const));
        send(res, 200, { ok: true, songs: { ...Object.fromEntries(counts), library: await librarySize() } });
        return;
    }

    const songsMatch = SONGS_ROUTE.exec(pathname);

    if (songsMatch && isArtist(songsMatch[1])) {
        await handleSongs(req, res, songsMatch[1]);
        return;
    }

    const previewMatch = PREVIEW_ROUTE.exec(pathname);

    if (previewMatch) {
        await handlePreview(res, previewMatch[1], previewMatch[2]);
        return;
    }

    send(res, 404, { error: "Not found" });
}

const server = createServer((req, res) => {
    handle(req, res).catch(error => {
        console.error(error);

        if (!res.headersSent) {
            send(res, 502, { error: "Server error" });
        }
    });
});

server.listen(PORT, () => {
    console.log(`First Few Bars API: http://localhost:${PORT}`);
});
