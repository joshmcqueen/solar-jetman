# Audio

The game uses 35 MP3 files for 32 music cues and 18 PCM WAV effects. All 53 files come from isolated playback of the supplied US cartridge during development. They total 36,641,032 bytes. The game needs only the converted audio in `app/public/audio`. The standalone build embeds those files, while the development server serves them from its asset table.

The loading screen measures bytes as the game reads all 53 files into memory. The game decodes effects and short music cues before showing the menu on browsers with offline audio decoding. Longer tracks stay compressed until needed. For instance, landing starts decoding the planet music from memory. **Retry** reloads only missing files. **Play anyway** uses the available sounds.

Playback begins on keyboard or pointer input. A gamepad also requests playback, though a browser may require an initial key press or click. Use **Sound** on the title or pause menu to toggle all audio. Pausing freezes the music and clears active effects. Skipping a scene prevents its pending music from playing over the next one.

## Music

The cue table in `app/src/audio.ts` contains loop points in seconds. The conversion used the original playback timing and tracked repeated channel positions and counters. Joins were adjusted by less than 8 ms to reduce sudden changes in amplitude while keeping the loop length. Omebru and Bokky use synchronized recordings of separate channel groups because their periods differ.

| Scene | Playback |
| --- | --- |
| Title, intro, password | Title cue, once |
| Planet briefing | Individual approach loop |
| Landing | Landing cue, once, about 18 seconds |
| Flight, ship part vault, docking and equipment | Current planet loop. Urownd shares Zlaz Tordus music. |
| Departure and Trading Post | Star tunnel and shop loop |
| Warp junction | Star ring cue, followed by Mexomorf flight music |
| Timed Cyberzone and hidden gem run | Separate loops |
| Assembly and game over | Assembly or death effect |
| Golden Warpship and ending | Separate stage and ending loops |

## Effects

| Game input or event | Playback |
| --- | --- |
| Thrust or boost | Continuous engine noise while thrusting |
| Hook, tow, release | Attachment sound, then a loop whose pitch follows cable angle. Release stops the loop. |
| Shot, special, enemy shot | Player or enemy firing sound. The tested special weapons used the player firing cue. |
| Hit, impact, damage | Burst, deflection, wall contact or damage sound according to event and target |
| Explosion, boss hit | Explosion or burst |
| Pickup, delivery, upgrade | Fuel or gem pickup, delivery or equipment sound. A single delivery also granting an upgrade plays once. |
| Ejection, pilot recovery, death | Pod loss or replacement, then a separate death cue if a life is lost |
| Dock, warp, assembly | Delivery or replacement pod, warp noise, assembly effect |
| Move, confirm, deny | Short message or deflection cue reused in the redesigned menus |

The shield toggle was silent in the reference checks. In 100 frames of Preludon flight, ordinary thrust issued 25 sound requests and boost issued 50. The original sound driver ignored retriggers during an active burst, so each run started 25 bursts. Separate 120-frame captures at these request rates produced identical waveforms. Both actions use the same recording.

## Verification and limits

- A headless Chromium check decoded all 53 embedded files and measured nonzero audio in every buffer. The 32 programmed music loop ends fell inside their decoded buffers. The largest absolute sample step across these joins was 0.0099 on a full-scale range of −1 to +1.
- The Web Audio output test combined thrust, tow, attachment, player shots and enemy shots. Mute and pause both reached zero. Resume restored output. Separate checks covered rapid scene skips, warp transition, collision, fuel pickup, delivery, ejection, pilot docking and death dispatch.
- The integrated Three.js build ran from the title through the intro, briefing, landing and Preludon in Chromium. Keyboard thrust and shots played together. Holding Enter for 100 ms paused the game and a second press resumed it.
- These checks measured browser buffers, event dispatch and the audio graph. The offline WebKit and Firefox smoke tests detected decoded audio starting during launch and flight. Speaker output, physical gamepad unlock, long listening sessions and the installed Safari application remain unverified.
- The mix uses independent Web Audio voices. Simultaneous effects do not displace particular music channels as they can on the original hardware. Some enemy variants, menu actions, water transitions and docking share cues. Exact interruption priorities, all rare effects and long-term synchronization of the separate channel groups remain unverified.
