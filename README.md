# OldMilk

ES5 + WebGL 1 Milkdrop-style music visualizer. Targets **iPad 2 / iOS 9.3.5 Safari** — no WebGL 2, no WASM, no ES6 required.

Rendering uses a WebGL 1 render-to-texture feedback loop (two ping-ponged framebuffers): each frame warps, rotates, zooms and decays the previous frame before compositing new audio-reactive content on top, producing Milkdrop-style trails/tunnels without needing WebGL 2, an `eel` expression interpreter, or the full `.milk` preset format. Preset names are inspired by (but do not reproduce) the classic author styles cataloged in [projectM-visualizer/presets-milkdrop-original](https://github.com/projectM-visualizer/presets-milkdrop-original).

Bounded perceptual responses to bass and overall band activity drive expansion, color and brightness in both renderers, plus WebGL feedback zoom. Ribbons change width and motion; stars grow and brighten on peaks. Low-level inputs remain visibly reactive without modifying the supplied band levels. The WebGL interface averages 48 CPU bands into 16 uniforms for older GPUs, and Canvas 2D ring radii remain nonnegative even with strong peaks.

Bass and activity use soft-knee response curves rather than saturating at moderate input levels, preserving beat contrast for stronger host bands too. Host-specific gain, EQ and song-descriptor normalization remain the embedding player's responsibility; OldMilk does not change the supplied band data.

## Requirements

- WebGL 1 (`canvas.getContext('webgl')`) — or falls back to Canvas 2D
- ES5 only (`var`, `function` — no `let`/`const`/arrow/template literals)
- No npm dependencies

## Install

```html
<script src="src/oldmilk.js"></script>
```

## Quick start

For a player that owns its render loop, mark the canvas before loading the script:

```html
<canvas id="viz" data-oldmilk-manual="1"></canvas>
<script src="src/oldmilk.js"></script>
```

```js
var canvas = document.getElementById('viz');
var viz = OldMilk.createVisualizer(canvas, { width: 640, height: 280 });

// optional: connect real Web Audio (AnalyserNode)
viz.setAudioSource(analyser);  // or null for synthetic mode

viz.loadPreset('Prismatic Hourglass Tunnel');
function loop() { viz.render(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
```

### Host-provided visualization data

```js
viz.setBands([0.6, 0.3, 0.1]); // Resampled to 48 bands, low to high, clamped to 0..1
viz.render(61.25);             // Playback position in seconds
viz.clear();                   // Clear the visible frame and feedback trails
viz.setBands(null);            // Restore the analyser, or synthetic mode if none is connected
```

Call `setBands` and `render(positionSeconds)` from the host's single animation loop. Stop rendering while paused, and use `clear()` when changing tracks. Supplied bands take priority over an attached analyser; they may be generated from server-side song descriptors or measured locally from permitted audio. OldMilk does not fetch Spotify/provider data or claim that generated bands are measured audio.

Standalone auto-initialization remains available for an unmarked canvas. `data-oldmilk-manual="1"` disables it for that canvas, including when initialization happens asynchronously. Explicitly created instances are also marked to avoid duplicate initialization.

## Presets

`zoom`/`rot`/`warp`/`decay` drive the per-frame feedback warp (zoom < 1 zooms in, `rot` is radians of rotation applied every frame, `decay` is trail persistence).

| Name | Hue | Wave | Bars | Speed | Zoom | Rot | Warp | Decay |
|---|---|---|---|---|---|---|---|---|
| `Prismatic Hourglass Tunnel` | 0.62 | 0.45 | 0.25 | 0.9 | 0.985 | 0.010 | 0.65 | 0.94 |
| `Prismatic Foldwheel` | 0.76 | 0.25 | 0.25 | 0.65 | 0.995 | 0.018 | 0.45 | 0.93 |
| `Interleaved Ribbons` | 0.48 | 1.0 | 0.12 | 0.75 | 1.000 | 0.000 | 0.25 | 0.96 |
| `Radial Spectrum` | 0.58 | 0.15 | 1.0 | 0.55 | 0.990 | 0.008 | 0.15 | 0.92 |
| `Stellar Wake` | 0.12 | 0.10 | 0.20 | 1.20 | 0.975 | 0.004 | 0.35 | 0.90 |
| `Resonant Plasma` | 0.90 | 0.35 | 0.10 | 0.50 | 1.005 | -0.012 | 0.30 | 0.95 |
| `Spiral Vortex` | 0.68 | 0.30 | 0.20 | 0.80 | 0.982 | 0.022 | 0.55 | 0.94 |

## Demo audio

`index.html` includes a "Play Song" button that feeds `audio/Grieg - Peer Gynt Suite No. 1 - In the Hall of the Mountain King.mp3` through a Web Audio `AnalyserNode` into the visualizer, as an alternative to the synthesized "Test Tone".

- **Track:** Edvard Grieg — *Peer Gynt Suite No. 1, Op. 46*: In the Hall of the Mountain King
- **Source:** [musopen.org/music/777-peer-gynt-suite-no-1-op-46](https://musopen.org/music/777-peer-gynt-suite-no-1-op-46/)
- **License:** Public domain (credited here for attribution purposes even though not legally required)

## API

`OldMilk.createVisualizer(canvas, opts)` → `viz`

| Method | Description |
|---|---|
| `viz.setAudioSource(node)` | Set Web Audio `AnalyserNode` (or `null` for synthetic) |
| `viz.setBands(levels)` | Set host-provided 0..1 band levels; `null` releases the override |
| `viz.loadPreset(name)` | Activate a preset by name; returns `true` if found |
| `viz.render(timeSec)` | Draw at explicit host time; omit the argument to advance by 16 ms |
| `viz.clear()` | Paint the canvas and both WebGL feedback buffers black |
| `viz.resize(w, h)` | Update canvas dimensions |
| `viz.isWebGL()` | `true` if running on WebGL 1; `false` if Canvas 2D fallback |

## Publishing to npm

The **Publish to npm** GitHub Actions workflow runs when a release is published or manually from the Actions tab. It publishes from `main`, runs the tests, and increments the patch version if that version is already on npm.

Publishing defaults to [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) (GitHub OIDC), without the `NPM_TOKEN` secret. In the npm package's [access settings](https://www.npmjs.com/package/@turbolego/oldmilk/access), configure a GitHub Actions trusted publisher with these exact, case-sensitive values:

- Organization or user: `turbolego`
- Repository: `OldMilk`
- Workflow filename: `publish.yml` (not the full path)
- Environment name: leave blank
- Allowed actions: allow direct publishing with `npm publish`

The workflow uses a GitHub-hosted runner, Node 24, npm 11.5.1 or later, and `id-token: write`. It does not configure setup-node's `registry-url`, avoiding its placeholder token and misleading authentication fallback. After confirming a successful OIDC publish, revoke any obsolete npm publishing token and remove the unused GitHub `NPM_TOKEN` secret.

An npm `E404` on the publish PUT can indicate rejected authorization even when the public package exists. Check the trusted publisher values and direct-publish permission; do not rename the package or repeatedly bump versions to fix authentication. A newly configured publisher must complete its first publish within npm's validation window (currently two days). Package settings require an npm maintainer and cannot be configured by editing the workflow alone.

`Pending validation` is normal before the first successful OIDC publish; run the workflow to validate the configuration. If it fails, inspect the Publish step's verbose `oidc` token-exchange diagnostic, not just the final PUT error.

### Immutable OIDC subject compatibility

OldMilk uses GitHub's [immutable subject claims](https://github.blog/changelog/2026-04-23-immutable-subject-claims-for-github-actions-oidc-tokens/), required for repositories created after July 15, 2026. Its subject prefix includes numeric owner/repository IDs. The npm registry incompatibility reported in [npm/cli#9969](https://github.com/npm/cli/issues/9969) produces `OIDC token exchange error - package not found` even for existing packages with matching publisher settings. Updating npm or recreating a matching publisher does not address that claim-format incompatibility.

Until npm supports this format, a maintainer can use the manual workflow's **authentication: token** option:

1. Create a short-lived granular npm token limited to read/write access for `@turbolego/oldmilk`, with the permissions required by the package's publishing policy. Store it as the GitHub repository Actions secret `NPM_TOKEN`; never paste it into source code, issues or logs.
2. Run **Publish to npm** on `main`, explicitly selecting `token`. The workflow checks the token, then runs `npm stage publish`, which does not require interactive 2FA. There is no automatic secret fallback on release events.
3. Sign in to npmjs.com, open **Staged Packages**, review the submitted version and click **Approve**, completing 2FA. Staging is not public publication: the workflow summary explicitly reports **Awaiting npm approval**, and public-version verification is skipped for this intentional staging path. Verify the approved version with `npm view @turbolego/oldmilk@0.1.3 version` (substitute the staged version).

A token that passes `npm whoami` but fails direct publishing with `EOTP` is valid for authentication; the publishing operation requires maintainer approval. Do not rotate that token again merely because of `EOTP`, put an OTP in a repository secret, or disable 2FA. See npm's [staged publishing documentation](https://docs.npmjs.com/staged-publishing/).

Token publishing does not validate the OIDC trusted publisher. Once the registry issue is fixed, select `oidc` for the first successful trusted publish and remove the workaround token. Do not disable GitHub's immutable identity protections or weaken the package's 2FA policy.

## License

MIT