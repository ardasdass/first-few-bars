<script setup lang="ts">
const { round, player, clipLength, togglePlay, newRound } = useGame();
const { t } = useI18n();

const total = TOTAL_SECONDS;
const ticks = CLIPS.slice(0, -1).map(seconds => (seconds / TOTAL_SECONDS) * 100);

const isPlaying = computed(() => player.status === "playing");
const isLoading = computed(() => player.status === "loading" || player.status === "starting");
const shown = computed(() => (isPlaying.value ? Math.min(player.time, clipLength.value) : 0));

const hint = computed(() => {
    if (player.status === "loading") {
        return t("player.loading");
    }

    if (player.status === "error") {
        return t("player.error");
    }

    const left = MAX_GUESSES - (round.value?.guesses.length ?? 0);

    if (left === 1) {
        return t("player.lastTry", clipLength.value);
    }

    return t("player.listen", clipLength.value);
});

const notice = computed(() => {
    if (player.status === "error") {
        return "error";
    }

    return player.source === "dz" ? "preview" : "";
});
</script>

<template>
    <section class="player">
        <div class="timeline" aria-hidden="true">
            <div class="tl-unlocked" :style="{ width: `${(clipLength / total) * 100}%` }" />
            <div class="tl-fill" :style="{ width: `${(shown / total) * 100}%` }" />
            <div class="tl-ticks">
                <i v-for="left in ticks" :key="left" :style="{ left: `${left}%` }" />
            </div>
        </div>
        <div class="tl-labels">
            <span>{{ formatTime(shown) }}</span>
            <span>{{ formatTime(total) }}</span>
        </div>
        <div class="play-row">
            <button
            class="play"
            :class="{ loading: isLoading, playing: isPlaying }"
            :disabled="player.status === 'error'"
            :aria-label="isPlaying ? $t('player.stop') : $t('player.play')"
            @click="togglePlay" >
                <AppIcon name="play" class="i-play" />
                <AppIcon name="stop" class="i-stop" />
                <span class="spinner" />
            </button>
        </div>
        <p class="hint">{{ hint }}</p>
        <p v-if="notice === 'error'" class="notice">
            {{ $t("player.sourceError") }}
            <button class="link" @click="newRound">{{ $t("player.another") }}</button>
        </p>
        <p v-else-if="notice === 'preview'" class="notice">
            {{ $t("player.preview") }}
        </p>
    </section>
</template>
