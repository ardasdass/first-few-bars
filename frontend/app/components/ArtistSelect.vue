<script setup lang="ts">
import type { ArtistId } from "~/types/game";

const props = defineProps<{ current: ArtistId }>();

const selected = computed({
    get: () => props.current,
    set: id => navigateTo(artistOf(id).path),
});
</script>

<template>
    <label class="artist-select">
        <span>{{ $t("nav.artist") }}</span>
        <select v-model="selected">
            <option v-for="artist in ARTISTS" :key="artist.id" :value="artist.id">{{ artist.name }}</option>
        </select>
        <AppIcon name="chevron" />
    </label>
</template>
