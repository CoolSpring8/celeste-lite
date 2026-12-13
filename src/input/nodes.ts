import { ButtonBank } from "./ButtonBank";
import { VirtualButtonNode } from "./VirtualButton";
import { VirtualAxisNode } from "./VirtualAxis";
import { VirtualIntegerAxisNode } from "./VirtualIntegerAxis";
import { VirtualJoystickNode, VirtualVector } from "./VirtualJoystick";
import { OverlapBehavior } from "./VirtualInput";

export class ButtonBindingNode extends VirtualButtonNode {
  constructor(
    private readonly bank: ButtonBank,
    private readonly name: string,
  ) {
    super();
  }

  get check(): boolean {
    return this.bank.get(this.name).check;
  }

  get pressed(): boolean {
    return this.bank.get(this.name).pressed;
  }

  get released(): boolean {
    return this.bank.get(this.name).released;
  }
}

// Resolve the sign once when opposing inputs overlap. The winning stick
// direction can still change magnitude on every sample.
export class AxisOverlap {
  private direction = 0;
  private turned = false;

  constructor(private readonly behavior: OverlapBehavior) {}

  resolve(negative: boolean, positive: boolean): number {
    if (!negative || !positive) {
      this.turned = false;
      this.direction = Number(positive) - Number(negative);
    } else if (this.behavior === OverlapBehavior.CancelOut) {
      this.direction = 0;
    } else if (this.behavior === OverlapBehavior.TakeNewer && !this.turned) {
      this.direction *= -1;
      this.turned = true;
    }
    return this.direction;
  }
}

export class AxisButtonsNode extends VirtualAxisNode implements VirtualIntegerAxisNode {
  private valueState = 0;
  private readonly overlap: AxisOverlap;

  constructor(
    private readonly bank: ButtonBank,
    behavior: OverlapBehavior,
    private readonly negative: string,
    private readonly positive: string,
    private readonly stick?: () => number,
  ) {
    super();
    this.overlap = new AxisOverlap(behavior);
  }

  override update(): void {
    const axis = this.stick?.() ?? 0;
    const negative = this.bank.get(this.negative).check;
    const positive = this.bank.get(this.positive).check;
    const direction = this.overlap.resolve(negative || axis < 0, positive || axis > 0);
    const digital = direction < 0 ? negative : positive;
    this.valueState = direction === 0 || digital ? direction : axis;
  }

  get value(): number {
    return this.valueState;
  }
}

export class JoystickButtonsNode extends VirtualJoystickNode {
  private readonly horizontal: AxisButtonsNode;
  private readonly vertical: AxisButtonsNode;

  constructor(
    bank: ButtonBank,
    behavior: OverlapBehavior,
    left: string,
    right: string,
    up: string,
    down: string,
    stickX?: () => number,
    stickY?: () => number,
  ) {
    super();
    this.horizontal = new AxisButtonsNode(bank, behavior, left, right, stickX);
    this.vertical = new AxisButtonsNode(bank, behavior, up, down, stickY);
  }

  override update(): void {
    this.horizontal.update();
    this.vertical.update();
  }

  get value(): VirtualVector {
    return { x: this.horizontal.value, y: this.vertical.value };
  }
}
