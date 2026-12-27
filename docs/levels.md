# Planet and room guide

[The level index](../app/src/levels.ts) contains 42 editable rooms. Level IDs start at one. Look up a room with `levels[id - 1]`. Coordinates use NES pixels, increase to the right and down, and refer to object centers.

## Planet directory

The fuel column gives required cells followed by available cells. The portal coordinates lead to the corresponding vault once the mothership has enough fuel. Each vault has one Warpship part, a small wormhole for delivery, and a return portal.

| ID | Planet | Width × height | Fuel | Dock x, y | Portal x, y | Vault | Cyberzone |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | [Preludon](../app/src/levels/01-preludon.ts) | 1024 × 1024 | 1 / 1 | 635, 192 | 932, 723 | 14 | 30 |
| 2 | [Mexomorf](../app/src/levels/02-mexomorf.ts) | 4096 × 3328 | 3 / 4 | 1659, 192 | 2589, 2175 | 15 | 31 |
| 3 | [Omebru](../app/src/levels/03-omebru.ts) | 3072 × 2560 | 4 / 4 | 379, 192 | 90, 1809 | 16 | 32 |
| 4 | [Corso Qwero](../app/src/levels/04-corso-qwero.ts) | 5120 × 1920 | 3 / 3 | 507, 192 | 309, 1101 | 17 | 33 |
| 5 | [Bokky](../app/src/levels/05-bokky.ts) | 3840 × 3328 | 4 / 4 | 1915, 192 | 1759, 2472 | 18 | 34 |
| 6 | [Lemonte](../app/src/levels/06-lemonte.ts) | 6144 × 3712 | 4 / 4 | 1659, 576 | 5411, 1145 | 19 | 35 |
| 7 | [Chorlton](../app/src/levels/07-chorlton.ts) | 4608 × 4096 | 3 / 4 | 1915, 192 | 1636, 3757 | 20 | 36 |
| 8 | [Shishkebab](../app/src/levels/08-shishkebab.ts) | 3840 × 3584 | 4 / 4 | 1531, 192 | 1643, 2173 | 21 | 37 |
| 9 | [Zlaz Tordus](../app/src/levels/09-zlaz-tordus.ts) | 4864 × 3328 | 4 / 5 | 1019, 576 | 4579, 1654 | 22 | 38 |
| 10 | [Shammy Gen](../app/src/levels/10-shammy-gen.ts) | 4352 × 2816 | 4 / 5 | 1275, 64 | 3576, 2168 | 23 | 39 |
| 11 | [Shankoo](../app/src/levels/11-shankoo.ts) | 5120 × 2816 | 4 / 4 | 2299, 192 | 4720, 1064 | 24 | 40 |
| 12 | [Miplezur](../app/src/levels/12-miplezur.ts) | 5888 × 6272 | 4 / 4 | 635, 1216 | 2888, 4608 | 25 | 41 |
| 13 | [Urownd](../app/src/levels/13-urownd.ts) | 4096 × 2560 | 4 / 4 | 2939, 192 | 680, 1600 | 26 | 42 |

## Other rooms and hidden routes

- [Room 27](../app/src/levels/27-golden-warpship.ts) is the scrolling Golden Warpship stage. Its route includes 42 asteroid spawns and five boss targets.
- [Room 28](../app/src/levels/28-warp-junction.ts) branches from Omebru to planets 5, 6 and 7. [Room 29](../app/src/levels/29-warp-junction.ts) branches from Lemonte to planets 9 and 10.
- Preludon and Corso Qwero have timed green orbs that open shortcuts to Chorlton and Shankoo. Shishkebab has a drifting gate to Urownd. Urownd leads to Miplezur.
- Mexomorf has a timed gate near the surface. It leads to four pickups and a wormhole in an enclosed cavern. You can leave through the wormhole in an Italian Racing pod or as a suited pilot. Urownd also has a closed gem chamber on the wormhole network.
- All thirteen Cyberzones use the same wall layout and ten gem positions. The three hidden gem runs on Preludon, Bokky and Zlaz Tordus use separate scrolling courses in [bonus.ts](../app/src/bonus.ts). Their temporary room IDs are 43–45.

## Editing

For a new object, add a spawn record to the appropriate numbered file. The game copies these records into room state. `variant` distinguishes different behaviors within a model family. `activation` is the original enemy activation margin in pixels. Gravity is acceleration per 60 Hz tick squared. [Flight](../app/src/flight.ts) applies local field changes at depth.

[Preludon's outlines](../app/src/levels/rock01.ts) show the geometry format. Each array alternates x and y, with an implicit final edge back to the first point. Keep rings simple and non-overlapping. To enclose a chamber, let adjacent polygons share boundary segments. [defineLevel](../app/src/levels/define.ts) builds the point arrays used by rendering, collision and the map. The thirteen Cyberzones share [rock30](../app/src/levels/rock30.ts).

A planet's dock marks the center of the mothership deck. In other rooms it marks the arrival point. The mothership is separate from the rock polygons. Water rectangles describe the visible regions. Corso Qwero, Chorlton and Miplezur have submerged passages. On Mexomorf, Lemonte, Zlaz Tordus and Shankoo, the reservoir surfaces block downward movement in the supplied game. The rock outlines retain those surfaces.

## Verification and limits

During development, the supplied cartridge's level records were converted to world coordinates. The 128-pixel regions and 16-pixel collision shapes were traced into polygons. Collinear edges were merged and rings with interior chambers were split for the renderer. The browser loads ordinary source data. No development capture or cartridge is needed.

- Staged planet loads matched all 13 sets of dimensions and base gravity values, 274 object records including motherships, and 788 enemy IDs. A separate comparison found each in-bounds item position and each active enemy variant and position in the editable definitions. It checked placement data, leaving behavior to the simulation tests.
- Three unused out-of-bounds object records were omitted. Mexomorf has two at (5005, 655) and (5230, 1607). Shammy Gen has one at (2770, 3540). The Cyberzones' off-map dummy actors and the unrelated cargo list attached to the finale were omitted too.
- A geometry check on all 42 rooms found valid polygons with no area overlap. With seven pixels of clearance, each planet's launch area connects to all fuel cells and its large portal. Each vault entrance connects to its part and delivery wormhole. The [campaign tests](../tests/campaign.test.ts) also check these paths on a raster grid.
- The [level tests](../tests/levels.test.ts) check arrival and pickup positions, wormhole exits, rock vertices, winding, and the difference between submerged caves and solid reservoir surfaces. Run them with `node --import tsx --test tests/levels.test.ts`.
- These checks establish free space for a pod. They leave steering under fire, swinging a full cable through bends and exact frame-by-frame impact response unverified. Decorative tile boundaries, reservoir extents and the precise points where neighboring slopes meet remain approximations.
