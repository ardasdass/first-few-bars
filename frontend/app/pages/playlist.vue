<script setup lang="ts">
import type { PlaylistInput, PlaylistResponse } from "~/types/game";

const POLL_MS = 8000;

const { t } = useI18n();
const game = useGame();
const { fetchPlaylist, fetchPreview } = useApi();
const { tracks, setTracks } = usePlaylist();

const { ready } = game;

const editing = ref(!tracks.value.length);
const busy = ref(false);
const failed = ref(false);
const status = ref<PlaylistResponse | null>(null);
let timer = 0;
let request = 0;

useHead({
    title: () => `${t("playlist.name")} · ${APP_NAME}`,
    htmlAttrs: { "data-artist": "playlist" },
});

function show(response: PlaylistResponse): void {
    status.value = response;

    if (ready.value && game.gameId.value === "playlist") {
        game.addSongs(response.songs);
    } else if (response.songs.length) {
        game.open("playlist", response.songs, fetchPreview);
    }
}

async function load(input: PlaylistInput): Promise<PlaylistResponse | null> {
    const current = ++request;

    window.clearTimeout(timer);
    failed.value = false;

    try {
        const response = await fetchPlaylist(input);

        if (current !== request) {
            return null;
        }

        if (response.pending) {
            timer = window.setTimeout(reload, POLL_MS);
        }

        return response;
    } catch {
        if (current === request) {
            failed.value = true;
        }

        return null;
    }
}

async function reload(): Promise<void> {
    const response = await load({ tracks: [...tracks.value] });

    if (response) {
        show(response);
    } else if (failed.value && ready.value) {
        timer = window.setTimeout(reload, POLL_MS);
    }
}

async function submit(input: PlaylistInput): Promise<void> {
    busy.value = true;
    const response = await load(input);
    busy.value = false;

    if (!response) {
        return;
    }

    game.close("playlist");
    setTracks(response.ids);
    editing.value = false;
    show(response);
}

function edit(): void {
    failed.value = false;
    editing.value = true;
}

function cancel(): void {
    editing.value = false;
    reload();
}

onMounted(() => {
    if (tracks.value.length) {
        reload();
    }
});

onBeforeUnmount(() => {
    request++;
    window.clearTimeout(timer);
    game.close("playlist");
});
</script>

<template>
    <main class="game">
        <nav class="game-nav">
            <NuxtLink to="/" class="link">{{ $t("nav.artists") }}</NuxtLink>
            <button v-if="!editing" class="link" @click="edit">{{ $t("playlist.change") }}</button>
        </nav>
        <PlaylistImport v-if="editing" :busy="busy" :failed="failed" :cancellable="tracks.length > 0" @submit="submit" @cancel="cancel" />
        <template v-else>
            <p v-if="failed && !ready" class="hint">
                {{ $t("app.serverError") }}
                <button class="link" @click="reload">{{ $t("app.retry") }}</button>
            </p>
            <p v-else-if="!status" class="hint">{{ $t("app.loading") }}</p>
            <template v-else>
                <p v-if="status.pending" class="import-status" role="status">{{ $t("playlist.pending", status.pending) }}</p>
                <p v-else-if="status.missing" class="import-status">{{ $t("playlist.missing", status.missing) }}</p>
                <GameBoard v-if="ready" />
                <p v-else-if="status.pending" class="hint">{{ $t("playlist.preparing") }}</p>
            </template>
        </template>
    </main>
</template>
