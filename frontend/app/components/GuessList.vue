<script setup lang="ts">
import type { IconName } from "~/types/game";

type RowKind = "empty" | "current" | "skip" | "wrong" | "near" | "right";

interface Row {
    key: string;
    index: number;
    kind: RowKind;
    text: string;
    hint: string;
    icon: IconName | null;
    animation: "" | "pop" | "shake";
}

const { round, answer, songOf } = useGame();
const { t } = useI18n();

const animatedIndex = ref(-1);

const rows = computed<Row[]>(() => {
    const current = round.value;

    if (!current) {
        return [];
    }

    return Array.from({ length: MAX_GUESSES }, (_, index): Row => {
        const guess = current.guesses[index];
        const key = `${current.id}-${index}`;

        if (!guess) {
            const kind: RowKind = index === current.guesses.length && !current.done ? "current" : "empty";
            return { key, index, kind, text: "", hint: "", icon: null, animation: "" };
        }

        const animation = index === animatedIndex.value ? (guess.t === "wrong" ? "shake" : "pop") : "";

        if (guess.t === "skip") {
            return { key, index, kind: "skip", text: t("guess.skipped"), hint: "", icon: "skip", animation };
        }

        const song = guess.id ? songOf(guess.id) : null;
        const text = song?.kind === "track" ? `${song.title} · ${song.artist}` : song?.title ?? "?";

        if (guess.t === "right") {
            return { key, index, kind: "right", text, hint: "", icon: "check", animation };
        }

        const hint = song && answer.value ? hintOf(song, answer.value) : null;
        return { key, index, kind: hint ? "near" : "wrong", text, hint: hint ? t(`hint.${hint}`) : "", icon: "x", animation };
    });
});

watch(() => round.value?.guesses.length ?? 0, (length, previous) => {
    animatedIndex.value = length > (previous ?? 0) ? length - 1 : -1;
});

watch(() => round.value?.id, () => {
    animatedIndex.value = -1;
});
</script>

<template>
    <ol class="guesses" :aria-label="$t('guess.list')">
        <li v-for="row in rows" :key="row.key" class="guess" :class="[row.kind, row.animation]">
            <span class="n">{{ row.index + 1 }}</span>
            <span class="mark"><AppIcon v-if="row.icon" :name="row.icon" /></span>
            <span class="txt">{{ row.text }}</span>
            <span v-if="row.kind === 'near'" class="chip warn">{{ row.hint }}</span>
        </li>
    </ol>
</template>
