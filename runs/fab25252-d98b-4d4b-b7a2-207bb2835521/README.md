# Generative media for a Serbian ad (2026-12-07/08)

One day of tests building a 26-second vertical ad in Serbian for a real electric-vehicle service in Belgrade:
voice, talking heads, two-person scenes, B-roll, scene recreation and editing. Every output is kept, including
the failures.

**Open `index.html`** in a browser. It works straight from disk (`file://`) and from any static host:
no build step and no network requests beyond the files in this folder.

| Report | What it compares |
|---|---|
| `serbian-tts.html` | 24 takes of one script: MiniMax Speech-02 HD, ElevenLabs v3 and v4, four voices, three stabilities, noise cleaning |
| `live-tts-latency.html` | Time to first audio when streaming eleven_v4_turbo (numbers only) |
| `talking-head.html` | One actor, one 25 s script, five pipelines (Seedance 2.5 native voice, InfiniteTalk, P-Video, Wan 2.6) |
| `scene-tests.html` | P-Video on action shots and two-person dialogue, plus the fixes |
| `full-ad.html` | The finished 26 s ad and every shot it was cut from |
| `broll-shootout.html` | Six image-to-video models on one driving shot, at 8 s and ~4 s, and the start-image variants |
| `references-and-edit.html` | Kling O1 reference-to-video and P-Video-Edit |
| `pod-vs-pvideo.html` | MiniMax H3, LTX-2.5 and LongCat-Video-Avatar self-hosted on an H200 against P-Video on 14 scenarios (8 Dec) |

Each report has a compact table: model, key parameters, cost, generation time, output length and size, and a
verdict that says who made it (the owner by ear and eye, a first look at frame sheets, or a Whisper check).
Click a row to expand its inputs, or open the result, the start image(s) and the prompt in a viewer
(← → steps through rows, Esc closes). Tick rows and press **Compare** to play results side by side, each
labelled. A findings article closes each report.

## Files

- `data/<report>.js`: the table data for each page (loaded as a script so pages work from `file://`).
- `dataset.json`: all rows of all reports as one JSON document.
- `media/`: web copies. Video is H.264 at most 960 px tall, audio is 128 kbit/s MP3, images at most 1280 px.
  Metadata is stripped. The Output column states what the model actually delivered, not the preview size.
- `assets/`: the shared viewer (`report.js`, `report.css`), no dependencies.

## Measurement notes

- **Cost** is what the provider billed per job (`output.cost` on RunPod). ElevenLabs runs on a subscription,
  so its rows show credits where the API reported them.
- **Gen** is the provider's execution time, queue excluded. Rows marked "wall clock" were timed by the client.
- **Pod rows** (`pod-vs-pvideo.html`) show the H200 time of each job × $5.29/h; model downloads and loads are not included.
- One seed (4242) per model and scene; no repeats unless a row says "take 2". This is a practical
  comparison for one use case, not a leaderboard.
- Verdicts marked **owner** are the project owner's own judgement (a native Serbian speaker). Others are
  first-look notes from frame sheets or Whisper-medium transcripts.

## Content notes

- The ad script, the voice takes and the end card name a real business and its phone number. They are
  included as the actual test material.
- The actors are generated people. No real person's likeness was used as a reference.
- The client's original ad video and its earlier OpenAI voice are not included.
- Brand logos visible in generated images (for example on a steering wheel) are what the model drew.

## Licence

Measurements and prose follow this archive's CC-BY-4.0 data licence. Generated media are excluded from that
grant and keep the terms of the models and services that made them (Pruna P-Video, ByteDance Seedance,
Google Veo and Nano Banana, MiniMax, Alibaba Wan, Vidu, Kling, MeiGen InfiniteTalk, ElevenLabs).
