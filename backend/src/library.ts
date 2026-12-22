import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { ARTISTS } from "./artists.ts";
import { getCatalog } from "./catalog.ts";
import { fetchTrack, findDeezer, findYouTube, mainArtistOf, matchKey, toSong, type SpotifyTrack } from "./matcher.ts";
import { sleep } from "./providers.ts";
import { modifiedAt, readSongs, writeSongs } from "./storage.ts";
import type { Song } from "./types.ts";

interface LibrarySong extends Song {
    also?: string[];
}

export interface PlaylistStatus {
    songs: Song[];
    pending: number;
    missing: number;
}

const WORKERS = 2;
const PAUSE_MS = 1000;
const COOLDOWN_MS = 5 * 60 * 1000;
const RETRY_MISSING_MS = 24 * 60 * 60 * 1000;
const RETRY_UNREADABLE_MS = 60 * 60 * 1000;
const SAVE_DELAY_MS = 5000;
const MAX_QUEUE = 5000;
const BACKEND_DIR = fileURLToPath(new URL("..", import.meta.url));

const songs = new Map<string, LibrarySong>();
const songByTrack = new Map<string, LibrarySong>();
const songByKey = new Map<string, LibrarySong>();
const queue = new Set<string>();
const active = new Set<string>();
const missing = new Map<string, number>();
const claims = new Map<string, Promise<void>>();

let loadedAt = 0;
let working = 0;
let coolUntil = 0;
let saveTimer: NodeJS.Timeout | null = null;
let disk: Promise<void> = Promise.resolve();
let measuring = false;

function remember(song: LibrarySong): void {
    songs.set(song.id, song);
    songByTrack.set(song.id, song);
    songByKey.set(matchKey(song.mainArtist ?? song.artist ?? "", song.title), song);

    for (const id of song.also ?? []) {
        songByTrack.set(id, song);
    }
}

async function pull(): Promise<void> {
    const mtime = await modifiedAt("library");

    if (mtime === loadedAt) {
        return;
    }

    for (const stored of await readSongs<LibrarySong>("library")) {
        const known = songs.get(stored.id);

        if (!known) {
            remember(stored);
        } else if (known.start === undefined) {
            known.start = stored.start;
        }
    }

    loadedAt = mtime;
}

function onDisk(task: () => Promise<void>): Promise<void> {
    const run = disk.then(task);
    disk = run.catch(() => undefined);
    return run;
}

async function save(): Promise<void> {
    await pull();
    await writeSongs("library", [...songs.values()]);
    loadedAt = await modifiedAt("library");
}

function scheduleSave(): void {
    saveTimer ??= setTimeout(() => {
        saveTimer = null;
        onDisk(save).catch(error => {
            console.error("Could not save the song library:", error);
            scheduleSave();
        });
    }, SAVE_DELAY_MS);
}

async function findCurated(track: SpotifyTrack): Promise<Song | undefined> {
    const key = matchKey(mainArtistOf(track), track.title);

    for (const artist of ARTISTS) {
        const match = (await getCatalog(artist)).songs.find(song => song.yt && matchKey(song.artist ?? artist, song.title) === key);

        if (match) {
            return match;
        }
    }

    return undefined;
}

async function matchTrack(track: SpotifyTrack): Promise<LibrarySong | null> {
    const curated = await findCurated(track);

    if (curated) {
        const { album, year, duration, start, cover, thumb } = curated;
        return { ...toSong(track, curated.yt ?? null, curated.dz), album, year, duration, start, cover, thumb };
    }

    const yt = await findYouTube(track);
    const dz = await findDeezer(track);

    return yt || dz ? toSong(track, yt, dz) : null;
}

async function addTrack(track: SpotifyTrack): Promise<void> {
    const key = matchKey(mainArtistOf(track), track.title);
    await claims.get(key)?.catch(() => undefined);

    const known = songByKey.get(key);

    if (known) {
        known.also = [...(known.also ?? []), track.id];
        songByTrack.set(track.id, known);
        scheduleSave();
        return;
    }

    const claim = matchTrack(track).then(song => {
        if (song) {
            remember(song);
            scheduleSave();
        } else {
            missing.set(track.id, Date.now() + RETRY_MISSING_MS);
        }
    });

    claims.set(key, claim);

    try {
        await claim;
    } finally {
        claims.delete(key);
    }
}

function measureStarts(): void {
    const unmeasured = [...songs.values()].some(song => song.yt && song.start === undefined);

    if (measuring || !unmeasured) {
        return;
    }

    measuring = true;

    const args = ["run", "--no-project", "--with", "yt-dlp", "--with", "av", "--with", "numpy", "scripts/measure-starts.py", "library"];
    const child = spawn("uv", args, { cwd: BACKEND_DIR, stdio: "inherit", windowsHide: true });

    child.on("error", () => {
        measuring = false;
        console.warn("uv is not installed, so silence at the start of new songs is not skipped.");
    });

    child.on("exit", () => {
        measuring = false;
    });
}

async function work(): Promise<void> {
    working++;

    try {
        while (queue.size) {
            const wait = coolUntil - Date.now();

            if (wait > 0) {
                await sleep(wait);
                continue;
            }

            const [id] = queue;
            queue.delete(id);
            active.add(id);

            try {
                const track = await fetchTrack(id);

                if (track) {
                    await addTrack(track);
                } else {
                    missing.set(id, Date.now() + RETRY_UNREADABLE_MS);
                }
            } catch (error) {
                queue.add(id);
                coolUntil = Date.now() + COOLDOWN_MS;
                console.warn(`Song matching paused for 5 minutes: ${(error as Error).message}`);
            } finally {
                active.delete(id);
            }

            await sleep(PAUSE_MS);
        }
    } finally {
        working--;
    }

    if (!working) {
        await onDisk(save);
        measureStarts();
    }
}

function isMissing(id: string): boolean {
    const retryAt = missing.get(id);

    if (retryAt !== undefined && retryAt <= Date.now()) {
        missing.delete(id);
        return false;
    }

    return retryAt !== undefined;
}

export async function resolvePlaylist(ids: string[]): Promise<PlaylistStatus> {
    await onDisk(pull);

    const found = new Map<string, Song>();
    let pending = 0;
    let unavailable = 0;

    for (const id of ids) {
        const song = songByTrack.get(id);

        if (song) {
            const { also, ...visible } = song;
            found.set(song.id, visible);
        } else if (isMissing(id)) {
            unavailable++;
        } else {
            pending++;

            if (!active.has(id) && queue.size < MAX_QUEUE) {
                queue.add(id);
            }
        }
    }

    while (queue.size && working < WORKERS) {
        work().catch(error => console.error("Song matching stopped:", error));
    }

    return { songs: [...found.values()], pending, missing: unavailable };
}

export async function librarySong(id: string): Promise<Song | undefined> {
    await onDisk(pull);
    return songs.get(id);
}

export async function librarySize(): Promise<number> {
    await onDisk(pull);
    return songs.size;
}
