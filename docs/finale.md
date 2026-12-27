# Bonus stages and Golden Warpship

## Flying the stages

In a Cyberzone, fly the pod or suited pilot directly through the gems. Towing, firing and fuel use are disabled. The timer counts from 10 through 0, with 128 ticks per number. The full 1,408 ticks last about 23.5 seconds. The clock continues after the tenth gem. The first nine pay 100 each and the tenth pays 1,100. This tally is separate from the regular towable crystal count.

The hidden gem runs on Preludon, Bokky and Zlaz Tordus use Left and Right only. The course accelerates, reaches peak speed midway through the run and then slows to a stop. Small rocks knock the craft sideways. A mine ends collection for that run. The game credits what you collected and returns you to the original craft and position. All three courses contain ten gems. The far-right gem on Bokky is centered at x = 250 and can be picked up with the craft at its right limit of x = 240.

The Golden Warpship uses the directional pad or arrow keys to steer and fires to the right. Hold Fire for repeated shots. Watch the direction of the moving tunnel, especially when the camera reverses. The fourth damaging hit destroys the ship. Hitting a wall is fatal even during temporary protection. At the final asteroid, dodge the blue projectiles and hit each of the five eyes ten times while fully open. Closed eyes stop bullets. Blue projectiles survive them.

## Evidence and checks

Run `node --import tsx --test tests/bonus.test.ts tests/finale.test.ts` in the source folder. These tests work without the private development files. They start the requested room directly. The successful replays then use only button inputs through the normal simulation.

| Check | Result |
| --- | --- |
| [Bonus replays](../tests/fixtures/bonus.ts) | A suited pilot collected ten gems in each of the thirteen Cyberzones. Left and Right alone collected ten gems in each hidden course. Each sweep earned 2,000 points. |
| Hidden course timing | 1,024 ticks of acceleration, 1,024 of deceleration and one handoff tick. A separate Bokky run hit a mine and returned with 100 points. |
| Warpship camera | The measured path contains 25 legs over 8,064 ticks. Its center moves from (128, 1024) to (6784, 672) in 134.4 seconds. |
| Warpship handling | Fourteen one-second steering checks ended within one NES pixel per axis of the supplied game's coordinates. With no input, the first wall destroyed the ship at (250, 1019.5) on tick 227 in both games. |
| [Finale replay](../tests/fixtures/finale.ts) | Held fire and steering inputs cleared the tunnel and boss in 9,504 ticks, or 158.4 seconds. The ship fired 792 shots, scored 50 eye hits and finished with all four health units. |

The development comparisons used the supplied US cartridge image with controlled starting states. To trace the camera all the way through the tunnel, the measurement run kept the ship alive artificially. The browser game's successful replay has no such assistance. The [campaign checks](progression.md) cover the original game's assembly and ending transitions. The [level guide](levels.md) identifies the editable rooms.

## Remaining differences

Seven of eight additional one-second direction changes met the one-pixel target. Holding Right for 30 ticks and then Down for 30 ended three pixels too low. Holding Down and Right together hit the tunnel wall in both versions, with a four-pixel vertical difference in the recorded crash positions.

[Finale steering and combat](../app/src/finale.ts) use a circular wall check, approximated drift and splitting behavior for asteroids, and deterministic boss movement and firing cycles. The attack pattern and collision response can diverge over a long run. [Hidden course simulation](../app/src/bonus.ts) uses measured lane positions with approximate target approach timing and rebound. The browser credits the total at the end of a run in a single update. The cartridge counts out the gems on a result screen. Automated clears establish that the stages are finishable. Human difficulty and an exact match for every attack remain unverified.
