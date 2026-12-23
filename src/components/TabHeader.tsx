import type { ReactNode } from 'react';

/** The title of a tab's first page, at the same place and height on every tab. `children` is the button at its right. */
export function TabHeader({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="tab-header">
      <h1 className="page-title">{title}</h1>
      {children}
    </header>
  );
}
