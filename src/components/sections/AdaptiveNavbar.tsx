"use client";

import { usePublicCopy } from "@/hooks/usePublicCopy";
import { useIntroLifecycle } from "@/components/ui/IntroLifecycle";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import Image from "next/image";
import { Link, useRouter } from "@/i18n/navigation";
import { useLenis } from "lenis/react";
import { Menu, X } from "lucide-react";
import { getWhatsAppUrl } from "@/lib/contact";
import { MenuBurgerLottie } from "@/components/ui/menu-burger-lottie";
import { LanguageSwitcher } from "@/components/ui/LanguageSwitcher";
import { useLanguage } from "@/contexts/LanguageContext";
import styles from "./AdaptiveNavbar.module.css";
import { usePreviewShape } from "@/components/ui/ShapePreview";
import { WordmarkHexFloatToggle } from "@/components/ui/hex-float/HexFloatPreview";
import { cyclePreviewShape } from "@/lib/shape-preview";
import { ExperienceSoundToggle } from "@/components/experience/ScrollExperience";
import { hrefForTitle } from "@/lib/service-routes";
import { navScrollIntent } from "./nav-scroll";
import { galleryProjectProgress } from "./gallery-journey";
import { scrollEase } from "@/components/experience/scroll-policy";

const SCROLL_OFFSET = -88;
const HERO_THRESHOLD_RATIO = 0.62;
const GLASS_THRESHOLD = 2;


function firstWorkDestination(section: HTMLElement) {
  const runway = section.querySelector<HTMLElement>('[data-gallery-runway]');
  const stage = section.closest('[data-service-world]')?.querySelector<HTMLElement>(
    '[data-gallery-stage][data-walkthrough-pinned="true"]'
  );
  if (!runway || !stage) return window.scrollY + section.getBoundingClientRect().top + SCROLL_OFFSET;

  const bounds = runway.getBoundingClientRect();
  const rows = Number(stage.dataset.galleryRows) || 1;
  return window.scrollY + bounds.top + galleryProjectProgress(0, rows) * (bounds.height - innerHeight * .85);
}

const CARD_VARIANTS = {
  hidden: {
    opacity: 0,
    height: 0,
    transition: { duration: 0.32, ease: "easeInOut" as const, when: "afterChildren" as const },
  },
  show: {
    opacity: 1,
    height: "auto" as const,
    transition: { duration: 0.26, ease: "easeOut" as const, when: "beforeChildren" as const },
  },
};

const STAGGER_VARIANTS = {
  hidden: { transition: { staggerChildren: 0.045, staggerDirection: 1 as const } },
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.025 } },
};

const FLAT_LIST_VARIANTS = {
  hidden: {
    opacity: 0,
    height: 0,
    transition: {
      duration: 0.28,
      ease: "easeInOut" as const,
      when: "afterChildren" as const,
      staggerChildren: 0.04,
      staggerDirection: 1 as const,
    },
  },
  show: {
    opacity: 1,
    height: "auto" as const,
    transition: {
      duration: 0.24,
      ease: "easeOut" as const,
      when: "beforeChildren" as const,
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

const SERVICE_ITEM_VARIANTS = {
  hidden: { opacity: 0, y: -5, transition: { duration: 0.24, ease: "easeInOut" as const } },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: "easeOut" as const } },
};

const REDUCED_CARD_VARIANTS = {
  hidden: { opacity: 0, height: 0, transition: { duration: 0 } },
  show: { opacity: 1, height: "auto" as const, transition: { duration: 0 } },
};

const REDUCED_ITEM_VARIANTS = {
  hidden: { opacity: 0, transition: { duration: 0 } },
  show: { opacity: 1, transition: { duration: 0 } },
};

export type NavbarProps = {
  withSound?: boolean;
  shapeControl?: boolean;
  lightweightMenu?: boolean;
  sectionFallback?: boolean;
};

function LightweightMenuToggle({
  isOpen,
  onToggle,
}: {
  isOpen: boolean;
  onToggle: () => void;
}) {
  const tr = usePublicCopy();
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={isOpen}
      aria-label={tr("Toggle menu")}
      className="relative z-[60] flex min-h-11 min-w-11 touch-manipulation items-center justify-center rounded-lg transition-transform duration-150 active:scale-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/80 motion-reduce:transition-none"
    >
      {isOpen ? (
        <X className="h-6 w-6 text-current" aria-hidden />
      ) : (
        <Menu className="h-6 w-6 text-current" aria-hidden />
      )}
    </button>
  );
}

