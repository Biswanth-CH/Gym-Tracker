import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { MoreVertical } from 'lucide-react';
import { useLeaving } from '../../hooks/useLeaving';
import { haptic } from '../../utils/haptics';
import { menuPlace } from '../../utils/menuPlace';

export interface MenuAction {
  id: string;
  label: string;
  /** A 20 px icon. */
  icon: ReactNode;
  /** Opens a web page in a new tab instead of calling `onSelect`. */
  href?: string;
  onSelect?: () => void;
  tone?: 'danger';
  /** One of several choices: whether it is the chosen one. */
  checked?: boolean;
  testId?: string;
}

interface ActionMenuProps {
  label: string;
  actions: readonly MenuAction[];
  /** What the button shows. Three dots by default. */
  trigger?: ReactNode;
  className?: string;
  width?: number;
  testId?: string;
}

const EDGE = 8;

/** A small button with a menu. The menu grows out of it, under or above, and always fits on the screen. */
export function ActionMenu({ label, actions, trigger = <MoreVertical size={20} aria-hidden="true" />, className = 'icon-button', width = 216, testId }: ActionMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const leaving = useLeaving(isOpen);
  const [style, setStyle] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const open = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const left = Math.max(EDGE, Math.min(window.innerWidth - width - EDGE, rect.right - width));
    const place = menuPlace({ left, top: rect.top, bottom: rect.bottom, width }, actions.length, window.visualViewport?.height ?? window.innerHeight);
    setStyle({ ...place, transformOrigin: `${Math.round(rect.left + rect.width / 2 - left)}px ${place.top === undefined ? '100%' : '0'}` });
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
    buttonRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = (event: Event) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setIsOpen(false);
    };
    const closeNow = () => setIsOpen(false);
    document.addEventListener('pointerdown', closeOutside, true);
    // The page moves away from under the menu.
    document.addEventListener('scroll', closeOutside, true);
    window.addEventListener('resize', closeNow);
    return () => {
      document.removeEventListener('pointerdown', closeOutside, true);
      document.removeEventListener('scroll', closeOutside, true);
      window.removeEventListener('resize', closeNow);
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    if (isOpen) menuRef.current?.querySelector<HTMLElement>('[aria-checked="true"], [role="menuitem"]')?.focus({ preventScroll: true });
  }, [isOpen]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === 'Tab') setIsOpen(false);
    const items = [...(menuRef.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const next = { ArrowDown: Math.min(items.length - 1, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: items.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={className}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-label={label}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        data-testid={testId}
      >
        {trigger}
      </button>
      {(isOpen || leaving) &&
        createPortal(
          <div ref={menuRef} id={menuId} className={`select-menu action-menu${isOpen ? '' : ' is-closing'}`} style={style} role="menu" aria-label={label} onKeyDown={onKeyDown}>
            {actions.map((action) => {
              const shared = {
                role: action.checked === undefined ? 'menuitem' : 'menuitemradio',
                'aria-checked': action.checked,
                tabIndex: -1,
                className: `select-menu__option row-light${action.tone === 'danger' ? ' action-menu__danger' : ''}`,
                'data-testid': action.testId ?? `menu-${action.id}`,
              };
              const content = (
                <>
                  {action.icon}
                  <span>{action.label}</span>
                </>
              );
              const select = () => {
                if (!isOpen) return;
                haptic('tap');
                close();
                action.onSelect?.();
              };
              return action.href ? (
                <a key={action.id} {...shared} href={action.href} target="_blank" rel="noopener noreferrer nofollow" onClick={select}>
                  {content}
                </a>
              ) : (
                <button key={action.id} type="button" {...shared} onClick={select}>
                  {content}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </>
  );
}
