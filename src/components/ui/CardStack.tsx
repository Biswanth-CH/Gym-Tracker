import { useId, useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export interface StackCard {
  id: string;
  title: string;
  icon?: ReactNode;
  content: ReactNode;
}

interface CardStackProps {
  cards: StackCard[];
  /** Card open at first (e.g. the Set Tracker). */
  initialOpenId?: string;
  ariaLabel: string;
}

/**
 * Toast-style card stack (Phase 10): one card is open; the others collapse to their title bars
 * and tuck in behind each other like stacked notifications. Tapping a bar unstacks that card
 * (smooth height animation) and stacks the previous one. Every card is a normal button + region,
 * so keyboard and screen-reader users get a plain accordion.
 */
export function CardStack({ cards, initialOpenId, ariaLabel }: CardStackProps) {
  const [openId, setOpenId] = useState<string | null>(initialOpenId ?? cards[0]?.id ?? null);
  const baseId = useId();
  const openIndex = cards.findIndex((card) => card.id === openId);

  return (
    <section className="card-stack" aria-label={ariaLabel} data-testid="card-stack">
      {cards.map((card, index) => {
        const isOpen = card.id === openId;
        // Depth of a collapsed card inside its run of collapsed cards (drives the stacked look).
        const depth = isOpen ? 0 : index > openIndex ? index - Math.max(openIndex, -1) : openIndex === -1 ? index + 1 : 0;
        return (
          <article
            key={card.id}
            className={`card-stack__card${isOpen ? ' is-open' : ' is-stacked'}`}
            style={{ ['--stack-depth' as string]: Math.min(depth, 3) }}
            data-testid={`stack-card-${card.id}`}
          >
            <h2 className="card-stack__heading">
              <button
                type="button"
                className="card-stack__toggle"
                aria-expanded={isOpen}
                aria-controls={`${baseId}-${card.id}`}
                onClick={() => setOpenId(isOpen ? null : card.id)}
                data-testid={`stack-toggle-${card.id}`}
              >
                {card.icon}
                <span className="card-stack__title">{card.title}</span>
                <ChevronDown size={20} className="card-stack__chevron" aria-hidden="true" />
              </button>
            </h2>
            <div className="card-stack__body" id={`${baseId}-${card.id}`} role="region" aria-label={card.title} hidden={!isOpen}>
              <div className="card-stack__inner">{card.content}</div>
            </div>
          </article>
        );
      })}
    </section>
  );
}
