<!-- SPDX-License-Identifier: GPL-3.0-only -->

# Celeste Tech Checklist

Of the 112 entries below, 52 work in the prototype and 60 require missing systems. A setup can use any arrangement of supported tiles, hazards and rooms. The bundled level need not contain that setup.

- **WORKS** means the defining behavior is reproducible with normal controls. A variant can still depend on a missing entity. The notes call out those limits.
- **EXCLUDED** means the setup requires a specific missing capability. Having a timer or a helper for part of the move is insufficient.

The audit uses the [released Player.cs](../reference/celeste/Player.Celeste.reference.cs) and [official changelog](https://www.celestegame.com/changelog.html). The [Celeste Wiki moves guide](https://celestegame.fandom.com/wiki/Moves), [Celeste BWIKI](https://wiki.biligame.com/celeste/%E9%AB%98%E7%BA%A7%E6%8A%80%E5%B7%A7) and [CelesteTAS index](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Index) describe how players use these mechanics.

Evidence includes [checklist tests](../tests/checklist/), [gameplay tests](../tests/gameplay/), [scene input and room tests](../tests/model/game-scene-input-lifecycle.test.ts) and [additional input sequences](#reproducing-the-edge-cases).

Speeds are in pixels per second, with positive Y pointing down. Frame counts assume 60 Hz and the [XNA timestep](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Rounding-Errors#deltatime). Frame 0 is when the dash starts, which can be later than the press for a buffered dash. Frames 1–3 are frozen and frame 4 commits the direction.

## Mechanics

| Technique | Status | Notes |
| --- | --- | --- |
| Berry Mechanics | EXCLUDED | No strawberries, followers or collection rules. |
| Climbhop | WORKS | Climbing over a free lip launches upward and carries the player onto it. A low ceiling or spikes can block the hop. |
| Corner Correction | WORKS | Ordinary upward and horizontal dash corrections reach 4 px. A straight updash reaches 5 px. Horizontal dash corrections, jump-through nudges and floor snaps check for spikes. |
| Coyote Time / Coyote Jump | WORKS | A ground jump works for five ticks after walking off, then expires on the sixth. |
| Dash Attack | WORKS | The attack outlasts dash movement. A straight updash can still wallbounce through frame 20. |
| Directional Spikes | WORKS | Movement along the spike direction is safe. Side and ceiling spikes check the whole hurtbox. Up spikes also check its bottom edge. Body overlap separately blocks normal ground dash refills. |
| Fastbubbling | EXCLUDED | No booster bubbles or early exits. |
| Fastfalling | WORKS | Holding down at terminal speed raises the fall cap from 160 to 240. |
| Input Buffering | WORKS | A held jump or dash press can fire on its press tick or the next four ticks. Releasing early clears it. |
| Liftboost | EXCLUDED | The player can store and inherit supplied velocity. No moving platform supplies it in gameplay. |
| Screen Transition | WORKS | Crossing a shared edge restores dashes and stamina and selects the nearest spawn in the destination room. Sideways entry keeps a dash, upward entry launches at −105, and downward entry ends a dash while preserving horizontal speed. |

## Dash Tech

See [Player Moves](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Player-Moves), [Ultras](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Ultras) and [dash attack interactions](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Timer-Abuse#dash-attack-tech).

| Technique | Status | Notes |
| --- | --- | --- |
| Spring Cancel | EXCLUDED | No springs. |
| Superdash | WORKS | A standing horizontal dash jump launches at 260 horizontally and −105 vertically. |
| Hyperdash | WORKS | A crouched dash jump launches at 325 horizontally and −52.5 vertically. |
| Wavedash | WORKS | A down-diagonal dash into the floor converts to a slide. Jumping from it gives hyper speed and can keep the dash. |
| Extended Dashes | WORKS | With continuous ground contact, jumping on frames 10–14 gives a super or hyper with the dash restored. |
| Reverse Dashes | WORKS | Turn against the committed dash on the jump tick to reverse a super, hyper or wavedash. |
| Superwave | WORKS | An extended super followed by a backward down-diagonal dash and a forward jump on the same platform gave 325 and a full dash. |
| Ultradash | WORKS | A down-diagonal landing collision multiplies horizontal speed by 1.2. Merely reaching the surface can precede the collision by one tick. |
| Chained Ultras | WORKS | Carry speed off the first ledge and dash down-diagonally again. The example below gives 369.2 and 379.84 on successive landings. |
| Grounded Ultras | WORKS | A grounded down-diagonal dash at 325 carries about 390 until dash end or cancellation. Multiplying by `1.2f` gives `390.0000305175781`, the next float32 above 390. |
| Grounded Ultra Cancel | WORKS | A climb jump after leaving a short ledge can interrupt the dash and preserve boosted speed. Cancelling by picking up an object still requires holdables. |
| Delayed Ultra | WORKS | Landing can still multiply speed after dash movement ends or a climb jump cancels it, provided the stored direction remains down-diagonal. |
| Demodash | WORKS | The crouch-dash binding or down on frame 0 gives a 6 px body and 4 px hurtbox. Aim on frame 4. Starting [another dash while crouched in open air](https://www.reddit.com/r/celestegame/comments/1fkgxoh/) stands the player up. |
| Demohyper | WORKS | Jumping from a horizontal demo gives hyper speed with a 240 horizontal dash startup. |
| Up Diagonal Demo | WORKS | Redirect up-diagonally during startup. The small hurtbox persists through the rising part of the flight, even after dash movement ends. |
| Wallbounce | WORKS | An updash jump launches away at 170 and up at −160 from a gap of up to 4 px. [Grab can take priority](https://www.reddit.com/r/celestegame/comments/1cwsozh/) once dash movement ends. |
| Spiked Wallbounce | WORKS | The extra reach is blocked by spikes. Drift away from the wall on the first overlapping tick, then jump while in ordinary wall-jump range. |

## Dashless Tech

The [climb jump guide](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Climbjumps---Variations) explains the relationship between wallboosts, cornerboosts and stamina. Some variants below can also start with a dash.

| Technique | Status | Notes |
| --- | --- | --- |
| Bunnyhop | WORKS | Tap the first jump and jump again on landing. A short hyper into a full jump kept over 320 horizontal speed. The [CelesteTAS example](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Rounding-Errors#example) rises 8 px in four ticks thanks to the vertical subpixel left on landing. |
| Cornerkick | WORKS | A wallkick from the bottom corner of an overhang gives the ordinary 130 horizontal and −105 vertical launch. |
| Ceiling Pop | WORKS | Slide just below the bottom of a wall and climb jump on the last tick of the grab. The ceiling stops the rise while the +40 carries the player underneath. |
| Crouch Jumps | WORKS | Crouch before a jump to rise with a short body. Standing resumes when falling with headroom and no jump grace left. |
| Neutral Jump | WORKS | Wallkick with no horizontal input or grab, then steer back. The player gains height without spending stamina. |
| 5jump | WORKS | A climb jump at the top of the wall clears five tiles of spikes. |
| Cornerboost | WORKS | A climb jump toward a corner adds 40. If a wall stops the player, clearing the lip quickly can restore the stored speed. |
| Downward Cornerboosts | WORKS | Start a climb jump while descending with a 2 px gap to avoid grabbing the wall and losing speed. |
| 6jump | WORKS | One running cornerboost clears six tiles. |
| Double Cornerboost | WORKS | Two distinct jump presses while in range give two climb jumps and two horizontal boosts. |
| 7jump | WORKS | A double cornerboost clears seven tiles. |
| 8jump | WORKS | A running jump immediately followed by two cornerboosts clears eight tiles. |
| 9jump | WORKS | The eight-tile setup with a third climb jump just before clearing the lip reaches nine tiles. |
| Reverse Cornerboost | WORKS | Turn back toward a wall during an up-diagonal dash and climb jump. This ends the dash and subtracts 40 from the speed away from the wall. |
| Neutral Reverse Cornerboost | WORKS | Turn first, then climb jump with neutral horizontal input. This keeps the horizontal speed until friction or a wallboost changes it. |
| Spiked Cornerboost | WORKS | The body can still reach a corner when the hurtbox has cleared its side spikes. A climb jump there keeps the boost. |
| Disappearing Block Cornerboost | EXCLUDED | No wall that disappears or switches collision during a boost. |
| Spike Climb | WORKS | Alternate brief inputs away from the spikes with neutral ticks. Maintain outward velocity while overlapping and wallkick again before leaving reach. |
| Spike Clip | WORKS | A 4 px fastfall step can skip the entire 3 px danger zone of unsupported up spikes. Starting 1 px higher in the test hits them. |
| Spike Jumps | EXCLUDED | Landing on a spiked surface while moving away from it requires wind or a moving surface. |
| Stamina Cancel | WORKS | Hold up and repeat 12 ticks of grab and one tick of release. Seven cycles gained 23 px for 18.18 stamina. Holding grab continuously cost 23.48 for the same height. |
| Wallboost | WORKS | Climb jump with neutral horizontal input, then press away within 11 ticks. On the next tick the player gets 130 outward speed and a 27.5 stamina refund. |
| Cornerboost Wallboost (cobwob) | WORKS | A neutral climb jump carries momentum over the lip. Pressing away in the refund window replaces that speed and returns stamina. |
| Wallboost Neutral | WORKS | Turn back after the wallboost and repeat to gain height without spending stamina. |
| Cornerslip | WORKS | Graze an edge for a single falling tick to refill and gain jump grace without stopping the fall. |

## Entity Tech

[Level entities](../src/entities/types.ts) currently include solid tiles, jump-through tiles, spikes and dash refills. Each row names a missing part of the setup.

| Technique | Status | Missing requirement |
| --- | --- | --- |
| Archie | EXCLUDED | A bubble that aligns the player on entry. |
| Bubble Super / Hyper | EXCLUDED | A bubble launch near the ground. |
| Bumper Clip | EXCLUDED | Bumper collisions. |
| Explosion Boost | EXCLUDED | An explosive launch from a bumper, puffer or regenerating seeker. |
| Fish / Iceball / Oshiro / Seeker / Snowball Jump | EXCLUDED | A bounce from one of these enemies or hazards. |
| Cloud Jump / Spiked Cloud Jump | EXCLUDED | A sinking and rebounding cloud. |
| Cloud Hyper/Super | EXCLUDED | A moving cloud surface. |
| Cloud Hyper Bunnyhop | EXCLUDED | A cloud hyper launch. |
| Core Hyper/Super | EXCLUDED | A Core block launch. |
| Delayed Blockboost | EXCLUDED | A moving block that supplies lift speed. |
| Dream Grab | EXCLUDED | Dream block entry and exit. |
| Dream Jump | EXCLUDED | A dream dash exit. |
| Dream Double-Jump | EXCLUDED | A dream jump window. |
| Dream Hyper | EXCLUDED | A dream block exit with jump grace. |
| Dream Smuggle | EXCLUDED | A holdable to carry through a dream block. |
| Dream Grab Hyper | EXCLUDED | Dream block exit and grab timing. |
| Holdable Dream Hyper | EXCLUDED | Dream blocks and holdables. |
| Holdable Grabless Dream Hyper | EXCLUDED | Dream blocks and holdables. |
| Holdable Core Super/Hyper | EXCLUDED | Core blocks and holdables. |
| Featherboost | EXCLUDED | Feather flight. |
| Feather Super | EXCLUDED | Feather flight near the floor. |
| Heart Ultras | EXCLUDED | A bounce from a heart, a shielded feather or a seeker. |
| Jumpthrough Clip | EXCLUDED | A solid pressing the player down through a one-way platform. Static jump-throughs support upward passage and dash correction only. |
| Feather Clip | EXCLUDED | A feather ending at a jump-through. |
| Feather Hitbox Preservation | EXCLUDED | A feather hitbox and a way to interrupt flight. |
| Lava Neutrals | EXCLUDED | A lava or ice wall. |
| Moon Boost | EXCLUDED | A floating moon block that moves on impact. |
| Reform Tech | EXCLUDED | A block that becomes solid again. |
| Reform Kick | EXCLUDED | A wall that reforms within kicking range. |
| Reform Boost (Cassette Boost) | EXCLUDED | A reforming block that raises the player. |
| Cassoosted Fuper | EXCLUDED | Cassette blocks and feather flight. |
| Core Block Entity Displacement | EXCLUDED | A reforming Core block that displaces an entity. |
| Seeker Bounce | EXCLUDED | A seeker. |
| Theo/Jelly Regrabs | EXCLUDED | A throwable Theo crystal or jellyfish. |
| Holdable Slash | EXCLUDED | A holdable to drop and catch. |
| Neutral Drop | EXCLUDED | A holdable to release. |
| Holdable Stall | EXCLUDED | A holdable to drop and regrab in the air. |
| Holdable Climb | EXCLUDED | A holdable to reposition while gaining height. |
| Holdable Neutral Jump | EXCLUDED | A holdable to drop and recover around a wallkick. |
| Holdable Laddering | EXCLUDED | Multiple holdables to alternate. |
| Theo/Jelly Ultras | EXCLUDED | A holdable to carry through the ultra. |
| Holdable Dash Smuggle (From bumpers) | EXCLUDED | A bumper launch and a holdable. |
| Throwable Backboost (Backboost) | EXCLUDED | Throw recoil from a holdable. |
| Jellyvator / Theovator | EXCLUDED | A holdable to drop and catch during an updash. |
| Waterboost | EXCLUDED | A water surface. |
| Koral Clip | EXCLUDED | A moving solid that pins the player against a room edge and reverses. |
| Springboost cancel | EXCLUDED | A wall spring and a holdable. |

## Other Tech

| Technique | Status | Notes |
| --- | --- | --- |
| Bino Tech (all variants) | EXCLUDED | No binocular interactions, camera control or storage from a lookout. |
| Bubsdrop | WORKS | A short wallkick after an upward scroll cancels the automatic rise. Drop below the jump-through and re-enter the lower room to [change the respawn point](https://www.reddit.com/r/celestegame/comments/1kg8y6z/). |
| Cassette Raise | EXCLUDED | No cycling cassette blocks. |
| Cutscene Warps | EXCLUDED | No skippable story cutscenes. |
| Half Stamina Climbing | WORKS | Turn toward the wall and climb jump on the refund tick. Two climbs cost one jump's 27.5 stamina. |
| Kermit Dash | WORKS | An upward transition ends dash movement while keeping the attack direction and timer. A [transition wallbounce](https://github.com/EverestAPI/CelesteTAS-EverestInterop/wiki/Timer-Abuse#kermit-dash) uses this. Dream blocks, Kevins and breakable targets are absent. |
| Pause Buffering | WORKS | A fresh input held late in the [ten-frame recovery](https://wikiwiki.jp/celeste/%E3%83%86%E3%82%AF%E3%83%8B%E3%83%83%E3%82%AF%E9%9B%86#xc1a6810) fires on frame 10. A buffered pause can reopen the menu on frame 11. |
| Roboboost | EXCLUDED | Requires a [moving block](https://www.reddit.com/r/celestegame/comments/q6vun8/) for the hyper and reverse cornerboost. |
| Screen Transition Cassette Offset | EXCLUDED | No cassette blocks or phase offsets across rooms. |
| Spinner Stunning | EXCLUDED | No spinners to disable. |
| Spinner Freeze | EXCLUDED | No spinner activation cycle. |
| Undemo Dashing | WORKS | Start without down and aim downward on frame 4 to keep the standing hurtbox. The difference is visible [during coyote time](https://www.reddit.com/r/celestegame/comments/17pv91v/). |

## Reproducing the edge cases

These are extra runs with the [test harness](../tests/support/harness.ts). Start at rest with default settings, no assists and zero movement remainders. Tile indices start at zero. Positions are the player's horizontal center and feet in pixels. Each tick is one call to `stepOnce`, including frozen ticks.

### Five through nine tiles

Place solids in columns 0–14 on row 16. For an N-tile jump, add N solid tiles on row 15 starting at column 15 and an up spike above each on row 14. The first spike starts at X = 120. Check the hurtbox and velocity against spikes after every tick. A clear requires no lethal contact and center X ≥ 124 + 8N, so the whole body has passed the last spike.

Each jump starts with a fresh press. Alternate two jump bindings for consecutive presses. Hold right and keep the last jump held for 45 more ticks after the listed inputs. The [nine-tile setup](https://www.reddit.com/r/celestegame/comments/1woi24u/) depends on the fractional movement left by the approach.

| Tiles | Start (X, Y) | Inputs in order |
| --- | --- | --- |
| 5 | (116, 128) | Jump straight up for 4 ticks. Jump again with right and grab. |
| 6 | (109, 128) | Jump right for 4 ticks. Jump again with right and grab. |
| 7 | (111, 128) | Run right for 1 tick. Jump right for 2 ticks. With right and grab held, jump on each of the next 2 ticks. |
| 8 | (57, 25) | Fall right for 26 ticks, then down-right for 14. Jump right as the feet reach (112, 128). With right and grab held, jump on each of the next 2 ticks. |
| 9 | (57, 25) | Follow the 8-tile inputs. Hold right and jump for 1 tick without grab or a new press. Jump again with right and grab. |

### Dash and wall setups

Each group gives a tick count and the controls to hold. Arrows give direction, `G` means grab, `X` starts a dash, `J` starts a jump and `j` keeps the previous jump held. Release any omitted controls. These runs also passed through the scene's keyboard sampling with two jump bindings.

| Move | Terrain and start | Inputs | Result |
| --- | --- | --- | --- |
| Superwave | Floor on row 20. Start at (100, 158). | `10 →X, 11 →J, 11 ↙X, 1 →J` | Forward wavedash with 325 speed and one dash. |
| Chained ultras | Floors on row 10 columns 0–5, row 15 columns 0–19 and row 19 columns 20–51. Start at (14, 80). | `14 ↘X, 1 →J, 24 ↘X, 1 →, 25 ↘X` | A hyper supplies 325 for the two ultras. |
| Grounded ultra cancel | Floor on row 16 columns 0–12. On row 15 put a jump-through at column 17 and solids at 18–20. Start at (49, 128). | `14 ↘X, 1 →J, 12 ↘X, 1 →GJ, 3 →j` | A 325 hyper becomes a 390 slide. The climb jump cancels the dash and speed returns at 425.67 after the corner. |
| Ceiling pop | Wall in column 15 rows 5–14. Start at (116, 130). | `6 G, 2 ↓G, 1 →GJ` | Speed (40, 0) under the ceiling. |
| Reverse cornerboost | One solid at column 15 row 15. Start at (110, 160). | `5 ↗X, 7 ←, 1 ←GJ` | Horizontal speed 129.71. Use `1 GJ` for the final tick to keep 169.71 with the neutral variant. |
| Spike climb | Wall in column 15 rows 10–21 and a left spike at column 14 row 14. Start at (116, 133). | `1 G, 1 →GJ, 2 ←j, 1 j, 1 ←j, 1 j, 1 J, 24 →j` | Survive the overlap and return above the spikes. |

For the next three runs, use a floor on row 18 in columns 0–15 and a wall in column 15 on rows 15–17.

| Move | Start | Inputs | Result |
| --- | --- | --- | --- |
| Downward cornerboost | (73, 144) | `28 →J, 1 →GJ, 1 →j` | Jump while falling at 60 and exit with 125.67 horizontal speed. |
| Cobwob | (100, 144) | `10 →J, 1 GJ, 3 →j, 2 ←j` | Reverse after crossing the lip and recover to 110 stamina. |
| Spiked cornerboost | (96, 144), with a left spike at column 14 row 15 | `13 →J, 1 →GJ, 1 →j` | Clear the spikes and recover 125.67 horizontal speed. |

---

The technique names and summaries are adapted from [Tech on Celeste Wiki](https://celeste.ink/wiki/Tech), licensed under GNU GPL version 3 only. The implementation notes describe this TypeScript/Phaser prototype. No commercial game files or assets are included.
