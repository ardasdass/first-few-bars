import type { ArtistId, GameId, PlaylistInput, PlaylistResponse, Song } from "~/types/game";

export function useApi() {
    const baseURL = useRuntimeConfig().public.apiBase;

    function fetchSongs(artist: ArtistId): Promise<Song[]> {
        return $fetch<Song[]>(`/api/${artist}/songs`, { baseURL });
    }

    function fetchPlaylist(input: PlaylistInput): Promise<PlaylistResponse> {
        return $fetch<PlaylistResponse>("/api/playlist", { baseURL, method: "POST", body: input });
    }

    async function fetchPreview(game: GameId, song: Song): Promise<string> {
        const { preview } = await $fetch<{ preview: string }>(`/api/${game}/songs/${encodeURIComponent(song.id)}/preview`, { baseURL });
        return preview;
    }

    return { fetchSongs, fetchPlaylist, fetchPreview };
}
