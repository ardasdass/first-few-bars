<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

const { gameId, isPlaylist } = useGame();

const artistName = computed(() => findArtist(gameId.value)?.name ?? "");
</script>

<template>
    <DialogBase v-model:open="open" :title="$t('header.help')">
        <div class="prose">
            <i18n-t v-if="isPlaylist" keypath="help.introPlaylist" tag="p" scope="global">
                <template #playlist><b>{{ $t("help.playlist") }}</b></template>
            </i18n-t>
            <i18n-t v-else keypath="help.intro" tag="p" scope="global">
                <template #artist><b>{{ artistName }}</b></template>
            </i18n-t>
            <ol class="steps">
                <i18n-t keypath="help.steps" tag="li" scope="global">
                    <template #second><b>{{ $t("help.second") }}</b></template>
                    <template #skip><b>{{ $t("guess.skip") }}</b></template>
                </i18n-t>
                <i18n-t keypath="help.search" tag="li" scope="global">
                    <template #submit><b>{{ $t("guess.submit") }}</b></template>
                </i18n-t>
                <i18n-t :keypath="isPlaylist ? 'help.hintArtist' : 'help.hintAlbum'" tag="li" scope="global">
                    <template #album><span class="chip warn">{{ $t("hint.album") }}</span></template>
                    <template #artist><span class="chip warn">{{ $t("hint.artist") }}</span></template>
                </i18n-t>
                <li>{{ $t("help.endless") }}</li>
            </ol>
            <p class="muted">{{ $t("help.deck") }}</p>
            <p class="muted">{{ $t("help.silence") }}</p>
            <i18n-t keypath="help.shortcuts" tag="p" scope="global" class="muted">
                <template #space><kbd>{{ $t("help.space") }}</kbd></template>
                <template #enter><kbd>Enter</kbd></template>
                <template #arrows><kbd>↑</kbd><kbd>↓</kbd></template>
            </i18n-t>
        </div>
    </DialogBase>
</template>
