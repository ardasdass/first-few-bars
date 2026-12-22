export const APP_NAME = "First Few Bars";
export const TOTAL_SECONDS = 16;
export const CLIPS = [1, 2, 4, 7, 11, TOTAL_SECONDS] as const;
export const MAX_GUESSES = CLIPS.length;
export const BSIDES_GROUP = "B-yüzleri & tekliler";

export function clipAt(index: number): number {
    return CLIPS[Math.min(Math.max(index, 0), MAX_GUESSES - 1)] ?? TOTAL_SECONDS;
}
