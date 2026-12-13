# Camera reference checks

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
