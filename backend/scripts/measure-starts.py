import io
import json
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import av
import numpy as np
import yt_dlp
from yt_dlp.networking import Request

DATA = Path(__file__).resolve().parent.parent / "data"
RATE = 48000
WINDOW = RATE // 100
SCAN_SECONDS = 30
SCAN_BYTES = 900_000
THRESHOLD_DB = -50
SUSTAIN_WINDOWS = 10
SUSTAIN_RATIO = 0.6
LEAD_IN = 0.05
MIN_START = 0.1
WORKERS = 3
PAUSE_SECONDS = 1

blocked = threading.Event()


class QuietLogger:
    def debug(self, message):
        return

    def warning(self, message):
        return

    def error(self, message):
        return


def download_head(video_id):
    options = {"quiet": True, "logger": QuietLogger(), "format": "bestaudio[ext=webm]/bestaudio", "noplaylist": True}

    with yt_dlp.YoutubeDL(options) as client:
        info = client.extract_info(f"https://www.youtube.com/watch?v={video_id}", download=False)
        request = Request(info["url"], headers={"Range": f"bytes=0-{SCAN_BYTES}"})
        return client.urlopen(request).read()


def decode(data):
    chunks = []
    resampler = av.AudioResampler("flt", "mono", RATE)

    with av.open(io.BytesIO(data)) as container:
        try:
            for frame in container.decode(audio=0):
                chunks.extend(part.to_ndarray()[0] for part in resampler.resample(frame))

                if frame.time > SCAN_SECONDS:
                    break
        except av.error.FFmpegError:
            pass

    return np.concatenate(chunks)


def find_start(samples):
    count = len(samples) // WINDOW
    windows = samples[:count * WINDOW].reshape(count, WINDOW)
    levels = 20 * np.log10(np.sqrt((windows ** 2).mean(axis=1)) + 1e-9)
    loud = levels > THRESHOLD_DB

    for index in np.flatnonzero(loud):
        if loud[index:index + SUSTAIN_WINDOWS].mean() >= SUSTAIN_RATIO:
            start = index * WINDOW / RATE - LEAD_IN
            return round(float(start), 2) if start >= MIN_START else 0

    return 0


def measure(song):
    for attempt in range(3):
        if blocked.is_set():
            return None

        try:
            start = find_start(decode(download_head(song["yt"])))
            time.sleep(PAUSE_SECONDS)
            return start
        except Exception as error:
            failure = error

            if "not a bot" in str(error):
                blocked.set()
                return None

    print(f"Could not measure: {song['title']} ({failure})")
    return None


def process(path):
    songs = json.loads(path.read_text(encoding="utf-8"))
    pending = [song for song in songs if song.get("yt") and "start" not in song]

    with ThreadPoolExecutor(WORKERS) as pool:
        starts = {song["id"]: start for song, start in zip(pending, pool.map(measure, pending)) if start is not None}

    lines = []

    for song in json.loads(path.read_text(encoding="utf-8")):
        entry = {}

        for key, value in song.items():
            entry[key] = value

            if key == "yt" and "start" not in song and song["id"] in starts:
                entry["start"] = starts[song["id"]]

        lines.append("    " + json.dumps(entry, ensure_ascii=False, separators=(",", ":")))

    draft = path.with_suffix(".measured.tmp")
    draft.write_text("[\n" + ",\n".join(lines) + "\n]\n", encoding="utf-8", newline="\n")
    draft.replace(path)
    trimmed = sum(1 for start in starts.values() if start > 0)
    print(f"{path.stem}: {len(starts)}/{len(pending)} songs measured, {trimmed} have leading silence to skip.")

    if blocked.is_set():
        print("YouTube is blocking requests for now. Run this again later to continue where it stopped.")


sys.stdout.reconfigure(encoding="utf-8")
names = sys.argv[1:] or [path.stem for path in sorted(DATA.glob("*.json"))]

for name in names:
    process(DATA / f"{name}.json")
