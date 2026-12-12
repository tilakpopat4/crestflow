import { useId, useRef, useState, type CSSProperties } from 'react';
import './AnimatedList.css';
import {
  FADE_MASK,
  sizeCss,
  THEMES,
  type AnimatedListItem,
  type AnimatedListProps,
} from './animatedListThemes';
import { useAnimatedListEngine } from './useAnimatedListEngine';

export type { AnimatedListItem, AnimatedListProps };

export function AnimatedList<T = AnimatedListItem | string>({
  items,
  onItemSelect,
  renderItem,
  initialSelectedIndex = -1,
  selectOnHover = true,
  enableArrowNavigation = true,
  loop = false,
  animation = 'pop',
  animateOnce = true,
  stagger = 0.025,
  showGradients = true,
  fadeSize = 36,
  displayScrollbar = true,
  frame = false,
  theme = 'crestflow',
  accentColor,
  radius = 16,
  gap = 8,
  width = '100%',
  maxHeight = 320,
  className = '',
  itemClassName = '',
  style,
}: AnimatedListProps<T>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [selected, setSelected] = useState(initialSelectedIndex);
  const baseId = useId();

  const { navigatingRef } = useAnimatedListEngine({
    rootRef,
    viewportRef,
    trackRef,
    indicatorRef,
    ringRef,
    itemRefs,
    settings: {
      items,
      onItemSelect,
      selected,
      selectOnHover,
      enableArrowNavigation,
      loop,
      animation,
      animateOnce,
      stagger,
      showGradients,
      fadeSize,
    },
    setSelected,
    maxHeight,
    gap,
  });

  return (
    <div
      ref={rootRef}
      className={`animated-list${frame ? ' animated-list--framed' : ''} ${className}`.trim()}
      data-animated={animation !== 'none' ? '' : undefined}
      style={{
        ...(THEMES[theme] ?? THEMES.crestflow),
        '--al-radius': `${Math.max(0, radius)}px`,
        '--al-gap': `${Math.max(0, gap)}px`,
        '--al-width': sizeCss(width),
        '--al-accent': accentColor || 'var(--al-ink)',
        ...style,
      } as CSSProperties}
    >
      <div
        ref={viewportRef}
        className={`animated-list__viewport${displayScrollbar ? '' : ' animated-list__viewport--bare'}`}
        role="listbox"
        tabIndex={0}
        aria-activedescendant={selected >= 0 && selected < items.length ? `${baseId}-${selected}` : undefined}
        style={{
          maxHeight: sizeCss(maxHeight),
          maskImage: showGradients ? FADE_MASK : undefined,
          WebkitMaskImage: showGradients ? FADE_MASK : undefined,
        }}
      >
        <div ref={trackRef} className="animated-list__track">
          {items.map((item, index) => {
            const entry =
              item !== null && typeof item === 'object'
                ? (item as unknown as Partial<AnimatedListItem>)
                : { title: String(item) };
            const isSelected = index === selected;
            return (
              <div
                key={entry.id ?? index}
                ref={(el) => { itemRefs.current[index] = el; }}
                id={`${baseId}-${index}`}
                className={`animated-list__item ${itemClassName}`.trim()}
                role="option"
                aria-selected={isSelected}
                data-index={index}
                data-selected={isSelected ? '' : undefined}
                onPointerEnter={selectOnHover ? () => { if (!navigatingRef.current) setSelected(index); } : undefined}
                onClick={() => { setSelected(index); onItemSelect?.(item, index); }}
              >
                {renderItem ? renderItem(item, index, isSelected) : (
                  <>
                    {(entry.image || entry.icon) && (
                      <span className="animated-list__lead">{entry.image ? <img src={entry.image} alt="" draggable={false} /> : entry.icon}</span>
                    )}
                    <span className="animated-list__text">
                      <span className="animated-list__title">{entry.title}</span>
                      {entry.description && <span className="animated-list__description">{entry.description}</span>}
                    </span>
                    {entry.meta && <span className="animated-list__meta">{entry.meta}</span>}
                  </>
                )}
                <span className="animated-list__rim" aria-hidden="true" />
              </div>
            );
          })}
          <span ref={indicatorRef} className="animated-list__indicator" aria-hidden="true">
            <span ref={ringRef} className="animated-list__ring" />
          </span>
        </div>
      </div>
      {frame && <span className="animated-list__frame-rim" aria-hidden="true" />}
    </div>
  );
}

export default AnimatedList;
