<script setup lang="ts">
const open = defineModel<boolean>("open", { required: true });

const { store, round } = useGame();
const { t } = useI18n();

const cells = computed(() => {
    const stats = store.stats;
    const percent = stats.played ? Math.round((stats.won / stats.played) * 100) : 0;

    return [
        { value: stats.played, label: t("stats.played") },
        { value: `${percent}%`, label: t("stats.won") },
        { value: stats.streak, label: t("stats.streak") },
        { value: stats.best, label: t("stats.best") },
    ];
});

const highlighted = computed(() => {
    const current = round.value;

    if (!current?.done) {
        return -1;
    }

    return current.won ? current.guesses.length - 1 : 6;
});

const bars = computed(() => {
    const max = Math.max(1, ...store.stats.dist);

    return store.stats.dist.map((count, index) => ({
        label: index < 6 ? String(index + 1) : "X",
        count,
        width: Math.max(9, (count / max) * 100),
        highlighted: index === highlighted.value,
    }));
});
</script>

<template>
    <DialogBase v-model:open="open" :title="$t('header.stats')">
        <div class="stat-grid">
            <div v-for="cell in cells" :key="cell.label" class="stat">
                <b>{{ cell.value }}</b>
                <span>{{ cell.label }}</span>
            </div>
        </div>
        <h4>{{ $t("stats.distribution") }}</h4>
        <div class="dist">
            <div v-for="bar in bars" :key="bar.label" class="dist-row">
                <span>{{ bar.label }}</span>
                <div class="dist-bar" :class="{ hi: bar.highlighted }" :style="{ width: `${bar.width}%` }">{{ bar.count }}</div>
            </div>
        </div>
    </DialogBase>
</template>
