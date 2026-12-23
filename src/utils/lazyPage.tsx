import type { ComponentType } from 'react';

export interface LazyPage<P> {
  (props: P): JSX.Element;
  /** Downloads the page ahead of time. */
  preload: () => Promise<void>;
}

/**
 * Like React.lazy, with two differences: a page that was preloaded renders at once (React.lazy
 * always shows the fallback for a frame), and a failed download is tried again the next time.
 */
export function lazyPage<P extends object>(load: () => Promise<ComponentType<P>>): LazyPage<P> {
  let Page: ComponentType<P> | null = null;
  let loading: Promise<void> | null = null;
  let failure: { error: unknown } | null = null;

  const start = () => {
    loading ??= load().then(
      (component) => {
        Page = component;
      },
      (error: unknown) => {
        failure = { error };
        loading = null;
      },
    );
    return loading;
  };

  const Lazy = (props: P) => {
    if (Page) return <Page {...props} />;
    if (failure) {
      const { error } = failure;
      failure = null;
      throw error;
    }
    throw start(); // Suspense waits for it
  };
  Lazy.preload = async () => {
    await start();
    failure = null; // a preload that failed is no reason to show an error later
  };
  return Lazy;
}
