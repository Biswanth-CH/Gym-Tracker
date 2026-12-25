import { memo, type ReactNode } from 'react';

/**
 * The things cards are drawn as. Only light and shadow, theme colour from `currentColor`, metal
 * grey in every theme (classes in styles/things.css). A card with a picture leaves the drawing out.
 */
export type ArtKind =
  | 'planner'
  | 'clipboard'
  | 'scale'
  | 'member'
  | 'plate'
  | 'rest'
  | 'stack'
  | 'dumbbell'
  | 'medal'
  | 'lock-plate'
  | 'envelope'
  | 'stamp'
  | 'warm'
  | 'cool'
  | 'phone';

const svg = (viewBox: string, content: ReactNode) => (
  <svg viewBox={viewBox} aria-hidden="true" focusable="false">
    {content}
  </svg>
);

const DRAWINGS: Partial<Record<ArtKind, ReactNode>> = {
  planner: <span className="card-art__rings" />,
  clipboard: <span className="card-art__clip" />,
  member: <span className="card-art__slot" />,
  // A bumper plate: rubber, a stripe in the theme colour and a steel hub.
  plate: svg(
    '0 0 120 120',
    <>
      <circle className="art-rubber" cx={60} cy={60} r={59} />
      <circle className="art-groove" cx={60} cy={60} r={53} />
      <circle className="art-stripe" cx={60} cy={60} r={43} />
      <circle className="art-groove" cx={60} cy={60} r={33} />
      <circle className="art-metal" cx={60} cy={60} r={19} />
      <circle className="art-bore" cx={60} cy={60} r={9} />
    </>,
  ),
  rest: svg('0 0 40 40', <path className="art-tone" d="M27 5a16 16 0 1 0 9 22A14 14 0 0 1 27 5Z" />),
  // A phone that leans on a dumbbell.
  phone: svg(
    '0 0 96 72',
    <>
      <rect className="art-rubber" x={10} y={4} width={76} height={46} rx={7} />
      <rect className="art-tone" x={15} y={9} width={66} height={36} rx={3} />
      <path className="art-play" d="M43 19v16l14-8Z" />
      <path className="art-metal" d="M14 56h68v5H14z" />
      <path className="art-rubber" d="M6 48h10a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V51a3 3 0 0 1 3-3ZM80 48h10a3 3 0 0 1 3 3v15a3 3 0 0 1-3 3H80a3 3 0 0 1-3-3V51a3 3 0 0 1 3-3Z" />
    </>,
  ),
  scale: svg(
    '0 0 96 60',
    <>
      <path className="art-line" d="M8 54a40 40 0 0 1 80 0Z" />
      <path className="art-line" d="M20 32l5 4M48 16v7M76 32l-5 4M32 21l3 6M64 21l-3 6" />
      <path className="art-line" d="M48 52 60 28" />
    </>,
  ),
  // A weight stack with its pin.
  stack: svg(
    '0 0 64 96',
    <>
      <path className="art-metal" d="M18 0h3v96h-3zM43 0h3v96h-3z" />
      {[0, 1, 2, 3, 4, 5].map((row) => (
        <rect key={row} className={row < 3 ? 'art-tone' : 'art-metal'} x={6} y={12 + row * 13} width={52} height={11} rx={2} />
      ))}
      <path className="art-pin" d="M2 43.5h30" />
      <circle className="art-pin-head" cx={4} cy={43.5} r={4} />
    </>,
  ),
  dumbbell: svg(
    '0 0 96 56',
    <>
      <rect className="art-metal" x={26} y={24} width={44} height={8} rx={3} />
      <path className="art-tone" d="M16 10h10a3 3 0 0 1 3 3v30a3 3 0 0 1-3 3H16a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3ZM70 10h10a3 3 0 0 1 3 3v30a3 3 0 0 1-3 3H70a3 3 0 0 1-3-3V13a3 3 0 0 1 3-3Z" />
      <path className="art-metal" d="M5 18h5v20H5zM86 18h5v20h-5z" />
    </>,
  ),
  medal: svg(
    '0 0 48 72',
    <>
      <path className="art-tone" d="M10 0h12l8 30H20ZM38 0H26l-8 30h10Z" />
      <circle className="art-gold" cx={24} cy={48} r={19} />
      <circle className="art-gold-ring" cx={24} cy={48} r={14} />
    </>,
  ),
  'lock-plate': (
    <>
      <span className="card-art__screws" />
      {svg(
        '0 0 48 60',
        <>
          <path className="art-shackle" d="M13 28V17a11 11 0 0 1 22 0v11" />
          <rect className="art-metal" x={5} y={26} width={38} height={30} rx={6} />
          <path className="art-hole" d="M24 36a4 4 0 0 1 2 7.5V49h-4v-5.5A4 4 0 0 1 24 36Z" />
        </>,
      )}
    </>
  ),
  envelope: (
    <svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <path className="art-flap" d="M0 0 47 45q3 3 6 0L100 0Z" />
    </svg>
  ),
  stamp: svg(
    '0 0 40 48',
    <>
      <rect className="art-stamp" x={2} y={2} width={36} height={44} rx={1} />
      <path className="art-tone" d="M8 18h4v12H8zM28 18h4v12h-4zM12 22h16v4H12z" />
    </>,
  ),
  // Frost lines in one corner.
  cool: svg('0 0 64 64', <path className="art-frost" d="M64 0 20 44M64 0 44 52M64 0 12 20M46 18l-14 0M46 18l0 14M36 28l-12 1M36 28l-1 12M54 26l8 6M54 26l-8 7M38 10l-6-8M38 10l-9 5" />),
};

/** The drawing behind a card's content. The card itself has the class `thing`. */
export const CardArt = memo(function CardArt({ kind }: { kind: ArtKind }) {
  return (
    <span className={`card-art card-art--${kind}`} aria-hidden="true">
      {DRAWINGS[kind]}
    </span>
  );
});

/** The same drawing, calmer, at the top of the page a card opens. */
export const PageArt = memo(function PageArt({ kind }: { kind: ArtKind }) {
  return (
    <span className={`page-art page-art--${kind}`} aria-hidden="true">
      {DRAWINGS[kind]}
    </span>
  );
});
