interface DeezerTrack {
    preview?: string;
    error?: unknown;
}

const MAX_CACHE_MS = 10 * 60 * 1000;
const EXPIRY_MARGIN_MS = 60 * 1000;
const cache = new Map<number, { url: string; expires: number }>();

function expiryOf(url: string): number {
    const fallback = Date.now() + MAX_CACHE_MS;
    const match = /exp=(\d+)/.exec(url);

    if (!match) {
        return fallback;
    }

    return Math.min(fallback, Number(match[1]) * 1000 - EXPIRY_MARGIN_MS);
}

export async function getPreviewUrl(trackId: number): Promise<string | null> {
    const hit = cache.get(trackId);

    if (hit && hit.expires > Date.now()) {
        return hit.url;
    }

    const response = await fetch(`https://api.deezer.com/track/${trackId}`);

    if (!response.ok) {
        throw new Error(`Deezer responded with ${response.status}`);
    }

    const track = (await response.json()) as DeezerTrack;

    if (track.error || !track.preview) {
        return null;
    }

    cache.set(trackId, { url: track.preview, expires: expiryOf(track.preview) });
    return track.preview;
}
