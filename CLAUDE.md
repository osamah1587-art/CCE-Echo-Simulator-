# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A static, no-build PWA ("CCEeXAM Simulator"): a question bank and practice-exam app for the NBE Critical Care Echocardiography exam. Hosted on Netlify. There is no package.json, bundler, framework or test suite; files are served as-is.

- Run locally: `python3 -m http.server 8000` from the repo root, then open `http://localhost:8000/`. The service worker registers only over https and not on `*claude*` hosts, so local http testing runs without caching.
- The only check: `node tools/check-answer-balance.js`. Run it before every push (see below).

## Architecture

`index.html` holds all CSS, markup and app logic in one inline `<script>`. It loads three global-data scripts first, in this order:

- `data.js`: the question bank `Q` (~1160 questions) plus `IMG` and `UPDATED_STEMS`. Questions are added by helper calls, one per line:
  - `q(src,n,t,img,stem,opts,ans,exp)`: Practice (`src:'Practice'`) and Post Test (`'Test'`) questions. Figures come from `IMG["P{n}"|"T{n}"] = {q:[...], e:[...]}` (question and explanation figures in `img/`).
  - `L(lec,t,d,...)`: Lecture questions. **Options are shuffled deterministically at load** (seeded by lecture and sequence number), so `ans` is the index into the options *as written*. Inserting a question mid-lecture renumbers later questions in that lecture and reshuffles them.
  - `B(bk,t,d,...)`: Book text questions; `BI(bk,t,d,fid,...)`: Book image questions with figure `bimg/{fid}.jpg`.
  - `t` is a topic key, which must exist in `BP` in `index.html` (domains D1 TTE/TEE, D2 Physics, D3 Other applications). `d` is difficulty.
- `teach.js`: `TEACH[id] = {clue, mech, confirm, trap}`, structured teaching feedback shown after answering.
- `vid.js`: `VIDSTILL` (stills that came from videos), `VIDMAP` (still path to `vid/*.mp4` loop) and `CLIP[id] = {q, e}` (written clip descriptions for the question and explanation figures).

Question IDs are derived at load in `index.html` and key into `TEACH`, `CLIP`, user history and the answer-balance baseline: `P{n}`, `T{n}`, `L{lec}_{n}`, `B{bk}_{n}`, `X{fid}` (book image questions). Because `L`/`B` numbers are sequential per lecture/book, reordering or inserting questions changes IDs and silently detaches their TEACH/CLIP entries and stored user progress.

User state is in localStorage: `cce_sim_v2` (history, flags, streak), `cce_sim_v2_cfg` (setup), `cce_sim_v2_sess` (in-progress session for resume; the exam timer pauses while the app is closed) and `cce_theme`.

## Conventions

- **Service worker cache version**: every commit that changes shipped files bumps `const C='cce-sim-vNN'` in `sw.js` (commit messages note it, e.g. "SW v36"). Otherwise installed PWAs keep serving stale files. The SW is network-first and caches same-origin 200 responses, but not range requests (video).
- **Answer balance**: `tools/check-answer-balance.js` flags answer cues (correct option much longer than distractors, an explanation dash only in the correct option, absolute words only in distractors) and whole-bank stats. It fails on any flagged question not in `tools/answer-balance-baseline.json`. New and edited questions must pass. Use `--all` to list everything flagged; use `--rebaseline` only after fixing old flagged questions, never to hide new ones.
- Image filenames are case-sensitive on Netlify; match `img/` and `bimg/` names exactly.
- Video clips: H.264, max width 800, faststart, no audio (details and status in `VIDEO_TODO.md`).
