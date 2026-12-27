# Campaign reference checks

These observations concern the supplied US cartridge. They describe the target behavior for testing the browser game. For the checks below I ran a private development copy, positioned actors near triggers or set up specific inventory and progression states, then observed the game's own updates, menus and counters. This shortens the route to each interaction. It does not establish a continuous human playthrough. No cartridge, images, videos, save states or measurement tools are needed by the browser game.

## First departure

1. Deliver one fuel cell to open the large wormhole. Shield recovery is optional. The first recording shows a shield delivery followed by an upgrade message, then active shields.
2. Enter the large opening. The Preludon chamber has a large return portal near the top, a smaller receiver on the right, and the ship part below. Deliver the part into the smaller receiver. The message displays the partial ship. The score stayed at 1,000 in this isolated test.
3. Travel back through the large opening. Leaving without the part returns the pod above the mothership. Leaving with the part sends the player to the Cyberzone. The remaining fuel carries through either route.
4. On a normal Cyberzone exit, the pod appeared at (635, 63), drifted upward slightly, then fell into the mothership without input. The dock offered Explore by default and Blast Off as the second choice. Explore returned to the same planet with its fuel and part progress intact.
5. Blast Off led through interstellar travel, then the Trading Post, then the next planet's approach screen. Buying one homing missile pack changed the balance from 1,000 to 600. With four pilots and no permanent upgrades, the approach screen and subsequent Game Over screen both showed `KBBGMBBBKKBB`, encoding the 600-point balance. After landing with a pack in inventory, the dock offered Explore and Equip Pod with the latter selected.

## Flight, survival and rewards

- New game starts with four pods, four pilots and 1,000 points. Pilot and pod counts are separate on the original status bar.
- At zero fuel, a destroyed pod removed one pod and left its pilot alive. The pilot became controllable after 22 display frames with a full suit energy meter. Returning in the suit restored a pod. The second supplied recording shows the suited return and Explore option.
- In the isolated pilot-death test, the pilot count fell at frame 192. The replacement pod became active at the death location at frame 344 with full energy. Losing the last pilot led to Game Over, the last approach password, then the title screen.
- The Cyberzone clock shows 10 down through 0. Each number lasts 128 display frames, giving about 23.5 seconds total. Gem points accrue on the result screen. A test with nine gems credited and the tenth collected by normal contact took the score from 1,000 to 3,000. Both pilot and pod counts stayed at four. The first nine gems award 100 points each, the tenth awards 1,100.
- Ordinary towable crystals use a separate counter. The seventh delivery grants an extra pilot and pod and awards 2,000 points in place of 500.
- Swinging an orange gem repeatedly from the lower-left to the upper-left arc of the cable awards 25, 50, 100, 200, 400, 1,000, 2,000 and 5,000 points. The ninth pass adds a pilot and pod and changes the gem to blue. I verified each transition by setting the cable angle in the private simulation. The counters rose from nine to ten. Releasing the cable clears the swing count.

## World progression

The following are the **display values** on the approach screens. The signed gravity field used in motion varies further with depth on some planets. The cells column is the minimum to unlock the part chamber.

| Planet | System | Gravity | Diameter | Cells |
| --- | --- | ---: | ---: | ---: |
| 1 Preludon | Zandor | 8 | 7 | 1 |
| 2 Mexomorf | Zandor | 24 | 31 | 3 |
| 3 Omebru | Zandor | 16 | 23 | 4 |
| 4 Corso Qwero | Frobof | 8 | 39 | 3 |
| 5 Bokky | Frobof | 32 | 29 | 4 |
| 6 Lemonte | Frobof | 40 | 47 | 4 |
| 7 Chorlton | Mugrim | 32 | 35 | 3 |
| 8 Shishkebab | Mugrim | −24 | 29 | 4 |
| 9 Zlaz Tordus | Mugrim | 24 | 37 | 4 |
| 10 Shammy Gen | Shobas | 24 | 33 | 4 |
| 11 Shankoo | Shobas | 56 | 39 | 4 |
| 12 Miplezur | Shobas | 72 | 45 | 4 |
| 13 Urownd | Xexorm | 32 | 31 | 4 |

Even-numbered destinations have a Trading Post before approach. Planet 13 leads to planet 12. Arrival fills the earlier ship components, including skipped components. Entering planet 13 from planet 8 showed ten filled components. Urownd supplies component 11. The normal route and the 1 → 7 → 8 → 13 → 12 shortcut therefore converge at the last component.

Warps grant no missing shields, boosters or faster pods. In a 1 → 7 test with neither upgrade, six components appeared and the pod and both upgrade flags stayed at zero. To lift a cell on Chorlton without boosters, point one step left of vertical and thrust. A thirty-update test with a cell moved down one pixel pointing straight up and up roughly five pixels with that slight left tilt. All three pod variants produced the same lift. The [speedrun notes](https://speeddemosarchive.com/SolarJetman.html) describe this maneuver in the alternate route. Buy Double Strength Thrusters before planet 8 and equip them as needed. Check equipment again before planet 12, where the surface gravity exceeds unassisted standard thrust. In a private cell test with the surface gravity set to Miplezur's value, the double thrusters provided lift at both angles.

## Finale

Delivering the last part with eleven pieces already installed gave the assembly screen, then the scrolling Golden Warpship stage with no remaining pilots or pods. A wall impact destroyed the ship in the private test. The [route guide](https://github.com/RetroAchievements/guides/wiki/Solar-Jetman#game-finishers) describes the four-hit limit and the boss targets. Retry from planet 12.

I invoked the victory sequence directly to check the ending. A mission-complete message preceded a cockpit scene with Jetman's feet up on the controls. A Federation of Space Loonies emblem appeared with scrolling credits before the title returned. The [browser replays](verification.md) separately confirm the boss kill and ending in the adaptation.
