import type { ArtistId } from "../src/artists.ts";

export interface StudioAlbum {
    year: number;
    name: string;
    bsides?: boolean;
}

export interface ArtistSource {
    name: string;
    deezerId: number;
    studio: Record<string, StudioAlbum>;
    singleYears: Record<string, number>;
    skipAlbum: RegExp;
    excludeKeys: Set<string>;
    aliases: Record<string, string>;
}

export const SOURCES: Record<ArtistId, ArtistSource> = {
    muse: {
        name: "Muse",
        deezerId: 705,
        studio: {
            "Showbiz": { year: 1999, name: "Showbiz" },
            "Origin of Symmetry": { year: 2001, name: "Origin of Symmetry" },
            "Hullabaloo Soundtrack (Eastwest Release)": { year: 2002, name: "Hullabaloo", bsides: true },
            "Absolution": { year: 2003, name: "Absolution" },
            "Black Holes and Revelations": { year: 2006, name: "Black Holes and Revelations" },
            "The Resistance": { year: 2009, name: "The Resistance" },
            "The 2nd Law": { year: 2012, name: "The 2nd Law" },
            "Drones": { year: 2015, name: "Drones" },
            "Simulation Theory (Super Deluxe)": { year: 2018, name: "Simulation Theory" },
            "Will Of The People": { year: 2022, name: "Will of the People" },
            "The Wow! Signal": { year: 2026, name: "The Wow! Signal" },
        },
        singleYears: {
            "Uno": 1999, "Cave": 1999, "Muscle Museum": 1999, "Sunburn": 2000, "Unintended": 2000,
            "Plug in Baby": 2001, "New Born": 2001, "Bliss": 2001, "Feeling Good / Hyper Music": 2001,
            "Dead Star / In Your World": 2002, "Time Is Running Out": 2003, "Hysteria": 2003,
            "Butterflies and Hurricanes": 2004, "Supermassive Black Hole": 2006, "Starlight": 2006,
            "Knights of Cydonia": 2006, "Glorious": 2006, "Map of the Problematique": 2007,
            "Invincible": 2007, "Uprising": 2009, "Undisclosed Desires": 2009, "Resistance": 2010,
            "Neutron Star Collision [Love Is Forever]": 2010, "Panic Station": 2013,
        },
        skipAlbum: /live at|live from|\blive\b|haarp|remixx/i,
        excludeKeys: new Set(["collateraldamage"]),
        aliases: {},
    },
    teoman: {
        name: "Teoman",
        deezerId: 12018,
        studio: {
            "Teoman": { year: 1997, name: "Teoman" },
            "O": { year: 1998, name: "O" },
            "17": { year: 2000, name: "17" },
            "Gönülçelen": { year: 2001, name: "Gönülçelen" },
            "Teo": { year: 2003, name: "Teo" },
            "En Güzel Hikayem": { year: 2004, name: "En Güzel Hikayem" },
            "Renkli Rüyalar Oteli": { year: 2006, name: "Renkli Rüyalar Oteli" },
            "İnsanlık Halleri": { year: 2009, name: "İnsanlık Halleri" },
            "Aşk & Gurur": { year: 2011, name: "Aşk & Gurur" },
            "Eski Bir Rüya Uğruna...": { year: 2015, name: "Eski Bir Rüya Uğruna..." },
            "Gecenin Sonuna Yolculuk": { year: 2021, name: "Gecenin Sonuna Yolculuk" },
            "Aşık Bir Adam": { year: 2023, name: "Aşık Bir Adam" },
            "ben, zargana, deus ex machina": { year: 2024, name: "ben, zargana, deus ex machina" },
            "Kırılganlar Kralı": { year: 2025, name: "Kırılganlar Kralı" },
        },
        singleYears: {},
        skipAlbum: /\blive\b|konser|remiks|remix|senfoni/i,
        excludeKeys: new Set(["teomaninikicocukicinkonusmasi", "degirmenler", "eylulaksami"]),
        aliases: { "1kadinve1erkek": "birkadinvebirerkek" },
    },
};
