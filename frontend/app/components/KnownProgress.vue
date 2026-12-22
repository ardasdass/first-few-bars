<script setup lang="ts">
const { songs, knownSet, poolIds, store } = useGame();
const { t } = useI18n();

const total = computed(() => songs.value.length);
const knownCount = computed(() => knownSet.value.size);
const percent = computed(() => (total.value ? (knownCount.value / total.value) * 100 : 0));
const poolLabel = computed(() => {
    const pool = poolIds.value.length;
    return pool === total.value ? t("progress.fullPool", pool) : t("progress.pool", pool);
});
</script>

<template>
    <section class="known" :aria-label="$t('progress.label')">
        <div class="known-row">
            <span>{{ $t("progress.known") }}</span>
            <b>{{ knownCount }} / {{ total }}</b>
        </div>
        <div class="bar"><i :style="{ width: `${percent}%` }" /></div>
        <div class="known-row small">
            <span>{{ poolLabel }}</span>
            <span>{{ $t("progress.streak", { streak: store.stats.streak, best: store.stats.best }) }}</span>
        </div>
    </section>
</template>
