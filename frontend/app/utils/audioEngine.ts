/// <reference types="youtube" />
import type { AudioState, Song, PlayerNote } from "~/types/game";

export interface AudioEngineOptions {
    state: AudioState;
    volume: number;
    elementId: string;
    fetchPreview: (song: Song) => Promise<string>;
    onPlayRejected: () => void;
}

type YouTubeStatus = "loading" | "ready" | "failed";

function attempt(action: () => void): void {
    try {
        action();
    } catch {
        return;
    }
}

export class AudioEngine {
    private readonly state: AudioState;
    private readonly options: AudioEngineOptions;
    private readonly waiting: Array<() => void> = [];
    private yt: YT.Player | null = null;
    private ytStatus: YouTubeStatus = "loading";
    private song: Song | null = null;
    private audio: HTMLAudioElement | null = null;
    private limit = Infinity;
    private preloading = false;
    private buffering = false;
    private lastRaw = -1;
    private lastTime = 0;
    private lastStamp = 0;
    private baseOffset = 0;
    private baseStamp = 0;
    private ignoreRaw: number | null = null;
    private volume: number;
    private timer = 0;

    constructor(options: AudioEngineOptions) {
        this.options = options;
        this.state = options.state;
        this.volume = options.volume;
    }

    private get offset(): number {
        return this.state.source === "yt" ? this.song?.start ?? 0 : 0;
    }

    get isActive(): boolean {
        return this.state.status === "playing" || this.state.status === "starting";
    }

    init(): void {
        if (typeof YT !== "undefined" && YT.Player) {
            this.createPlayer();
            return;
        }

        window.onYouTubeIframeAPIReady = () => this.createPlayer();

        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        tag.onerror = () => this.ytDone("failed");
        document.head.appendChild(tag);

        window.setTimeout(() => this.ytDone("failed"), 12000);
    }

    load(song: Song): void {
        this.halt();
        this.song = song;
        this.limit = Infinity;
        this.preloading = false;
        this.lastRaw = -1;
        this.lastTime = 0;
        this.state.ended = false;
        this.state.note = "";
        this.state.status = "loading";

        if (!song.yt) {
            this.useDeezer(song, "missing");
            this.sync();
            return;
        }

        const videoId = song.yt;
        this.state.source = "yt";
        this.lastTime = this.offset;

        this.whenYouTube(() => {
            if (this.song !== song) {
                return;
            }

            if (this.ytStatus !== "ready" || !this.yt) {
                this.useDeezer(song, "yt");
                return;
            }

            this.preloading = true;

            try {
                this.yt.mute();
                this.yt.loadVideoById({ videoId, startSeconds: this.offset });
            } catch {
                this.useDeezer(song, "yt");
                return;
            }

            this.state.status = "ready";
            this.sync();
        });

        this.sync();
    }

    play(limit: number, fromStart = true): void {
        if (!this.song || this.state.status === "loading" || this.state.status === "error") {
            return;
        }

        this.limit = limit;
        const restart = fromStart || this.state.ended;
        this.state.ended = false;

        if (this.state.source === "yt" && this.yt) {
            this.playYouTube(this.yt, restart);
        } else {
            this.playAudio(restart);
        }

        this.startTimer();
        this.sync();
    }

    pause(): void {
        if (this.state.source === "yt") {
            attempt(() => this.yt?.pauseVideo());
        } else {
            this.audio?.pause();
        }

        if (this.isActive) {
            this.state.status = "ready";
        }

        this.buffering = false;
        this.stopTimer();
        this.sync();
    }

    setLimit(limit: number): void {
        this.limit = limit;
    }

    setVolume(volume: number): void {
        this.volume = volume;

        if (this.yt && this.ytStatus === "ready") {
            this.yt.setVolume(volume);
        }

        if (this.audio) {
            this.audio.volume = volume / 100;
        }
    }

    private createPlayer(): void {
        try {
            this.yt = new YT.Player(this.options.elementId, {
                width: 200,
                height: 200,
                playerVars: {
                    autoplay: 0,
                    controls: 0,
                    disablekb: 1,
                    fs: 0,
                    iv_load_policy: 3,
                    playsinline: 1,
                    rel: 0,
                    origin: location.origin,
                },
                events: {
                    onReady: () => {
                        this.yt?.setVolume(this.volume);
                        this.ytDone("ready");
                    },
                    onStateChange: event => this.onYouTubeState(event),
                    onError: () => this.onYouTubeError(),
                },
            });
        } catch {
            this.ytDone("failed");
        }
    }

    private playYouTube(player: YT.Player, restart: boolean): void {
        this.baseOffset = restart ? this.offset : this.now();
        this.ignoreRaw = restart ? this.rawTime() : null;
        this.lastTime = this.baseOffset;
        this.lastRaw = -1;
        this.preloading = false;
        this.state.status = "starting";

        try {
            player.unMute();
            player.setVolume(this.volume);

            if (restart) {
                player.seekTo(this.offset, true);
            }

            player.playVideo();
        } catch {
            if (this.song) {
                this.useDeezer(this.song, "yt", true);
            }
        }
    }

