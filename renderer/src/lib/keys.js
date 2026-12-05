// The keyboard shortcut registry: one list of commands that the key handlers,
// the shortcut labels in menus and tooltips, and the Keyboard shortcuts dialog
// all read. A combo is a string like "Mod+Shift+C": Mod is ⌘ on macOS and Ctrl
// elsewhere. On macOS Control is its own modifier, Ctrl (⌃), so ⌃K and ⌘K differ;
// off macOS there is no Ctrl token. Order: Mod, Ctrl, Alt, Shift, then the key.
// Saved bindings from before Ctrl existed only hold Mod, which still means ⌘.
// Custom bindings live in prefs.keys as { [id]: combo | null }, null meaning
// "no shortcut"; a command missing from it uses its default.
// This module stays free of React and the store so the tests can load it.

export const MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || "");

export const GROUPS = ["General", "Go to", "Selected item", "List", "Editing", "Authenticator", "Watchtower"];

const VIEW_LABELS = ["Vault", "Authenticator", "Watchtower", "History", "Settings"];
const FILTER_LABELS = ["All", "Logins", "Authenticator", "Tokens", "API keys", "SSH", "Notes", "Cloud", "Banking"];

// fixed: shown read-only and never matched through overrides.
// range: the binding is a modifier prefix, and item i fires on prefix + (i + 1).
// chips/after: how a fixed row shows keys that are not one combo, like ⌘ click.
export const COMMANDS = [
  { id: "search", label: "Search items, actions and settings", group: "General", keys: "Mod+K", scope: "global" },
  { id: "new-item", label: "New item", group: "General", keys: "Mod+N", scope: "global" },
  { id: "space-new", label: "New space", group: "General", keys: "Mod+Shift+N", scope: "global" },
  { id: "generator", label: "Password generator", group: "General", keys: "Mod+G", scope: "global" },
  { id: "toggle-sidebar", label: "Show or hide the sidebar", group: "General", keys: "Mod+Shift+B", scope: "global" },
  { id: "lock", label: "Lock vault", group: "General", keys: "Mod+L", scope: "global" },
  { id: "shortcuts", label: "Keyboard shortcuts", group: "General", keys: "Mod+/", scope: "global" },
  { id: "undo", label: "Undo last change", group: "General", keys: "Mod+Z", scope: "global", fixed: true },

  { id: "view", label: "Switch view", group: "Go to", keys: "Mod+Alt", scope: "global", range: VIEW_LABELS, values: ["vault", "authenticator", "watchtower", "history", "settings"] },
  { id: "filter", label: "Show a category", group: "Go to", keys: "Mod", scope: "global", range: FILTER_LABELS, values: ["all", "type:password", "type:totp", "type:token", "type:apikey", "type:ssh_key", "type:note", "type:cloud", "type:banking"] },
  { id: "settings", label: "Settings", group: "Go to", keys: "Mod+,", scope: "global" },

  { id: "copy-password", label: "Copy the main secret", group: "Selected item", keys: "Mod+Shift+C", scope: "item" },
  { id: "copy-username", label: "Copy username", group: "Selected item", keys: "Mod+Shift+U", scope: "item" },
  { id: "copy-otp", label: "Copy one-time code", group: "Selected item", keys: "Mod+Shift+T", scope: "item" },
  { id: "open-website", label: "Open website", group: "Selected item", keys: "Mod+Shift+O", scope: "item" },
  { id: "edit", label: "Edit", group: "Selected item", keys: "Mod+E", scope: "item" },
  { id: "delete", label: "Delete", group: "Selected item", keys: "Mod+Backspace", scope: "item" },
  { id: "quick-look", label: "Quick look", group: "Selected item", keys: "Space", scope: "item", fixed: true },

  { id: "find", label: "Search the list", group: "List", keys: "Mod+F", scope: "list" },
  { id: "move", label: "Previous or next item", group: "List", keys: "ArrowUp", chips: ["ArrowUp", "ArrowDown"], scope: "list", fixed: true },
  { id: "extend", label: "Extend the selection", group: "List", keys: "Shift+ArrowUp", chips: ["Shift", "ArrowUp", "ArrowDown"], scope: "list", fixed: true },
  { id: "add-click", label: "Add to the selection", group: "List", chips: ["Mod"], after: "click", scope: "list", fixed: true },
  { id: "range-click", label: "Select a range", group: "List", chips: ["Shift"], after: "click", scope: "list", fixed: true },
  { id: "select-all", label: "Select all", group: "List", keys: "Mod+A", scope: "list", fixed: true },
  { id: "clear", label: "Clear the selection or search", group: "List", keys: "Escape", scope: "list", fixed: true },

  { id: "save", label: "Save changes", group: "Editing", keys: "Mod+S", scope: "editing" },
  { id: "save-new", label: "Save a new item", group: "Editing", keys: "Mod+Enter", scope: "editing", fixed: true },
  { id: "cancel-edit", label: "Cancel editing", group: "Editing", keys: "Escape", scope: "editing", fixed: true },

  { id: "copy-code", label: "Copy a code by its place", group: "Authenticator", keys: "", scope: "authenticator", range: 9, fixed: true },

  { id: "rescan", label: "Rescan", group: "Watchtower", keys: "R", scope: "watchtower", fixed: true },
  { id: "close-panel", label: "Close the details panel", group: "Watchtower", keys: "Escape", scope: "watchtower", fixed: true }
];

