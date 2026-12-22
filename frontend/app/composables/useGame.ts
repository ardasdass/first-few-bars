import type { AudioState, GameId, GameStore, Song, Round, SongGroup } from "~/types/game";

const LEGACY_KEYS: Record<GameId, string> = {
    muse: "museHeardle.v1",
    teoman: "teomanHeardle.v1",
    playlist: "spotifyHeardle.v1",
};

const gameId = ref<GameId>("muse");
const songs = shallowRef<Song[]>([]);
const songMap = shallowRef(new Map<string, Song>());
const groups = shallowRef<SongGroup[]>([]);
const store = reactive<GameStore>(createDefaultStore());
const player = reactive<AudioState>({ status: "idle", source: null, note: "", ended: false, time: 0 });
const ready = ref(false);
const finishedAt = ref(0);
let engine: AudioEngine | null = null;
let loadPreview: (game: GameId, song: Song) => Promise<string>;

function createDefaultStore(): GameStore {
    return {
        stats: { played: 0, won: 0, streak: 0, best: 0, dist: [0, 0, 0, 0, 0, 0, 0] },
        known: [],
        bag: [],
        excluded: [],
        skipKnown: false,
        volume: 80,
        round: null,
        seenHelp: false,
    };
}

function storageKey(): string {
    return `firstFewBars.${gameId.value}.v1`;
}

function loadStore(): GameStore {
    const defaults = createDefaultStore();

    try {
        const saved = JSON.parse(localStorage.getItem(storageKey()) ?? localStorage.getItem(LEGACY_KEYS[gameId.value]) ?? "null") as Partial<GameStore> | null;

        if (saved && typeof saved === "object") {
            return { ...defaults, ...saved, stats: { ...defaults.stats, ...(saved.stats ?? {}) } };
        }
    } catch {
        return defaults;
    }

    return defaults;
}

function persist(): void {
    try {
        localStorage.setItem(storageKey(), JSON.stringify(store));
    } catch {
        return;
    }
}

const isPlaylist = computed(() => gameId.value === "playlist");
const round = computed(() => store.round);
const answer = computed(() => (store.round ? songMap.value.get(store.round.id) ?? null : null));
const knownSet = computed(() => new Set(store.known.filter(id => songMap.value.has(id))));
const clipLength = computed(() => clipAt(store.round?.guesses.length ?? 0));

const poolIds = computed(() => {
    let pool = songs.value.filter(song => !store.excluded.includes(groupOf(song)));

    if (!pool.length) {
        pool = songs.value;
    }

    if (store.skipKnown) {
        const unknown = pool.filter(song => !knownSet.value.has(song.id));

        if (unknown.length) {
            pool = unknown;
        }
    }

    return pool.map(song => song.id);
});

function songOf(id: string): Song {
    const song = songMap.value.get(id);

    if (!song) {
        throw new Error(`Unknown song: ${id}`);
    }

    return song;
}

function drawSong(previous: string | null): string {
    const ids = poolIds.value;
    const inPool = new Set(ids);
    const bag = store.bag.filter(id => inPool.has(id));

    if (!bag.length) {
        bag.push(...shuffle(ids.slice()));
    }

    let id = bag.pop() as string;

    if (id === previous && bag.length) {
        const alternative = bag.pop() as string;
        bag.unshift(id);
        id = alternative;
    }

    store.bag = bag;
    return id;
}

function startRound(current: Round): void {
    engine?.load(songOf(current.id));
}

function newRound(): void {
    const previous = store.round?.id ?? null;
    store.round = { id: drawSong(previous), guesses: [], done: false, won: false };
    startRound(store.round);
}

function nextRound(): void {
    engine?.pause();
    newRound();
}

function isUsed(id: string): boolean {
    return store.round?.guesses.some(guess => guess.id === id) ?? false;
}

function countResult(index: number): void {
    store.stats.dist[index] = (store.stats.dist[index] ?? 0) + 1;
}

function finish(current: Round, won: boolean): void {
    const stats = store.stats;

    current.done = true;
    current.won = won;
    finishedAt.value = Date.now();
    stats.played++;

    if (won) {
        stats.won++;
        stats.streak++;
        stats.best = Math.max(stats.best, stats.streak);
        countResult(current.guesses.length - 1);

        if (!store.known.includes(current.id)) {
            store.known.push(current.id);
        }
    } else {
        stats.streak = 0;
        countResult(MAX_GUESSES);
    }

    engine?.pause();
    engine?.play(Infinity, true);
}

