<script setup lang="ts">
import type { DialogName } from "~/types/game";

const { t, locale } = useI18n();
const { ready, round, answer, songs, store, gameId } = useGame();

const dialogs = reactive<Record<DialogName, boolean>>({
    help: false,
    stats: false,
    collection: false,
    settings: false,
});

useHead({
    title: APP_NAME,
    htmlAttrs: { lang: locale },
    meta: [{ name: "description", content: () => t("meta.description") }],
});

const ambientCover = computed(() => (ready.value && round.value?.done ? answer.value?.cover ?? null : null));

watch(ready, isReady => {
    if (isReady && !store.seenHelp) {
        store.seenHelp = true;
        dialogs.help = true;
    }
});
</script>

<template>
    <AppAmbient :cover="ambientCover" />
    <AppHeader :playable="ready" @open="dialogs[$event] = true" />

    <NuxtPage />

    <footer class="foot">
        <template v-if="ready">
            {{ gameId === "playlist" ? $t("app.sourcePlaylist") : $t("app.sourceCatalog") }}
            {{ $t("app.songCount", songs.length) }}
        </template>
    </footer>

    <YouTubeHost />
    <AppToast />

    <DialogHelp v-model:open="dialogs.help" />
    <DialogStats v-model:open="dialogs.stats" />
    <DialogCollection v-model:open="dialogs.collection" />
    <DialogSettings v-model:open="dialogs.settings" />
</template>
