/*
 * Number keys 1 to 4 move between the hint ladder's rungs. A shortcut must
 * never steal a keystroke meant for something else, so it is ignored with any
 * modifier held, on key repeat, and whenever focus is somewhere that takes
 * typing or its own keys: text fields, selects, sliders, editable text.
 */

export interface KeyLike {
  key: string;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  repeat: boolean;
  defaultPrevented: boolean;
  target: EventTarget | null;
}

const TYPING_ROLES = new Set([
  "textbox",
  "searchbox",
  "combobox",
  "slider",
  "spinbutton",
  "listbox",
  "menu",
  "grid",
]);

export function takesKeys(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function")
    return false;
  const el = target as unknown as Pick<
    HTMLInputElement,
    "tagName" | "type" | "isContentEditable" | "closest"
  >;
  if (el.isContentEditable) return true;
  const tag = el.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = el.type;
    // Checkboxes, radios and buttons only use Space and arrows.
    return !["checkbox", "radio", "button", "submit", "reset"].includes(type);
  }
  const roled = el.closest("[role]");
  return Boolean(roled && TYPING_ROLES.has(roled.getAttribute("role") ?? ""));
}

/** The rung index (0 to 3) a key press asks for, or null if it is not a shortcut. */
export function rungShortcut(e: KeyLike, rungs = 4): number | null {
  if (e.defaultPrevented || e.repeat) return null;
  if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return null;
  if (!/^[1-9]$/.test(e.key)) return null;
  const idx = Number(e.key) - 1;
  if (idx >= rungs) return null;
  if (takesKeys(e.target)) return null;
  return idx;
}
