import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown } from 'lucide-react';
import { useLeaving } from '../../hooks/useLeaving';
import { haptic } from '../../utils/haptics';
import { menuPlace } from '../../utils/menuPlace';

interface SelectProps<T extends string> {
  id: string;
  /** Id of the label's text, read before the chosen item. */
  labelId: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  describedBy?: string;
  testId?: string;
}

/**
 * The app's own dropdown. The menu grows out of its button. The button keeps the focus, so arrow
 * keys, Home, End, Enter, Escape and the first letter of an item work like in a system one.
 */
export function Select<T extends string>({ id, labelId, options, value, onChange, describedBy, testId }: SelectProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const leaving = useLeaving(isOpen);
  const chosen = Math.max(0, options.findIndex((option) => option.value === value));
  const [active, setActive] = useState(chosen);
  const [style, setStyle] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLUListElement>(null);
  const menuId = useId();

  const open = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    setStyle(menuPlace(rect, options.length, window.visualViewport?.height ?? window.innerHeight));
    setActive(chosen);
    setIsOpen(true);
  };
  const pick = (index: number) => {
    haptic('tap');
    onChange(options[index].value);
    setIsOpen(false);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const close = (event: Event) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) setIsOpen(false);
    };
    const closeNow = () => setIsOpen(false);
    document.addEventListener('pointerdown', close, true);
    // The page moves away from under the menu.
    document.addEventListener('scroll', close, true);
    window.addEventListener('resize', closeNow);
    return () => {
      document.removeEventListener('pointerdown', close, true);
      document.removeEventListener('scroll', close, true);
      window.removeEventListener('resize', closeNow);
    };
  }, [isOpen]);

  useLayoutEffect(() => {
    if (isOpen) menuRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [isOpen, active]);

  const onKeyDown = (event: KeyboardEvent) => {
    const last = options.length - 1;
    if (!isOpen) {
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
      event.preventDefault();
      open();
      return;
    }
    if (event.key === 'Escape') {
      // Only the menu closes, not the dialog or page around it.
      event.stopPropagation();
      event.preventDefault();
      setIsOpen(false);
    } else if (event.key === 'Tab') {
      setIsOpen(false);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      pick(active);
    } else {
      const letter = event.key.length === 1 ? options.findIndex((option) => option.label.toLowerCase().startsWith(event.key.toLowerCase())) : -1;
      const next = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last }[event.key] ?? (letter >= 0 ? letter : null);
      if (next === null) return;
      event.preventDefault();
      setActive(next);
    }
  };

  const valueId = `${id}-value`;
  return (
    <>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        role="combobox"
        className="field__input select-button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        aria-activedescendant={isOpen ? `${menuId}-${active}` : undefined}
        aria-labelledby={`${labelId} ${valueId}`}
        aria-describedby={describedBy}
        data-value={value}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        onKeyDown={onKeyDown}
        data-testid={testId}
      >
        <span id={valueId} className="select-button__value">
          {options[chosen]?.label}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {(isOpen || leaving) &&
        createPortal(
          <ul ref={menuRef} id={menuId} className={`select-menu${isOpen ? '' : ' is-closing'}`} style={style} role="listbox" aria-labelledby={labelId}>
            {options.map((option, index) => (
              <li
                key={option.value}
                id={`${menuId}-${index}`}
                role="option"
                aria-selected={index === chosen}
                className={`select-menu__option row-light${index === active ? ' is-active' : ''}`}
                // The button keeps the focus.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => isOpen && pick(index)}
              >
                <span>{option.label}</span>
                {index === chosen && <Check size={20} aria-hidden="true" />}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </>
  );
}
