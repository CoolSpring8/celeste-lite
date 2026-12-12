import { expect, test } from "bun:test";
import { InputHistory } from "../../src/input/InputHistory.ts";

const idle = { x: 0, y: 0, jump: false, dash: false, grab: false, crouchDash: false };

test("history groups consecutive holds and keeps idle gaps in newest-first order", () => {
  const history = new InputHistory(4);
  const held = { ...idle, x: 1, y: -1, jump: true, grab: true };
  history.record(held);
  history.record({ ...held });
  history.record(idle);
  history.record(held);

  expect(history.rows).toEqual([
    { ...held, frames: 1 },
    { ...idle, frames: 1 },
    { ...held, frames: 2 },
  ]);
});

test("each direction and action can start a row, evicting only the oldest combination", () => {
  const history = new InputHistory(6);
  const held = { ...idle };
  history.record(held);
  for (const change of [
    { x: -1 }, { y: 1 }, { jump: true }, { dash: true }, { grab: true }, { crouchDash: true },
  ]) {
    Object.assign(held, change);
    history.record(held);
  }
  history.record(held);

  expect(history.rows).toHaveLength(6);
  expect(history.rows[0]).toEqual({ ...held, frames: 2 });
  expect(history.rows[5]).toEqual({ ...idle, x: -1, frames: 1 });
});
