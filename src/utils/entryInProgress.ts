/**
 * Whether something typed or chosen would be lost if the page reloaded: an open pop-up, a field
 * being filled in, or anything marked `data-unsaved` (an edited set plan, a full-page form).
 */
export function entryInProgress(): boolean {
  if (document.querySelector('.modal-backdrop, .modal-page, [data-unsaved]')) return true;
  const active = document.activeElement;
  return active instanceof HTMLElement && active.matches('input:not([type=checkbox]):not([type=radio]), textarea, select');
}
