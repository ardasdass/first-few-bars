<script setup lang="ts">
const { gameId, round, answer, player, songOf, togglePlay, nextRound } = useGame();
const { t } = useI18n();
const { songMeta } = useSongText();
const toast = useToast();

const isActive = computed(() => player.status === "playing" || player.status === "starting");
const duration = computed(() => (player.source === "dz" ? 30 : (answer.value?.duration ?? 0) - (answer.value?.start ?? 0)));
const position = computed(() => (player.ended ? duration.value : player.time));
const progress = computed(() => (duration.value ? Math.min(100, (position.value / duration.value) * 100) : 0));

const statusText = computed(() => {
    const current = round.value;

    if (!current?.won) {
        return t("result.lost");
    }

    const count = current.guesses.length;
    return count === 1 ? t("result.first") : t("result.won", { count, seconds: clipAt(count - 1) });
});

const link = computed(() => {
    const song = answer.value;

    if (song?.yt) {
        return { href: `https://www.youtube.com/watch?v=${encodeURIComponent(song.yt)}`, label: "YouTube" };
    }

    return { href: `https://www.deezer.com/track/${encodeURIComponent(song?.dz ?? "")}`, label: "Deezer" };
});

function share(): void {
    const current = round.value;
    const song = answer.value;

    if (!current || !song) {
        return;
    }

    const squares = current.guesses.map(guess => {
        if (guess.t === "skip") {
            return "⬛";
        }

        if (guess.t === "right") {
            return "🟩";
        }

        return guess.id && hintOf(songOf(guess.id), song) ? "🟨" : "🟥";
    }).join("") + "⬜".repeat(MAX_GUESSES - current.guesses.length);

    const text = `${APP_NAME} · ${findArtist(gameId.value)?.name ?? t("playlist.name")}  ${current.won ? current.guesses.length : "X"}/${MAX_GUESSES}\n🔊${squares}`;

    if (!navigator.clipboard) {
        toast.show("toast.noClipboard");
        return;
    }

    navigator.clipboard.writeText(text).then(
        () => toast.show("toast.copied"),
        () => toast.show("toast.copyFailed"),
    );
}
</script>

<template>
    <section v-if="round && answer" class="result">
        <div class="res-art">
            <img :src="answer.cover" :alt="$t('result.cover', { album: answer.album })" width="500" height="500">
        </div>
        <div class="res-body">
            <p class="res-status" :class="round.won ? 'win' : 'lose'">{{ statusText }}</p>
            <h2 class="res-title">{{ answer.title }}</h2>
            <p class="res-meta">{{ songMeta(answer) }}</p>
            <div class="full">
                <button
                class="mini-play"
                :class="{ playing: isActive }"
                :aria-label="isActive ? $t('result.pause') : $t('result.play')"
                @click="togglePlay">
                    <AppIcon name="play" class="i-play" />
                    <AppIcon name="pause" class="i-pause" />
                </button>
                <div class="full-bar"><i :style="{ width: `${progress}%` }" /></div>
                <span class="full-time">{{ formatTime(position) }} / {{ formatTime(duration) }}</span>
            </div>
            <div class="btn-row">
                <button class="btn ghost" @click="share">{{ $t("result.share") }}</button>
                <a class="btn ghost" :href="link.href" target="_blank" rel="noopener">{{ link.label }}</a>
                <button class="btn primary next" @click="nextRound">{{ $t("result.next") }}</button>
            </div>
        </div>
    </section>
</template>
