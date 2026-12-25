import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { Info } from 'lucide-react';
import { useLeaving } from '../../hooks/useLeaving';

const WIDTH = 260;
const EDGE = 16;
const STAYS_MS = 2000;

/** A small "i" beside a label. Its text closes by itself after two seconds, or on a tap elsewhere. */
export function InfoHint({ about, text }: { about: string; text: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const leaving = useLeaving(isOpen);
  const [style, setStyle] = useState<CSSProperties>({});
  const buttonRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  const open = () => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = Math.min(WIDTH, window.innerWidth - EDGE * 2);
    const middle = rect.left + rect.width / 2;
    const left = Math.max(EDGE, Math.min(window.innerWidth - width - EDGE, middle - width / 2));
    const above = rect.top > window.innerHeight * 0.7;
    setStyle({
      left,
      maxWidth: width,
      ...(above ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }),
      transformOrigin: `${Math.round(middle - left)}px ${above ? '100%' : '0'}`,
    });
    setIsOpen(true);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const close = () => setIsOpen(false);
    const outside = (event: Event) => !buttonRef.current?.contains(event.target as Node) && close();
    const onKeyDown = (event: KeyboardEvent) => event.key === 'Escape' && close();
    const timer = window.setTimeout(close, STAYS_MS);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('scroll', close, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('scroll', close, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="icon-button info-hint"
        aria-label={`About ${about}`}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? id : undefined}
        onClick={() => (isOpen ? setIsOpen(false) : open())}
        data-testid="info-hint"
      >
        <Info size={16} aria-hidden="true" />
      </button>
      {(isOpen || leaving) &&
        createPortal(
          <p id={id} role="status" className={`info-hint__text select-menu${isOpen ? '' : ' is-closing'}`} style={style}>
            {text}
          </p>,
          document.body,
        )}
    </>
  );
}
