"use client";

import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useIntroLifecycle } from "@/components/ui/IntroLifecycle";
import { liquidMetalMaterial, liquidMetalPixelBudget } from "./liquid-metal-material";
import { useEffect, useRef, useState } from "react";
import { Link } from "@/i18n/navigation";
import { CONTACT_EMAIL } from "@/lib/contact";
import { AnimatePresence, motion, useInView, useMotionValue, useMotionValueEvent, useReducedMotion } from "framer-motion";
import { useDecorativeMotion } from "@/hooks/useDecorativeMotion";
import { liquidMetalFragmentShader, ShaderMount } from "@paper-design/shaders";
import { useLionJourney } from "@/components/sections/lion-journey/LionJourney";
import { FUNNEL_EVENT, trackFunnelEvent } from "@/lib/funnel-events";

type Step = "closed" | "website" | "contact" | "done";
export default function HeroSitePeek() {
  const tr = usePublicCopy();
  const { released } = useIntroLifecycle();
  const journey = useLionJourney();
  const setPaused = journey?.setDialogOpen;
  const [step, setStep] = useState<Step>("closed");
  const [website, setWebsite] = useState("");
  const [contact, setContact] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const restoreFocus = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const shader = useRef<HTMLDivElement>(null);
  const rim = useRef<ShaderMount | null>(null);
  const shaderFailed = useRef(false);
  const request = useRef<AbortController | null>(null);
  const reduced = useReducedMotion();
  const visible = useInView(host, { amount: .01 });
  const fallbackProgress = useMotionValue(0);
  const openingProgress = journey?.openingProgress ?? fallbackProgress;
  const [chapterVisible, setChapterVisible] = useState(() => openingProgress.get() < .26 / 1.6);
  useMotionValueEvent(openingProgress, "change", p => setChapterVisible(p < .26 / 1.6));
  // The pinned hero remains geometrically in view after its authored fade.
  const { available, running } = useDecorativeMotion(visible && chapterVisible && released && step === "closed");
  const hasRim = available && step === "closed";
  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => () => setPaused?.(false), [setPaused]);
  useEffect(() => {
    const surface = shader.current;
    if (!surface) return;
    const useFallback = () => {
      shaderFailed.current = true;
      rim.current?.dispose();
      rim.current = null;
    };
    surface.addEventListener('webglcontextlost', useFallback, { capture: true });
    return () => {
      surface.removeEventListener('webglcontextlost', useFallback, { capture: true });
      rim.current?.dispose();
      rim.current = null;
    };
  }, [hasRim]);
  useEffect(() => {
    const surface = shader.current;
    if (!surface || !hasRim || shaderFailed.current) return;
    if (!rim.current && running) {
      try {
        rim.current = new ShaderMount(surface, liquidMetalFragmentShader, liquidMetalMaterial,
          { antialias: false, powerPreference: 'low-power' }, .6, 0, 1.5, liquidMetalPixelBudget);
      } catch {
        shaderFailed.current = true;
        surface.replaceChildren();
      }
    }
    rim.current?.setSpeed(running ? .6 : 0);
  }, [hasRim, running]);
  const changeStep = (next: Step) => { setError(""); setStep(next); };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (loading) return;
    if (step === "website") {
      try {
        const url = new URL(/^https?:\/\//i.test(website.trim()) ? website.trim() : `https://${website.trim()}`);
        if (!/^https?:$/.test(url.protocol) || !url.hostname.includes(".") || url.username || url.password) throw new Error();
        setWebsite(url.toString()); changeStep("contact");
      } catch { setError(tr("Enter your website, like yourbrand.com.")); }
      return;
    }
    const value = contact.trim();
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    const digits = value.replace(/\D/g, "").length;
    const isPhone = /^\+?[\d\s().-]+$/.test(value) && digits >= 7 && digits <= 15;
    if (!isEmail && !isPhone) { setError(tr("Add an email or a phone number with your country code.")); return; }
    setLoading(true); setError("");
    request.current = new AbortController();
    try {
      const response = await fetch("/api/strategist/lead", {
        method: "POST", headers: { "Content-Type": "application/json" },
        signal: AbortSignal.any([request.current.signal, AbortSignal.timeout(15000)]),
        body: JSON.stringify({ name: new URL(website).hostname, website_url: website, contact: value, contact_type: isEmail ? "email" : "phone", source: "hero_website", project_summary: "Website introduction from the homepage." }),
      });
      const data = await response.json();
      if (!response.ok || data.saved !== true) throw new Error();
      changeStep("done");
      trackFunnelEvent(FUNNEL_EVENT.HERO_PEEK_SUBMITTED, { ok: true });
    } catch {
      if (request.current?.signal.aborted) return;
      setError(tr("Your details haven't been saved. Try again or contact us."));
      trackFunnelEvent(FUNNEL_EVENT.HERO_PEEK_SUBMITTED, { ok: false });
    } finally { setLoading(false); }
  };
  const close = () => { restoreFocus.current = true; changeStep("closed"); };
  const expanded = step !== "closed";
  return <div ref={host} className="hero-invitation" data-trail-preserve-palette
    onKeyDown={event => { if (event.key === "Escape" && expanded && !loading) { event.preventDefault(); close(); } }}
    onFocusCapture={() => setPaused?.(true)}
    onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused?.(false); }}>
    <div ref={journey?.cta} data-hex-metal-available={hasRim} data-hex-metal-active={running} className={`hero-capsule ${expanded ? "hero-capsule-open" : ""} ${step === "done" ? "hero-capsule-done" : ""}`}>
      {hasRim && <div ref={shader} className="hero-capsule-metal" aria-hidden="true" />}
      <div className="hero-capsule-interior" aria-hidden="true" />
      <AnimatePresence initial={false} mode="wait">
        {step === "closed" ? <motion.button key="invitation" type="button" className="hero-capsule-trigger"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.12 }}
          onAnimationComplete={() => { if (restoreFocus.current) host.current?.querySelector<HTMLButtonElement>(".hero-capsule-trigger")?.focus({ preventScroll: true }); restoreFocus.current = false; }}
          onClick={() => changeStep("website")}>{tr("Get your audit")}
        </motion.button> : step === "done" ? <motion.div key="done" className="hero-form-success" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
          onAnimationComplete={() => host.current?.querySelector<HTMLElement>(".hero-form-success p")?.focus({ preventScroll: true })}>
          <p role="status" tabIndex={-1}>{tr("Your introduction is with us.")}</p>
          <Link href={`/audit?website=${encodeURIComponent(website)}`}>{tr("Tell us what comes next ↗")}</Link>
        </motion.div> : <motion.form key="fields" onSubmit={submit} noValidate aria-busy={loading} className="hero-capsule-form"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: reduced ? 0 : 0.18 }}>
          <label className="sr-only" htmlFor="hero-introduction">{step === "website" ? tr("Your website") : tr("Email or phone number")}</label>
          <motion.input ref={input} key={step} id="hero-introduction" type="text" inputMode={step === "website" ? "url" : "text"}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: reduced ? 0 : 0.18 }}
            onAnimationComplete={() => input.current?.focus({ preventScroll: true })}
            autoComplete={step === "website" ? "url" : "off"} autoCapitalize="none" spellCheck={false}
            maxLength={step === "website" ? 2048 : 254} disabled={loading}
            value={step === "website" ? website : contact} placeholder={step === "website" ? tr("Your website") : tr("Email or phone number")}
            onChange={event => { (step === "website" ? setWebsite : setContact)(event.target.value); setError(""); }}
            aria-invalid={!!error} aria-describedby={error ? "hero-intro-error" : undefined} />
          <button type="button" className="hero-capsule-dismiss" disabled={loading} onClick={close} aria-label={tr("Close")}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
              <path d="m6 6 12 12M18 6 6 18" />
            </svg>
          </button>
          <button type="submit" disabled={loading} aria-label={step === "website" ? tr("Continue to contact details") : tr("Send your introduction")}>{loading ? "…" : "→"}</button>
        </motion.form>}
      </AnimatePresence>
    </div>
    {step === "contact" && <div className="hero-capsule-meta">
      <button type="button" disabled={loading} onClick={() => changeStep("website")}>{tr("← Website")}</button>
    </div>}
    {error && <p id="hero-intro-error" role="alert" className="hero-form-error">{error} {step === "contact" && <a href={`mailto:${CONTACT_EMAIL}`}>{tr("Contact us ↗")}</a>}</p>}
    <span role="status" className="sr-only">{loading ? tr("Sending your introduction") : ""}</span>
  </div>;
}
