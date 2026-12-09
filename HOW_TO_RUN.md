# HOW TO RUN — SpellCaster AI (Windows 10/11, VS Code, PowerShell)

You need: a Windows laptop, an Android phone, both on the **same Wi-Fi**, and ~5 minutes.
No camera, webcam or extra hardware is used anywhere.

## 1. Install Python
1. Download Python **3.11 or 3.12** from https://www.python.org/downloads/windows/
2. In the installer tick **“Add python.exe to PATH”**, then Install.
3. Check in PowerShell:
   ```powershell
   python --version
   ```

## 2. Open the project
1. Unzip `SpellCaster-AI.zip` (e.g. to `C:\Projects\SpellCaster-AI`).
2. VS Code → **File → Open Folder…** → select the `SpellCaster-AI` folder.
3. Open a terminal: **Terminal → New Terminal** (PowerShell).

## 3. Create and activate a virtual environment
```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
```
If PowerShell blocks the script, run once: `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`, then activate again.
You should see `(.venv)` at the start of the prompt.

## 4. Install dependencies
```powershell
python -m pip install --upgrade pip
pip install -r requirements.txt
```

## 5. Start the application (FastAPI)
```powershell
python -m backend.main
```
(equivalent: `uvicorn backend.main:app --host 127.0.0.1 --port 8000`)

## 6. Open the app
Browser → **http://127.0.0.1:8000** → press **ENTER THE MAGIC STUDIO**.

## 7. Start the HyperIMU receiver
1. Open **Device Center** (left menu).
2. Note the **Laptop IPv4** (e.g. `192.168.1.23`).
3. Leave Protocol = `UDP`, Port = `5555` (or pick your own) and press **Start Server / Connect**.
   Status becomes **Waiting for HyperIMU**.
4. Allow it through the Windows firewall (PowerShell **as Administrator**, once):
   ```powershell
   New-NetFirewallRule -DisplayName "SpellCaster HyperIMU UDP" -Direction Inbound -Protocol UDP -LocalPort 5555 -Action Allow
   New-NetFirewallRule -DisplayName "SpellCaster HyperIMU TCP" -Direction Inbound -Protocol TCP -LocalPort 5555 -Action Allow
   ```
   (Or click **Allow access** if Windows shows a firewall popup for Python.)

## 8. Connect the Android phone
Follow **HYPERIMU_SETUP.md** (≈2 minutes): install HyperIMU, choose sensors (Accelerometer, then Gyroscope — in that order),
protocol UDP, laptop IP, port, sampling rate ~20 ms. In SpellCaster’s Device Center the **sensor layout must match the
order in HyperIMU** (default: accelerometer, gyroscope).

## 9. Start sensor streaming
In HyperIMU tap the **wheel** to start. In Device Center the status must turn to **Receiving Sensor Data** with a packet rate,
and “Live telemetry” must show numbers that change when you move the phone. If not: press **Test Connection** and read the tips.

## 10. Calibrate (recommended)
Lay the phone still on a table → **Calibrate gyro** (2 seconds).

## 11. Record a gesture
1. **Spell Library** → pick a spell (e.g. Lumos) → **Calibrate**.
2. **Start recording**, perform the movement, pause ~½ s. Repeat. Each detected movement = one sample (need ≥3, 5+ recommended).
3. **Compare samples**: review consistency/outliers.

## 12. Train the spell
Press **Save gesture**. Templates are stored in SQLite (`data/spellcaster.db`) and survive restarts.

## 13. Test recognition
- In the wizard: **Start test** and repeat the gesture — you see predicted spell, confidence, success/failure.
- In **Magic Studio**: **Start Tracking**, then cast. Recognised gestures play the spell animation and appear in History.
- Optional: train 2+ spells, then Library → **Train ML model** and select the recognizer in Settings.

## 14. Run the automated tests
```powershell
python -m pytest -q
```
(46 tests; they use synthetic data and loopback sockets — no phone needed. See README “Testing” for what that does and does not prove.)

## 15. Stop the application
Press **Ctrl + C** in the terminal. Stop streaming in HyperIMU with the wheel. Deactivate the venv with `deactivate`.

---
**Trouble?** See HYPERIMU_SETUP.md → Troubleshooting. Common causes: wrong IP, different Wi-Fi / guest network isolation,
firewall, UDP vs TCP mismatch, sensor order mismatch.
