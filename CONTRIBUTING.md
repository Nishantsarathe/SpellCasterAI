# Contributing
- Python 3.11/3.12, keep modules small and typed where practical.
- `python -m pytest -q` must pass. Synthetic test data lives in `backend/tests/synth.py` and is labelled as synthetic; real phone recordings should go to `backend/tests/recordings/` with a note of phone model, sensor list and HyperIMU settings.
- Never add camera/computer-vision/external-sensor dependencies — the Android phone IMU via HyperIMU is the only input by design.
- Do not invent HyperIMU packet fields: cite the official documentation or a captured packet.
