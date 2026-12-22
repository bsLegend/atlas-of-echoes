import { graphics } from '../render/astral/quality';

/** Tints the whole page by multiplying green and, more strongly, blue. Hidden at 0 so it costs nothing. */
export function applyBlueLight() {
  const filter = document.getElementById('blueLightFilter');
  const strength = graphics.blueLight;
  filter.style.background = `rgb(100% ${100 - 30 * strength}% ${100 - 65 * strength}%)`;
  if (filter.matches(':popover-open') !== strength > 0) filter.togglePopover(strength > 0);
}

export function initBlueLight() {
  applyBlueLight();
  // The newest top layer element is drawn last, so go back above a dialog that opens.
  document.addEventListener('toggle', event => {
    const filter = document.getElementById('blueLightFilter');
    if (!(event.target instanceof HTMLDialogElement) || !event.target.open || !filter.matches(':popover-open')) return;
    filter.hidePopover();
    filter.showPopover();
  }, true);
}
