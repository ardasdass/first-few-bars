<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

const { songs, groups, knownSet } = useGame();
const { groupName } = useSongText();

const albums = computed(() => groups.value.map(group => {
    const got = group.songs.filter(song => knownSet.value.has(song.id)).length;

    return {
        ...group,
        got,
        complete: got === group.songs.length,
        percent: (got / group.songs.length) * 100,
    };
}));
</script>

<template>
    <DialogBase v-model:open="open" :title="$t('header.collection')" wide>
        <p class="muted">
            {{ $t("collection.summary", { total: songs.length, known: knownSet.size }) }}
        </p>
        <div v-for="album in albums" :key="album.name" class="coll-album">
            <div class="coll-head">
                <img :src="album.cover" alt="" loading="lazy" width="52" height="52">
                <div>
                    <b>{{ groupName(album.name) }}</b>
                    <small>{{ album.label }} · {{ $t("common.songs", album.songs.length) }}</small>
                </div>
                <span class="count" :class="{ full: album.complete }">{{ album.got }} / {{ album.songs.length }}</span>
                <div class="bar">
                    <i :style="{ width: `${album.percent}%` }" />
                </div>
            </div>
            <div class="coll-songs">
                <span v-for="song in album.songs" :key="song.id" :class="{ got: knownSet.has(song.id) }">{{ song.title }}</span>
            </div>
        </div>
    </DialogBase>
</template>
