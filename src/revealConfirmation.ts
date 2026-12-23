export function revealConfirmation(panel: HTMLElement | null) {
  if (!panel) return;
  panel.focus({ preventScroll: true });
  panel.scrollIntoView({ block: "center" });
}
