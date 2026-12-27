# Release verification

The playable release is a self-contained HTML file. The two routes requested for the campaign both reached the credits offline in Chromium, starting at the title screen. The automated suite passed all **134 tests** with TypeScript checking enabled as a separate step. This report distinguishes those runs from tests that position the craft near a particular interaction.

## End-to-end runs

| Route | 60 Hz ticks to ending | Simulated duration | Points | Checked in |
| --- | ---: | ---: | ---: | --- |
| Planets 1 through 12 in order | 182,696 | 50 min 44.9 s | 23,425 | Standalone Chromium and simulation |
| 1 through 8, then 13 and 12 | 152,030 | 42 min 13.8 s | 17,350 | Simulation |
| 1 → 7 → 8 → 13 → 12 | 81,030 | 22 min 30.5 s | 4,940 | Standalone Chromium and simulation |

The [flight recordings](../tests/replays) store durations and button combinations found by automated search. The replays start with a fresh game. They steer through the caves, fight, collect and deliver the cargo, choose equipment, cross the bonus stages and defeat the guardian. They do not load a position, set the score, edit an enemy or enable invulnerability. The pilot keeps the pod on all three runs. Each visited Cyberzone pays the full 2,000 points. The last ship part on Miplezur leads straight into assembly.

The [browser replay](../tools/replay.mjs) loads the production file with the browser offline, sends keyboard events and advances the animation clock by up to 12 fixed ticks per render. The long checks run at 800 × 450. The short 1280 × 720 check reaches the Trading Post after 6,633 ticks, with shields and 3,000 points. The browser checks verify the displayed modes, final screen and network isolation. The [simulation tests](../tests/replay.test.ts) and [shortcut test](../tests/shortcut.test.ts) use the same inputs to check individual deliveries, equipment, lives, points and 50 boss hits. These times include skipping scenes and measure simulated time only.

The updated button sequences for planets 9 and 11 avoid relying on ramming closed Limpets. [Combat tests](../tests/combat.test.ts) cover all 16 mounts, ricochets, bombs, and contact. [Feedback tests](../tests/feedback.test.ts) check the blink cadence, shield response and independent shutter animations. The browser checks also measure the upper corners and test notices with bonus and finale displays.

## Six milestones

1. **Flight and towing.** All 78 short Preludon launch comparisons and 54 short tow comparisons met the one-pixel target per axis. With no input the pod docked at physics update 323. Coasting matched for one second on all 13 planets. A 60 and 120 Hz fixed-clock comparison produced identical Preludon end states. See the [measurements and recording comparisons](measurements.md).
2. **Preludon.** The replay delivers the shield, cell and part, collects ten gems and departs. Separate tests cover Explore, relaunch, ejection, suit shooting, rescue and pilot loss. The pilot takes control after 22 ticks. On death the life count falls at 192 ticks and a surviving pilot receives a replacement at 344.
3. **Mexomorf and progression.** Button inputs recover boosters, all three cells, the map and the second part. Other checks cover both maps, shopping, special weapons, inventory loss, checkpoints and passwords. The [equipment report](equipment.md) details comparisons with 72 store configurations, 16 prices and 624 password examples.
4. **Worlds and routes.** The [42 room definitions](levels.md) contain 403 rock polygons, 12 water regions, 348 cargo records, 950 enemy records and 88 warp records. The three hidden gem runs are generated separately. Every planet has a tested path to its objectives. Independent tests cover underwater towing, inverted fields, all nine [hidden entrances](warps.md), both junctions, exits, receiver circuits, pod variants, weapons and recovery. The [campaign tests](../tests/campaign.test.ts) use controlled placements to isolate many of these cases.
5. **Bonus and finale.** Separate button sequences after room entry collect all ten gems in every Cyberzone and each of the three gem runs. The Warpship clears the 25 scrolling legs and all five eyes with four hull units remaining. Failure checks cover wall impact, the fourth damaging hit and retry from planet 12. See [bonus and finale measurements](finale.md).
6. **Clean release.** The [release script](../tools/release.mjs) stages an explicit source list in a new temporary directory, installs the pinned packages, checks types, runs tests and rebuilds the standalone file. The clean build matched byte for byte. Both ZIPs passed integrity checks. No original recordings, cartridge image, private capture tools, runtime emulator, debug interface or source map are included.

## Browser checks

- Chromium on an Apple M3 Max with ANGLE Metal averaged **60.0 fps** at 1920 × 1080 both before and after the motion update. During 197 animation intervals of the first Preludon vault tow, the ship's position changed 29.8 times per second before and 60 afterward. The cargo offset changed 16.4 times per second before and 60 afterward. Its largest single-frame change fell from 2.83 to 0.68 world units. The updated build had a 16.7 ms median frame interval and a 16.8 ms 95th percentile. These short measurements cover the local Chromium run only.
- An isolated CPU benchmark replayed the regular route through planet 12. On scrolling frames that built terrain, the 95th percentile for terrain updates dropped from 2.77 to 0.94 ms. Preparing tiles ahead of the camera generated about 3% more tiles overall. The cache stayed within 46 tiles. A separate comparison matched visible tiles across 173,100 samples and vertex data on 6,214 tiles as they came into view. These timings exclude GPU rendering.
- The [integration run](../tools/browser.mjs) checked an actual keyboard chord, loss of focus, simulated gamepad input, disconnect, reconnection on a different index, resizing to 1120 × 840 with 16:9 letterboxing, 13 planet views and representative bonus, vault, junction and finale scenes. The local test server enables inspection and placement for these checks. The production HTML has no test hooks. On the offline file, password entry reached Chorlton and Continue restored it after reloading.
- The [offline smoke tests](../tools/compatibility.mjs) in Playwright WebKit 27.2 and Firefox 159 reached flight, thrust and firing, pause and resume. Both reported WebGL error zero and audio buffer starts. Firefox required a temporary macOS home and profile, which the test creates automatically. The complete browser replays ran in Chromium only.
- All 53 audio files decoded with a nonzero signal in Chromium. The 32 loop boundaries were inside their buffers. Simultaneous effects, transitions, pause and mute were checked in the audio graph. See [audio preparation and limits](audio.md).
- The loopback server accepts exact paths in its compiled asset table. Browser requests stayed within the page and prepared audio. Probes for source files, planning materials, original inputs, private tools, filesystem paths and encoded traversal returned 404. Standalone runs made no network requests. The release check compared every embedded audio file to its converted asset. An additional private scan found no matches for 7,537 distinctive 96-byte windows of the original cartridge in either unpacked archive.

## Remaining differences and unverified behavior

- One longer cliff impact used about 37 of 224 fuel divisions against 24 in the supplied game. A different slope hit differed by two physics updates. Collision normals, long tows and the correction for a released object stuck inside rock can change later motion. Local terrain joints and water extents are approximate.
- Enemy movement, activation order, shot timing, some warp interactions, asteroid splitting and the boss attack pattern can diverge. One of eight additional one-second Warpship tests ended three pixels low. A diagonal wall impact differed by four pixels vertically.
- The redesigned menus add local Continue and Retry. Shopping and bonus scores update immediately. Animations, notification duration, the closing sequence and sound mixing differ from the original. Simultaneous voices can overlap where the hardware would interrupt a channel. Some actions share sounds.
- A human campaign clear, physical gamepad, speaker output, long listening sessions, the installed Safari app and sustained testing on other computers remain unverified. The two supplied videos show the original events and motion without button traces.

For local commands, see the [build and replay instructions](../README.md#development).