const BY_ID = new Map(COMMANDS.map((c) => [c.id, c]));
export const command = (id) => BY_ID.get(id);
const rangeSize = (c) => (Array.isArray(c.range) ? c.range.length : c.range || 0);

// Combos taken by the system or by text editing. Recording one says why.
export const RESERVED = {
  "Mod+Q": "it quits APM",
  "Mod+W": "it closes the window",
  "Mod+H": "it hides APM",
  "Mod+Alt+H": "it hides other apps",
  "Mod+M": "it minimizes the window",
  "Mod+Tab": "it switches apps",
  "Mod+Space": "the system uses it for search and input sources",
  "Mod+C": "it copies in text fields",
  "Mod+V": "it pastes in text fields",
  "Mod+X": "it cuts in text fields",
  "Mod+Z": "it undoes typing in text fields",
  "Mod+Shift+Z": "it redoes typing in text fields",
  "Mod+=": "it zooms in",
  "Mod+-": "it zooms out",
  "Mod+0": "it resets the zoom",
  // macOS only: these need the Control key, which Windows and Linux fold into Mod.
  "Ctrl+Space": "it switches input sources",
  "Mod+Ctrl+Space": "it opens the emoji picker",
  "Mod+Ctrl+F": "it enters full screen",
  "Mod+Ctrl+Q": "it locks the screen",
  "Ctrl+ArrowUp": "it opens Mission Control",
  "Ctrl+ArrowDown": "it shows the app's windows",
  "Ctrl+ArrowLeft": "it moves to the space on the left",
  "Ctrl+ArrowRight": "it moves to the space on the right"
};
export const reservedReason = (combo) => RESERVED[combo] || null;

const MODS = ["Mod", "Ctrl", "Alt", "Shift"];
const isModifier = (k) => k === "Meta" || k === "Control" || k === "Alt" || k === "Shift" || k === "OS" || k === "AltGraph";
// Option on macOS turns letters and punctuation into other characters (and
// Control can turn letters into control codes), so then the physical key names them.
const CODE_KEYS = { Comma: ",", Period: ".", Slash: "/", Semicolon: ";", Quote: "'", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Minus: "-", Equal: "=", Backquote: "`" };

function eventKey(e, mac = MAC) {
  const code = e.code || "";
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad\d$/.test(code)) return code.slice(6);
  if ((e.altKey || (mac && e.ctrlKey)) && /^Key[A-Z]$/.test(code)) return code.slice(3);
  if (e.altKey && CODE_KEYS[code]) return CODE_KEYS[code];
  const k = e.key || "";
  if (k === " " || k === "Spacebar") return "Space";
  if (k === "Esc") return "Escape";
  if (k === "Del") return "Delete";
  return k.length === 1 ? k.toUpperCase() : k;
}

export function modsOf(e, mac = MAC) {
  const m = [];
  if (mac ? e.metaKey : e.metaKey || e.ctrlKey) m.push("Mod");
  if (mac && e.ctrlKey) m.push("Ctrl");
  if (e.altKey) m.push("Alt");
  if (e.shiftKey) m.push("Shift");
  return m;
}

