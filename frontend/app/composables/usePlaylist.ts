const STORAGE_KEY = "firstFewBars.playlist.tracks";

function read(): string[] {
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]");
        return Array.isArray(saved) ? saved.filter(id => typeof id === "string") : [];
    } catch {
        return [];
    }
}

export function usePlaylist() {
    const tracks = useState<string[]>("playlist-tracks", read);

    function setTracks(ids: string[]): void {
        tracks.value = ids;

        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
        } catch {
            return;
        }
    }

    return { tracks: readonly(tracks), setTracks };
}
