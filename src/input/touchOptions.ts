import { browserStorage, type StorageLike } from "../options";
import type { PauseOptionsMenu } from "../pause/menu";

const STORAGE_KEY = "celeste-lite.touch";
const choices = [
  { key: "grab", label: "Grab Mode", values: ["Hold", "Toggle"] },
  { key: "crouchDash", label: "Crouch Dash", values: ["Off", "On"] },
  { key: "stick", label: "Stick Side", values: ["Left", "Right"] },
  { key: "height", label: "Pad Height", values: ["Low", "Middle", "High"] },
  { key: "size", label: "Pad Size", values: ["Small", "Medium", "Large"] },
  { key: "opacity", label: "Opacity", values: ["40%", "65%", "85%"] },
] as const;

export type TouchOptions = {
  [Option in typeof choices[number] as Option["key"]]: Option["values"][number];
};

export const DEFAULT_TOUCH_OPTIONS: TouchOptions = {
  grab: "Hold", crouchDash: "Off", stick: "Left",
  height: "Low", size: "Medium", opacity: "65%",
};

export function loadTouchOptions(storage: StorageLike | null = browserStorage()): TouchOptions {
  try {
    const raw = JSON.parse(storage?.getItem(STORAGE_KEY) ?? "null");
    const options = { ...DEFAULT_TOUCH_OPTIONS };
    for (const { key, values } of choices) {
      if (values.some(value => value === raw?.[key])) Object.assign(options, { [key]: raw[key] });
    }
    return options;
  } catch {
    return { ...DEFAULT_TOUCH_OPTIONS };
  }
}

export function touchOptionsMenu(
  options: TouchOptions,
  storage: StorageLike | null = browserStorage(),
): PauseOptionsMenu {
  const items = choices.map(({ key, label, values }) => ({
    label,
    values: values.map(value => ({ label: value, value })),
    valueIndex: values.findIndex(value => value === options[key]),
  }));
  return {
    kind: "options",
    title: "TOUCH CONTROLS",
    selectedIndex: 0,
    items,
    onCancel(controller) {
      for (const [i, { key }] of choices.entries()) {
        const { values, valueIndex } = items[i];
        Object.assign(options, { [key]: values[valueIndex].value });
      }
      try {
        storage?.setItem(STORAGE_KEY, JSON.stringify(options));
      } catch {
        // Continue with this session's controls even when storage is blocked.
      }
      controller.pop();
    },
  };
}
