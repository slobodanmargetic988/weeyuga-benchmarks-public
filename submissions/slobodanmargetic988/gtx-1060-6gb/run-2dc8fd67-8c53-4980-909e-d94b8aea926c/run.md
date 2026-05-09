# slobodanmargetic988 — gtx-1060-6gb — gemma-4-26B-A4B (Q4_K_M + IQ2_XXS) — 2026-05-09

> **This is an off-canonical run** — NOT the public-1 `5q` / `20q` chat
> suite from `harness/run_benchmark.py`. It is a single-call latency probe
> (max_tokens=200, one prompt, one warm-up via empty-graph) per quant,
> designed to validate whether the **MoE-CPU-offload pattern**
> (`--override-tensor "exps=CPU"`) on llama.cpp's Vulkan backend is viable
> for fitting a 26B/A4B mixture-of-experts model on a 6 GB Pascal GPU.
>
> Per CONTRIBUTING.md, runs that don't follow the canonical methodology are
> still welcome — they just shouldn't be graded `flagship`. Treat this as
> `archive-only` or `standard` at most.

**Run ID:** `2dc8fd67-8c53-4980-909e-d94b8aea926c`
**Submitter:** slobodanmargetic988 (Predator is one of my dev nodes; this is the cluster maintainer running an internal experiment, not an external contribution)
**Hardware:** Acer Predator G5-793, Intel i7-7700HQ + GTX 1060 6 GB (mobile), 28 GB RAM, Windows 10
**Runtime:** llama.cpp Vulkan build (`D:\WeeyugaTools\llama-vulkan\llama-server.exe`); single-process llama-server on port 11439
**Models:**
- `gemma-4-26B-A4B-it-UD-IQ2_XXS.gguf` (9.24 GB on disk; unsloth dynamic IQ2)
- `gemma-4-26B-A4B-it-UD-Q4_K_M.gguf` (15.78 GB on disk; unsloth dynamic Q4)
**mmproj:** `mmproj-F16.gguf` (1.11 GB) was downloaded but NOT loaded — this run is text-only, no vision

## Why this off-canonical shape

The 26B-A4B model has 26 GB of total weights but only ~4 GB of active
parameters per token (mixture-of-experts: each token routes to a small
subset of expert tensors). That makes it a candidate for the
`--override-tensor "exps=CPU"` pattern: dense layers
(attention + router) on the GPU, expert layers in system RAM, only the
selected ~4 B worth of expert weights stream to GPU per token.

On a GTX 1060 6 GB, the dense form of either quant won't fit. With
MoE-CPU-offload, the dense layers fit comfortably (4-5.8 GB VRAM) and
the experts fit comfortably in 28 GB system RAM. The question this run
answers: **does the pattern actually work on Pascal Vulkan, and at what
speed?**

That's a one-call-per-quant question, not a 25-call methodology question.
A canonical 5q+20q on this hardware would take hours and answer a different
question (sustained throughput + format-correctness across diverse prompts).
I plan to run that separately if/when this slot graduates from "feasibility
probe" to "production candidate."

## Headline numbers

| Cell | Quant | VRAM used | Decode tok/s | Wall tok/s |
|---|---|---|---|---|
| predator:llamacpp:gemma-4-26b-a4b-it-iq2_xxs | IQ2_XXS (9.24 GB) | 4012 MB | **10.01** | 8.78 |
| predator:llamacpp:gemma-4-26b-a4b-it-q4_k_m | Q4_K_M (15.78 GB) | 5823 MB | **9.03** | 8.09 |

Decode = server-side `predicted_per_second` (200 generated tokens / 19.98 s
for IQ2, 22.16 s for Q4). Wall = full request including prompt processing.

For lateral comparison from the same Predator GPU, run
`runs/09d8fbde-0008-49bb-99da-03eeaca72be1/` (Predator trio, 2026-05-04)
recorded:
- `gemma-4-E4B-it-Q4_K_M` (4.6 GB single-engine, dense-on-GPU): 23.6 t/s wall, 24.5 t/s tg128
- This MoE 26B/A4B Q4_K_M (CPU-experts): 9.03 t/s decode

So the MoE-CPU-offload trade is roughly **2.6× slower than dense E4B on the
same hardware, in exchange for 6.5× the total weight count**. Active
parameters are similar (~4 B both ways) — the speed delta is paid almost
entirely in CPU-expert memory bandwidth, not GPU compute.

## What I observed

- **Pattern works.** `--override-tensor "exps=CPU"` correctly placed dense
  layers on the GTX 1060 (visible in nvidia-smi) and experts in system RAM
  (visible by RSS climb during model load).
- **VRAM headroom differs sharply by quant.** IQ2_XXS leaves 2 GB free in
  VRAM for KV cache growth at longer contexts. Q4_K_M leaves only 200 MB —
  fine at `--ctx-size 4096` but would OOM at 8192 without further offload.
