# LIONOVART hero performance review

The updated hero keeps the original curved matrix, responsive glow, tap ripples, and gold lettering. The largest savings came from removing invisible rendering and avoiding repeated 3D draws on slower hardware.

## Frame timing

The numbers are 95th-percentile frame intervals in milliseconds. Lower is smoother. At 60 Hz one screen refresh takes 16.7 ms. Each column pair compares the original deployment with the same optimized deployment in a single browser job.

| Interaction | Original A | Optimized A | Original B | Optimized B |
|---|---:|---:|---:|---:|
| Desktop at rest | 66.7 | 16.7 | 83.3 | 16.7 |
| Desktop pointer sweep | 83.4 | 16.8 | 133.3 | 16.8 |
| Desktop overlapping ripples | 83.4 | 16.7 | 100.0 | 16.7 |
| Desktop scroll into film | 83.2 | 50.0 | 83.4 | 50.0 |
| Phone during early idle | 133.3 | 66.6 | 150.0 | 66.6 |
| Phone at rest after startup | 66.7 | 16.7 | 83.3 | 16.7 |
| Phone overlapping tap ripples | 83.4 | 16.7 | 100.0 | 16.8 |
| Phone scroll into film | 133.4 | 100.1 | 150.0 | 83.4 |
| Phone after leaving the hero | 16.8 | 16.8 | 16.8 | 16.8 |

The phone’s initial idle interval still includes page startup. During the next stationary interval its optimized p95 was 16.7 ms in both runs. First-load timings were mixed. Phone largest contentful paint measured 4.60 → 5.24 seconds in A and 4.54 → 4.46 seconds in B. Desktop measured 2.94 → 2.00 seconds and 2.89 → 2.93 seconds. These results establish an interaction improvement. A reliable cold-load improvement has yet to be demonstrated.

## Findings and changes

1. **Matrix.** The original renderer restored the full background and considered the full grid during each moving frame. The revised renderer retains the resting dots on their own canvas, clears the previous highlight area, and tests only the rows and columns reached by the cursor or a wave. It batches marks with matching opacity. Dot spacing, rendering resolution, pulse speed, and the shape equations were preserved.
2. **Lighting.** The previous full-screen ray shader was running behind the opaque matrix. It now wakes as the hero fades and sleeps outside that chapter. While visible, this soft light uses up to 256,000 pixels, compared with about 1.3 million in the tested viewports. Typography, the gold wordmark, and the matrix retain their own resolution.
3. **Gold ROAR.** On the software-rendered desktop, isolating the lettering moved pointer frame timing from 66.7 to 16.7 ms. Disabling the matrix alone still gave 66.6 ms. The revised desktop renderer keeps drawing the real mesh on fast hardware. After three slow frames, it tilts the most recent shaded image during movement and redraws the exact mesh and reflections at rest. The profiling run recorded both rendering modes.
4. **Film handoff.** The following film takes input once the hero is almost transparent. This keeps the hero controls reachable through the start of the fade. A separate phone test measured 133.2 ms during the full transition, 100.0 ms when suppressing ray draws, and 83.4 ms when pausing film playback. These are individual diagnostic runs. Their savings cannot be added together.

## Visual and functional checks

The resting desktop dots and phone hexagons produced byte-identical PNGs before and after the change. In controlled hover and ripple images, the largest mean channel difference was 0.30 on a 0–255 scale. This comparison covers the matrix artwork. The 3D motion fallback and ray resolution are the deliberate visual tradeoffs.

The deployed page passed physical mouse and touch checks at 1440, 390, and 320 CSS pixels. These exercised opening and closing the audit form, changing pattern, lighting and finish, and scrolling away and back. Component checks also covered reduced motion, touch ripples, and all five CTA finishes.

## Test conditions

The tests visited both deployed homepages in hosted Chromium with software graphics. Desktop used 1440 × 900 at DPR 1. The phone used 390 × 844 at DPR 2 and a 4× CPU slowdown. Each interaction ran for 2.4 seconds. The scroll advanced through 85% of one viewport. These measurements describe the tested browser. Physical iPhone and Android GPU performance remains unmeasured.

[Optimized preview](https://lionovartnext-ebb6y4cqn-lionovart.vercel.app/) · [Final A/B and controls](https://github.com/leonartist7/Lionovart_Next/actions/runs/47095704423) · [Film diagnostics](https://github.com/leonartist7/Lionovart_Next/actions/runs/47095216682) · [Review commit](https://github.com/leonartist7/Lionovart_Next/commit/5deeda628a0f677e095a94f2fd087e21f7048e8e)
