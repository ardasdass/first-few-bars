<script setup lang="ts">
const { round, finishedAt, togglePlay, nextRound } = useGame();

function onKeydown(event: KeyboardEvent): void {
    if (document.querySelector("dialog[open]")) {
        return;
    }

    const tag = (event.target as HTMLElement).tagName;

    if (["INPUT", "TEXTAREA", "SELECT", "BUTTON", "A"].includes(tag)) {
        return;
    }

    if (event.key === " ") {
        event.preventDefault();
        togglePlay();
        return;
    }

    if (event.key === "Enter" && round.value?.done && Date.now() - finishedAt.value > 600) {
        event.preventDefault();
        nextRound();
    }
}

onMounted(() => {
    document.addEventListener("keydown", onKeydown);
});

onBeforeUnmount(() => {
    document.removeEventListener("keydown", onKeydown);
});
</script>

<template>
    <template v-if="round">
        <KnownProgress />
        <GuessList />
        <template v-if="!round.done">
            <ClipPlayer />
            <GuessBox />
        </template>
        <RoundResult v-else />
    </template>
</template>
