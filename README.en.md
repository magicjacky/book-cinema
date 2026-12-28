# BookCinema · Turn Any Book into Articulated Animated Films

> Feed a book title, reading notes, or PDF/TXT — **0 AI video credits, 0 gacha, 0 npm installs** — and generate a complete **32–55s 1080p 30fps MP4 animated short film** powered by analytical 2-Bone IK skeletal rigs, cinema VFX, Edge-TTS narration, and ducked instrumental BGM.

![Song-Dynasty Blue-Green Guofeng Articulated Animation](docs/preview_litchi.jpg)

## Four Distinct Visual Universes

1. **`oriental_scroll` (16:9 · Song-Dynasty Blue-Green Guofeng)** — Layered mineral peaks, animated waterfalls, smooth silk ribbons, 4-beat galloping warhorse, forked storm lightning, and vermilion seal shockwaves.
2. **`dark_cinema` (16:9 · Dark Sci-Fi 3D Perspective)** — Articulated habit chambers (wake up / read / sprint), shattering refracting ice crystal breakthrough, 37.78× compound gold staircase sprint, and tourbillon rings (works 100% pure-code without Blender).
3. **`storybook_night` (9:16 · Starry Fairy-Tale)** — Volumetric God Rays, 7-bone flowing scarf physics, 4-legged diagonal-trot fox morphing to upright sit, rose watering & glass dome descent.
4. **`editorial_magazine` (9:16 · Vox Swiss Editorial × 2D Rigid-Body Physics)** — 24 rigid-body jargon sticky notes crashing & exploding, isometric 3-tier pyramid, MECE magnetic sorting, and articulated presenter-vs-boss workplace turnaround.

## Quick Install for WorkBuddy / Agent CLI

Download `book-cinema-workbuddy.zip` from **[Releases](https://github.com/magicjacky/book-cinema/releases)** or ask WorkBuddy:

```text
Please install the GitHub skill magicjacky/book-cinema and run engine/check_env.py --probe-browser to install any missing Python dependencies from requirements.txt.
```

## Requirements & Zero-npm Setup

Run the built-in preflight checker:
```bash
python -X utf8 engine/check_env.py --probe-browser
```

- **Python 3.10+ & FFmpeg (Zero-npm)**: `python -m pip install -r requirements.txt` includes `imageio-ffmpeg`, which bundles a static `ffmpeg` binary automatically (or install system `ffmpeg` via `winget` / `brew` / `apt` or set `FFMPEG_PATH`). Do **not** run `npm install`.
- **Node.js 22+**: Uses built-in `WebSocket` + Chrome/Chromium/Edge CDP with automatic GPU → SwiftShader → legacy headless fallback.
- **Browser**: System Chrome, Edge, or Playwright Chromium (`python -m pip install playwright && python -m playwright install chromium`, or set `CHROME_PATH`).

## License

MIT License © 2026 [magicjacky (Fengze AI)](https://github.com/magicjacky)
