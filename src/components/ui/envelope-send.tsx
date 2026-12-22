import React, { useEffect, useId, useRef, useState } from 'react';
import {
  animate,
  motion,
  useMotionValue,
  useTransform,
  type AnimationPlaybackControls,
  type MotionValue,
  type ValueAnimationTransition,
} from 'motion/react';
import { AlertCircle } from 'lucide-react';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { safeReadJson } from '@/lib/safeJson';
import { FloatingLabel } from './floating-label';
import { cn } from '@/lib/utils';

type Phase = 'compose' | 'sending' | 'sent';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_IN_OUT = [0.77, 0, 0.175, 1] as const;
const EASE_IN = [0.55, 0, 1, 0.45] as const;

const PAPER_H = 260;
const ENV_W = 290;
const ENV_H = 178;
const ENV_TOP = (PAPER_H - ENV_H) / 2;
const FLAP_H = 100;
const POCKET_V = 96;
const NOTE_W = 248;
const MONTHS = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ');

const SEAL_R = 17;
const SEAL_PATH =
  Array.from({ length: 52 }, (_, i) => {
    const a = (i / 52) * Math.PI * 2;
    const r = SEAL_R - 1.6 + Math.sin(a * 13) * 1.1 + Math.sin(a * 5 + 1) * 0.5;
    const x = (SEAL_R + Math.cos(a) * r).toFixed(2);
    const y = (SEAL_R + Math.sin(a) * r).toFixed(2);
    return `${i === 0 ? 'M' : 'L'}${x} ${y}`;
  }).join(' ') + ' Z';

export interface EnvelopeHireFormProps {
  username: string;
  creatorName: string;
  replyWindow?: string;
  services?: Array<{ id: string; name: string }>;
  dark?: boolean;
  /** When true (local dev sandbox), simulates a successful submission without hitting Firestore */
  mockSubmit?: boolean;
  className?: string;
}

function validateEmail(value: string) {
  const email = value.trim();
  if (email === '') return 'Enter your email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return "That doesn't look like an email address.";
  return null;
}

/**
 * Animated EnvelopeSend container powered by FloatingLabel inputs matching
 * PortfolioHireSection's exact submission payload so inquiries appear in the main Portfolio dashboard.
 */