    private playAudio(restart: boolean): void {
        const audio = this.audio;

        if (!audio) {
            return;
        }

        if (restart) {
            audio.currentTime = 0;
        }

        audio.volume = this.volume / 100;
        this.state.status = "starting";

        audio.play().catch(() => {
            this.state.status = "ready";
            this.options.onPlayRejected();
        });
    }

    private whenYouTube(callback: () => void): void {
        if (this.ytStatus === "loading") {
            this.waiting.push(callback);
        } else {
            callback();
        }
    }

    private ytDone(status: Exclude<YouTubeStatus, "loading">): void {
        if (this.ytStatus !== "loading") {
            return;
        }

        this.ytStatus = status;
        this.waiting.splice(0).forEach(callback => callback());
    }

    private useDeezer(song: Song, note: PlayerNote, resume = false): void {
        if (this.song !== song) {
            return;
        }

        if (this.state.source === "yt") {
            attempt(() => this.yt?.stopVideo());
        }

        this.preloading = false;
        this.state.source = "dz";
        this.state.status = "loading";
        this.state.note = note;

        this.options.fetchPreview(song)
            .then(url => {
                if (this.song !== song) {
                    return;
                }

                this.audio = this.createAudio(url);
                this.state.status = "ready";
                this.sync();

                if (resume) {
                    this.play(this.limit);
                }
            })
            .catch(() => {
                if (this.song === song) {
                    this.state.status = "error";
                }
            });
    }

    private createAudio(url: string): HTMLAudioElement {
        const audio = new Audio(url);
        audio.preload = "auto";
        audio.volume = this.volume / 100;

        audio.addEventListener("playing", () => {
            if (this.state.status === "starting") {
                this.state.status = "playing";
            }
        });

        audio.addEventListener("ended", () => {
            if (this.isActive) {
                this.state.ended = true;
                this.pause();
            }
        });

        return audio;
    }

    private onYouTubeState(event: YT.OnStateChangeEvent): void {
        if (this.state.source !== "yt" || !this.yt) {
            return;
        }

        if (event.data === YT.PlayerState.PLAYING) {
            this.onYouTubePlaying(this.yt);
            return;
        }

        if (event.data === YT.PlayerState.BUFFERING && this.state.status === "playing") {
            this.lastTime = this.now();
            this.lastStamp = performance.now();
            this.buffering = true;
            return;
        }

        if (event.data === YT.PlayerState.ENDED && this.isActive) {
            this.state.ended = true;
            this.pause();
        }
    }

    private onYouTubePlaying(player: YT.Player): void {
        this.buffering = false;

        if (this.preloading) {
            this.preloading = false;
            player.pauseVideo();
            return;
        }

        const now = performance.now();

        if (this.state.status === "starting") {
            this.state.status = "playing";
            this.baseStamp = now;
            this.lastStamp = now;
            this.lastTime = this.baseOffset;
            this.lastRaw = -1;
            this.startTimer();
            this.sync();
            return;
        }

        if (this.state.status === "playing") {
            this.lastStamp = now;
            return;
        }

        attempt(() => player.pauseVideo());
    }

    private onYouTubeError(): void {
        if (this.state.source !== "yt" || !this.song) {
            return;
        }

        this.useDeezer(this.song, "yt", this.isActive);
    }

    private rawTime(): number {
        if (this.state.source === "yt") {
            try {
                return this.yt?.getCurrentTime() || 0;
            } catch {
                return 0;
            }
        }

        return this.audio ? this.audio.currentTime : 0;
    }

    private now(): number {
        if (this.state.source !== "yt") {
            return this.rawTime();
        }

        const stamp = performance.now();
        let raw: number | null = this.rawTime();

        if (this.ignoreRaw !== null) {
            if (raw === this.ignoreRaw) {
                raw = null;
            } else {
                this.ignoreRaw = null;
            }
        }

        const staleLimit = this.baseOffset + (stamp - this.baseStamp) / 1000 + 0.4;

        if (raw !== null && this.state.status === "playing" && raw > staleLimit) {
            raw = null;
        }

        if (raw !== null && raw !== this.lastRaw) {
            this.lastRaw = raw;
            this.lastTime = raw;
            this.lastStamp = stamp;
        }

        if (this.state.status !== "playing" || this.buffering) {
            return this.lastTime;
        }

        return this.lastTime + Math.min((stamp - this.lastStamp) / 1000, 0.6);
    }

    private currentTime(): number {
        if (this.state.status === "playing") {
            return this.now();
        }

        return this.state.source === "yt" ? this.lastTime : this.rawTime();
    }

    private sync(): void {
        this.state.time = Math.max(0, this.currentTime() - this.offset);
    }

    private halt(): void {
        this.pause();

        if (this.ytStatus === "ready") {
            attempt(() => this.yt?.stopVideo());
        }

        if (this.audio) {
            this.audio.pause();
            this.audio.removeAttribute("src");
            this.audio.load();
            this.audio = null;
        }
    }

    private startTimer(): void {
        if (!this.timer) {
            this.timer = window.setInterval(() => this.tick(), 30);
        }
    }

    private stopTimer(): void {
        window.clearInterval(this.timer);
        this.timer = 0;
    }

    private tick(): void {
        if (this.state.status === "playing" && this.now() - this.offset >= this.limit - 0.03) {
            this.pause();
            return;
        }

        if (!this.isActive) {
            this.stopTimer();
        }

        this.sync();
    }
}
