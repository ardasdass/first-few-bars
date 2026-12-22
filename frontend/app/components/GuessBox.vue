<script setup lang="ts">
const { isPlaylist, songs, round, clipLength, finishedAt, isUsed, submitGuess, skip } = useGame();
const { songMeta } = useSongText();

const query = ref("");
const selectedId = ref<string | null>(null);
const open = ref(false);
const active = ref(-1);
const wrapper = useTemplateRef<HTMLElement>("wrapper");
const input = useTemplateRef<HTMLInputElement>("input");
const listbox = useTemplateRef<HTMLUListElement>("listbox");

const index = computed(() => buildSearchIndex(songs.value));
const hits = computed(() => searchSongs(index.value, query.value).slice(0, 60));

const extraSeconds = computed(() => {
    const used = round.value?.guesses.length ?? 0;
    return used < MAX_GUESSES - 1 ? clipAt(used + 1) - clipLength.value : 0;
});

const activeId = computed(() => (open.value && active.value >= 0 ? `opt-${active.value}` : undefined));

function firstUsable(): number {
    return hits.value.findIndex(hit => !isUsed(hit.song.id));
}

function showResults(): void {
    open.value = query.value.trim() !== "";
    active.value = open.value ? firstUsable() : -1;
}

function onInput(event: Event): void {
    query.value = (event.target as HTMLInputElement).value;

    const key = normalizeKey(query.value);
    const matches = songs.value.filter(song => normalizeKey(song.title) === key);
    const exact = matches.length === 1 ? matches[0] : undefined;
    selectedId.value = exact && !isUsed(exact.id) ? exact.id : null;

    showResults();
}

function onFocus(): void {
    if (query.value && !selectedId.value) {
        showResults();
    }
}

function moveActive(step: number): void {
    const count = hits.value.length;

    if (!count) {
        return;
    }

    let next = active.value;

    for (let i = 0; i < count; i++) {
        next = (next + step + count) % count;
        const hit = hits.value[next];

        if (hit && !isUsed(hit.song.id)) {
            active.value = next;
            return;
        }
    }
}

function choose(position: number): void {
    const hit = hits.value[position];

    if (!hit || isUsed(hit.song.id)) {
        return;
    }

    selectedId.value = hit.song.id;
    query.value = hit.song.title;
    open.value = false;
}

function clear(): void {
    query.value = "";
    selectedId.value = null;
    open.value = false;
    active.value = -1;
}

function clearAndFocus(): void {
    clear();
    input.value?.focus();
}

function submit(): void {
    if (selectedId.value && submitGuess(selectedId.value)) {
        clear();
    }
}

function onKeydown(event: KeyboardEvent): void {
    if (event.key === "ArrowDown") {
        event.preventDefault();

        if (open.value) {
            moveActive(1);
        } else {
            showResults();
        }

        return;
    }

    if (event.key === "ArrowUp") {
        event.preventDefault();

        if (open.value) {
            moveActive(-1);
        }

        return;
    }

    if (event.key === "Enter") {
        event.preventDefault();

        if (open.value && active.value >= 0) {
            choose(active.value);
        } else if (selectedId.value) {
            submit();
        }

        return;
    }

    if (event.key === "Escape" && open.value) {
        event.stopPropagation();
        open.value = false;
    }
}

function onDocumentClick(event: MouseEvent): void {
    if (!wrapper.value?.contains(event.target as Node)) {
        open.value = false;
    }
}

watch(active, async () => {
    await nextTick();
    listbox.value?.querySelector(".active")?.scrollIntoView({ block: "nearest" });
});

watch(() => round.value?.id, () => {
    clear();
});

onMounted(() => {
    document.addEventListener("click", onDocumentClick);

    if (finishedAt.value > 0 && matchMedia("(pointer: fine)").matches) {
        input.value?.focus();
    }
});

onBeforeUnmount(() => {
    document.removeEventListener("click", onDocumentClick);
});
</script>

<template>
    <section class="guess-box">
        <div ref="wrapper" class="search">
            <AppIcon name="search" class="search-icon" />
            <input
            ref="input"
            class="search-input"
            type="text"
            autocomplete="off"
            autocorrect="off"
            spellcheck="false"
            :placeholder="isPlaylist ? $t('guess.placeholderPlaylist') : $t('guess.placeholder')"
            role="combobox"
            :aria-label="$t('guess.search')"
            aria-controls="results"
            aria-autocomplete="list"
            :aria-expanded="open"
            :aria-activedescendant="activeId"
            :value="query"
            @input="onInput"
            @focus="onFocus"
            @keydown="onKeydown" >
            <button v-if="query" class="clear" :aria-label="$t('guess.clear')" @click="clearAndFocus">
                <AppIcon name="close" />
            </button>
            <ul v-if="open" id="results" ref="listbox" class="results" role="listbox" @mousedown.prevent>
                <li v-if="!hits.length" class="empty">{{ $t("guess.empty") }}</li>
                <template v-else>
                    <li
                    v-for="(hit, position) in hits"
                    :id="`opt-${position}`"
                    :key="hit.song.id"
                    role="option"
                    :class="{ active: position === active, used: isUsed(hit.song.id) }"
                    :aria-selected="position === active"
                    :aria-disabled="isUsed(hit.song.id)"
                    @click="choose(position)">
                        <img :src="hit.song.thumb" alt="" loading="lazy" width="36" height="36">
                        <span>
                            <span class="t">
                                <template v-for="(segment, part) in highlightSegments(hit)" :key="part">
                                    <mark v-if="segment.mark">{{ segment.text }}</mark>
                                    <template v-else>{{ segment.text }}</template>
                                </template>
                            </span>
                            <span class="a">{{ songMeta(hit.song) }}<template v-if="isUsed(hit.song.id)"> · {{ $t("guess.used") }}</template></span>
                        </span>
                    </li>
                </template>
            </ul>
        </div>
        <div class="btn-row">
            <button class="btn ghost" @click="skip">
                {{ extraSeconds ? $t("guess.skip") : $t("guess.giveUp") }}
                <span v-if="extraSeconds" class="skip-extra">{{ $t("guess.seconds", { n: extraSeconds }) }}</span>
            </button>
            <button class="btn primary" :disabled="!selectedId" @click="submit">{{ $t("guess.submit") }}</button>
        </div>
    </section>
</template>
