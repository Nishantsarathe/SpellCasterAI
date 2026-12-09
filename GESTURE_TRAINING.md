# Gesture training guide

## Pipeline (what the code actually does)
1. **Parse** HyperIMU packets → accelerometer / gyroscope (+ optional linear acceleration, gravity, orientation, magnetometer).
2. **Calibrate**: gyro bias estimated while the phone is still (`/api/imu/calibrate`) and subtracted.
3. **Filter**: one-pole low-pass (time-constant = smoothing × 80 ms).
4. **Gravity / linear acceleration**: from sensors if streamed, otherwise accelerometer minus a 0.5 s low-pass.
5. **Motion energy** = (|gyro| + 0.25·|linear acc|) × sensitivity. A gesture starts after 3 samples above the *minimum movement threshold*, ends after 0.28 s below half of it (short pauses inside a gesture, e.g. swish-and-flick, stay one gesture), 0.15 s of pre-roll is kept, and it is cut at the max duration.
6. **Feature rows** (9 channels): gyro(3)/3 rad·s⁻¹, linear acc(3)/8 m·s⁻², gravity direction(3, unit vector → tells how the phone is tilted).
7. **Time-normalise** to 40 points, so speed differences are absorbed; **Dynamic Time Warping** (Sakoe-Chiba band 25 %) absorbs remaining timing differences.
8. **Template match**: distance to every stored sample; per-spell tolerance τ = mean + 2·std of that spell’s own leave-one-out distances (floor applies). Confidence = 1 / (1 + (d/τ)²), so d = τ ⇒ 50 %. A duration-ratio penalty is applied.
9. **Decision**: accept if confidence ≥ spell threshold (adjusted by the global threshold); reject as *unknown* below it; reject as *ambiguous* if a second spell is also acceptable and within 8 points. One gesture → at most one spell; cooldown blocks the next cast.

The visual trail integrates **gyroscope angular velocity** only (orientation change). It is a gesture visualisation, not absolute position tracking — accelerometer double-integration is intentionally not used because it drifts within a second.

## Recording good samples
- Hold the phone the same way every time; gestures are phone-orientation dependent. Re-record if you change grip.
- Make movements clearly above the threshold (the Studio waveform shows intensity vs. dashed threshold).
- Pause ~½ s after each repetition so it ends cleanly. Aim for similar size and speed.
- ≥ 3 samples required (setting), **5–8 recommended**. Remove outliers shown in step 3 of the wizard.

## Validation
- Step 3 reports mean DTW distance, consistency, duration variation and outliers computed from *your* samples.
- After saving, a **leave-one-out accuracy** across all trained spells is computed (only when ≥ 2 spells have samples).
- Step 4 / Studio “Test Gesture” show predicted spell, confidence and success/failure; test results are not written to history.

## Tuning
| Symptom | Adjust |
|---|---|
| Nothing triggers | lower *Confidence threshold* or raise *DTW tolerance*; re-record more samples; lower *movement threshold* |
| Wrong spells trigger | raise threshold / lower DTW tolerance; record more distinct gestures |
| Small shakes start gestures | raise *minimum movement threshold* |
| Gestures cut in half | increase pause tolerance by moving continuously, or raise max duration |

## Optional ML
With ≥ 2 spells × ≥ 3 samples, Library → *Train ML model* fits Random Forest, SVM and KNN on statistical features, reports cross-validated accuracy, and keeps the best. Choose `ml` or `ensemble` in Settings → Recognizer. DTW remains the default baseline.

## Default spell motions
The 15 default spells carry *suggested* motions only. No templates ship with the app (templates from other phones/grips would be fabricated data), so each default spell must be calibrated once.
