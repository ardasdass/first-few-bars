# First Few Bars

A [Heardle](https://en.wikipedia.org/wiki/Heardle) clone with no daily limit. Listen to the first seconds of a hidden song and guess its title.

You start with 1 second. Each wrong guess or skip lets you hear more: 1, 2, 4, 7, 11, then 16 seconds. You have 6 tries, and a new song starts as soon as you finish one.

## Ways to play

- **Pick an artist.** Choose one from the list on the home page.
- **Use your own playlist.** Open the playlist page and paste your Spotify song links. No account is needed.

To copy your songs, open a playlist or Liked Songs in the Spotify desktop app, click a song, press `Ctrl+A`, then `Ctrl+C`. A link to a public playlist also works, but only its first 100 songs are added.

## Features

- Silence at the start of a song is skipped, so the clock starts with the first sound.
- Search by title, or by artist when you play with a playlist. Accents and punctuation don't matter.
- A hint tells you when a wrong guess is from the right album or artist.
- No song repeats until you have been through the whole list.
- Your collection, statistics and streak are kept for each artist and for your playlist.
- You can choose which albums or artists to include and leave out songs you already know.
- The interface is in English and Turkish.

Progress is saved in your browser. There are no user accounts.

## Getting started

You need Node.js 24.15 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Press `Ctrl+C` in the terminal to stop.

[uv](https://docs.astral.sh/uv/) is optional. It is used to find the silence at the start of songs. Without it, new playlist songs play from the very beginning of the recording.

## Commands

Run these in the root folder.

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API and the web app, and reloads on changes |
| `npm run build` | Builds the web app for production |
| `npm start` | Starts the API and the built web app |
| `npm run typecheck` | Checks types in both parts |
| `npm run songs` | Rebuilds the artist song lists. Add a name to build one: `npm run songs -- muse` |
| `npm run starts` | Measures the silence at the start of new songs. Needs uv |

## Settings

Set these as environment variables.

| Name | Default | What it does |
| --- | --- | --- |
| `PORT` | `4000` | API port |
| `CORS_ORIGIN` | `*` | Website allowed to call the API |
| `NUXT_PUBLIC_API_BASE` | `http://localhost:4000` | API address used by the web app |

## How it works

The project has two parts:

- `backend/` is a small Node.js API written in TypeScript. It serves the song lists and matches playlist songs.
- `frontend/` is a Nuxt and Vue web app. The game itself runs in the browser.

Songs play through the YouTube player. If a song has no YouTube recording that can be played on other sites, the game uses a 30-second Deezer preview, which may not start at the beginning of the song.

When someone adds a playlist, the API looks up each song and saves it in `backend/data/library.json`. The library is shared, so each song is only looked up once. New songs are added slowly in the background to avoid sending too many requests. If a service blocks the requests, the API waits 5 minutes and tries again.

The API stores song details, but not who added them.

### API

| Request | Response |
| --- | --- |
| `GET /api/health` | API status and song counts |
| `GET /api/:artist/songs` | An artist's song list |
| `POST /api/playlist` | Playable songs for `{ "tracks": [ids] }` or `{ "playlist": id }`, up to 1000 |
| `GET /api/:list/songs/:id/preview` | A Deezer preview address. `:list` is an artist or `playlist` |

### Adding an artist

1. Add the artist's id to `backend/src/artists.ts`.
2. Add their Deezer id and studio albums to `backend/scripts/sources.ts`.
3. Run `npm run songs -- <id>`, then `npm run starts -- <id>`.
4. Add the id to `ArtistId` in `frontend/app/types/game.ts`, and add the artist to `frontend/app/utils/artists.ts`.

### Adding a language

Copy a file in `frontend/i18n/locales/`, translate it, and add it to `locales` in `frontend/nuxt.config.ts`.

## Note

This is an independent hobby project, a clone inspired by the original Heardle. It is not connected to Heardle, Spotify, YouTube, Deezer or any artist. Music, cover art and names belong to their owners. Check the terms of these services before you host it publicly.
