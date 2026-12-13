# celeste-lite

`celeste-lite` is an unofficial browser game with keyboard, touchscreen and controller support, built with TypeScript and Phaser. It pairs a study of Celeste-inspired movement and input timing with an original chapter, **The Summit Lantern**.

Guide √11 from Departure Hall through 19 rooms of machinery, observatories, broken bridges and snowy passes. Follow the brass arrows and light the lantern above the valley. **Practice** opens the four original movement rooms.

This project is not affiliated with, endorsed by, or associated with Maddy Makes Games, Inc. or Extremely OK Games, Ltd. It does not include Celeste art, audio, maps, screenshots, commercial game files, or other official game assets.

[Play the published demo](https://coolspring8.github.io/celeste-lite/) or [run this checkout locally](#development).

![The Summit Lantern title, Departure Hall, a dash across Broken Viaduct and the Meridian observatory](docs/assets/summit-lantern.png)

## Playing The Summit Lantern

- Choose **Start Climb** to begin in Departure Hall. The control guide dims while you move and brightens when you stop. It appears whenever you visit the opening room of the climb or of Practice.
- **Select Room** opens on your furthest checkpoint. Browse unlocked rooms with the arrows. Tap the preview or press `C` or `Enter` to play. Tap **Back** or press `X` or `Esc` to go back. Starting over or visiting Practice keeps your highest checkpoint.
- Progress and options are saved in this browser on this site. If storage is blocked, you can still play and revisit rooms during the session.
- Warm or snowy edges mark solid ground. Mint decks let you jump through from below. Clear the top of a shaft and the automatic jump carries you onto the next deck.
- A green crystal restores one dash and a pink crystal grants two. You can brush through grass, lamps, chandeliers and their cords without losing speed.
- For detailed movement techniques, see the [mechanics checklist](docs/tech-checklist.md).

<details>
<summary>Earlier movement sandbox footage</summary>

![Early celeste-lite movement study](docs/assets/celeste-lite-player-dash-320x180-60fps.webp)

</details>

## Scope

The chapter and Practice share one fixed-step movement system. The project uses the released technical material where available and documents local approximations.

Non-goals:

- No official Celeste assets, maps, story content, screenshots, audio, or commercial game files.
- No claim of complete Celeste engine parity or full entity coverage.
- No claim of exact parity where the local reference surface does not support it.

## Technical Notes

The game runs at 60 simulation steps per second, with 8 px tiles and a 320×180 viewport. The standing collision box is 8×11 px. The larger √11 artwork is anchored at the feet. Code draws the scenery, glyphs, lights and particles. WebGL adds occluded light and dash distortion. Canvas retains the painted light and the same gameplay.

The code is split around a few main responsibilities:

- `src/player/Player.ts`: movement state machine, timers, collision-facing player behavior, assists, and emitted gameplay effects.
- `src/entities/`: Monocle-inspired entities, colliders, grids, tracker, hazards, refills, jump-throughs, and camera-related runtime objects.
- `src/input/` handles virtual actions, keyboard bindings, touch input, gamepad polling, button buffers and opposing directions.
- `src/GameScene.ts`: Phaser scene orchestration, fixed-step updates, room flow, pause menus, death/respawn sequences, camera behavior, lighting, and debug overlays.
- `src/chapter/` defines the route, room geometry, checkpoints and progress.
- `src/view/` draws the runner, movement cues, menus and transitions. `src/view/station/` paints the layered landscape, structures, terrain, weather and refills.
- `tests/`: focused coverage for mechanics, parity constants, room behavior, input lifecycle, options, lighting, and visual models.

## Controls

### Controller

Connect a controller, focus the game and press a button or move the left stick. The game accepts devices the browser reports with the [standard gamepad layout](https://www.w3.org/TR/gamepad/#remapping). Prompts follow the last device you used. A connected, idle controller leaves keyboard and touch prompts alone.

| Action | Default buttons (Xbox labels) |
| --- | --- |
| Move, aim and navigate | Left stick or D-pad |
| Jump | A (bottom) or Y (top) |
| Dash | X (left) or B (right) |
| Grab | LB, RB, LT or RT |
| Pause or resume | Start / Menu |
| Confirm | A |
| Back | B or X |
| Crouch dash | Unbound |

Open **Pause → Options → Controller Config** with the controller. Press **A** on Jump, Dash, Grab or Crouch Dash, then press a button to add or remove it. **Start** cancels capture. **Y** clears a row outside capture. Menu controls stay fixed, and controller bindings are saved separately. To use Y only for crouch dash, remove it from Jump first.

Stick movement uses full running speed once engaged. A 45° tilt aims diagonally. Tilt farther toward vertical to climb while moving sideways. You can also hold a direction on one device and press an action on another. See [controller input and timing](docs/controller-input.md) for the thresholds and browser limitations.

### Touchscreen

Turn your phone sideways for a larger view. Tap **Start Climb**, **Select Room** or **Practice**. On a hybrid device, tapping the game enables the touch controls. Starting from the keyboard keeps the keyboard layout.

![Dashing across Broken Viaduct with the stick held up and right and Dash pressed](docs/assets/touch-controls.png)

- Move and aim with the left stick. Drag between eight directions, or return to the center to stop.
- Hold **Jump** for a higher jump. Aim and press **Dash**, then slide to **Jump** to switch buttons with one thumb. Separate fingers can hold multiple buttons at once.
- Hold **Grab** to cling to a wall. Move the stick up or down to climb.
- Tap the pause icon to resume, retry, change options or return to the title. Tap an option to cycle through its values, or tap the arrows. Tap **Done** to save and go back.

**Pause → Options → Touch Controls** lets you switch **Grab** to a toggle, show a **C.Dash** button for crouch dashes, swap sides and adjust the controls' height, size and opacity. In toggle mode, tap **Grab** again to let go. Pausing the game, rotating the screen or leaving the tab also releases the controls. Touch preferences are saved separately from keyboard bindings.

The game samples touch and keyboard controls on the same 60 Hz ticks. They share dash and jump buffers, hitstop and pause recovery. A gameplay tap entirely between two samples is ignored on either input.

### Keyboard

- Arrow keys: move and aim
- `C`: jump / confirm / start
- `X`: dash / cancel
- `Z`: grab
- `Esc`: pause / cancel
- Backtick: toggle the debug overlay and live input history

Keyboard bindings and assist options can be changed from the pause menu.

**Pause → Options → Screen Shake Effects** offers Off, 50% (default), and 100%.
At 50%, a dash moves the camera one pixel on each active axis. See the
[camera reference checks](docs/camera.md) for the measured full-strength offsets.

Dynamic Hair is on by default. With one dash, the hook settles back into the original √11 shape when you stop. With two dashes, it waves at rest. For the static glyph, turn off **Pause → Options → Dynamic Hair**. The game remembers your choice.

The upper-right history shows the last 17 input combinations, newest first. An arrow shows direction. The badges use the same action labels across key bindings. `J` means jump, `X` dash, `G` grab, and `Z` crouch dash.

Each number counts consecutive frames at 60 Hz, up to `9999+`. A number alone marks an idle stretch. Pausing freezes the list, and turning off the overlay clears it.

## Development

This project uses Bun, TypeScript, Vite, and Phaser.

```sh
bun install
bun run dev
```

Useful checks:

```sh
bun test
bun run build
```

The build script runs `tsc --noEmit` before `vite build`.

With the development server running, open `/tests/webgl/station.html` to review the 19 rooms. Select one to play from its checkpoint or replay a recorded input sequence. **Full climb** and **Full climb on Canvas** run the same continuous route as the model test, using default assists and separate, temporary progress. The dash distortion check lives at `/tests/webgl/dash-displacement.html`.

## Credits and References

Celeste is owned by its respective rights holders. This repository is unofficial and is not affiliated with or endorsed by the Celeste team, Maddy Makes Games, or Extremely OK Games.

Reference and inspiration sources include:

- [Celeste](https://www.celestegame.com/) by its original creators and team. Related official sites include [Maddy Makes Games](https://www.mattmakesgames.com/) and [Extremely OK Games](https://exok.com/).
- The publicly released [`Player.cs`](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) from [NoelFB/Celeste](https://github.com/NoelFB/Celeste), used as the main technical reference for player movement, states, physics constants, and some visual behavior. That repository presents the released class files as a learning resource and notes that its MIT license applies to the released code, not to the commercial Celeste game or assets.
- Maddy Thorson's [Monocle Engine](https://github.com/JamesMcMahon/monocle-engine), consulted through a public mirror, which informed parts of the local entity, collider, state machine, actor movement, and virtual input architecture.
- Noel Berry's public explanation of Madeline's hair implementation on [Reddit](https://www.reddit.com/r/gamedev/comments/9a0cfr/comment/e4rvrg2/) and the [smalleste](https://github.com/CelesteClassic/smalleste/blob/main/smalleste.p8) source, which inspired the optional dynamic hair implementation.
- The tiny player glyph is original and generated in code. It is inspired by the community sqrt(11) shorthand for Madeline, especially Blank_Fei / 空白飞呜's sqrt(11) mod pages on [GameBanana](https://gamebanana.com/mods/607960) and [Bilibili](https://www.bilibili.com/video/BV1TDGuzWEHn/). It carries over the idea, not the mod sprite or Celeste assets.
- Noel Berry's post [Remaking Celeste's Lighting](https://noelberry.ca/posts/celeste_lighting/), which inspired the lighting experiment. This prototype uses a local mesh/visibility-polygon approach rather than reproducing the optimized cutout pipeline described there.
- Solid tile presentation is loosely inspired by gym rooms in the [Strawberry Jam Collab](https://gamebanana.com/mods/424541). No Strawberry Jam assets are included.
- [Celeste Input History](https://gamebanana.com/mods/34273) by [SpiritsUnite](https://github.com/SpiritsUnite/CelesteInputHistory) served only as a visual design reference for the input history overlay. No code or assets from the mod were used.

Third-party reference files under [reference/](reference/) retain their own notices.

## License

Unless otherwise noted, this repository's original source code and documentation are licensed under the MIT License. See [LICENSE](LICENSE).

Some documentation or reference materials may carry separate notices at the file level. In particular, files marked `SPDX-License-Identifier: GPL-3.0-only` are licensed under GPLv3 only.

Third-party reference files under [reference/](reference/) retain their own notices and are not authored by this project.

Celeste IP, names, characters, art, audio, maps, screenshots, and commercial game assets are not included in this repository and are not licensed by this repository. Celeste-related names are used only for attribution and descriptive reference.
