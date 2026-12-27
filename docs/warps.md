# Wormholes and secret exits

Large portals open once the mothership has all its fuel cells. Lower the shields and release any tow to pass through. Each part chamber has a smaller receiver. Swing the ship part into it, then fly back through the large portal for the Cyberzone. Returning without the part sends you back to the planet. Recovering the last part on Miplezur starts assembly instead.

Small receivers accept cargo still attached to the tow line. A suited pilot can enter one on a planet to get back to the mothership. The Nippon Sports pod can move the receiver itself. The Italian Racing pod can travel between receivers in the order defined for the planet, wrapping back to the first. Move clear of the destination before attempting another hop.

## Secret routes

The table gives world coordinates in original game pixels, measured to the right and down from the top left. Coordinates for drifting gates mark their starting positions. The [route guide](https://github.com/RetroAchievements/guides/wiki/Solar-Jetman#warps-and-bonus-stages) helped identify the encounters. The supplied US game provided the coordinates, state checks, destination mapping and timers.

| Planet | Position | Trigger | Destination |
| --- | --- | --- | --- |
| 1 · Preludon | 882, 431 | Head left, descend and fire up the far tunnel to hit the green orb | 7 · Chorlton |
| 1 · Preludon | 59, 59 | Approach the drifting gate from below | Gem run |
| 2 · Mexomorf | 2284, 113 | Reach the plateau on the right within 512 ticks | Enclosed chamber at 1058, 1404 |
| 3 · Omebru | 1540, 868 | Fly through the center of the ring with at least four orbiting guards alive | Junction with exits to 5, 6 and 7 |
| 4 · Corso Qwero | 1196, 931 | Shoot the green orb beneath the long passage | 11 · Shankoo |
| 5 · Bokky | 3612, 1505 | Catch the gate in the right cave | Gem run |
| 6 · Lemonte | 2880, 3444 | Cross the hidden zone at the lake surface | Junction with exits to 9 and 10 |
| 8 · Shishkebab | 3701, 24 | Approach at speed across the upper edge | 13 · Urownd |
| 9 · Zlaz Tordus | 1886, 48 | Catch the upper gate to the right | Gem run |

The green orb disappears after 128 active display ticks, or when the room clock reaches 1,280 ticks. A successful shot leaves the exit open. Drifting gates move upward for 55 physics updates and expire on the 56th. At 60 display ticks per second that gives just under two seconds after activation. The hidden gate on Omebru spans 8 × 8 pixels, and the one on Lemonte spans 8 × 16. The [Mexomorf collection notes](https://github.com/RetroAchievements/guides/wiki/Solar-Jetman#plunder-the-planet) describe the one-way chamber. In a standard pod, finish the deliveries before losing the pod, then enter the receiver as a pilot to return.

## Playing both shortcuts in one run

Shoot the green orb first. Leave the new exit open while you recover Preludon's shields and deliver them to the mothership. Relaunch, fly back to the exit and lower the shields. Chorlton has enough fuel cells to complete the planet without boosters.

* Carry the surface cell left to the mothership. Dock for a fresh tank.
* In the right cave, lift the cell out of its pocket and release it near the ceiling. Back up, then pick it up again while moving right. The extra speed helps clear the ridge before gravity pulls the pod down. Aim for the receiver in the next pocket.
* Collect the bottom cell and bring it up to the receiver in the lower caves. Fly left through the guarded passages to the part chamber.

Buy Double Strength Thrusters at the Trading Post before Shishkebab. Leave them in storage for the run across the top of that planet, then equip them on Urownd and again on Miplezur.

## Verification

Run `node --import tsx --test tests/warps.test.ts tests/shortcut.test.ts`. The flight tests use the normal launch, collision and combat code. The test controller steers by waypoints or sends timed inputs. It reaches all nine special entrances above without editing the craft position, velocity, health or clock. Bokky and Lemonte use a shield in the starting loadout. The other entrance tests use the standard pod and no equipment. Additional checks place the pod at known positions to isolate gate boundaries, cargo rules, the receiver circuits, junction exits and every vault's return behavior.

The [shortcut replay](../tests/replays/shortcut.json) starts on the title screen and uses only button inputs to play planets 1, 7, 8, 13 and 12. It collects all 20 Cyberzone gems, keeps all four lives through assembly and hands off to the [finale replay](../tests/replays/victory.json). The complete sequence takes 81,030 ticks at 60 Hz. The test checks both skips, every required fuel cell and part, the 50 boss hits, the ending and the final 4,940 points.

A private playback check with the supplied cartridge measured the green orb's 128-tick lifespan and the drifting gate's 112-tick lifespan after activation. The implementation maintains a separate 256-pixel-wide simulation window with horizontal and vertical tracking limits. It omits the cartridge's rotating object-slot scan, so the first activation tick can differ. Gate and teleport animations, velocity through a local jump, shield interactions on hidden gates and arrival cooldowns still need frame-by-frame comparison. The automated routes demonstrate reachability. Human completion time remains unmeasured.