// The combo a keydown spells, or null while only modifiers are down.
export function eventCombo(e, mac = MAC) {
  if (!e.key || isModifier(e.key)) return null;
  return modsOf(e, mac).concat(eventKey(e, mac)).join("+");
}

const split = (combo) => (combo ? combo.split("+").filter(Boolean) : []);
const keyPart = (combo) => split(combo).filter((p) => !MODS.includes(p)).join("+");
const modPart = (combo) => split(combo).filter((p) => MODS.includes(p));

// The binding in effect: the override when there is one, otherwise the default.
export function binding(id, overrides) {
  const c = command(id);
  if (!c) return null;
  if (!c.fixed && overrides && Object.prototype.hasOwnProperty.call(overrides, id)) return overrides[id];
  return c.keys == null ? null : c.keys;
}

export const isChanged = (id, overrides) => !!overrides && Object.prototype.hasOwnProperty.call(overrides, id) && !(command(id) || {}).fixed;

// Every concrete combo a command answers to, for matching and clashes.
export function combos(id, overrides, value) {
  const c = command(id);
  const b = value !== undefined ? value : binding(id, overrides);
  if (!c || b == null) return [];
  if (c.range) return Array.from({ length: rangeSize(c) }, (_, i) => (b ? b + "+" : "") + (i + 1));
  return b ? [b] : [];
}

export function matches(e, id, overrides, mac = MAC) {
  const combo = eventCombo(e, mac);
  return !!combo && combos(id, overrides).includes(combo);
}

// For a range command, which item the keydown picks, or -1.
export function rangeIndex(e, id, overrides, mac = MAC) {
  const combo = eventCombo(e, mac);
  return combo ? combos(id, overrides).indexOf(combo) : -1;
}

const KEY_NAMES = {
  mac: { Mod: "⌘", Ctrl: "⌃", Alt: "⌥", Shift: "⇧", Backspace: "⌫", Delete: "⌦", Enter: "↵", Tab: "⇥" },
  other: { Mod: "Ctrl", Ctrl: "Ctrl", Alt: "Alt", Shift: "Shift", Backspace: "Backspace", Delete: "Del", Enter: "Enter", Tab: "Tab" }
};
const COMMON_NAMES = { ArrowUp: "↑", ArrowDown: "↓", ArrowLeft: "←", ArrowRight: "→", Escape: "Esc", Space: "Space", PageUp: "PgUp", PageDown: "PgDn" };
const keyName = (k, mac) => KEY_NAMES[mac ? "mac" : "other"][k] || COMMON_NAMES[k] || k;
// macOS orders modifiers ⌃ ⌥ ⇧ ⌘; Windows and Linux write Ctrl Alt Shift.
const ORDER = { mac: ["Ctrl", "Alt", "Shift", "Mod"], other: ["Mod", "Ctrl", "Alt", "Shift"] };

// The keycaps for a combo, in the platform's order: "Mod+Shift+C" is ⇧ ⌘ C on a Mac.
export function chips(combo, mac = MAC) {
  const mods = modPart(combo);
  const ordered = ORDER[mac ? "mac" : "other"].filter((m) => mods.includes(m));
  const key = keyPart(combo);
  return ordered.concat(key ? [key] : []).map((k) => keyName(k, mac));
}

export const chipsFor = (tokens, mac = MAC) => tokens.map((k) => keyName(k, mac));

// The keycaps a menu, tooltip or button shows for a command; null with no shortcut.
export function kbd(id, overrides, mac = MAC) {
  const c = command(id);
  const b = binding(id, overrides);
  if (!c || b == null) return null;
  if (c.range) return null;
  return chips(b, mac);
}

// The keycaps for one item of a range command, like ⌥ ⌘ 2 for Authenticator.
export function kbdAt(id, index, overrides, mac = MAC) {
  const list = combos(id, overrides);
  return list[index] ? chips(list[index], mac) : null;
}

// Plain text for a combo, for messages: "⇧⌘C" on a Mac, "Ctrl+Shift+C" elsewhere.
export const comboText = (combo, mac = MAC) => chips(combo, mac).join(mac ? "" : "+");

