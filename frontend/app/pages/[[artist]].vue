<script setup lang="ts">
import type { ArtistId } from "~/types/game";

definePageMeta({
    validate: route => !route.params.artist || !!findArtist(String(route.params.artist)),
});

const route = useRoute();
const game = useGame();
const { fetchSongs, fetchPreview } = useApi();

const { ready } = game;

const artist: ArtistId = findArtist(String(route.params.artist ?? ""))?.id ?? "muse";

const { data, error, refresh } = useAsyncData(`songs-${artist}`, () => fetchSongs(artist), { lazy: true });

useHead({
    title: `${artistOf(artist).name} · ${APP_NAME}`,
    htmlAttrs: { "data-artist": artist },
});

onMounted(() => {
    watch(data, songs => {
        if (songs && !(ready.value && game.gameId.value === artist)) {
            game.open(artist, songs, fetchPreview);
        }
    }, { immediate: true });
});

onBeforeUnmount(() => {
    game.close(artist);
});
</script>

<template>
    <main class="game">
        <nav class="game-nav">
            <ArtistSelect :current="artist" />
            <NuxtLink to="/playlist" class="link">{{ $t("nav.playlist") }}</NuxtLink>
        </nav>
        <p v-if="error" class="hint">
            {{ $t("app.serverError") }}
            <button class="link" @click="refresh()">{{ $t("app.retry") }}</button>
        </p>
        <p v-else-if="!ready" class="hint">{{ $t("app.loading") }}</p>
        <GameBoard v-else />
    </main>
</template>
