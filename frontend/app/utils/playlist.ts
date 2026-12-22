import type { PlaylistInput } from "~/types/game";

const TRACK = /(?:spotify:track:|open\.spotify\.com\/(?:intl-[\w-]+\/)?track\/)([A-Za-z0-9]{22})/g;
const PLAYLIST = /(?:spotify:playlist:|open\.spotify\.com\/(?:intl-[\w-]+\/)?playlist\/)([A-Za-z0-9]{22})/;

export function parsePlaylist(text: string): PlaylistInput {
    const tracks = [...new Set([...text.matchAll(TRACK)].map(match => match[1] as string))];

    return { tracks, playlist: PLAYLIST.exec(text)?.[1] };
}
