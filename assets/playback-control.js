// Keep a focused playback control reachable when its action is unavailable.
// Callers must guard the action itself, since aria-disabled does not block clicks.
export function playbackControl(button, label, enabled) {
  if (!button.hasAttribute("data-playback-control")) button.setAttribute("data-playback-control", "");
  if (button.textContent !== label) button.textContent = label;
  const disabled = String(!enabled);
  if (button.getAttribute("aria-disabled") !== disabled) button.setAttribute("aria-disabled", disabled);
}
