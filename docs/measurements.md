# Flight measurements

The one-second launch and towing checks met the one-pixel target on both axes. Longer flights can diverge after a terrain collision. The measurements below use the supplied US game as the reference.

## How to repeat the checks

From the source folder, run `node --import tsx --test tests/reference.test.ts tests/flight.test.ts` after installing dependencies. The tests contain controller actions and measured coordinates. They run without the development files.

- [Launch tests](../tests/reference.test.ts) start a new game and use the same simulation, input structure and fixed clock as the browser. The test advances the clock at simulated 60 and 120 Hz. This checks timing independence without measuring the graphics frame rate.
- [Flight tests](../tests/flight.test.ts) exercise the physics directly. The towing fixtures put a resting pod at (472, 140) on Preludon and place one object in range. After one idle update to acquire it, the tests hold a specified input for 30 physics updates.

For the original measurements, a private development tool ran identical input sequences on the supplied cartridge image and read the resulting motion. Controlled level selection, object placement and equipment setup made the individual tests repeatable. Both games were sampled after 60 display ticks, or 30 physics updates. The comparison uses world coordinates with positive y downward. It excludes title, transition and landing animations.

## Results

| Check | Samples | Observed difference |
| --- | ---: | --- |
| Preludon launch, turn, thrust, coast and left tower contact | 14 | Maximum horizontal error 0 px, vertical error 0.0665 px or less. Identical simulation state at 60 and 120 Hz. |
| Additional Preludon inputs withheld from calibration | 64 | Maximum horizontal error 0 px, vertical error 0.0743 px or less. Fuel matched to the nearest tank unit. |
| One second of coasting on each planet | 13 | All final positions matched, including inverted gravity on Shishkebab. |
| Preludon launch with no input until docking | 1 | Both docked on physics update 323, about 10.77 seconds. |
| Shield, cell and mapping device on the cable | 9 | Whole-pixel pod coordinates agreed to within one pixel on each axis. All cargo offsets matched. |
| Additional towing inputs withheld from calibration | 45 | Same position and cargo tolerances. The greatest cable angle difference was about 0.21°. |

The additional flight runs used a deterministic sequence of steer, thrust and coast segments. The extra tow runs crossed three cargo types with five starting headings and three combinations of pickup offset and input. These runs were separate development checks. The included test fixtures preserve the smaller set of explicit paths. Tow coordinates were compared after rounding down to the pixel and offsets were relative to the pod. Very small velocity differences can accumulate over longer runs.

## Display motion and towing

The tables above describe simulation coordinates. Steering and flight advance every second 60 Hz tick. The [display](../app/src/render/motion.ts) now fills in the midpoint of each two-tick move and uses the remaining fraction of a tick on faster displays. The camera and ship sample the same interval, including across map seams. This adds up to one flight update of visual delay at the start of a move. Controls still enter the simulation on the original tick.

The tow uses the full angle on a 32-unit arc. The visible load takes up slack from the point where it was picked up. A damped hinge lets crates and fuel cells lean under lateral pull. The cable tip moves with the eyelet. After release, the visible load coasts briefly to the drop point. The simulation keeps the original rounded coordinates for triggers, including the narrow deck opening. These positions can differ during pickup and release.

Run the [motion tests](../tests/motion.test.ts) with `node --import tsx --test tests/motion.test.ts`. The Preludon replay checks the first part through delivery at tick 4,713 with simulated 30, 60, 120 and 144 Hz displays. The [browser check](../tools/browser.mjs) samples the rendered Three.js models on a simulated 120 Hz clock.

## Reference behavior

- The pod launched vertically at 1.5 pixels per physics update on all planets. Its 32 headings advance by one step per update. Gravity affects the current movement. The engine impulse affects the next movement.
- Preludon gravity added 2/256 pixel per update squared. Above y = 64, a stronger downward field turned the pod back toward the surface. A free launch reached y = 53 before descending.
- A full fuel tank held 57,344 units. Normal thrust consumed 2 per update and a boost consumed 16. Efficient Engines halved both costs. Raised shields used one additional unit each update. The fuel gauge shows a proportion of this total.
- The shield on the cable followed a roughly 32-pixel radius. Pressing Down could release the object before the upgrade was recovered. Raised shields blocked another attachment.
- The suited pilot could accelerate horizontally, thrust upward independently of facing, descend with Down and shoot in the facing direction. Thrust did not consume the pilot's fuel.
- The original camera began at (480, 96) on Preludon. During flight it followed the pod beyond a horizontal range of 112–155 and a vertical range of 64–95 relative to its upper left corner. The modern view extends sideways.

## Checks against the recordings

In the first recording the pod was airborne by 0:45. The shield was close by at 1:07.3, beneath the pod at 1:15 and to its right at 1:29. The cable was still visible at 2:04 and had released by 2:05, with the shield descending between the towers. The equipment message appeared at 2:11 and shields were active at 2:15.

In the second recording a pod was visible at 0:03, the explosion at 0:03.5 and a suited pilot at 0:04. The pilot fired horizontally near the fuel cell at 0:10, approached the ship at 0:42 and reached the Explore menu by 0:44. The spare pod count dropped from four to three and the pilot count stayed at four. The videos supply event order and visual comparisons. They contain no controller traces that would allow a matched input replay.

### Wall hits, shields and Limpets

The first recording shows wall hits around 1:00.42, 1:04.86 and 1:40.10. At 1:04.86 the impact burst takes the place of the pod. Red paint appears at 1:04.99 and the usual paint returns around 1:05.42. The pod continues blinking until about 1:06.32. The browser uses the 60 Hz game clock for eight burst ticks, red paint through tick 33, and six visible ticks followed by two hidden ticks until tick 88. The tow and exhaust remain visible during the blink. The existing immunity timer is independent of the paint.

At 2:15 in the first recording and 0:00.90 in the second, four orange arcs travel clockwise. The browser interpolates the recorded two-frame steps at one step per tick for a quarter turn in eight ticks. The blue force field is an addition. It lights up for 22 ticks on a shielded wall, enemy or projectile impact, with a ripple starting at the contact side.

The blue wall mounts show their split shells particularly clearly at 1:16.92–1:17.86 in the first recording and 0:19.83–0:20.77 in the second. At about 1:18.37 the closed shell blocks a round and at 1:18.79 another round destroys the open mount. The browser [uses one clock](../app/src/limpet.ts) for the shutter position, muzzle light and armor. It takes eight ticks to open, stays exposed for the existing 38 ticks, then begins retracting on the shot and closes over 12 ticks. The recordings show some variation in the exposed and closing durations. The new rule protects the closed mount against bombs and ramming as well as direct fire. The supplied cartridge allowed smart bombs and contact damage through the shell.

## Limits

Two longer Preludon runs illustrate the remaining differences. Holding Left for eight physics updates, thrusting for 24 and coasting produced the first cliff impact on update 356 in both games. The polygon collision response sent the pod upward off the angled edge, while the original wall reversed its horizontal velocity. This spent about 37 of 224 fuel divisions in the browser versus 24 on the cartridge. Turning right for eight updates, thrusting for 25 and coasting produced a slope impact on update 235 in the browser and 233 on the cartridge.

The browser also corrects a released object's position if it would lodge inside solid terrain during release or ejection. This recovery behavior is an approximation. The one-second results cover these inputs and starting states. They do not establish exact behavior in every collision, long tow, current, enemy encounter or recovery sequence. The time comparisons count logical updates. Actual display latency and controller hardware can affect play.
