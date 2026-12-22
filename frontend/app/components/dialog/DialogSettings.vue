<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

const { isPlaylist, groups, store, setExcluded, setSkipKnown, setVolume, resetProgress } = useGame();
const { groupName } = useSongText();
const toast = useToast();

const resetArmed = ref(false);
let resetTimer = 0;

const skipKnown = computed({
    get: () => store.skipKnown,
    set: value => setSkipKnown(value),
});

const volume = computed({
    get: () => store.volume,
    set: value => setVolume(Number(value)),
});

function isIncluded(name: string): boolean {
    return !store.excluded.includes(name);
}

function toggleGroup(name: string, event: Event): void {
    const checkbox = event.target as HTMLInputElement;
    const excluded = checkbox.checked
        ? store.excluded.filter(item => item !== name)
        : [...store.excluded, name];

    if (excluded.length >= groups.value.length) {
        checkbox.checked = true;
        toast.show(isPlaylist.value ? "toast.needArtist" : "toast.needAlbum");
        return;
    }

    setExcluded(excluded);
}

function onReset(): void {
    if (!resetArmed.value) {
        resetArmed.value = true;
        resetTimer = window.setTimeout(() => {
            resetArmed.value = false;
        }, 3000);
        return;
    }

    window.clearTimeout(resetTimer);
    resetArmed.value = false;
    resetProgress();
    open.value = false;
    toast.show("toast.reset");
}

onBeforeUnmount(() => {
    window.clearTimeout(resetTimer);
});
</script>

<template>
    <DialogBase v-model:open="open" :title="$t('header.settings')">
        <h4>{{ isPlaylist ? $t("settings.whichArtists") : $t("settings.whichAlbums") }}</h4>
        <div class="album-picks">
            <label v-for="group in groups" :key="group.name" class="pick">
                <input type="checkbox" :checked="isIncluded(group.name)" @change="toggleGroup(group.name, $event)">
                <img :src="group.cover" alt="" loading="lazy" width="34" height="34">
                <span>{{ groupName(group.name) }}<small>{{ $t("common.songs", group.songs.length) }} · {{ group.label }}</small></span>
            </label>
        </div>
        <div class="pick-actions">
            <button class="link" @click="setExcluded([])">{{ $t("settings.selectAll") }}</button>
            <button v-if="!isPlaylist" class="link" @click="setExcluded([BSIDES_GROUP])">{{ $t("settings.studioOnly") }}</button>
        </div>
        <label class="switch">
            <input v-model="skipKnown" type="checkbox">
            <span class="track"><i /></span>
            <span>{{ $t("settings.skipKnown") }}</span>
        </label>
        <label class="volume">
            <span>{{ $t("settings.volume") }}</span>
            <input v-model.number="volume" type="range" min="0" max="100" step="1">
        </label>
        <div class="danger">
            <button class="btn ghost small reset" :class="{ confirm: resetArmed }" @click="onReset">
                {{ resetArmed ? $t("settings.resetConfirm") : $t("settings.reset") }}
            </button>
        </div>
    </DialogBase>
</template>