export const EnvelopeHireForm: React.FC<EnvelopeHireFormProps> = ({
  username,
  creatorName,
  replyWindow = 'within 4 hours',
  services = [],
  dark = false,
  mockSubmit = false,
  className,
}) => {
  const reduceMotion = useReducedMotion();
  const svgId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const [phase, setPhase] = useState<Phase>('compose');
  const [sentOn, setSentOn] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [serviceType, setServiceType] = useState(services[0]?.name || 'Reels & Shorts');
  const [budgetRange, setBudgetRange] = useState('');
  const [timeline, setTimeline] = useState('');
  const [projectDetails, setProjectDetails] = useState('');
  const [referenceLinks, setReferenceLinks] = useState('');
  const [consentGiven, setConsentGiven] = useState(true);
  const [websiteTrap, setWebsiteTrap] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const paperRef = useRef<HTMLDivElement>(null);
  const againRef = useRef<HTMLButtonElement>(null);
  const running = useRef<AnimationPlaybackControls[]>([]);

  const chrome = useMotionValue(1);
  const noteScale = useMotionValue(1);
  const noteY = useMotionValue(0);
  const envOpacity = useMotionValue(0);
  const envY = useMotionValue(16);
  const flap = useMotionValue(180);
  const seal = useMotionValue(0);
  const groupX = useMotionValue(0);
  const groupY = useMotionValue(0);
  const groupRotate = useMotionValue(0);
  const groupOpacity = useMotionValue(1);
  const flapZ = useTransform(flap, (r) => (r > 90 ? 1 : 4));
  const sealScale = useTransform(seal, [0, 1], [1.35, 1]);

  useEffect(() => {
    const list = running;
    return () => list.current.forEach((c) => c.stop());
  }, []);

  const play = (
    value: MotionValue<number>,
    to: number,
    transition: ValueAnimationTransition<number>,
  ) => {
    const controls = animate(value, to, transition);
    running.current.push(controls);
    return controls;
  };

  const playEnvelopeFlight = async () => {
    const paper = paperRef.current;
    if (reduceMotion || !paper) {
      chrome.jump(0);
      groupOpacity.jump(0);
      running.current = [];
      setPhase('sent');
      requestAnimationFrame(() => againRef.current?.focus());
      return;
    }

    const scale = NOTE_W / Math.max(1, paper.offsetWidth);
    const noteH = paper.offsetHeight * scale;

    await Promise.all([
      play(chrome, 0, { duration: 0.15, ease: EASE_OUT }),
      play(noteScale, scale, { duration: 0.24, ease: EASE_IN_OUT }),
      play(noteY, ENV_TOP - noteH * 0.35, { duration: 0.24, ease: EASE_IN_OUT }),
      play(envOpacity, 1, { duration: 0.18, ease: EASE_OUT }),
      play(envY, 0, { duration: 0.24, ease: EASE_OUT }),
    ]);
    await play(noteY, ENV_TOP + 12, { duration: 0.16, ease: EASE_IN });
    await play(flap, 0, { duration: 0.18, ease: EASE_IN_OUT });
    play(seal, 1, { type: 'spring', duration: 0.3, bounce: 0.25 });
    const away = { duration: 0.34, ease: EASE_IN, delay: 0.22 };
    await Promise.all([
      play(groupX, 180, away),
      play(groupY, -60, away),
      play(groupRotate, -10, away),
      play(groupOpacity, 0, away),
    ]);
    running.current = [];
    setPhase('sent');
    requestAnimationFrame(() => againRef.current?.focus());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (phase !== 'compose') return;
    setErrorMsg('');

    if (!contactName.trim()) {
      setErrorMsg('Please enter your name.');
      return;
    }
    const emailErr = validateEmail(contactEmail);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }
    if (!projectDetails.trim()) {
      setErrorMsg('Please share a brief project description.');
      return;
    }
    if (!consentGiven) {
      setErrorMsg('Please confirm consent before submitting.');
      return;
    }

    setPhase('sending');
    const now = new Date();
    setSentOn(`${now.getDate()} ${MONTHS[now.getMonth()]}`);

    if (!mockSubmit) {
      try {
        const res = await fetch(`/api/public/portfolio/${encodeURIComponent(username)}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contactName: contactName.trim(),
            contactEmail: contactEmail.trim(),
            contactPhone: contactPhone.trim(),
            serviceType,
            budgetRange: budgetRange.trim(),
            timeline: timeline.trim(),
            projectDetails: projectDetails.trim(),
            referenceLinks: referenceLinks.trim(),
            consentGiven,
            websiteTrap,
          }),
        });
        const json = await safeReadJson<{ success?: boolean; error?: string }>(res);
        if (!res.ok || !json?.success) {
          setPhase('compose');
          setErrorMsg(json?.error || 'Could not submit your request. Please check your details.');
          return;
        }
      } catch {
        setPhase('compose');
        setErrorMsg('Network error while submitting. Please try again.');
        return;
      }
    }

    await playEnvelopeFlight();
  };

  const writeAnother = () => {
    setProjectDetails('');
    setPhase('compose');
    noteScale.jump(1);
    noteY.jump(0);
    envOpacity.jump(0);
    envY.jump(16);
    flap.jump(180);
    seal.jump(0);
    groupX.jump(0);
    groupRotate.jump(0);
    if (reduceMotion) {
      groupY.jump(0);
      groupOpacity.jump(1);
      chrome.jump(1);
    } else {
      groupY.jump(8);
      const enter = { duration: 0.24, ease: EASE_OUT };
      play(groupY, 0, enter);
      play(groupOpacity, 1, enter);
      play(chrome, 1, enter);
    }
  };

  const FLAP_PATH = `M1 1 L${ENV_W - 1} 1 L${ENV_W / 2 + 8} ${FLAP_H - 6} Q${ENV_W / 2} ${FLAP_H} ${ENV_W / 2 - 8} ${FLAP_H - 6} Z`;
  const POCKET_PATH = `M0.5 0.5 L${ENV_W / 2} ${POCKET_V} L${ENV_W - 0.5} 0.5 L${ENV_W - 0.5} ${ENV_H - 6} Q${ENV_W - 0.5} ${ENV_H - 0.5} ${ENV_W - 6} ${ENV_H - 0.5} L6 ${ENV_H - 0.5} Q0.5 ${ENV_H - 0.5} 0.5 ${ENV_H - 6} Z`;
  const envelopeBox: React.CSSProperties = {
    left: `calc(50% - ${ENV_W / 2}px)`,
    top: ENV_TOP,
    width: ENV_W,
  };

  const envPaperFill = dark ? '#1B1B22' : '#FFFFFF';
  const envStroke = dark ? '#2A2A33' : '#D4D4D8';
  const textMain = dark ? '#F7F7F8' : '#111111';
  const textMuted = dark ? '#A1A1AA' : '#52525B';
  const airRed = dark ? '#F7F7F8' : '#111111';
  const airDark = dark ? '#F7F7F8' : '#111111';

  return (
    <div className={cn('relative overflow-hidden', className)}>
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3">
        <input
          type="text"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          value={websiteTrap}
          onChange={(e) => setWebsiteTrap(e.target.value)}
          className="hidden"
        />

        <motion.div
          className="relative"
          style={{
            x: groupX,
            y: groupY,
            rotate: groupRotate,
            opacity: groupOpacity,
          }}
        >
          {/* Envelope back */}
          <motion.svg
            aria-hidden="true"
            viewBox={`0 0 ${ENV_W} ${ENV_H}`}
            className="pointer-events-none absolute z-[1] overflow-visible"
            style={{ ...envelopeBox, height: ENV_H, opacity: envOpacity, y: envY }}
          >
            <defs>
              <pattern
                id={`${svgId}-air`}
                width="20"
                height="20"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="6" height="20" style={{ fill: airRed }} />
                <rect x="10" width="6" height="20" style={{ fill: airDark, opacity: 0.7 }} />
              </pattern>
            </defs>
            <rect
              x="0.5"
              y="0.5"
              width={ENV_W - 1}
              height={ENV_H - 1}
              rx="10"
              fill={envPaperFill}
              stroke={envStroke}
            />
          </motion.svg>

          {/* Envelope flap */}
          <motion.svg
            aria-hidden="true"
            viewBox={`0 0 ${ENV_W} ${FLAP_H}`}
            className="pointer-events-none absolute overflow-visible"
            style={{
              ...envelopeBox,
              height: FLAP_H,
              opacity: envOpacity,
              y: envY,
              rotateX: flap,
              zIndex: flapZ,
              transformPerspective: 600,
              originY: 0,
            }}
          >
            <clipPath id={`${svgId}-flap`}>
              <path d={FLAP_PATH} />
            </clipPath>
            <path d={FLAP_PATH} strokeLinejoin="round" fill={envPaperFill} stroke={envStroke} />
            <rect
              x="0"
              y="0"
              width={ENV_W}
              height={ENV_H}
              fill="none"
              stroke={`url(#${svgId}-air)`}
              strokeWidth="9"
              clipPath={`url(#${svgId}-flap)`}
              opacity="0.85"
            />
          </motion.svg>

          {/* Letter / Form paper */}
          <motion.div
            ref={paperRef}
            style={{
              scale: noteScale,
              y: noteY,
              originY: 0,
              backgroundColor: dark ? 'rgba(20, 20, 25, 0.56)' : '#F7F7F8',
              backdropFilter: dark ? 'blur(10px)' : undefined,
              WebkitBackdropFilter: dark ? 'blur(10px)' : undefined,
              borderRadius: '22px',
              border: `1px solid ${dark ? 'rgba(255, 255, 255, 0.08)' : '#E4E4E7'}`,
            }}
            className="relative z-[2] p-4 space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <FloatingLabel
                label="Your name *"
                name="contactName"
                autoComplete="name"
                required
                dark={dark}
                value={contactName}
                onValueChange={(v) => {
                  setContactName(v);
                  if (errorMsg) setErrorMsg('');
                }}
              />
              <FloatingLabel
                label="Email address *"
                type="email"
                name="contactEmail"
                autoComplete="email"
                required
                dark={dark}
                value={contactEmail}
                validate={validateEmail}
                onValueChange={(v) => {
                  setContactEmail(v);
                  if (errorMsg) setErrorMsg('');
                }}
              />
              <FloatingLabel
                label="WhatsApp / Phone"
                type="tel"
                name="contactPhone"
                autoComplete="tel"
                dark={dark}
                value={contactPhone}
                onValueChange={setContactPhone}
              />
              <FloatingLabel
                label="Budget range"
                name="budgetRange"
                dark={dark}
                value={budgetRange}
                onValueChange={setBudgetRange}
              />
              <FloatingLabel
                label="Timeline (e.g. 2 weeks)"
                name="timeline"
                dark={dark}
                value={timeline}
                onValueChange={setTimeline}
              />
              <FloatingLabel
                label="Reference link (https://)"
                type="url"
                name="referenceLinks"
                dark={dark}
                value={referenceLinks}
                onValueChange={setReferenceLinks}
              />
            </div>

            {services.length > 0 && (
              <div className="flex flex-nowrap sm:flex-wrap gap-2 sm:gap-1.5 overflow-x-auto sm:overflow-visible cf-vid-scroll-strip -mx-1 px-1 pb-0.5 sm:mx-0 sm:px-0 sm:pb-0">
                {[...services.map((s) => s.name), 'Other'].map((option) => {
                  const active = serviceType === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setServiceType(option)}
                      style={{
                        backgroundColor: active
                          ? dark
                            ? '#F7F7F8'
                            : '#111111'
                          : dark
                            ? '#1B1B22'
                            : '#FFFFFF',
                        color: active
                          ? dark
                            ? '#0B0B0E'
                            : '#FFFFFF'
                          : dark
                            ? '#A1A1AA'
                            : '#52525B',
                        border: `1px solid ${dark ? '#2A2A33' : '#E4E4E7'}`,
                      }}
                      className="shrink-0 whitespace-nowrap min-h-[38px] sm:min-h-0 px-3.5 sm:px-3 py-2 sm:py-1 rounded-full text-xs sm:text-[11px] font-medium cursor-pointer select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]"
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            )}

            <textarea
              rows={3}
              required
              maxLength={2000}
              value={projectDetails}
              onChange={(e) => {
                setProjectDetails(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="Project description * — deliverables, goal, or raw footage link..."
              aria-label="Project description"
              style={{
                backgroundColor: dark ? '#1B1B22' : '#FFFFFF',
                color: textMain,
                border: `1px solid ${dark ? '#2A2A33' : '#E4E4E7'}`,
                borderRadius: '14px',
              }}
              className="w-full px-3.5 py-2.5 text-base sm:text-sm resize-none outline-none focus:ring-1 focus:ring-current"
            />

            <label className="flex min-h-[44px] sm:min-h-0 items-center gap-2.5 sm:gap-2 text-xs sm:text-[11px] cursor-pointer select-none touch-manipulation" style={{ color: textMuted }}>
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="h-[18px] w-[18px] sm:h-3.5 sm:w-3.5 shrink-0 accent-current"
              />
              <span>Share my details with {creatorName} ({replyWindow.toLowerCase()}).</span>
            </label>
          </motion.div>

          {/* Envelope pocket front */}
          <motion.svg
            aria-hidden="true"
            viewBox={`0 0 ${ENV_W} ${ENV_H}`}
            className="pointer-events-none absolute z-[3] overflow-visible"
            style={{ ...envelopeBox, height: ENV_H, opacity: envOpacity, y: envY }}
          >
            <clipPath id={`${svgId}-pocket`}>
              <path d={POCKET_PATH} />
            </clipPath>
            <path d={POCKET_PATH} strokeLinejoin="round" fill={envPaperFill} stroke={envStroke} />
            <rect
              x="0"
              y="0"
              width={ENV_W}
              height={ENV_H}
              fill="none"
              stroke={`url(#${svgId}-air)`}
              strokeWidth="9"
              clipPath={`url(#${svgId}-pocket)`}
              opacity="0.85"
            />
          </motion.svg>

          {/* Wax seal */}
          <motion.svg
            aria-hidden="true"
            viewBox={`0 0 ${SEAL_R * 2} ${SEAL_R * 2}`}
            className="pointer-events-none absolute z-[5] overflow-visible"
            style={{
              width: SEAL_R * 2,
              height: SEAL_R * 2,
              left: `calc(50% - ${SEAL_R}px)`,
              top: ENV_TOP + FLAP_H - SEAL_R - 4,
              scale: sealScale,
              opacity: seal,
            }}
          >
            <path d={SEAL_PATH} fill={dark ? '#F7F7F8' : '#111111'} />
            <circle cx={SEAL_R} cy={SEAL_R} r={SEAL_R - 6} fill="none" stroke={dark ? '#2A2A33' : '#3F3F46'} strokeWidth="1.5" />
            <path
              d={`M${SEAL_R - 5} ${SEAL_R + 0.5} l3.5 3.5 l6.5 -7`}
              fill="none"
              stroke={dark ? '#0B0B0E' : '#FFFFFF'}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </motion.svg>
        </motion.div>

        <motion.div
          className={cn(
            'flex flex-wrap items-center gap-3 pt-1',
            errorMsg ? 'justify-between' : 'justify-end',
          )}
          style={{ opacity: chrome }}
        >
          {errorMsg && (
            <span
              role="alert"
              className="inline-flex items-center gap-1.5 text-xs font-medium"
              style={{ color: textMain }}
            >
              <AlertCircle size={13} aria-hidden="true" />
              {errorMsg}
            </span>
          )}

          <button
            type="submit"
            disabled={phase !== 'compose'}
            className="cf-vid-btn-brand w-full sm:w-auto min-h-[48px] sm:min-h-0 px-5 py-3 sm:py-2.5 text-sm sm:text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer select-none disabled:opacity-50"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 16 16"
              className="size-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth={1.75}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="1.75" y="3.5" width="12.5" height="9" rx="1.5" />
              <path d="m2.25 4.25 5.75 4.25 5.75-4.25" />
            </svg>
            {phase === 'sending' ? 'Sealing & sending...' : 'Send project request'}
          </button>
        </motion.div>
      </form>

      {/* Postmark Sent Overlay */}
      <div
        inert={phase !== 'sent'}
        style={{
          backgroundColor: dark ? 'rgba(19,19,24,0.96)' : 'rgba(255,255,255,0.96)',
          borderRadius: '22px',
          color: textMain,
        }}
        className={cn(
          'absolute inset-0 z-10 flex flex-col items-center justify-center text-center p-6 transition-[opacity,transform] duration-300',
          phase === 'sent' ? 'opacity-100 translate-y-0' : 'pointer-events-none opacity-0 translate-y-2',
        )}
      >
        <svg viewBox="0 0 150 76" className="h-[72px] w-[144px] -rotate-6" fill="none" stroke="currentColor">
          <circle cx="38" cy="38" r="35" strokeWidth="1.75" opacity="0.85" />
          <circle cx="38" cy="38" r="28" strokeWidth="1" opacity="0.5" />
          <text x="38" y="35" textAnchor="middle" fontSize="12" fontWeight="600" letterSpacing="1.5" fill="currentColor" stroke="none">
            SENT
          </text>
          <text x="38" y="50" textAnchor="middle" fontSize="11" fill="currentColor" stroke="none" opacity="0.7">
            {sentOn}
          </text>
          {[22, 32, 42, 52].map((y) => (
            <path key={y} d={`M78 ${y} q8 -5 16 0 t16 0 t16 0 t16 0`} strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
          ))}
        </svg>
        <h3 className="cf-vid-heading text-lg mt-3">On its way</h3>
        <p className="text-xs mt-1 max-w-xs" style={{ color: textMuted }}>
          Thanks, {contactName}. Your request is logged in {creatorName}&apos;s Portfolio Requests dashboard.
        </p>
        <button
          ref={againRef}
          type="button"
          onClick={writeAnother}
          className="cf-vid-pill px-4 py-2 text-xs font-semibold mt-4 cursor-pointer"
        >
          Send another request
        </button>
      </div>
    </div>
  );
};

export default EnvelopeHireForm;
