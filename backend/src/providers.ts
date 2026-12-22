export interface DeezerList<T> {
    data: T[];
    error?: unknown;
}

export interface YtmResult {
    videoId: string;
    title: string;
    artist: string;
    seconds: number;
}

interface YtmItem {
    flexColumns: Array<{ musicResponsiveListItemFlexColumnRenderer: { text: { runs?: Array<{ text: string }> } } }>;
    playlistItemData?: { videoId?: string };
}

export const REQUEST_TIMEOUT_MS = 10000;

export const sleep = (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms));

export async function mapPool<T, R>(items: T[], workers: number, task: (item: T) => Promise<R>): Promise<R[]> {
    const results = new Array<R>(items.length);
    let next = 0;

    async function work(): Promise<void> {
        while (next < items.length) {
            const index = next++;
            results[index] = await task(items[index]);
        }
    }

    await Promise.all(Array.from({ length: workers }, work));
    return results;
}

export async function deezer<T>(path: string): Promise<DeezerList<T>> {
    for (let attempt = 0; attempt < 5; attempt++) {
        try {
            const response = await fetch("https://api.deezer.com" + path, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
            const body = (await response.json()) as DeezerList<T>;

            if (!body.error) {
                return body;
            }
        } catch (error) {
            console.warn(`Retrying Deezer request: ${path} (${error})`);
        }

        await sleep(1500 * (attempt + 1));
    }

    throw new Error("Deezer request failed: " + path);
}

function collectItems(node: unknown, out: YtmItem[]): void {
    if (!node || typeof node !== "object") {
        return;
    }

    const record = node as Record<string, unknown>;

    if (record.musicResponsiveListItemRenderer) {
        out.push(record.musicResponsiveListItemRenderer as YtmItem);
    }

    for (const key in record) {
        collectItems(record[key], out);
    }
}

function parseItem(item: YtmItem): YtmResult | null {
    const videoId = item.playlistItemData?.videoId;

    if (!videoId) {
        return null;
    }

    const columns = item.flexColumns.map(column => {
        const runs = column.musicResponsiveListItemFlexColumnRenderer.text.runs ?? [];
        return runs.map(run => run.text).join("");
    });
    const meta = (columns[1] ?? "").split(" • ");
    const [minutes, seconds] = (meta[meta.length - 1] ?? "").split(":").map(Number);

    return {
        videoId,
        title: columns[0] ?? "",
        artist: meta[0] ?? "",
        seconds: minutes * 60 + seconds,
    };
}

export async function ytmSearch(query: string): Promise<YtmResult[]> {
    const body = {
        context: { client: { clientName: "WEB_REMIX", clientVersion: "1.20241211.01.00", hl: "en", gl: "US" } },
        query,
        params: "EgWKAQIIAWoKEAkQBRAKEAMQBA%3D%3D",
    };

    for (let attempt = 0; attempt < 3; attempt++) {
        try {
            const response = await fetch("https://music.youtube.com/youtubei/v1/search?prettyPrint=false", {
                method: "POST",
                signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
                headers: {
                    "content-type": "application/json",
                    "user-agent": "Mozilla/5.0",
                    origin: "https://music.youtube.com",
                    referer: "https://music.youtube.com/",
                },
                body: JSON.stringify(body),
            });

            if (!response.ok) {
                throw new Error(String(response.status));
            }

            const items: YtmItem[] = [];
            collectItems(await response.json(), items);

            return items.map(parseItem).filter((result): result is YtmResult => result !== null);
        } catch {
            await sleep(1000 * (attempt + 1));
        }
    }

    throw new Error("YouTube Music search is not responding. Try again later.");
}

export async function isEmbeddable(videoId: string): Promise<boolean> {
    try {
        const response = await fetch(`https://www.youtube.com/embed/${videoId}`, {
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
            headers: {
                referer: "http://localhost:3000/",
                "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
            },
        });
        const html = await response.text();
        const match = html.match(/previewPlayabilityStatus\\?":\{([^}]*)\}/);

        if (!match) {
            return false;
        }

        const status = match[1].replace(/\\"/g, '"');
        return /"status":"OK"/.test(status) && /"playableInEmbed":true/.test(status);
    } catch {
        return false;
    }
}
