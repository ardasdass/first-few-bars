<script setup lang="ts">
import type { PlaylistInput } from "~/types/game";

defineProps<{ busy: boolean; failed: boolean; cancellable: boolean }>();

const emit = defineEmits<{ submit: [input: PlaylistInput]; cancel: [] }>();

const text = ref("");
const input = computed(() => parsePlaylist(text.value));
const usable = computed(() => input.value.tracks.length > 0 || !!input.value.playlist);

const summary = computed(() => {
    if (input.value.tracks.length) {
        return "tracks";
    }

    if (input.value.playlist) {
        return "playlist";
    }

    return text.value.trim() ? "invalid" : "";
});
</script>

<template>
    <form class="import" @submit.prevent="usable && emit('submit', input)">
        <h2>{{ $t("playlist.title") }}</h2>
        <p class="muted">{{ $t("playlist.intro") }}</p>
        <ol class="steps">
            <li>{{ $t("playlist.stepOpen") }}</li>
            <i18n-t keypath="playlist.stepCopy" tag="li" scope="global">
                <template #all><kbd>Ctrl</kbd><kbd>A</kbd></template>
                <template #copy><kbd>Ctrl</kbd><kbd>C</kbd></template>
            </i18n-t>
            <li>{{ $t("playlist.stepPaste") }}</li>
        </ol>
        <textarea
        v-model="text"
        rows="6"
        spellcheck="false"
        :aria-label="$t('playlist.field')"
        placeholder="https://open.spotify.com/track/…" />
        <p class="import-note" role="status">
            <template v-if="summary === 'tracks'">{{ $t("playlist.found", input.tracks.length) }}</template>
            <template v-else-if="summary === 'playlist'">{{ $t("playlist.linkFound") }}</template>
            <template v-else-if="summary === 'invalid'">{{ $t("playlist.invalid") }}</template>
        </p>
        <p v-if="failed" class="notice">{{ $t("playlist.failed") }}</p>
        <div class="btn-row">
            <button v-if="cancellable" type="button" class="btn ghost" @click="emit('cancel')">{{ $t("common.cancel") }}</button>
            <button type="submit" class="btn primary" :disabled="!usable || busy">{{ busy ? $t("playlist.adding") : $t("playlist.submit") }}</button>
        </div>
        <p class="muted small">{{ $t("playlist.privacy") }}</p>
    </form>
</template>
