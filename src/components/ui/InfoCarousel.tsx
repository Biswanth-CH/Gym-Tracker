import { useCallback, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

export interface CarouselCard {
  id: string;
  label: string;
  content: ReactNode;
}

interface InfoCarouselProps {
  cards: CarouselCard[];
  /** Card centred first (e.g. the PR card). */
  initialId?: string;
  ariaLabel: string;
}

/**
 * Horizontal card carousel with a depth effect (Phase 10): the centred card is full size, the
 * neighbours sit smaller and dimmer behind it. Swipe / scroll sideways, tap a side card or use
 * the dots (keyboard) to bring a card into focus. Uses native scroll snapping — no library.
 */
export function InfoCarousel({ cards, initialId, ariaLabel }: InfoCarouselProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(() => Math.max(0, cards.findIndex((card) => card.id === initialId)));
  const frame = useRef(0);

  const scrollToIndex = useCallback((index: number, smooth: boolean) => {
    const track = trackRef.current;
    const card = track?.children[index] as HTMLElement | undefined;
    if (!track || !card) return;
    const left = card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2;
    track.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  // Start centred on the initial card, without animation.
  useEffect(() => {
    scrollToIndex(activeIndex, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only on mount
  }, []);

  const onScroll = () => {
    window.cancelAnimationFrame(frame.current);
    frame.current = window.requestAnimationFrame(() => {
      const track = trackRef.current;
      if (!track) return;
      const centre = track.scrollLeft + track.clientWidth / 2;
      let best = 0;
      let bestDistance = Number.POSITIVE_INFINITY;
      [...track.children].forEach((child, index) => {
        const element = child as HTMLElement;
        const distance = Math.abs(element.offsetLeft + element.offsetWidth / 2 - centre);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = index;
        }
      });
      setActiveIndex(best);
    });
  };
  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  const focusCard = (index: number) => {
    setActiveIndex(index);
    scrollToIndex(index, true);
  };

  return (
    <section className="info-carousel" aria-label={ariaLabel} data-testid="info-carousel">
      <div className="info-carousel__track" ref={trackRef} onScroll={onScroll}>
        {cards.map((card, index) => (
          <div
            key={card.id}
            className={`info-carousel__card${index === activeIndex ? ' is-active' : ''}`}
            data-card={card.id}
            data-testid={`carousel-card-${card.id}`}
            aria-hidden={index === activeIndex ? undefined : true}
            // A tap on a side card only brings it into focus (its buttons need a second tap).
            onClickCapture={(event: MouseEvent<HTMLDivElement>) => {
              if (index === activeIndex) return;
              event.preventDefault();
              event.stopPropagation();
              focusCard(index);
            }}
          >
            {card.content}
          </div>
        ))}
      </div>
      <div className="info-carousel__dots" role="group" aria-label={`${ariaLabel}: choose a card`}>
        {cards.map((card, index) => (
          <button
            key={card.id}
            type="button"
            className={`info-carousel__dot${index === activeIndex ? ' is-active' : ''}`}
            aria-label={card.label}
            aria-pressed={index === activeIndex}
            onClick={() => focusCard(index)}
            data-testid={`carousel-dot-${card.id}`}
          >
            <span className="info-carousel__dot-label">{card.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
