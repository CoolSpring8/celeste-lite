# Camera reference checks

## Dash and refill marks

The [released player code](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L3543-L3589)
samples a moving dash once per 20 ms level interval, within two pixels
of the player's center. The commit produces a white slash and a snapshot.
The colored grains start on subsequent moving ticks. The existing snapshots,
camera shake and displacement keep their own schedules.

For details outside that release, the community [particle catalog](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Presentation/Particles/OriginalParticleCatalog.Load.cs#L98-L114)
gives 10–20 px/s within 30° of the dash, 8 px/s² downward acceleration
and 1–1.8 seconds of life. The [particle update](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Simulation/Presentation/Particles/Simulation/ParticlePresentation.cs#L55-L96)
alternates colors every 100 ms and fades in the last quarter of life.
The [slash](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Gameplay/Effects/Slashes/OriginalSlashFxState.cs#L19-L51)
drifts along the aim at 8 px/s for four 100 ms frames.

After the [refill freeze and brief delay](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Gameplay/Collectibles/Refills/OriginalRefillState.cs#L164-L172),
[two fans of five](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Gameplay/Collectibles/Refills/RefillPresentation.cs#L107-L137)
spread perpendicular to travel from the pickup point. The [shatter settings](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Presentation/Particles/OriginalParticleCatalog.Load.cs#L351-L391)
give them strong drag and a 250–400 ms lifetime. This game's
[original pixel drawings](../src/view/motionEffects.ts) use a white contact
flash, overlapping puffs that take on the refill color, and a tapered line
that splits as it fades. The shapes and color progression are interpretations.

## Dash shake

[Player.DashCoroutine](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L3548-L3587)
requests 0.2 s of directional shake when dash motion begins. The direction
comes from the committed aim, before a diagonal ground dash becomes a slide.

The [official changelog](https://www.celestegame.com/changelog.html) sets
the default to 50%. The [community simulation](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Simulation/Presentation/ScreenEffects/RoomScreenEffects.cs#L48-L136)
and [Monocle's interval check](https://github.com/JamesMcMahon/monocle-engine/blob/759c15ad6a59c4855db36fd0dfc1970cef9607a5/Monocle/Scene.cs#L142-L145)
explain the timing. Every 40 ms of scene time, the camera alternates along
the normalized direction, starting opposite the dash. At 50%, each active
axis moves one pixel and the timer drains at 1.5× speed.

### Checking the full amplitude

In Maddy Thorson's [horizontal dash clip](https://www.mattmakesgames.com/articles/celeste_and_forgiveness/images/6.gif)
from [Celeste & Forgiveness](https://www.mattmakesgames.com/articles/celeste_and_forgiveness/index.html),
the background's pixel grid repeats every six image pixels. Coalesce the
GIF frames and match stationary scenery edges against frame 0. The top,
middle and bottom thirds give the same horizontal shifts.

| Zero-based frame | 0 | 33 | 39 | 46 | 59 | 66 |
| --- | --- | --- | --- | --- | --- | --- |
| Scenery, image pixels | 0 | +18 | −12 | +12 | −6 | 0 |
| Scenery, game pixels | 0 | +3 | −2 | +2 | −1 | 0 |
| Camera scroll, game pixels | 0 | −3 | +2 | −2 | +1 | 0 |

The recording is slowed down. Use it for distances only. The first peak
distinguishes two ways to calculate the ceiling of ten times the remaining
seconds. The float32 timer starts at about 0.200000003. Keeping the product
in double precision reproduces the three-pixel peak when the dash starts on
a sample tick. Rounding the product to float32 would cap it at two. A later
first sample already has less than 0.2 s left and correctly peaks at two.

[Regression traces](../tests/model/camera-shake.test.ts) cover both starting
phases, half strength, diagonal normalization and overlapping requests.

## Dash visuals

[DashBegin](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L3442-L3467)
places a displacement burst at the center before changing the hitbox. Its
radius grows from 8 to 64 game pixels in 0.4 s. Although the player passes
two easing arguments, the [renderer](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Presentation/Effects/Displacement/DisplacementRendererPresentation.cs#L54-L77)
sets only the alpha easing. The [burst](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Simulation/Presentation/PostProcessing/Displacement/DisplacementBurst.cs#L33-L44)
therefore expands linearly while strength falls as 0.5 × (1 − progress)².
Renderers advance after entities on the press tick. At 60 Hz the radius
holds at 10.33 pixels through three ticks of hitstop and reaches 12.67 on
the first movement tick. The prototype keeps its own shader for the ring.

The [slash and first trail](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L3548-L3589)
use the pose after ground-slide conversion and before the first movement.
The [slash tests](../tests/model/dash-visuals.test.ts) check its world position
and angle independently of the camera. A right dash starting at x = 208
places the slash at 208 even though the player reaches 212 on the same tick.

[CreateTrail](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L1085-L1088)
uses the [trail manager's default one-second lifetime](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Simulation/Presentation/Effects/Trails/Lifecycle/TrailManagerState.cs#L129-L209).
Each snapshot enters the scene on the next active tick. Its opacity is
0.75 × (1 − progress)³, about 0.713 on its first visible tick and 0.094
halfway through. With the press at frame 0, an uninterrupted right dash
queues snapshots on frames 4, 9 and 14. The [view tests](../tests/model/dash-visuals.test.ts)
check their independent fades, hitstop and expiry at 60 active ticks.

### Checking ripple alignment in WebGL

Run `bun run dev` and open [the displacement test](../tests/webgl/dash-displacement.html)
at `/tests/webgl/dash-displacement.html` on the dev server. It renders a
unique color at each pixel, checks that the first tick displaces pixels,
then compares 24 ticks at four camera offsets against the unshaken frames.
All 96 comparisons should match after alignment. The shader chooses the
nearest source pixel before converting the displacement to texture coordinates.

## Follow and room changes

[Player.Update](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L1017-L1048)
follows on a player tick when control or forced updates are active. It does
this before collision callbacks and room exits. The scene holds fractional
coordinates between ticks, adds shake, then floors the result once for the
world, lights and displacement.

[Player.TransitionTo](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L1548-L1622)
moves each axis at up to 60 pixels per second while normal movement is
suspended. The [community transition sequence](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Execution/Levels/Transitions/OriginalLevelTransitionSequence.cs#L95-L158)
provides the entry padding, camera target and pan order. The first tick
moves the player and holds the camera. A 0.65 s cubic ease-out follows.
At 60 Hz the camera reaches its exact target on tick 37, once progress
exceeds 90%. The transition ends on tick 40.

At a shaft, the [upper exit check](https://github.com/CelesteResearch/Shared/blob/8fe235b92062305a522772f3aec50dee44048355/src/Celeste.Game/Execution/Levels/OriginalLevelSceneRoot.PlayerBounds.cs#L69-L89)
fires when the collider's center rises above the seam. The 12-pixel probe
in that implementation identifies the next room after the check succeeds.
With an 11-pixel standing collider, the feet can still be 5 pixels below
the seam. [BeforeUpTransition](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs#L1573-L1622)
sets up a jump at −105 px/s. After the pan, that jump carries the player
through the one-way deck with no input. The [chapter tests](../tests/model/chapter.test.ts)
check overhead clearance and hands-free landings at both edges and the
center of all four shafts.

The [camera tests](../tests/model/game-scene-camera.test.ts) check fixed-tick
samples and rendering across frame rates. The [room entry tests](../tests/model/game-scene-room-entry.test.ts)
exercise all four directions on the prototype's maps.
