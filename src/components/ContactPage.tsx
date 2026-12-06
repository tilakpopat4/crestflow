import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { FernlyMagneticButton } from './ui/fernly-matte';
import {
  getLegalTheme,
  LegalDocumentShell,
  LegalGrievanceCard,
} from './legal/MonochromeLegalPrimitives';

interface ContactPageProps {
  dark?: boolean;
  embedded?: boolean;
}

/**
 * Monochrome editorial Contact & Grievance page with matte inputs, Turnstile support, and API/mailto fallback.
 */
export default function ContactPage({ dark = false, embedded = false }: ContactPageProps) {
  const t = getLegalTheme(dark);
  const siteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY as string | undefined;
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [turnstileToken, setTurnstileToken] = useState('');
  const widgetRef = useRef<HTMLDivElement>(null);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!siteKey || !widgetRef.current) return;
    let mounted = true;
    const renderWidget = () => {
      if (mounted && (window as any).turnstile && widgetRef.current) {
        widgetRef.current.innerHTML = '';
        (window as any).turnstile.render(widgetRef.current, {
          sitekey: siteKey,
          theme: dark ? 'dark' : 'light',
          callback: (tok: string) => setTurnstileToken(tok),
        });
      }
    };
    if ((window as any).turnstile) {
      renderWidget();
    } else {
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.onload = renderWidget;
      document.head.appendChild(script);
    }
    return () => {
      mounted = false;
    };
  }, [siteKey, dark]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};

    if (!name.trim()) newErrors.name = 'Please provide your name.';
    if (!email.trim()) {
      newErrors.email = 'Please provide your email address.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      newErrors.email = 'Please provide a valid email address.';
    }
    if (!subject.trim()) newErrors.subject = 'Please enter a subject.';
    if (!message.trim()) newErrors.message = 'Please enter your message.';
    if (siteKey && !turnstileToken) {
      newErrors.turnstile = 'Please complete the human verification check.';
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }

    setErrors({});
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch('/api/notify/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderName: name.trim(),
          senderEmail: email.trim(),
          subject: subject.trim(),
          message: message.trim(),
          turnstileToken,
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server responded with ${res.status}`);
      }

      setIsSubmitted(true);
      setName('');
      setEmail('');
      setSubject('');
      setMessage('');
    } catch (err: any) {
      console.warn('API submission failed, falling back to mailto:', err);
      const supportEmail = 'support.crestflow@gmail.com';
      const emailSubject = encodeURIComponent(`[CrestFlow Contact] ${subject.trim()}`);
      const emailBody = encodeURIComponent(
        `Name: ${name.trim()}\nEmail: ${email.trim()}\n\nMessage:\n${message.trim()}`,
      );
      window.location.href = `mailto:${supportEmail}?subject=${emailSubject}&body=${emailBody}`;
      setSubmitError('Message forwarded to your mail client.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const formContent = (
    <form onSubmit={handleSubmit} noValidate className="space-y-4">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="contact-name" className={`text-xs font-medium ${t.label}`}>
          Name
        </label>
        <input
          id="contact-name"
          type="text"
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
          }}
          placeholder="Your full name"
          aria-invalid={Boolean(errors.name)}
          className="cf-matte-input h-11 w-full rounded-[12px] px-3.5 text-sm"
        />
        {errors.name && <p className={`text-xs font-medium ${t.strong}`}>{errors.name}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="contact-email" className={`text-xs font-medium ${t.label}`}>
          Email
        </label>
        <input
          id="contact-email"
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
          }}
          placeholder="name@example.com"
          aria-invalid={Boolean(errors.email)}
          className="cf-matte-input h-11 w-full rounded-[12px] px-3.5 text-sm"
        />
        {errors.email && <p className={`text-xs font-medium ${t.strong}`}>{errors.email}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="contact-subject" className={`text-xs font-medium ${t.label}`}>
          Subject
        </label>
        <input
          id="contact-subject"
          type="text"
          value={subject}
          onChange={(e) => {
            setSubject(e.target.value);
            if (errors.subject) setErrors((prev) => ({ ...prev, subject: '' }));
          }}
          placeholder="How can we help?"
          aria-invalid={Boolean(errors.subject)}
          className="cf-matte-input h-11 w-full rounded-[12px] px-3.5 text-sm"
        />
        {errors.subject && <p className={`text-xs font-medium ${t.strong}`}>{errors.subject}</p>}
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="contact-message" className={`text-xs font-medium ${t.label}`}>
          Message
        </label>
        <textarea
          id="contact-message"
          rows={5}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (errors.message) setErrors((prev) => ({ ...prev, message: '' }));
          }}
          placeholder="Describe your question or issue in detail..."
          aria-invalid={Boolean(errors.message)}
          className="cf-matte-input w-full rounded-[12px] px-3.5 py-3 text-sm resize-y"
        />
        {errors.message && <p className={`text-xs font-medium ${t.strong}`}>{errors.message}</p>}
      </div>

      {isSubmitted && (
        <div className={`rounded-[14px] p-4 text-xs sm:text-sm flex items-start gap-2.5 ${t.softCard}`}>
          <CheckCircle2 className={`size-4 shrink-0 mt-0.5 ${t.strong}`} aria-hidden="true" />
          <div>
            <span className={`font-semibold block mb-0.5 ${t.strong}`}>Message Sent</span>
            <p className={t.body}>
              Thank you for contacting CrestFlow. Our team will respond within 24–48 working hours.
            </p>
          </div>
        </div>
      )}

      {submitError && !isSubmitted && (
        <div className={`rounded-[14px] p-3.5 text-xs ${t.softCard}`}>
          <span className={t.body}>{submitError}</span>
        </div>
      )}

      {siteKey && (
        <div>
          <div ref={widgetRef} />
          {errors.turnstile && <p className={`text-xs font-medium mt-1 ${t.strong}`}>{errors.turnstile}</p>}
        </div>
      )}

      <div className="pt-1">
        <FernlyMagneticButton
          type="submit"
          variant="primary"
          dark={dark}
          disabled={isSubmitting}
          className="w-full sm:w-auto px-7 text-sm font-semibold"
        >
          {isSubmitting ? 'Sending...' : 'Send Message'}
        </FernlyMagneticButton>
      </div>
    </form>
  );

  const infoPanel = <LegalGrievanceCard dark={dark} singleColumn={!embedded} hideContactLink />;

  return (
    <LegalDocumentShell
      eyebrow="Support · Contact Us"
      title="Contact Us"
      subtitle="Have a question, billing inquiry, or feedback on CrestFlow? Send a direct note to our team."
      dark={dark}
      embedded={embedded}
    >
      {embedded ? (
        <div className="space-y-6">
          {formContent}
          {infoPanel}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7">{formContent}</div>
          <div className="lg:col-span-5">{infoPanel}</div>
        </div>
      )}
    </LegalDocumentShell>
  );
}
