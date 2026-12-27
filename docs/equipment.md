# Trading, equipment and checkpoints

Start with four lives and 1,000 points. The points in the HUD are the balance you spend at the Trading Post. Shops appear on the approach to even-numbered planets. Each number below names the destination. A jump from Preludon to Chorlton, for example, skips the first three shops.

## What to buy

Choose a pack in **Equip pod** to mount it. A pod has room for one special weapon, one ammunition upgrade and one module. Choosing another item in the same slot puts the old one back in storage. If you have another pack of the same type in storage, selecting a mounted item again puts it away. You can keep up to nine of each pack. Opening the Trading Post or returning to Equip pod puts mounted packs back in storage so you can choose a new loadout.

| Item | Points | Slot | Sold before planets |
| --- | ---: | --- | --- |
| Homing Missiles | 400 | Special | 2, 4, 6, 8, 10, 12 |
| Anti-Gravity | 1,000 | Special | 4, 6, 8, 10, 12 |
| Smart Bombs | 2,500 | Special | 10, 12 |
| Time Bombs | 150 | Special | 2, 4, 6, 8, 10, 12 |
| Star Bullets | 400 | Special | 8, 10, 12 |
| Multi-Warhead Missiles | 400 | Special | 4, 6, 8, 10, 12 |
| Titanium Bullet Pack | 800 | Ammunition | 2, 4, 6, 8, 10, 12 |
| Military Bullet System | 1,600 | Ammunition | 10, 12 |
| Super Shields | 500 | Module | 4, 6, 8, 10, 12 |
| Momentum Killer | 800 | Module | 8, 10, 12 |
| Efficient Engines | 500 | Module | 2, 4, 6, 8, 10, 12 |
| Double Strength Thrusters | 1,000 | Module | 8, 10, 12 |
| Mapping Device | 1,500 | Permanent | 2, 6, 10 |
| Super Mapping Device | 5,000 | Permanent | 6, 10 |
| Nippon Sports Jetpod | 10,000 | Permanent | 4, 8, 12 |
| Italian Racing Jetpod | 25,000 | Permanent | 4, 8, 12 |

The store hides permanent items already acquired and superseded models. The Italian pod replaces the Nippon pod. Nippon can move small wormholes. Italian can fly through them and tow spare pods. Permanent upgrades install immediately and take up no equipment slots.

## First flights

- Tow the shield home on Preludon. Press Down to raise it and release a tow, then Up to lower it.
- Recover boosters on Mexomorf. Hold Shift and Z for extra lift. The heavy navigator on that planet gives you the same basic map sold in stores. Pause with Enter and press Shift to view it. The super map adds cargo and warp markers.
- Use Shift and X for the mounted special weapon. Anti-Gravity toggles on and off. Dock to refill the weapon gauge. Titanium and Military rounds upgrade the regular cannon and use no special ammunition.
- If the pod breaks, fly the suited pilot to the mothership or a spare pod. Ejection costs the mounted special and module. The ammunition upgrade survives a successful rescue and is lost if the pilot dies. Spare packs and permanent upgrades survive both.
- Blue and orange crystals each earn 500 points. Every seventh delivery instead awards 2,000 points and a life. Gems collected during a timed bonus use a separate tally.
- For a second way to earn a life, tow an orange gem. Swing it from just below the pod on the left to just above it on the left. Repeat without releasing it. The first eight swings earn 25, 50, 100, 200, 400, 1,000, 2,000 and 5,000 points. The ninth grants a life and turns the gem blue.

## Resuming a campaign

**Continue** restores the browser’s local planet checkpoint, including packs and the running crystal count. Retry returns to that checkpoint. Closing the page during a sortie discards progress made since the checkpoint.

**Password** accepts the US game's twelve-letter planet codes. These hold the destination, six-digit points balance, up to 15 lives, shield, booster, map upgrades and pod model. Stored and equipped packs and the crystal tally do not fit in the cartridge format. Password entry for an even-numbered planet brings you to its shop again. The approach password keeps the balance after your last purchases, so any points spent on packs remain spent. The campaign infers all prior Warpship components from the destination, including skipped ones. Urownd begins with ten components, supplies the eleventh and leads to Miplezur.

## Verification and limits

The supplied US cartridge was checked privately. No cartridge data, emulator or source recordings are needed to run the TypeScript implementation or its tests. The equipment catalog and checkpoint code live in [economy.ts](../app/src/economy.ts). The [economy tests](../tests/economy.test.ts) exercise purchases, inventory, ejection, both routes through the campaign, level codes and local saves.

| Check | Result |
| --- | --- |
| Menus | All 72 inventories matched the cartridge's order and contents for six destinations, three pod models and four combinations of the map flags. |
| Prices | The 16 displayed prices matched the original shop formatter. |
| Passwords | For 624 sampled states, both the generated codes and the restored checkpoint fields matched. Samples covered every planet, pod, map and shield/booster combination with varying score and life counts. Eight examples remain in automated tests. |
| Shop timing | A separate cartridge run confirmed the same 600-point code on approach to Mexomorf and at Game Over after purchasing one 400-point missile pack with a starting balance of 1,000. |
| Inventory | Four controlled 600-frame runs of the supplied game used a prepared Preludon approach with a depleted tank. Both gun upgrades survived ejection, rescue and relaunch. Both were lost on pilot death. Mounted special weapons and modules cleared on ejection. Spare counts stayed unchanged. |
| Interface | Purchases debit immediately. The cartridge counts the balance down over time. |

The [original manual](https://www.gamingalexandria.com/highquality/NES/Solar%20Jetman/Solar%20Jetman%20-%20Manual%20%28Searchable%29.pdf#page=7) gives the general pod-loss rule. The [item guide](https://strategywiki.org/wiki/Solar_Jetman%3A_Hunt_for_the_Golden_Warpship/Items_%26_Equipment) and [route guide](https://github.com/RetroAchievements/guides/wiki/Solar-Jetman#item-procurement) helped identify pickups and possible shop visits. The table above follows the cartridge where the guides omit later opportunities to buy permanent upgrades.
