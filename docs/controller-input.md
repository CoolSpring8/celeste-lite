# Controller input and timing

The title and game scenes share one controller reader per game. It polls the [browser Gamepad API](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API) once per render. Only devices with the [standard mapping](https://www.w3.org/TR/gamepad/#remapping) participate. If a browser requires interaction to expose a controller, use a button while the tab has focus. In a restricted embed, try opening the game directly over HTTPS.

When multiple controllers are connected the current one keeps control while in use. An idle controller can yield to another. Empty slots, stale timestamps and disconnected devices are safe. Losing focus clears controller holds. Center the stick and release the buttons before resuming. Keyboard and touch can be used alongside a controller.

## Stick and buttons

The browser supplies raw axes with positive Y pointing down. Each axis first loses a deadzone of `7849 / 32768`. The remaining magnitude is rescaled to 0–1 with its sign restored. This models independent axes in [FNA GamePad](https://github.com/FNA-XNA/FNA/blob/master/src/Input/GamePad.cs) and [FNA thumbsticks](https://github.com/FNA-XNA/FNA/blob/master/src/Input/GamePadThumbSticks.cs), also used in [CelesteTAS analog calculations](https://github.com/EverestAPI/CelesteTAS-EverestInterop/blob/master/CelesteTAS-EverestInterop/Source/TAS/AnalogHelper.cs). Browser and driver calibration can vary.

| Input | Rule |
| --- | --- |
| Horizontal movement | Processed magnitude above 0.3 |
| Vertical movement | Processed magnitude above 0.7 |
| Dash aim | Keep both components outside a radius of 0.25 |
| Menu directions | Processed magnitude above 0.4, repeat after 400 ms and then every 100 ms |
| Buttons | Browser press or analog value above 0.2 |

For example, an upward-right tilt at the rim of a circular stick gives raw axes near `(0.707, -0.707)`. After rescaling, `(0.615, -0.615)` gives rightward movement and upward-right aim. A steeper tilt such as `(0.6, -0.8)` engages both movement axes.

The movement axes always resolve to −1, 0 or 1. The stick, D-pad and keyboard can combine across axes. For opposing directions the newer side wins until released. A digital direction supplies full magnitude when held on the same side as the stick. Mixed-device arbitration is a local choice.

## Fixed steps

The game samples each physical button separately on the existing 60 Hz ticks. Pressing Y while holding A gives a second jump press. A gameplay tap entirely between samples produces no press. The existing jump and dash buffers, freeze, transitions, respawn and pause recovery apply to every input device.

Dash startup on tick 0 is followed by three frozen ticks. Aim can still change before direction commits on tick 4. Neutral aim uses facing. A cardinal direction takes angles within 17.5° in the upper half and 22.5° in the lower half, giving each upper diagonal 55° and each lower diagonal 45°. Exact keyboard, D-pad and touch directions keep the same float32 vectors.

The [released player reference](https://github.com/NoelFB/Celeste/blob/master/Source/Player/Player.cs) delegates input processing. The thresholds, sectors and defaults here are independent implementations informed by **unofficial** PC behavior references for [input thresholds](https://github.com/TheCyndaquilDecompilers/Celeste_Decompiled/blob/main/Celeste/Input.cs#L41-L109), [dash aim](https://github.com/TheCyndaquilDecompilers/Celeste_Decompiled/blob/main/Celeste/Input.cs#L309-L351) and [bindings](https://github.com/TheCyndaquilDecompilers/Celeste_Decompiled/blob/main/Celeste/Settings.cs#L220-L369).

The [adapter tests](../tests/model/gamepad-input.test.ts) use simulated snapshots. The [scene tests](../tests/model/gamepad-gameplay.test.ts) check dash timing at multiple render rates and compare the complete climb tick by tick with keyboard, D-pad and stick inputs. The [technique tests](../tests/model/gamepad-tech.test.ts) replay the advanced [checklist setups](tech-checklist.md#reproducing-the-edge-cases) with two separate jump buttons. Real controller polling latency and hardware deadzones depend on the device and browser.
