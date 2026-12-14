export interface BentoTextSegment {
  readonly text: string;
  readonly highlight?: boolean;
  readonly ulDelayMs?: number;
}

export interface BentoCardCopy {
  readonly title: string;
  readonly spanClass: string;
  readonly cacheKey: string;
  readonly paragraphs: readonly (readonly BentoTextSegment[])[];
  readonly closingNote: string;
}

export const BENTO_CARDS_COPY: readonly BentoCardCopy[] = [
  {
    title: 'Clients Management',
    spanClass: 'lt-tile-wide',
    cacheKey: 'lt-bubble-1',
    paragraphs: [
      [
        { text: 'Keep every brief, cut revision, and ' },
        { text: 'client approval unified', highlight: true, ulDelayMs: 200 },
        { text: ' inside one calm studio timeline.' },
      ],
      [
        { text: 'Track retainers, deliverables, and feedback with ' },
        { text: 'zero scattered threads', highlight: true, ulDelayMs: 310 },
        { text: '.' },
      ],
    ],
    closingNote: 'Built so editors spend time cutting - not chasing emails.',
  },
  {
    title: 'Invoice Management',
    spanClass: 'lt-tile-narrow',
    cacheKey: 'lt-bubble-2',
    paragraphs: [
      [
        { text: 'Issue clean ' },
        { text: 'UPI QR and Razorpay', highlight: true, ulDelayMs: 200 },
        { text: ' invoices in seconds with server-verified status.' },
      ],
      [
        { text: 'Monitor ' },
        { text: 'real-time paid settlement', highlight: true, ulDelayMs: 310 },
        { text: ' and print-ready PDFs without extra apps.' },
      ],
    ],
    closingNote: 'From approved deliverable to settled payout in two clicks.',
  },
  {
    title: 'Personalized Portfolio',
    spanClass: 'lt-tile-narrow',
    cacheKey: 'lt-bubble-3',
    paragraphs: [
      [
        { text: 'Turn delivered cuts into a ' },
        { text: 'curated public showcase', highlight: true, ulDelayMs: 200 },
        { text: ' hosted right on your own CrestFlow link.' },
      ],
      [
        { text: 'Pair sample Drive reels with ' },
        { text: 'verified client reviews', highlight: true, ulDelayMs: 310 },
        { text: ' automatically.' },
      ],
    ],
    closingNote: 'One clean portfolio link ready to win your next retainer.',
  },
  {
    title: 'Tool Integrations',
    spanClass: 'lt-tile-wide',
    cacheKey: 'lt-bubble-4',
    paragraphs: [
      [
        { text: 'Connect ' },
        { text: 'Google Drive folders', highlight: true, ulDelayMs: 200 },
        { text: ', Razorpay billing, and UPI QR in one unified workflow.' },
      ],
      [
        { text: 'Sync briefs and assets through ' },
        { text: 'branded onboarding links', highlight: true, ulDelayMs: 310 },
        { text: ' seamlessly.' },
      ],
    ],
    closingNote: 'Every creator essential wired together - zero tab switching.',
  },
];
