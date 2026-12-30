import { useEffect, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, ReactNode } from 'react';

export interface Page {
  id: string;
  label: string; // for screen readers
  className?: string;
  style?: CSSProperties;
}

// Pages side by side; swipe sideways between them (or choose one elsewhere,
// e.g. TitleTabs or PeopleBar, and it slides into view). The pages are as
// tall as the one on screen, so what follows sits right below it.
// pages: [{ id, label, className?, style? }] (label: for screen readers); shown: the id
// on screen; onSwipe(id) after a swipe; children(page): that page.
export default function SwipePages<P extends Page>({
  pages,
  shown,
  onSwipe,
  className = '',
  children,
}: {
  pages: P[];
  shown: string;
  onSwipe: (id: string) => void;
  className?: string;
  children: (page: P) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const settle = useRef<ReturnType<typeof setTimeout>>(undefined); // the timer that waits for a swipe to stop
  const index = Math.max(0, pages.findIndex((p) => p.id === shown));
  useEffect(() => () => clearTimeout(settle.current), []);

  // Choosing a page (or opening the screen) brings it into view.
  useEffect(() => {
    const el = box.current!;
    const left = index * el.clientWidth;
    if (Math.abs(el.scrollLeft - left) > 2) el.scrollTo({ left, behavior: 'smooth' });
  }, [index]);

  // Height follows the page on screen, also when it grows.
  useLayoutEffect(() => {
    const el = box.current!;
    const page = el.children[index] as HTMLElement;
    const fit = () => (el.style.height = `${page.offsetHeight}px`);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(page);
    return () => watch.disconnect();
  }, [index]);

  // After a swipe settles, the page on screen becomes the shown one.
  function onScroll() {
    const el = box.current!;
    clearTimeout(settle.current);
    settle.current = setTimeout(() => {
      const i = Math.round(el.scrollLeft / el.clientWidth);
      if (pages[i] && i !== index) onSwipe(pages[i].id);
    }, 120);
  }

  return (
    <div className={`swipe-pages ${className}`} ref={box} onScroll={onScroll}>
      {pages.map((p) => (
        <section key={p.id} className={p.className ? `swipe-page ${p.className}` : 'swipe-page'} style={p.style} aria-label={p.label}>
          {children(p)}
        </section>
      ))}
    </div>
  );
}
