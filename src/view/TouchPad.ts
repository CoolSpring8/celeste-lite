import { TouchInput, type TouchAction, type TouchButton } from "../input/touch";
import type { TouchOptions } from "../input/touchOptions";
import { brush, canvas, type Brush } from "./station/pixels";
import { paintButton, paintStick } from "./touchPadArt";

const buttons: readonly TouchButton[] = ["stick", "jump", "dash", "grab", "crouchDash", "pause"];
const labels = {
  stick: "Move and aim", jump: "Jump", dash: "Dash", grab: "Grab", crouchDash: "Crouch Dash", pause: "Pause",
};

export function padLayout(width: number, height: number, options: TouchOptions) {
  const scale = { Small: 0.85, Medium: 1, Large: 1.18 }[options.size];
  const side = Math.floor(Math.min(
    Math.max(120, Math.min(width * 0.415, height * 0.4, 176) * scale),
    (width - 24) / 2, height - 72,
  ));
  const margin = Math.round(Math.min(side * 0.08, (width - side * 2) / 3, (height - side - 60) / 2));
  const lift = { Low: 0, Middle: 0.32, High: 0.64 }[options.height] * side;
  const top = Math.max(62, height - side - margin - lift);
  const pause = Math.max(44, Math.min(54, Math.round(side * 0.32)));
  function control(group: "stick" | "buttons", x: number, y: number, fraction: number) {
    const size = Math.round(side * fraction);
    const left = margin + x * side - size / 2;
    const onRight = (group === "stick") === (options.stick === "Right");
    return {
      x: Math.round(onRight ? width - left - size : left),
      y: Math.round(top + y * side - size / 2),
      size,
    };
  }
  return {
    stick: control("stick", 0.5, 0.5, 1),
    jump: control("buttons", 0.26, 0.74, 0.52),
    dash: control("buttons", 0.76, options.crouchDash === "On" ? 0.73 : 0.59, 0.46),
    grab: control("buttons", 0.26, 0.22, 0.44),
    crouchDash: control("buttons", 0.76, 0.22, 0.4),
    pause: { x: width - pause - 8, y: 8, size: pause },
  };
}

export class TouchPad {
  private readonly root = document.createElement("div");
  private readonly controls = new Map<TouchButton, { button: HTMLButtonElement; art: Brush }>();
  private readonly input: TouchInput;
  private readonly resize = new ResizeObserver(() => this.layout());
  private width = 0;
  private height = 0;
  private stickX = 0;
  private stickY = 0;

  constructor(
    private readonly screen: HTMLCanvasElement,
    private readonly options: TouchOptions,
    change: (action: TouchAction, down: boolean) => void,
  ) {
    this.root.className = "touch-pad";
    this.input = new TouchInput((action, down) => {
      change(action, down);
      if (action !== "left" && action !== "right" && action !== "up" && action !== "down") {
        this.drawButton(action, down);
      }
    }, options);
    for (const name of buttons) {
      const button = document.createElement("button");
      button.type = "button";
      button.tabIndex = -1;
      button.setAttribute("aria-label", labels[name]);
      button.dataset.control = name;
      const size = name === "stick" ? 73 : 39;
      const surface = canvas(size, size);
      button.append(surface);
      this.controls.set(name, { button, art: brush(surface.getContext("2d")!) });
      this.root.append(button);
      button.onpointerdown = event => {
        event.preventDefault();
        if (!this.input.press(event.pointerId, name)) return;
        button.setPointerCapture(event.pointerId);
        if (name === "stick") this.aim(button, event);
      };
      button.onpointermove = event => {
        if (!button.hasPointerCapture(event.pointerId)) return;
        if (name === "stick") this.aim(button, event);
        else {
          const over = document.elementFromPoint(event.clientX, event.clientY);
          const target = over?.getAttribute("data-control") as TouchButton | null;
          if (target) this.input.slide(event.pointerId, target);
        }
      };
      button.onpointerup = event => this.release(event, false);
      button.onpointercancel = event => this.release(event, true);
      button.onlostpointercapture = event => this.release(event, true);
      button.oncontextmenu = event => event.preventDefault();
    }
    screen.classList.add("touch-playing");
    document.body.append(this.root);
    this.layout();
    this.resize.observe(this.root);
    window.addEventListener("blur", this.clear);
    window.addEventListener("pagehide", this.clear);
    document.addEventListener("visibilitychange", this.clear);
  }

  private layout() {
    const { clientWidth: w, clientHeight: h } = this.root;
    if (!w || !h || (w === this.width && h === this.height)) return;
    this.width = w;
    this.height = h;
    this.clear();
    const layout = padLayout(w, h, this.options);
    for (const [name, { button }] of this.controls) {
      const { x, y, size } = layout[name];
      Object.assign(button.style, {
        left: x + "px", top: y + "px", width: size + "px", height: size + "px",
      });
      button.hidden = name === "crouchDash" && this.options.crouchDash === "Off";
      if (name === "stick") this.drawStick(0, 0);
      else this.drawButton(name, false);
    }
  }

  private aim(button: HTMLButtonElement, event: PointerEvent) {
    const rect = button.getBoundingClientRect();
    const x = (event.clientX - rect.left) * 2 / rect.width - 1;
    const y = (event.clientY - rect.top) * 2 / rect.height - 1;
    const aim = this.input.aim(event.pointerId, x, y);
    if (aim && (aim.x !== this.stickX || aim.y !== this.stickY)) this.drawStick(aim.x, aim.y);
  }

  private release(event: PointerEvent, cancelled: boolean) {
    const name = this.input.release(event.pointerId, cancelled);
    if (name === "stick") this.drawStick(0, 0);
  }

  private drawStick(x: number, y: number) {
    this.stickX = x;
    this.stickY = y;
    const { button, art } = this.controls.get("stick")!;
    button.style.opacity = this.options.opacity;
    paintStick(art, x, y);
  }

  private drawButton(name: Exclude<TouchButton, "stick">, down: boolean) {
    const { button, art } = this.controls.get(name)!;
    button.style.opacity = down ? "1" : this.options.opacity;
    button.setAttribute("aria-pressed", String(down));
    paintButton(art, name, down, this.options.grab === "Toggle");
  }

  private clear = () => {
    this.input.clear();
    if (this.stickX || this.stickY) this.drawStick(0, 0);
  };

  show(visible: boolean) {
    if (this.root.hidden === !visible) return;
    this.root.hidden = !visible;
    this.screen.classList.toggle("touch-playing", visible);
    if (visible) {
      this.width = 0;
      this.layout();
    } else this.clear();
  }

  destroy() {
    this.clear();
    this.resize.disconnect();
    this.screen.classList.remove("touch-playing");
    window.removeEventListener("blur", this.clear);
    window.removeEventListener("pagehide", this.clear);
    document.removeEventListener("visibilitychange", this.clear);
    this.root.remove();
  }
}
