import type { Song } from "~/types/game";

export function useSongText() {
    const { t } = useI18n();

    function groupName(name: string): string {
        return name === BSIDES_GROUP ? t("song.bsides") : name;
    }

    function releaseOf(song: Song): string {
        const { album } = song;

        switch (song.kind) {
            case "bside":
                return t("song.bside", { album });
            case "ep":
                return t("song.ep", { album });
            case "single":
                return song.id.startsWith(normalizeKey(album)) ? t("song.single") : t("song.singleBside", { album });
            default:
                return album;
        }
    }

    function songMeta(song: Song): string {
        return [song.artist, releaseOf(song), song.year].filter(Boolean).join(" · ");
    }

    return { groupName, songMeta };
}
