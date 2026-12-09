# SpellCaster AI — Arcane Nexus
Cast spells by moving your Android phone. The phone's built-in accelerometer/gyroscope are streamed by **HyperIMU** over Wi-Fi to a Python server that recognises your gestures and plays cinematic spell effects in the browser.
Inspired by [deftio/SpellCatcher](https://github.com/deftio/SpellCatcher) (camera-based); this project replaces the camera pipeline entirely: **no webcam, no OpenCV/MediaPipe, no external sensor boards.**

> Run instructions: **[HOW_TO_RUN.md](HOW_TO_RUN.md)** · Phone setup: [HYPERIMU_SETUP.md](HYPERIMU_SETUP.md) · Training: [GESTURE_TRAINING.md](GESTURE_TRAINING.md)

## Architecture
```
Android phone → HyperIMU → Wi-Fi (UDP | TCP | JSON-over-TCP)
  → backend/hyperimu (receiver thread, parser, real connection state)
  → backend/spells/spell_engine (calibrate → filter → motion detect → segment → DTW/ML → spell)
  → SQLite (spells, templates, history, settings)  → FastAPI REST + /ws WebSocket
  → frontend (vanilla JS, Canvas): Studio, Device Center, Library, Creator, History, Settings
```
Receiving and signal processing run in worker threads; results are pushed to the event loop thread-safely, so the asynchronous API never blocks.

## Layout
`backend/{api,hyperimu,imu,motion,recognition,spells,database,tests}` · `frontend/{index.html,app.html,css,js}` · `tools/replay_csv.py` · `data/` (SQLite) · `models/` (optional ML).
Differences from the brief: the frontend is a landing page (`index.html`) plus a single-page app (`app.html`, hash-routed views) instead of seven HTML files; `udp_receiver`/`tcp_receiver` live in `backend/hyperimu/`; the `imu/` helpers were reduced to those actually needed.

## HyperIMU integration
Formats follow the official HyperIMU help page and HIMUServer: CSV over UDP/TCP (3 values per sensor, configurable order, optional timestamp/MAC/battery header, CR+LF or `#` terminator) and the documented JSON object over TCP. Streams are re-assembled across TCP reads; malformed packets are counted and reported, never turned into fake data. Offline CSV files can be replayed through the same pipeline. Connection state (Waiting / Connected / Receiving / No Data / Lost …) is derived from observed traffic only.

## Recognition
Dynamic-Time-Warping template matching with per-spell adaptive tolerance, confidence score, unknown and ambiguous rejection, min/max duration, cooldown, duplicate prevention; optional Random-Forest/SVM/KNN on statistical features (cross-validated accuracy is reported, best model kept). Details in GESTURE_TRAINING.md.

## Spells
15 defaults (Lumos, Nox, Alohomora, Accio, Expelliarmus, Wingardium Leviosa, Stupefy, Petrificus Totalus, Incendio, Aguamenti, Expecto Patronum, Riddikulus, Flipendo, Impedimenta, Rictusempra), each with its own Canvas effect. Defaults can’t be deleted or overwritten (only enabled/threshold are tunable). Custom spells: create/edit/delete, JSON import/export (validated, data only), full backup/restore.

## Database
SQLite `data/spellcaster.db`: `spells`, `templates` (normalised 40×9 sequences), `history`, `settings`. Raw sensor streams are not stored; recent telemetry can be exported on demand.

## Testing — what is and is not verified
- `python -m pytest -q` → **46 tests pass** (parser, UDP/TCP/JSON loopback sockets, malformed packets, calibration, filtering, segmentation, DTW, training, spell activation, cooldown, unknown rejection, ML, SQLite persistence, REST + WebSocket).
- All test data is **synthetic** (`backend/tests/synth.py`) or the documented HyperIMU JSON structure; sockets are loopback. **No real Android phone / HyperIMU session has been tested.**
- A live uvicorn run with a UDP sender (synthetic data) trained and recognised a gesture and rejected a different one.
- The frontend views were mounted in a headless DOM (jsdom) with mocked network without runtime errors; they have **not** been viewed in a real browser by the author — expect visual polish fixes.

## Known limitations
- Needs per-user calibration; templates are specific to how you hold/move *your* phone (none are shipped).
- Trail = gyroscope-based gesture visualisation, not absolute position. Default trail axes assume the phone held upright; adjust in Settings.
- Gesture-class rules (e.g. “circle” vs “zigzag”) are not hard-coded; classes come from your recordings. The 15 listed motion classes are suggestions inside spell instructions.
- HyperIMU CSV header order (timestamp, MAC, battery) is taken from its documentation but unverified on a device; use *Packet Preview* in the app and “Last raw packet” in Device Center to confirm.
- Single phone at a time; local use only (no authentication — bind to 127.0.0.1, the default).
- Google Fonts are optional (system fonts are the fallback); icons are inline SVG rather than the Lucide package, so the UI works offline.
