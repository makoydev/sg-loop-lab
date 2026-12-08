import { describe, expect, it } from "vitest";
import { rungShortcut, takesKeys, type KeyLike } from "./shortcuts";

// Stand-ins for DOM elements: only what takesKeys reads.
const node = (
  tagName: string,
  opts: { type?: string; editable?: boolean; role?: string } = {},
) =>
  ({
    tagName,
    type: opts.type ?? "",
    isContentEditable: opts.editable ?? false,
    closest: () => (opts.role ? { getAttribute: () => opts.role } : null),
  }) as unknown as EventTarget;

const BODY = node("BODY");

const press = (key: string, extra: Partial<KeyLike> = {}): KeyLike => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  repeat: false,
  defaultPrevented: false,
  target: BODY,
  ...extra,
});

describe("rungShortcut", () => {
  it("maps 1 to 4 onto rungs 0 to 3", () => {
    expect(["1", "2", "3", "4"].map((k) => rungShortcut(press(k)))).toEqual([
      0, 1, 2, 3,
    ]);
  });

  it("ignores other keys and numbers past the last rung", () => {
    for (const k of ["0", "5", "9", "a", "Enter", " ", "ArrowRight"]) {
      expect(rungShortcut(press(k))).toBeNull();
    }
  });

  it("ignores any modifier, key repeat and handled events", () => {
    for (const mod of [
      "metaKey",
      "ctrlKey",
      "altKey",
      "shiftKey",
      "repeat",
      "defaultPrevented",
    ]) {
      expect(rungShortcut(press("2", { [mod]: true }))).toBeNull();
    }
  });

  it("never fires while focus is somewhere that takes typing", () => {
    for (const target of [
      node("INPUT", { type: "text" }),
      node("INPUT", { type: "range" }),
      node("INPUT", { type: "number" }),
      node("TEXTAREA"),
      node("SELECT"),
      node("DIV", { editable: true }),
    ]) {
      expect(rungShortcut(press("3", { target }))).toBeNull();
    }
  });
});

describe("takesKeys", () => {
  it("lets buttons, checkboxes, radios and plain elements through", () => {
    expect(takesKeys(node("BUTTON"))).toBe(false);
    expect(takesKeys(node("INPUT", { type: "checkbox" }))).toBe(false);
    expect(takesKeys(node("INPUT", { type: "radio" }))).toBe(false);
    expect(takesKeys(BODY)).toBe(false);
    expect(takesKeys(null)).toBe(false);
  });

  it("catches custom widgets by role, including their children", () => {
    expect(takesKeys(node("DIV", { role: "slider" }))).toBe(true);
    expect(takesKeys(node("SPAN", { role: "textbox" }))).toBe(true);
    expect(takesKeys(node("DIV", { role: "radiogroup" }))).toBe(false);
  });
});
