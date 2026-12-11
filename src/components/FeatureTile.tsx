import React, { useEffect, useRef, useState } from 'react';

export interface FeatureTileProps {
  title: string;
  lead: React.ReactNode;
  support: React.ReactNode;
  footnote: string;
  children: React.ReactNode;
}

/**
 * Prevents a single orphan word on the final line by binding the last two words
 * with a non-breaking space while preserving exact wording.
 */
function formatFootnoteWithoutOrphan(text: string): string {
  const trimmed = text.trim();
  const lastSpaceIndex = trimmed.lastIndexOf(' ');
  if (lastSpaceIndex <= 0) return trimmed;
  return `${trimmed.slice(0, lastSpaceIndex)}\u00A0${trimmed.slice(lastSpaceIndex + 1)}`;
}

/**
 * Self-contained, strictly monochrome feature tile.
 * Resting state displays the title and mock UI (`children`); hover, keyboard focus,
 * or touch tap fades and blurs the mock UI while revealing the editorial copy.
 */
export function FeatureTile({
  title,
  lead,
  support,
  footnote,
  children,
}: FeatureTileProps) {
  const tileRef = useRef<HTMLElement>(null);
  const [isTouchRevealed, setIsTouchRevealed] = useState(false);

  useEffect(() => {
    if (!isTouchRevealed) return;
    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (tileRef.current && !tileRef.current.contains(event.target as Node)) {
        setIsTouchRevealed(false);
      }
    };
    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handleOutsidePointerDown);
    };
  }, [isTouchRevealed]);

  const handlePointerUp = (event: React.PointerEvent<HTMLElement>) => {
    if (event.pointerType !== 'touch') return;
    setIsTouchRevealed((prev) => {
      const next = !prev;
      if (!next) {
        tileRef.current?.blur();
      }
      return next;
    });
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') {
      setIsTouchRevealed(false);
      tileRef.current?.blur();
    }
  };

  return (
    <article
      ref={tileRef}
      tabIndex={0}
      aria-label={title}
      data-revealed={isTouchRevealed ? 'true' : undefined}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
      className={[
        'group relative flex w-full max-w-[480px] min-h-[420px] flex-col',
        'rounded-[20px] border border-[#D9DCE1] bg-[#F8F9FA] p-[28px]',
        "text-left font-['Inter',sans-serif] not-italic antialiased",
        'outline-none transition-[border-color] duration-[220ms] [transition-timing-function:ease] motion-reduce:transition-none',
        'hover:border-[#14161A] focus-within:border-[#14161A] data-[revealed=true]:border-[#14161A]',
        'focus-visible:outline-[2px] focus-visible:outline-solid focus-visible:outline-[#14161A] focus-visible:outline-offset-[3px]',
      ].join(' ')}
    >
      <h2 className="m-0 font-['Inter',sans-serif] text-[22px] leading-[1.25] font-semibold tracking-[-0.01em] text-[#14161A] not-italic">
        {title}
      </h2>

      <div className="mt-[20px] grid flex-1 grid-cols-1 grid-rows-1">
        <div
          aria-hidden="true"
          className={[
            'col-start-1 row-start-1 flex flex-col justify-center',
            'opacity-100 blur-none',
            'transition-[opacity,filter] duration-[220ms] [transition-timing-function:ease] motion-reduce:transition-none',
            'group-hover:opacity-[0.06] group-hover:blur-[4px]',
            'group-focus-within:opacity-[0.06] group-focus-within:blur-[4px]',
            'group-data-[revealed=true]:opacity-[0.06] group-data-[revealed=true]:blur-[4px]',
          ].join(' ')}
        >
          {children}
        </div>

        <div
          className={[
            'col-start-1 row-start-1 flex flex-col',
            'pointer-events-none opacity-0',
            'transition-opacity duration-[220ms] [transition-timing-function:ease] motion-reduce:transition-none',
            'group-hover:pointer-events-auto group-hover:opacity-100',
            'group-focus-within:pointer-events-auto group-focus-within:opacity-100',
            'group-data-[revealed=true]:pointer-events-auto group-data-[revealed=true]:opacity-100',
          ].join(' ')}
        >
          <p className="m-0 text-[20px] leading-[1.35] font-medium text-[#14161A] [text-wrap:balance] [&_em]:bg-transparent [&_em]:font-semibold [&_em]:text-[#14161A] [&_em]:italic [&_em]:no-underline">
            {lead}
          </p>

          <p className="mt-[12px] mb-0 max-w-[36ch] text-[15px] leading-[1.55] font-normal text-[#5D636D] [&_em]:bg-transparent [&_em]:font-semibold [&_em]:text-[#14161A] [&_em]:italic [&_em]:no-underline">
            {support}
          </p>

          <p className="mt-auto mb-0 border-t border-[#D9DCE1] pt-[16px] text-[13px] leading-[1.45] font-normal text-[#6B717B] [text-wrap:balance]">
            {formatFootnoteWithoutOrphan(footnote)}
          </p>
        </div>
      </div>
    </article>
  );
}

interface MockClientRow {
  name: string;
  initials: string;
  status: string;
  progressClass: string;
}

const MOCK_CLIENTS: MockClientRow[] = [
  {
    name: 'Aachho Jaipur',
    initials: 'AJ',
    status: 'In review',
    progressClass: 'w-[78%]',
  },
  {
    name: 'Blissclub',
    initials: 'BC',
    status: 'Cut v2',
    progressClass: 'w-[54%]',
  },
  {
    name: 'COMET',
    initials: 'CM',
    status: 'Approved',
    progressClass: 'w-[92%]',
  },
];

/**
 * Centered 480px monochrome preview of the Clients Management FeatureTile
 * on a #ECEEF1 canvas.
 */
export function FeatureTilePreview() {
  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-[#ECEEF1] px-[20px] py-[40px] font-['Inter',sans-serif] text-[#14161A]">
      <FeatureTile
        title="Clients Management"
        lead={
          <>
            Keep every brief, cut revision, and <em>client approval unified</em> inside one calm studio timeline.
          </>
        }
        support={
          <>
            Track retainers, deliverables, and feedback with <em>zero scattered threads</em>.
          </>
        }
        footnote="Built so editors spend time cutting - not chasing emails."
      >
        <div className="flex flex-col gap-[12px]">
          {MOCK_CLIENTS.map((client) => (
            <div
              key={client.name}
              className="flex flex-col gap-[10px] rounded-[12px] bg-[#ECEEF1] px-[14px] py-[12px]"
            >
              <div className="flex items-center justify-between gap-[12px]">
                <div className="flex min-w-0 items-center gap-[10px]">
                  <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] bg-[#E4E7EB] text-[11px] font-semibold tracking-[0.02em] text-[#14161A]">
                    {client.initials}
                  </span>
                  <span className="truncate text-[14px] leading-[1.3] font-medium text-[#14161A]">
                    {client.name}
                  </span>
                </div>
                <span className="shrink-0 rounded-[6px] bg-[#E4E7EB] px-[8px] py-[3px] text-[11px] leading-[1.2] font-medium text-[#5D636D]">
                  {client.status}
                </span>
              </div>

              <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#E4E7EB]">
                <div className={`h-full rounded-full bg-[#14161A] ${client.progressClass}`} />
              </div>
            </div>
          ))}
        </div>
      </FeatureTile>
    </main>
  );
}

export default FeatureTilePreview;
