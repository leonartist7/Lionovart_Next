# 360 Motion Vector hex transition

This module runs the original `FXScrollTransition.glsl` from the [360 Motion Vector product showcase](https://motionvectorshowcase.activetheory.dev/). `motion-vector.vs` packages its registry entry and seven dependencies. [Source index](./source-index.json) lists their offsets and SHA-256 digests in the captured showcase bank.

## Compose two scenes

```js
import {createHexRenderer} from '/studio/hex/renderer.js';

const hex = await createHexRenderer(outputCanvas, {fit: 'cover', onError: showPreviewError});
hex.setSource(0, firstSceneCanvas);
hex.setSource(1, secondSceneVideo);
hex.resize(outputCanvas.clientWidth * pixelRatio, outputCanvas.clientHeight * pixelRatio);

// Call immediately after both scenes render, within the same animation frame.
hex.draw(transitionProgress, elapsedSeconds);
```

Pass a decoded image, a video with current frame data, or a scene canvas in either slot. The host owns video playback. A mutable 3D canvas should finish its render just before `draw()`, particularly with a non-preserved drawing buffer. Images upload on change, videos on frame delivery, and scene canvases every draw. Call `resize` with backing pixels when layout or device scale changes. Call `dispose()` when unmounting to release GPU objects and video frame callbacks.

Stretch mode supplies raw source textures for reference comparisons. Cover mode centers each source and preserves its aspect ratio before the transition samples it. A source with matching dimensions can upload directly. Cross-origin images and videos require CORS permission. The context is exclusive to this compositor.

## Reference contract

| Input | Meaning |
| --- | --- |
| `tMap1`, `tMap2` | Current and next scene images, bottom-left UV origin, linear filtering, clamp-to-edge, no mipmaps |
| `uTransition` | Continuous boundary progress from 0 to 1. Decreasing progress draws the same pass in reverse |
| `uAngle` | Showcase controller setting 0.8. This scalar multiplies slope in the fragment shader |
| `uRatio` | Stage width divided by stage height |
| `resolution`, `time` | Actual output backing dimensions in pixels and elapsed seconds |

The registry preprocessor selects the original mobile or desktop noise-helper branch. On WebGL 2 it adapts attribute/varying, sampler-call and output syntax to GLSL ES 3.00. On WebGL 1 it enables `OES_standard_derivatives` for the native `fwidth` edge. Both paths preserve the original arithmetic, including reversed-edge `smoothstep`. The GLSL specification leaves that result undefined across drivers. The host chooses memory budget, scene resolution, source content, time and progress. Reference lighting, camera moves and bloom were separate passes.

## Reproduce the source check

From the repository root with Node 22.12 or newer, run:

```sh
node public/studio/hex/verify-source.mjs /path/to/motion-vector/assets/shaders/compiled.vs
```

The optional argument checks each module against its exact byte range in the original bank. Without it the script verifies all eight packed module digests and hashes both generated desktop WebGL 2 stages against the captured fixture. For image comparisons initialize with `{mobile: false, preserveDrawingBuffer: true, fit: 'stretch'}`, resize to the fixture dimensions, and call `draw(progress, time, {angle, ratio})` with values from the frame manifest. Read the output immediately after the draw and flip the bottom-first GL rows before comparing with a PNG.
