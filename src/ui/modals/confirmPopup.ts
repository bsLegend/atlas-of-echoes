import { hideTooltip } from '../tooltip';

export interface ConfirmPopupOptions {
  title: string;
  message: string;
  danger?: boolean;
  onConfirm: () => void;
}

let pendingConfirm: (() => void) | null = null;
let lastFocus: HTMLElement | null = null;

export function isConfirmPopupOpen(): boolean {
  const el = document.getElementById('confirmPopup');
  return Boolean(el && !el.classList.contains('hidden'));
}

export function openConfirmPopup({ title, message, danger = false, onConfirm }: ConfirmPopupOptions): void {
  const overlay = document.getElementById('confirmPopup');
  const titleEl = document.getElementById('confirmPopupTitle');
  const messageEl = document.getElementById('confirmPopupMessage');
  const yesBtn = document.getElementById('confirmPopupYes');
  const noBtn = document.getElementById('confirmPopupNo');
  if (!overlay || !titleEl || !messageEl || !yesBtn || !noBtn) return;

  hideTooltip();
  lastFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  pendingConfirm = onConfirm;

  titleEl.textContent = title;
  messageEl.textContent = message;
  yesBtn.classList.toggle('confirm-yes-danger', Boolean(danger));
  yesBtn.classList.toggle('confirm-yes-accent', !danger);

  overlay.classList.remove('hidden');
  noBtn.focus();
}

export function closeConfirmPopup(): void {
  pendingConfirm = null;
  const overlay = document.getElementById('confirmPopup');
  if (!overlay || overlay.classList.contains('hidden')) return;

  overlay.classList.add('hidden');
  if (lastFocus?.isConnected) lastFocus.focus();
  lastFocus = null;
}

export function confirmPopupAccept(): void {
  const cb = pendingConfirm;
  closeConfirmPopup();
  cb?.();
}