// Checks a recorded keydown for a command. Returns
//   { combo }                       when it can be saved as is,
//   { combo, clash, hit }           when another command has it (on hit) and can give it up,
//   { error }                       when it cannot be used (and why),
//   { pending: true }               while only modifiers are down.
export function check(id, e, overrides, mac = MAC) {
  const c = command(id);
  const combo = eventCombo(e, mac);
  if (!combo) return { pending: true };
  const mods = modsOf(e, mac);
  const key = eventKey(e, mac);
  const strong = mods.includes("Mod") || mods.includes("Ctrl") || mods.includes("Alt");
  const need = mac ? "⌘, ⌃ or ⌥" : "Ctrl or Alt";
  let value = combo;
  if (c.range) {
    if (!/^\d$/.test(key)) return { error: "Press a modifier with a number, like " + comboText("Mod+1", mac) + "." };
    if (!strong) return { error: "Add " + need + ", so the numbers still type." };
    value = mods.join("+");
  } else if (!strong && !/^F\d{1,2}$/.test(key)) {
    return { error: "Add " + need + ". A key on its own would fire while you type." };
  }
  const mine = combos(id, null, value);
  const reserved = mine.find((k) => RESERVED[k]);
  if (reserved) return { error: comboText(reserved, mac) + " is reserved: " + RESERVED[reserved] + "." };
  for (const other of COMMANDS) {
    if (other.id === id) continue;
    const theirs = combos(other.id, overrides);
    const hit = mine.find((k) => theirs.includes(k));
    if (!hit) continue;
    if (other.fixed) return { error: comboText(hit, mac) + " is used by " + other.label + ", which cannot be changed." };
    return { combo: value, clash: other, hit };
  }
  return { combo: value };
}

// New overrides with id bound to combo (null clears it). replaceId gives up
// its shortcut. A binding equal to the default is dropped from the overrides.
export function assign(overrides, id, combo, replaceId) {
  const next = Object.assign({}, overrides || {});
  const c = command(id);
  if (combo === c.keys) delete next[id];
  else next[id] = combo;
  if (replaceId) next[replaceId] = null;
  return next;
}

export function reset(overrides, id) {
  const next = Object.assign({}, overrides || {});
  delete next[id];
  return next;
}

// A combo in canonical order. Off macOS a Ctrl token (from a Mac's prefs) is
// the same key as Mod there, so it folds into Mod.
export function normalize(combo, mac = MAC) {
  const mods = modPart(combo).map((m) => (m === "Ctrl" && !mac ? "Mod" : m));
  const key = keyPart(combo);
  return MODS.filter((m) => mods.includes(m)).concat(key ? [key] : []).join("+");
}

// Keeps only known, customizable ids with string or null values, so a hand-edited
// or older prefs file cannot break key handling. Older prefs only hold Mod,
// which keeps meaning ⌘ on macOS, so they load unchanged.
export function clean(overrides, mac = MAC) {
  const out = {};
  if (!overrides || typeof overrides !== "object") return out;
  for (const [id, v] of Object.entries(overrides)) {
    const c = command(id);
    if (c && !c.fixed && (v === null || typeof v === "string")) out[id] = v === null ? null : normalize(v, mac);
  }
  return out;
}

// Electron accelerators for the app menu, for each changed command the menu
// shows: { "new-item": "CmdOrCtrl+J", "view-vault": "CmdOrCtrl+Shift+1", "find": null }.
// Mod stays CmdOrCtrl (⌘ on macOS, Ctrl elsewhere); a macOS Ctrl binding is "Ctrl+".
const ACCEL_KEYS = { ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right", Escape: "Esc", "+": "Plus" };
export function accelerator(combo) {
  if (!combo) return null;
  return split(combo).map((p) => (p === "Mod" ? "CmdOrCtrl" : ACCEL_KEYS[p] || p)).join("+");
}
const MENU = ["new-item", "space-new", "settings", "lock", "copy-password", "copy-username", "find", "search", "toggle-sidebar", "generator", "shortcuts"];
const MENU_VIEWS = ["vault", "authenticator", "watchtower", "history"];
export function menuKeys(overrides) {
  const out = {};
  for (const id of MENU) if (isChanged(id, overrides)) out[id] = accelerator(binding(id, overrides));
  if (isChanged("view", overrides)) {
    const list = combos("view", overrides);
    MENU_VIEWS.forEach((v, i) => { out["view-" + v] = accelerator(list[i]); });
  }
  return out;
}