function LogoBadge({ control }: { control: boolean }) {
  const shape = usePreviewShape();
  const { locale } = useLanguage();
  const description = {
    original: "Original",
    hexagon: locale === "fr" ? "Hexagone sur pointe" : "Point-bottom hexagon",
    "hexagon-flat": locale === "fr" ? "Hexagone à base plate" : "Flat-bottom hexagon",
  }[shape];
  const badge = <span data-shape-badge data-badge-shape={control ? shape : undefined}>
    <Image src="/images/Icon.avif" alt="" width={40} height={40} sizes="40px" priority className={styles.brandIcon} />
  </span>;
  return control ? <button type="button" className={styles.shapeControl} data-logo-shape-control
    aria-label={locale === "fr" ? `Changer la forme du logo. ${description}` : `Cycle logo shape. ${description}`}
    onClick={cyclePreviewShape}>{badge}</button> : badge;
}

export default function AdaptiveNavbar({ lightweightMenu = false, sectionFallback = false, withSound = false, shapeControl = false }: NavbarProps) {
  const tr = usePublicCopy();
  const router = useRouter();
  const { released, revealing } = useIntroLifecycle();
  const introHeader = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = introHeader.current;
    node?.setAttribute("data-intro-header-mounted", "");
    return () => node?.removeAttribute("data-intro-header-mounted");
  }, []);
  const [isPastHero, setIsPastHero] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [expertiseOpen, setExpertiseOpen] = useState(false);
  const [mobileExpertiseOpen, setMobileExpertiseOpen] = useState(false);

  const { scrollY } = useScroll();
  // The announcement occupies the first 40px, then scrolls out naturally.
  const navTop = useTransform(scrollY, [0, 40], [40, 0]);
  const [lightSurface, setLightSurface] = useState(false);
  const motionPreference = useReducedMotion();
  const hydrated = useSyncExternalStore(() => () => {}, () => true, () => false);
  const reducedMotion = hydrated && Boolean(motionPreference);
  const { t } = useLanguage();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const lenis = useLenis() as any;

  const services: string[] = (t.services?.items ?? []).map((service: { title: string }) => service.title);
  const navLinks = [
    { label: t.nav.we, target: "about" },
    { label: t.nav.expertise, target: "services", hasDropdown: true },
    { label: t.nav.work, target: "work" },
    { label: t.nav.results, target: "testimonials" },
  ];
  const ctaLabel = t.nav.cta;
  const useLightweightMenu = lightweightMenu || reducedMotion;

  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const heroThresholdRef = useRef(600);
  const isPastHeroRef = useRef(false);
  const isScrolledRef = useRef(false);
  const isVisibleRef = useRef(true);
  const lastScrollRef = useRef(0);
  const directionStartRef = useRef(0);
  const isMobileOpenRef = useRef(false);
  const directionRef = useRef(0);

  const setNavVisible = (nextVisible: boolean) => {
    if (isVisibleRef.current === nextVisible) return;
    isVisibleRef.current = nextVisible;
    setIsVisible(nextVisible);
  };

  const syncThresholdState = (latest: number) => {
    const nextPastHero = latest > heroThresholdRef.current;
    if (nextPastHero !== isPastHeroRef.current) {
      isPastHeroRef.current = nextPastHero;
      setIsPastHero(nextPastHero);
      if (nextPastHero) setExpertiseOpen(false);
    }
  };

  const scrollToTarget = (target: string) => {
    const sectionId = target === "work" ? "selected-work" : target;
    const element = document.querySelector<HTMLElement>(`[data-nova-section="${target}"], #${sectionId}`);
    if (!element && !sectionFallback) return;

    if (!element) router.push(`/#${sectionId}`);
    else if (sectionId === "selected-work") {
      if (lenis) {
        lenis.scrollTo(firstWorkDestination(element), {
          duration: .75, lerp: 0, easing: scrollEase, userData: { navigation: true },
          onComplete: () => {
            // The opening can finish measuring while a fresh visitor is travelling.
            if (!element.isConnected) return;
            const settled = firstWorkDestination(element);
            if (Math.abs(settled - window.scrollY) > 2) {
              lenis.scrollTo(settled, { immediate: true, userData: { navigation: true } });
            }
          },
        });
      } else {
        window.scrollTo({ top: firstWorkDestination(element), behavior: reducedMotion ? "instant" : "smooth" });
      }
    }
    else if (lenis?.scrollTo) lenis.scrollTo(element, {
      offset: SCROLL_OFFSET, duration: .75, lerp: 0, easing: scrollEase,
      userData: { navigation: true },
    });
    else element.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });

    setIsMobileOpen(false);
    setMobileExpertiseOpen(false);
    setExpertiseOpen(false);
  };

  const goToService = (title: string) => {
    const href = hrefForTitle(title);
    if (!href) return scrollToTarget("services");
    setIsMobileOpen(false);
    setMobileExpertiseOpen(false);
    setExpertiseOpen(false);
    router.push(href);
  };

  const openNavCta = () => {
    setIsMobileOpen(false);
    setMobileExpertiseOpen(false);
    setExpertiseOpen(false);
    window.open(getWhatsAppUrl(), "_blank", "noopener,noreferrer");
  };

  const openExpertise = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    setExpertiseOpen(true);
  };

  const scheduleCloseExpertise = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setExpertiseOpen(false), 120);
  };

  useEffect(() => {
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, []);

  useEffect(() => {
    isMobileOpenRef.current = isMobileOpen;
  }, [isMobileOpen]);

  useEffect(() => {
    const updateHeroThreshold = () => {
      heroThresholdRef.current = window.innerHeight * HERO_THRESHOLD_RATIO;
      syncThresholdState(scrollY.get());
    };

    updateHeroThreshold();
    window.addEventListener("resize", updateHeroThreshold, { passive: true });
    return () => window.removeEventListener("resize", updateHeroThreshold);
  }, [scrollY]);

  useEffect(() => {
    if (isMobileOpen || expertiseOpen || mobileExpertiseOpen) setNavVisible(true);
  }, [isMobileOpen, expertiseOpen, mobileExpertiseOpen]);

  useMotionValueEvent(scrollY, "change", (latest) => {
    const previous = lastScrollRef.current;
    lastScrollRef.current = latest;

    syncThresholdState(latest);

    if (latest <= 64 || isMobileOpenRef.current || (introHeader.current?.contains(document.activeElement) && document.activeElement?.matches(":focus-visible")) || expertiseOpen || mobileExpertiseOpen) {
      directionStartRef.current = latest;
      setNavVisible(true);
      return;
    }

    const intent = navScrollIntent(previous, latest, directionRef.current, directionStartRef.current);
    directionRef.current = intent.direction;
    directionStartRef.current = intent.origin;
    if (intent.visible !== undefined) setNavVisible(intent.visible);
  });

  useEffect(() => {
    let frame = 0;
    const sample = () => {
      frame = 0;
      // The opening wrapper also contains the film and cards. Follow the
      // actual hero surface, including its authored fade and static fallback.
      const hero = document.querySelector<HTMLElement>("[data-opening-hero]");
      const heroBounds = hero?.getBoundingClientRect();
      const heroStyle = hero ? getComputedStyle(hero) : null;
      const heroVisible = !!heroBounds && heroBounds.bottom > 0 && heroBounds.top < innerHeight &&
        heroStyle?.visibility !== "hidden" && Number(heroStyle?.opacity ?? 1) > .001;
      const nextScrolled = scrollY.get() > GLASS_THRESHOLD && !heroVisible;
      if (nextScrolled !== isScrolledRef.current) {
        isScrolledRef.current = nextScrolled;
        setIsScrolled(nextScrolled);
      }
      // The opening stays white even when a cream card passes under the nav.
      // Follow the section surface, rather than individual images and cards.
      const surfaces = Array.from(document.querySelectorAll<HTMLElement>("[data-nav-surface]"));
      const active = surfaces.reverse().find(node => {
        const bounds = node.getBoundingClientRect();
        return bounds.top <= 38 && bounds.bottom > 38 && getComputedStyle(node).visibility !== "hidden";
      });
      if (active) { setLightSurface(active.dataset.navSurface === "light"); return; }
      // Other pages already declare their editorial surface.
      const section = Array.from(document.querySelectorAll<HTMLElement>("[data-art-directed]")).reverse().find(node => {
        const bounds = node.getBoundingClientRect();
        return bounds.top <= 38 && bounds.bottom > 38;
      });
      if (section) { setLightSurface(section.dataset.artDirected === "light"); return; }
      setLightSurface(false);
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(sample); };
    const unsubscribe = scrollY.on("change", schedule);
    window.addEventListener("resize", schedule);
    window.addEventListener("pageshow", schedule);
    window.addEventListener("lionovart:splash-complete", schedule);
    window.addEventListener("lionovart:hero-visibility", schedule);
    schedule();
    return () => {
      unsubscribe(); cancelAnimationFrame(frame);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("pageshow", schedule);
      window.removeEventListener("lionovart:splash-complete", schedule);
      window.removeEventListener("lionovart:hero-visibility", schedule);
    };
  }, [scrollY]);

  const heroMode = !isPastHero;
  const cardVariants = reducedMotion ? REDUCED_CARD_VARIANTS : CARD_VARIANTS;
  const flatListVariants = reducedMotion ? REDUCED_CARD_VARIANTS : FLAT_LIST_VARIANTS;
  const itemVariants = reducedMotion ? REDUCED_ITEM_VARIANTS : SERVICE_ITEM_VARIANTS;

  return (
    <motion.div
      className="fixed top-0 left-0 right-0 z-50 flex justify-center"
      style={{ top: navTop }}
      data-nav-visible={isVisible}
      data-nav-tone={lightSurface || isMobileOpen ? "light" : "dark"}
      animate={{ y: isVisible ? 0 : "-170%" }}
      transition={{ duration: reducedMotion ? 0 : 0.32, ease: [0.4, 0, 0.2, 1] }}
      onFocusCapture={() => setNavVisible(true)}
    >
      <div
        className={styles.shell}
        ref={introHeader}
        data-nav-state={heroMode ? "expanded" : "compact"}
        data-nav-glass={isScrolled ? "active" : "inactive"}
      >
        <motion.header
          initial={reducedMotion ? false : { opacity: 0, y: -14 }}
          animate={released || revealing ? { opacity: 1, y: 0 } : { opacity: 0, y: -14 }}
          transition={{ duration: reducedMotion ? 0 : revealing ? .82 : .42, ease: "easeOut" }}
          className={`relative w-full ${styles.header}`}
        >
          <div aria-hidden className={styles.glass} />

          <div className="relative mx-auto flex w-full items-center justify-between px-5 py-3 sm:px-8 xl:px-12 xl:py-4">
            {shapeControl ? <div data-nav-logo className={styles.wordmark}>
              <LogoBadge control />
              <WordmarkHexFloatToggle />
            </div> : <Link href="/" aria-label="LIONOVART home" data-nav-logo className={styles.wordmark}>
              <LogoBadge control={false} />
              <span>LIONOVART</span>
            </Link>}

            <AnimatePresence initial={false}>
              {heroMode && (
                <motion.div
                  key="desktop-links"
                  className="hidden flex-1 items-center justify-center px-8 xl:flex"
                  initial={{ opacity: 1 }}
                  exit={{ opacity: 0, transition: { duration: reducedMotion ? 0 : 0.18 } }}
                >
                  <ul className="flex items-center justify-start gap-7 2xl:gap-8">
                    {navLinks.map((link) => (
                      <li
                        key={link.target}
                        className="relative"
                        onMouseEnter={link.hasDropdown ? openExpertise : undefined}
                        onMouseLeave={link.hasDropdown ? scheduleCloseExpertise : undefined}
                      >
                        <button
                          type="button"
                          onClick={() => scrollToTarget(link.target)}
                          aria-expanded={link.hasDropdown ? expertiseOpen : undefined}
                          className="group relative flex items-center gap-1 text-[13px] font-semibold uppercase tracking-[0.15em] text-current transition-opacity hover:opacity-70"
                        >
                          {link.label}
                          {link.hasDropdown && (
                            <svg
                              width="10"
                              height="10"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              className={`transition-transform duration-200 motion-reduce:transition-none ${expertiseOpen ? "rotate-180" : ""}`}
                              aria-hidden="true"
                            >
                              <path d="m6 9 6 6 6-6" />
                            </svg>
                          )}
                          <span className="absolute -bottom-1.5 left-0 h-[2px] w-full origin-left scale-x-0 bg-current transition-transform duration-300 group-hover:scale-x-100 motion-reduce:transition-none" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-1 items-center justify-end gap-2 xl:gap-5">

              <AnimatePresence initial={false}>
                {heroMode && (
                  <motion.div
                    key="lang-hero"
                    className="hidden xl:block"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: reducedMotion ? 0 : 0.2 }}
                  >
                    <LanguageSwitcher isHeroMode={!lightSurface && !isMobileOpen} />
                  </motion.div>
                )}
              </AnimatePresence>

              {withSound && <ExperienceSoundToggle />}
              {useLightweightMenu ? (
                <LightweightMenuToggle
                  isOpen={isMobileOpen}
                  onToggle={() => setIsMobileOpen((value) => !value)}
                />
              ) : (
                <MenuBurgerLottie
                  className={lightSurface || isMobileOpen ? styles.darkMenu : undefined}
                  isOpen={isMobileOpen}
                  onToggle={() => setIsMobileOpen((value) => !value)}
                />
              )}
            </div>
          </div>
        </motion.header>

        <AnimatePresence>
          {expertiseOpen && heroMode && services.length > 0 && (
            <motion.div
              key="expertise-band"
              initial="hidden"
              animate="show"
              exit="hidden"
              variants={cardVariants}
              onMouseEnter={openExpertise}
              onMouseLeave={scheduleCloseExpertise}
              className={`absolute left-[15%] right-[15%] top-0 -z-10 hidden overflow-hidden xl:block ${styles.panelGlass}`}
            >
              <motion.div
                variants={reducedMotion ? undefined : STAGGER_VARIANTS}
                className="mx-auto grid max-w-[700px] grid-cols-2 gap-2 px-8 pb-9 pt-[92px]"
              >
                {services.map((title) => (
                  <motion.button
                    key={title}
                    variants={itemVariants}
                    type="button"
                    onClick={() => goToService(title)}
                    className="rounded-xl px-5 py-4 text-left text-[17px] font-semibold tracking-wide text-black/75 transition-colors hover:bg-black/[0.05] hover:text-black"
                  >
                    {title}
                  </motion.button>
                ))}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {isMobileOpen && (
            <motion.div
              initial={reducedMotion ? { opacity: 0 } : { y: "-100%", opacity: 0.98 }}
              animate={{ y: 0, opacity: 1 }}
              exit={reducedMotion ? { opacity: 0 } : { y: "-100%", opacity: 0.98 }}
              transition={{ duration: reducedMotion ? 0 : 0.3, ease: [0.4, 0, 0.2, 1] }}
              className={`absolute top-0 -z-10 ${styles.menuPanel} ${styles.panelGlass}`}
            >

              <nav className="flex flex-col items-center justify-center gap-5 px-6 pb-8 pt-[78px] xl:flex-row xl:gap-x-6 xl:pt-[84px]">
                {navLinks.map((link, index) => (
                  <motion.div
                    key={link.target}
                    initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                    animate={released ? { opacity: 1, y: 0 } : { opacity: 0, y: -14 }}
                    exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                    transition={{ duration: reducedMotion ? 0 : 0.18, delay: reducedMotion ? 0 : index * 0.045 }}
                    className="flex flex-col items-center"
                    onMouseEnter={link.hasDropdown ? () => setMobileExpertiseOpen(true) : undefined}
                    onMouseLeave={link.hasDropdown ? () => setMobileExpertiseOpen(false) : undefined}
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => scrollToTarget(link.target)}
                        className="group relative flex items-center whitespace-nowrap py-1.5 text-[15px] font-semibold uppercase tracking-[0.12em] text-black/70 transition-colors hover:text-black"
                      >
                        {link.label}
                        <span className="absolute bottom-0 left-0 right-0 h-[1.5px] origin-left scale-x-0 bg-black/70 transition-transform duration-200 group-hover:scale-x-100 motion-reduce:transition-none" />
                      </button>

                      {link.hasDropdown && (
                        <button
                          type="button"
                          onClick={() => setMobileExpertiseOpen((value) => !value)}
                          aria-label={tr("Toggle expertise list")}
                          aria-expanded={mobileExpertiseOpen}
                          className="flex min-h-11 min-w-11 items-center justify-center text-black/60 transition-colors hover:text-black"
                        >
                          <svg
                            width="12"
                            height="12"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className={`transition-transform duration-200 motion-reduce:transition-none ${mobileExpertiseOpen ? "rotate-180" : ""}`}
                            aria-hidden="true"
                          >
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </button>
                      )}
                    </div>

                    <AnimatePresence>
                      {link.hasDropdown && mobileExpertiseOpen && (
                        <motion.div
                          initial="hidden"
                          animate="show"
                          exit="hidden"
                          variants={flatListVariants}
                          className="flex flex-col items-center gap-2 overflow-hidden"
                        >
                          {services.map((title) => (
                            <motion.button
                              key={title}
                              variants={itemVariants}
                              type="button"
                              onClick={() => goToService(title)}
                              className="min-h-11 px-2 text-[15px] font-semibold tracking-wide text-black/65 transition-colors hover:text-black"
                            >
                              {title}
                            </motion.button>
                          ))}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                ))}

                <motion.div
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                  animate={released ? { opacity: 1, y: 0 } : { opacity: 0, y: -14 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.2,
                    delay: reducedMotion ? 0 : navLinks.length * 0.045,
                  }}
                  className="flex w-full justify-center xl:w-auto"
                >
                  <button
                    type="button"
                    onClick={openNavCta}
                    className="min-h-11 w-full rounded-full bg-brand-red px-6 py-2.5 text-[0.8125rem] font-bold uppercase tracking-[0.08em] text-white transition-colors hover:bg-[#c8121f] xl:w-auto"
                  >
                    {ctaLabel}
                  </button>
                </motion.div>

                <motion.div
                  initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                  animate={released ? { opacity: 1, y: 0 } : { opacity: 0, y: -14 }}
                  exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 5 }}
                  transition={{
                    duration: reducedMotion ? 0 : 0.18,
                    delay: reducedMotion ? 0 : (navLinks.length + 1) * 0.045,
                  }}
                  className="flex w-full justify-center"
                >
                  <LanguageSwitcher isHeroMode={false} inMenu />
                </motion.div>

              </nav>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
