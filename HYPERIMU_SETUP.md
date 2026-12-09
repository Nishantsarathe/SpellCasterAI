# HyperIMU ↔ SpellCaster AI setup

Sources: HyperIMU help (https://ianovir.com/works/mobile/hyperimu/hyperimu-help/) and the official `HIMUServer`
(https://github.com/ianovir/HIMUServer). Menu names below follow that documentation; the app’s layout can differ slightly between
versions, and **sensor names, availability and units depend on your phone**.

## How the stream works (documented facts)
- HyperIMU is the network **client**; SpellCaster’s Python server is the **server**.
- Protocols: **UDP** (CSV), **TCP** (CSV), **JSON** (TCP only), **File**.
- CSV: one packet per line, 3 values per sensor, in the order of HyperIMU’s *Sensor List*. Optional header values:
  Timestamp (ms since epoch), MAC address, Battery info; optional trailer: GPS / NMEA. Packet terminator is CR+LF, or `#` if the “# Terminator” option is on.
- JSON: self-describing object per sample, e.g. `{"op":"hyperimu","Timestamp":…,"Accelerometer":[x,y,z],"Gyroscope":[x,y,z],…}`.
- Axes follow the Android convention (x right, y up, z out of the screen). Android gyroscopes normally report **rad/s**; orientation values are angles in degrees.

## Steps on the phone
1. Install **HyperIMU** (Google Play: `com.ianovir.hyper_imu`) and open it.
2. Open the **drawer menu → Sensor List**. Tick **Accelerometer** and **Gyroscope** (this order is the order in the packet).
   Optional: Linear acceleration, Gravity, Orientation, Magnetometer — if you add them, add them in the **same order** in SpellCaster’s Device Center.
3. **Settings**:
   - **Sampling rate**: ~20 ms (≈50 Hz) is a good start (the setting is in milliseconds).
   - **Server IP address**: the laptop IPv4 shown in Device Center.
   - **Server port**: the port in Device Center (default 5555).
   - Protocol: **UDP** (simplest) or **TCP**; or **JSON** (TCP).
   - Leave **Prequel Packet** OFF (it sends sensor names instead of values as the first packet).
   - Enable **Persistent** so HyperIMU keeps retrying if the server is not up yet.
   - Keep Timestamp / MAC / Battery off unless you need them; if you turn them on, switch the matching option in Device Center.
   - Packet terminator: keep default (CR+LF) unless you enabled “# Terminator”.
4. Use **Packet Preview** (drawer) to see exactly what a packet looks like, and compare it with “Last raw packet” in Device Center.
5. Tap the **wheel** to start streaming.

## On the laptop
1. Device Center → choose the same protocol and port → **Save & restart server** → status “Waiting for HyperIMU”.
2. When the phone streams, status becomes **Receiving Sensor Data**; packet rate ≈ 1000 / sampling-ms; telemetry numbers change when you move the phone.
3. Set **Sensor order** to exactly the order in HyperIMU (CSV only). Set gyroscope unit to `deg/s` only if your values look ~57× larger than expected.

## Firewall (Windows, PowerShell as Administrator)
```powershell
New-NetFirewallRule -DisplayName "SpellCaster HyperIMU UDP" -Direction Inbound -Protocol UDP -LocalPort 5555 -Action Allow
New-NetFirewallRule -DisplayName "SpellCaster HyperIMU TCP" -Direction Inbound -Protocol TCP -LocalPort 5555 -Action Allow
```
Also make sure the Wi-Fi network profile is “Private” and that the router does not isolate clients (common on guest networks).

## Connection states (derived from real traffic)
| State | Meaning |
|---|---|
| Server Offline | Receiver not running |
| Waiting for HyperIMU | Listening; nothing arrived yet |
| HyperIMU Connected | Packets/TCP client seen but no valid sample parsed — check layout/options/protocol (see “Last raw packet”) |
| Receiving Sensor Data | Valid samples within the timeout |
| No Data Received | Was receiving (UDP); silence longer than the timeout |
| Connection Lost | TCP client disconnected |
| Reconnecting | Server restart in progress |

## Troubleshooting
- **Waiting forever**: wrong IP (use the laptop’s Wi-Fi IPv4), different network, firewall, port mismatch, protocol mismatch.
- **Connected but parse errors**: layout/order differs from HyperIMU, header options differ, Prequel Packet is on, or you chose CSV while HyperIMU sends JSON.
- **“Port already in use”**: choose another port in both places.
- **Trail moves in the wrong direction**: Settings → Motion → swap/invert trail axes (depends on how you hold the phone).
- **Spells never trigger**: spells need your own recorded samples (Library → Calibrate); check Settings → minimum movement threshold.
- **Offline fallback**: record to a file with HyperIMU’s *File* protocol and replay it via Device Center → “replay a HyperIMU CSV file”.

## Device integration test procedure (real phone)
1. Receiving state reached; packet rate near expected. 2. Rotate the phone 90° and see gyro/orientation values change. 3. Calibrate gyro; hold still → gyro ≈ 0.
4. Record 5 samples of one gesture and 5 of another; check leave-one-out accuracy. 5. Start tracking; cast each 10×; note hits/misses.
6. Perform random movements → verify they are rejected as unknown. 7. Turn Wi-Fi off/on on the phone → state changes to No Data and recovers.
