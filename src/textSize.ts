const key = "jedna-kula-large-text";

export function restoreTextSize() {
  try {
    document.documentElement.toggleAttribute("data-large-text", localStorage.getItem(key) === "1");
  } catch {
    // Storage can be disabled in private browsing.
  }
}

export function applyTextSize(enabled: boolean) {
  document.documentElement.toggleAttribute("data-large-text", enabled);
  try {
    localStorage.setItem(key, enabled ? "1" : "0");
    return true;
  } catch {
    return false;
  }
}
