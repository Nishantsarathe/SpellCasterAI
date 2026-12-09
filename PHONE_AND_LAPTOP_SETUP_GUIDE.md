# Phone + Laptop setup guide (from the basics)

Written for the screens on your phone (HyperIMU with LSM6DSV sensors). Follow the steps **in order**.

## What was wrong in your screenshots
| Item | Your value | Problem | Change to |
|---|---|---|---|
| Protocol | None | Nothing is sent | **UDP** |
| Sampling rate | 100 ms | Slow (10 Hz) for gestures | **20** (≈50 samples/s) |
| Server IP | 192.168.197.1 | Looks like a *virtual* adapter on the laptop (VMware/VirtualBox/Hyper-V style). Your phone is on **192.168.29.x** (menu shows 192.168.29.116), so it can never reach 192.168.197.1 | the laptop's **Wi-Fi IPv4** (starts with 192.168.29.) – see Part A |
| Server port | 2055 | Works only if the laptop uses the same port | **5555** (matches SpellCaster default) |
| Persistent | off | Stream won't retry if the server isn't ready | **tick it** |
| Location permission | not granted | Android refused to start HyperIMU's streaming service (your log said so) | **Allow** (Part B) |

Leave these as they are: Header (nothing enabled), Trailer (nothing enabled), Prequel Packet **off**, #-Terminator **off**.

---
## Part A — Laptop (do this first)
1. **Connect the laptop to the same Wi-Fi router as the phone** (the same network name; not a guest network; not mobile data).
2. Find the laptop's Wi-Fi IP. Open PowerShell and run:
   ```powershell
   ipconfig
   ```
   Look under **“Wireless LAN adapter Wi-Fi”** → **IPv4 Address**. It should look like `192.168.29.xxx` (first three numbers equal to your phone's 192.168.29.). Ignore adapters named *VMware*, *VirtualBox*, *vEthernet*, *Hyper-V* — that's where 192.168.197.1 came from.
   Write it down: **Laptop IP = ______________**
3. Open the firewall for the port (PowerShell **as Administrator**, once):
   ```powershell
   New-NetFirewallRule -DisplayName "SpellCaster HyperIMU UDP" -Direction Inbound -Protocol UDP -LocalPort 5555 -Action Allow
   New-NetFirewallRule -DisplayName "SpellCaster HyperIMU TCP" -Direction Inbound -Protocol TCP -LocalPort 5555 -Action Allow
   ```
   Also set the Wi-Fi to a **Private** network: Windows Settings → Network & Internet → Wi-Fi → your network → Network profile type → **Private**.
4. Start SpellCaster (see HOW_TO_RUN.md):
   ```powershell
   cd C:\path\to\SpellCaster-AI
   .\.venv\Scripts\Activate.ps1
   python -m backend.main
   ```
5. Browser → http://127.0.0.1:8000 → **Enter the Magic Studio** → left menu **Device Center**.
6. Protocol **UDP**, port **5555** → press **Save & restart server** (or **Start Server / Connect**).
   Status must say **Waiting for HyperIMU**. The IP list in Device Center should include your 192.168.29.x address.

## Part B — Phone: permissions
1. Android Settings → Apps → **HyperIMU** → Permissions → **Location → Allow only while using the app**. (HyperIMU needs this for its background streaming service even though you are not using GPS.) Allow **Notifications** too if shown.
2. If HyperIMU says “Stop HyperIMU first”: tap the green circle to stop, or Force stop the app, then reopen.
3. Make sure the phone is on the **same Wi-Fi** (not mobile data). Your drawer shows “Wifi: <unknown ssid>” — that usually changes once Location permission is granted. If the phone's Device IP is not 192.168.29.x after that, it is on a different network.

## Part C — Phone: HyperIMU settings
1. Drawer (☰) → **Sensor List**: switch ON only **LSM6DSV Accelerometer** and **LSM6DSV Gyroscope**, tap the purple ✓.
2. Drawer → **Settings → Connection**:
   - **Protocol:** UDP
   - **Sampling rate (ms):** 20
   - **Server IP address:** *the Laptop IP from Part A step 2* (e.g. 192.168.29.xxx)
   - **Server Port number:** 5555
   - **Persistent:** ✔ ticked
3. **Packet Configuration:** Header → nothing enabled; Trailer → nothing enabled; Prequel Packet unticked; #-Terminator unticked.
4. Optional: **Stay awake** ticked (keeps the screen on while streaming).

## Part D — Check the packet, then stream
1. Drawer → **Packet Preview**: you should see **6 numbers** separated by commas (3 accelerometer, 3 gyroscope; the third accelerometer value is about 9.8 when the phone lies flat). Tell me / keep a screenshot if it looks different.
2. Go back, tap the **green circle** to start. The log should say “Started” and not show an error.
3. In SpellCaster **Device Center**:
   - Status → **Receiving Sensor Data**, packet rate ≈ 50 samples/s.
   - “Last raw packet” shows numbers like `0.12,-0.05,9.78,0.003,-0.001,0.002`.
   - “Live telemetry” numbers change when you shake or rotate the phone.
   - If sensor order is wrong (e.g. gyro values look like ~9.8), Device Center → Sensor order must be **accelerometer, gyroscope**.

## Part E — Use it
1. Lay the phone still on a table → Device Center → **Calibrate gyro** (2 s).
2. **Spell Library → Lumos → Calibrate** → **Start recording** → hold the phone like a wand, perform an upward stroke, pause ½ s; repeat to get 5 samples → **Compare samples** → **Save gesture**.
3. Repeat for a second spell with a clearly different motion (e.g. a circle for Expecto Patronum).
4. **Magic Studio** → move the phone: the purple trail should follow (if left/right or up/down is reversed: Settings → Motion → invert / swap trail axes) → **Start Tracking** → cast.

## Quick troubleshooting
| What you see | Likely cause | Fix |
|---|---|---|
| “Waiting for HyperIMU” forever | wrong IP / different Wi-Fi / firewall / port mismatch / protocol not UDP | re-check Part A step 2–3 and Part C; use **Test Connection** button |
| “HyperIMU Connected” but no valid data | packet doesn't match sensor order or options | compare “Last raw packet” with Packet Preview; sensor order = accelerometer, gyroscope; header/trailer off |
| HyperIMU log shows permission/service error | Location permission missing | Part B |
| “Port already in use” | another program uses 5555 | use another port in **both** places (e.g. 5600) |
| Status flips to “No Data” | phone slept / Wi-Fi dropped | tick Stay awake + Persistent, press Reconnect |
| Laptop on LAN cable, phone on Wi-Fi | different subnets possible | put both on the same Wi-Fi, or run the phone's hotspot and join the laptop to it (then use the laptop's new IP from ipconfig) |
