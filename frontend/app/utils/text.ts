import type { NormalizedText } from "~/types/game";

const FOLD: Record<string, string> = {
    "ı": "i", "İ": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g", "ç": "c", "Ç": "c",
    "ö": "o", "Ö": "o", "ü": "u", "Ü": "u", "œ": "oe", "Œ": "oe", "æ": "ae", "ß": "ss",
    "&": "and", "'": "", "’": "", "‘": "",
};

export function normalizeText(source: string): NormalizedText {
    let str = "";
    const map: number[] = [];

    for (let i = 0; i < source.length; i++) {
        const char = source.charAt(i);
        const folded = FOLD[char] ?? char.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

        for (let c of folded) {
            if (!/[\p{L}\p{N}]/u.test(c)) {
                c = " ";
            }

            if (c === " " && (str === "" || str.endsWith(" "))) {
                continue;
            }

            str += c;
            map.push(i);
        }
    }

    return { str: str.trimEnd(), map };
}

export function normalizeKey(source: string): string {
    return normalizeText(source).str.replace(/ /g, "");
}

export function formatTime(seconds: number): string {
    const total = Math.max(0, Math.floor(seconds || 0));
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const current = items[i] as T;
        items[i] = items[j] as T;
        items[j] = current;
    }

    return items;
}