function afterMiss(current: Round): void {
    if (current.guesses.length >= MAX_GUESSES) {
        finish(current, false);
        return;
    }

    if (engine?.isActive) {
        engine.setLimit(clipLength.value);
    }
}

function submitGuess(id: string): boolean {
    const current = store.round;

    if (!current || current.done) {
        return false;
    }

    if (isUsed(id)) {
        useToast().show("toast.alreadyTried");
        return false;
    }

    const right = id === current.id;
    current.guesses.push({ t: right ? "right" : "wrong", id });

    if (right) {
        finish(current, true);
    } else {
        afterMiss(current);
    }

    return true;
}

function skip(): void {
    const current = store.round;

    if (!current || current.done) {
        return;
    }

    current.guesses.push({ t: "skip" });
    afterMiss(current);
}

function togglePlay(): void {
    const current = store.round;

    if (!current || !engine || !ready.value) {
        return;
    }

    if (engine.isActive) {
        engine.pause();
        return;
    }

    if (current.done) {
        engine.play(Infinity, false);
    } else {
        engine.play(clipLength.value, true);
    }
}

function setExcluded(names: string[]): void {
    store.excluded = names;
    store.bag = [];
}

function setSkipKnown(value: boolean): void {
    store.skipKnown = value;
    store.bag = [];
}

function setVolume(value: number): void {
    store.volume = value;
    engine?.setVolume(value);
}

function resetProgress(): void {
    const keep = { volume: store.volume, excluded: [...store.excluded], skipKnown: store.skipKnown, seenHelp: true };

    Object.assign(store, createDefaultStore(), keep);
    engine?.pause();
    newRound();
}

function replaceSongs(list: Song[]): void {
    const unique = dedupeSongs(list);

    songs.value = unique;
    songMap.value = new Map(unique.map(song => [song.id, song]));
    groups.value = buildGroups(unique);
}

function addSongs(list: Song[]): void {
    const before = songMap.value;
    replaceSongs([...songs.value, ...list]);

    const added = songs.value.filter(song => !before.has(song.id)).map(song => song.id);

    if (added.length && store.bag.length) {
        store.bag = shuffle([...store.bag, ...added]);
    }
}

function close(id: GameId = gameId.value): void {
    if (!ready.value || gameId.value !== id) {
        return;
    }

    engine?.pause();
    persist();
    ready.value = false;
}

function open(id: GameId, list: Song[], fetchPreview: typeof loadPreview): void {
    close();

    const shared = engine ? { volume: store.volume, seenHelp: store.seenHelp } : {};
    gameId.value = id;
    finishedAt.value = 0;
    loadPreview = fetchPreview;
    replaceSongs(list);

    Object.assign(store, loadStore(), shared);
    store.excluded = store.excluded.filter(name => groups.value.some(group => group.name === name));

    if (!engine) {
        effectScope(true).run(() => {
            watch(store, () => {
                if (ready.value) {
                    persist();
                }
            }, { deep: true });
        });

        engine = new AudioEngine({
            state: player,
            volume: store.volume,
            elementId: "yt",
            fetchPreview: song => loadPreview(gameId.value, song),
            onPlayRejected: () => useToast().show("toast.playRejected"),
        });
        engine.init();
    }

    const saved = store.round;

    if (saved && songMap.value.has(saved.id) && Array.isArray(saved.guesses)) {
        startRound(saved);
    } else {
        newRound();
    }

    ready.value = true;
}

export function useGame() {
    return {
        gameId: readonly(gameId),
        isPlaylist,
        songs,
        groups,
        store,
        player,
        ready: readonly(ready),
        finishedAt: readonly(finishedAt),
        round,
        answer,
        knownSet,
        clipLength,
        poolIds,
        songOf,
        isUsed,
        open,
        close,
        addSongs,
        newRound,
        nextRound,
        submitGuess,
        skip,
        togglePlay,
        setExcluded,
        setSkipKnown,
        setVolume,
        resetProgress,
    };
}
