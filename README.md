# Solar Jetman • Hunt for the Golden Warpship • Version 1.2

Open **index.html** in the playable folder with a desktop browser that supports WebGL 2. The game prepares the graphics and loads all music and sound effects before showing the menu. Select **Play**. Press Enter to advance the briefing or skip a sequence. The game and audio work offline. Click once or press a key to enable sound if you start with a controller.

## Controls

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Turn | Left / Right | D-pad or left stick |
| Thrust | Z | South face button |
| Fire | X | East face button |
| Release a tow and raise equipped shields | Down | D-pad down |
| Lower shields | Up | D-pad up |
| Boost with boosters | Shift + Z | Shoulder + south |
| Fire the equipped special | Shift + X | Shoulder + east |
| Pause or resume | Enter | Start |
| Show the acquired map while paused | Shift | Shoulder |
| Select a menu item | Arrows, then Enter | D-pad, then south |
| Back or leave the shop | Escape | View / Back |

The game pauses if the window loses focus or the active controller disconnects. Release the controls before resuming. Toggle audio from the title or pause menu. Select **About** on the title screen for a note from Josh McQueen.

## Your first flight

1. Steer clear of the two towers. Thrust in short bursts, then turn and brake against your momentum. The shield is down the left passage. Get close with shields lowered to attach the cable automatically.
2. Bring the shield between the towers. It slides down into the mothership. Down now protects the pod and releases cargo. Use Up to lower the shield before your next pickup.
3. Retrieve the fuel cell in the eastern caves to open the large portal in the southeast. Fly through with no load and shields down. Tow the golden part into the smaller receiver on the right. Return through the large portal.
4. Collect gems in the Cyberzone, then dock at the mothership. Choose **Explore** to keep hunting for treasure or **Blast off** to depart for Mexomorf.

If your pod explodes, steer the pilot home for a replacement. Left and Right move the suit directly. Z lifts, Down descends and X fires horizontally. Losing the pilot costs a life.

Watch the blue half-domes on the cave walls. These Limpets deflect fire until their shells open. Aim for the glowing red barrel before it fires. A closed shell also withstands bombs and ramming.

The gauges are at the upper left and your lives and points are at the upper right. A wall hit makes an unprotected pod flash red and blink. Four spinning orange arcs show that your shield is up. A brief blue field lights up where it absorbs a hit.

## The campaign

Each planet has its own fuel quota. Pause to check the objective. Smaller wormholes can accept cargo without a trip to the mothership. Recover boosters on Mexomorf for heavy lifts. Watch for changes in gravity at depth and on Shishkebab. The Trading Post spends your score. Select **Equip pod** to mount purchased packs.

A shortcut can skip upgrades. If you reach Chorlton without boosters, thrust one turn left of straight up to lift a cell. Buy Double Strength Thrusters and equip them before attempting Miplezur without a booster. In the Golden Warpship, steer directly with all four directions and hold Fire. Dodge rocks, avoid every wall and shoot the eyes when they open.

**Continue** restores the latest planet-entry checkpoint in the current browser. A new campaign replaces it. **Password** accepts the original 12-letter checkpoint format. Passwords omit spare packs and crystal progress. Storage for local files varies by browser, so keep the displayed password if you move the game. Retry starts the current planet over. Losing the Golden Warpship returns you to the start of Miplezur.

## Development

This desktop adaptation is implemented in TypeScript and Three.js. The browser uses editable level definitions, custom 3D models and converted audio. The game runs independently of the original recordings and cartridge. Keep original inputs, development tools and private captures outside the public web root.

From the source folder, use Node.js with npm. This build was checked with Node 26.15 and npm 11.21. The release script uses the system zip and unzip commands.

```sh
npm ci
npm run check
npm test
npm run build
npm start
```

Open [the local build](http://127.0.0.1:4173) or double-click `dist/index.html`. Use `npm run dev` for watched rebuilds and refresh the browser after changes. The server binds to loopback and answers exact requests for the compiled page and prepared audio only. Keep other folders outside the web root.

- The simulation runs from [game.ts](app/src/game.ts). [Flight](app/src/flight.ts), [combat](app/src/combat.ts), [economy](app/src/economy.ts), [warps](app/src/warps.ts), [bonus](app/src/bonus.ts) and [finale](app/src/finale.ts) operate on a shared [state](app/src/types.ts).
- Run `npm run build:site -- https://your-host.example` for static hosting. Publish only the new folder printed by the command. The web build uses separate audio files and includes the share image and its absolute URL. Regenerate the artwork from the title scene with `npm run artwork` after installing Playwright Chromium.
- [Motion](app/src/render/motion.ts) samples flight, steering, camera movement and cargo at the browser's refresh rate. The cable follows the full swing angle. Loads take up slack at pickup and settle on release. The fixed simulation still determines thrust, damage and delivery.
- The [room directory](docs/levels.md) links to editable planet files. Geometry is independent of the renderer. The [scene](app/src/render/scene.ts) places models, terrain and effects at one unit per original pixel, with a 192-unit-high orthographic camera. [UI](app/src/ui.ts) and [styles](app/src/ui.css) provide the menus and instruments.
- Read the [flight measurements](docs/measurements.md), [equipment notes](docs/equipment.md), [warp rules](docs/warps.md), [campaign checks](docs/progression.md), [bonus and finale guide](docs/finale.md), [audio notes](docs/audio.md) and [verification report](docs/verification.md).
- After building, install the test browsers with `npx playwright install chromium webkit firefox`. Run `npm run browser` for the Chromium integration checks or `npm run compatibility` for offline WebKit and Firefox smoke tests. Browser checks write screenshots under the ignored private folder.
- `npm run replay` drives the standalone game from the title through Preludon using keyboard events. Add `-- --campaign` for the full regular route or `-- --shortcut` for both planet skips and the finale. These automated checks accelerate the display clock.
- `npm run release` stages a clean source copy, installs locked dependencies, type-checks, runs tests, compares a standalone rebuild byte for byte and tests the two ZIPs under `release/`. Set `OFFLINE=1` to use cached packages only.
