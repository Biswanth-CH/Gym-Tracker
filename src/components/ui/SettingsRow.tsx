import { useId, type ReactNode } from 'react';
import { CardArt } from '../art/CardArt';
import { ArrowUpRight, ChevronRight } from 'lucide-react';
import { InfoHint } from './InfoHint';

interface SettingsCardProps {
  /** Without a title the card needs a label for screen readers. */
  title?: string;
  label?: string;
  /** Shown at the right of the title. */
  value?: ReactNode;
  /** A longer explanation, behind a small info button beside the title. */
  info?: string;
  children: ReactNode;
  /** Draws the card as a thing. */
  art?: 'lock-plate' | 'envelope';
  testId?: string;
}

/** One subject of the settings: a short title and its rows. */
export function SettingsCard({ title, label, value, info, children, art, testId }: SettingsCardProps) {
  const titleId = useId();
  return (
    <section className={`detail-card settings-card${art ? ` thing thing--${art}` : ''}`} aria-labelledby={title ? titleId : undefined} aria-label={title ? undefined : label} data-testid={testId}>
      {art && <CardArt kind={art} />}
      {title && (
        <header className="card-head">
          <h2 id={titleId} className="detail-card__title">
            {title}
          </h2>
          {info && <InfoHint about={title} text={info} />}
          {value !== undefined && <span className="card-head__value">{value}</span>}
        </header>
      )}
      {children}
    </section>
  );
}

interface RowProps {
  /** A 20 px icon. */
  icon: ReactNode;
  label: string;
  /** A short second line. */
  hint?: ReactNode;
  testId?: string;
}

interface SettingsRowProps extends RowProps {
  /** A short value at the right. */
  value?: ReactNode;
  tone?: 'danger';
  /** Without it the row only shows something. */
  onClick?: () => void;
}

const RowText = ({ label, hint }: Pick<RowProps, 'label' | 'hint'>) => (
  <span className="settings-row__text">
    <span className="settings-row__label">{label}</span>
    {hint && <span className="settings-row__hint">{hint}</span>}
  </span>
);

/** Icon, label, a short value and an arrow. The whole row can be tapped. */
export function SettingsRow({ icon, label, hint, value, tone, onClick, testId }: SettingsRowProps) {
  const content = (
    <>
      <span className="settings-row__icon" aria-hidden="true">
        {icon}
      </span>
      <RowText label={label} hint={hint} />
      {value !== undefined && <span className="settings-row__value">{value}</span>}
      {onClick && tone !== 'danger' && <ChevronRight size={18} className="settings-row__chevron" aria-hidden="true" />}
    </>
  );
  if (!onClick) {
    return (
      <div className="settings-row" data-testid={testId}>
        {content}
      </div>
    );
  }
  return (
    <button type="button" className={`settings-row row-light${tone === 'danger' ? ' settings-row--danger' : ''}`} onClick={onClick} data-testid={testId}>
      {content}
    </button>
  );
}

interface LinkRowProps extends RowProps {
  href: string;
}

/** A row that opens a website outside the app. */
export function LinkRow({ icon, label, hint, href, testId }: LinkRowProps) {
  return (
    <a className="settings-row row-light" href={href} target="_blank" rel="noopener noreferrer" data-testid={testId}>
      <span className="settings-row__icon" aria-hidden="true">
        {icon}
      </span>
      <RowText label={label} hint={hint} />
      <ArrowUpRight size={18} className="settings-row__chevron" aria-hidden="true" />
      <span className="visually-hidden">Opens in your browser</span>
    </a>
  );
}

interface SwitchRowProps extends RowProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
}

/** A row that is on or off. */
export function SwitchRow({ icon, label, hint, checked, onChange, disabled, testId }: SwitchRowProps) {
  return (
    <label className={`settings-row row-light${disabled ? ' is-disabled' : ''}`}>
      <span className="settings-row__icon" aria-hidden="true">
        {icon}
      </span>
      <RowText label={label} hint={hint} />
      <input type="checkbox" role="switch" className="switch-toggle" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} data-testid={testId} />
    </label>
  );
}