- **Decode rate barely differs by quant** (10.01 vs 9.03 t/s, a 10 % gap)
  even though Q4_K_M has 1.7× the bytes. The CPU→GPU expert-streaming
  bandwidth dominates over the dense-layer compute, so the bigger quant
  doesn't pay much speed penalty for what is a real quality jump.
- **Llama.cpp warning surfaced:** `tensor overrides to CPU are used with
  mmap enabled - consider using --no-mmap for better performance`. Did not
  retry with `--no-mmap` — would be a separate run. Worth noting for
  reproducers.

## Methodology

```
# llama-server invocation (same shape per quant; only -m differs):
"D:\WeeyugaTools\llama-vulkan\build\bin\llama-server.exe" \
  -m "D:\WeeyugaModels\llama-gguf\gemma-4-26B-A4B-it-UD-{IQ2_XXS|Q4_K_M}.gguf" \
  --port 11439 --host 127.0.0.1 \
  -ngl 99 \
  --override-tensor "exps=CPU" \
  --ctx-size 4096 \
  -t 4 \
  --jinja
```

After each load, an empty-graph warmup ran automatically (llama.cpp default).
Then a single OpenAI-compatible `/v1/chat/completions` POST:

```json
{
  "model": "<gguf basename>",
  "messages": [{"role": "user", "content": "Write a short paragraph (about 4 sentences) explaining how a transformer attention mechanism works."}],
  "max_tokens": 200,
  "temperature": 0.0
}
```

Wall-clock measured with Python `time.time()` around the urllib request.
Server-side timings extracted from the `timings` field in the
chat-completions response (added by llama.cpp's
`/v1/chat/completions` endpoint).

VRAM measured via `nvidia-smi --query-gpu=memory.used,memory.free
--format=csv,noheader` immediately after the chat-completion completed
(while model still resident).

## Caveats

- **n=1 per cell.** Don't quote tok/s as steady-state. Two single calls
  separated by a model swap. A real 5q+20q would give variance.
- **`response_preview` is null** in run.jsonl. Reason: gemma-4-it defaults
  to thinking mode (`<think>...</think>` prefix), which on `max_tokens=200`
  consumed the entire generation budget before any user-facing answer
  emerged. `completion_tokens=200` and `finish_reason=length` are correct;
  the user-visible content was empty. **This affects format-correctness
  scoring** but does NOT invalidate the timing/throughput numbers — every
  one of those 200 tokens is still real generation work for the model.
  A canonical run with `--reasoning-budget 0` or higher `max_tokens` would
  fix this; left as-is here because the goal was timing, not output quality.
- **Concurrent supervisor services were running** (Ollama 11434, weeyuga
  serve 11435, gemma-4 E4B llama-server 11437). All idle during the bench
  window per Get-Process activity check, but they consume some baseline
  VRAM and CPU. The numbers reported are with this realistic-shared-host
  baseline, not a fully-quiesced bench environment.
- **GTX 1060 mobile** — desktop 1060 has the same SM count but slightly
  different thermal/clock behavior. If reproducing on a desktop 1060,
  expect possibly +5-10 % decode throughput.

## Reproducibility

Prereq: GGUFs at `D:\WeeyugaModels\llama-gguf\` (downloaded from
`unsloth/gemma-4-26B-A4B-it-GGUF` on Hugging Face — direct curl works
fine). Vulkan-backend llama.cpp build at
`D:\WeeyugaTools\llama-vulkan\`.

```bash
# 1. Boot llama-server (one quant at a time)
"D:\WeeyugaTools\llama-vulkan\build\bin\llama-server.exe" \
  -m "D:\WeeyugaModels\llama-gguf\gemma-4-26B-A4B-it-UD-Q4_K_M.gguf" \
  --port 11439 --host 127.0.0.1 \
  -ngl 99 --override-tensor "exps=CPU" \
  --ctx-size 4096 -t 4 --jinja

# 2. Wait for /v1/models to return non-503

# 3. Send the prompt — note max_tokens; in repeat runs use higher (or
#    --reasoning-budget 0 to suppress thinking mode) so the user-visible
#    content isn't truncated by reasoning.
curl -sS http://127.0.0.1:11439/v1/chat/completions \
  -H 'Content-Type: application/json' \
  -d '{"model":"gemma-4-26B-A4B-it-UD-Q4_K_M.gguf","messages":[{"role":"user","content":"<prompt>"}],"max_tokens":200,"temperature":0}'
```

Total wall-clock: ~7 min per quant including server boot + warmup + single
call. ~14 min total for both. Add ~50 min if you also need to download
~26 GB of GGUFs.

## Privacy attestation

```
grep -nE "Bearer |sk-|api_key|/Users/|password|ssh-rsa|ssh-ed25519" submissions/slobodanmargetic988/gtx-1060-6gb/run-2dc8fd67-8c53-4980-909e-d94b8aea926c/*
```

No matches outside benign Windows paths in `hardware.json` (`D:\WeeyugaTools`,
`D:\WeeyugaModels`) which describe the hardware setup, not credentials.
`response_preview` is null in both calls (see Caveats §thinking-mode).
Safe to ship.

— slobodanmargetic988
