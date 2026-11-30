import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring, useReducedMotion } from 'framer-motion';
import MagicButton from '../components/MagicButton';
import LiquidGlassFooter from '../components/LiquidGlassFooter';
import { useAuth } from '../context/AuthContext';

interface LandingPageProps {
  onOpenAuth: (mode: 'login' | 'register') => void;
}

// ── Easing & Count-Up ─────────────────────────────────────────────────────────
function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function useCountUp(
  ref: React.RefObject<HTMLSpanElement | null>,
  target: number,
  decimals: number,
  suffix: string,
  duration: number,
  delay: number
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    let startTime: number | null = null;
    let animId: number;
    let timerId: ReturnType<typeof setTimeout>;

    function tick(now: number) {
      if (startTime === null) startTime = now;
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = easeOutCubic(progress);
      const value = eased * target;

      if (el) {
        el.textContent = value.toFixed(decimals) + suffix;
      }

      if (progress < 1) {
        animId = requestAnimationFrame(tick);
      } else if (el) {
        el.textContent = target.toFixed(decimals) + suffix;
      }
    }

    timerId = setTimeout(() => {
      animId = requestAnimationFrame(tick);
    }, delay);

    return () => {
      clearTimeout(timerId);
      cancelAnimationFrame(animId);
    };
  }, [ref, target, decimals, suffix, duration, delay]);
}

// ── Stat Item Component ───────────────────────────────────────────────────────
interface StatProps {
  icon: string;
  target: number;
  decimals: number;
  suffix: string;
  label: string;
  index: number;
  hideValue?: boolean;
}

const StatItem: React.FC<StatProps> = ({ icon, target, decimals, suffix, label, index, hideValue }) => {
  const ref = useRef<HTMLSpanElement>(null);
  useCountUp(ref, target, decimals, suffix, 1500 + index * 80, 480 + index * 90);

  return (
    <div className="lp-stat">
      <span className="lp-stat-icon">{icon}</span>
      <div className="lp-stat-body">
        {/* Label is the hero */}
        <span className="lp-stat-label">{label}</span>
        {/* Value is secondary — omit when hideValue */}
        {!hideValue && (
          <span ref={ref} className="lp-stat-value">
            {(0).toFixed(decimals) + suffix}
          </span>
        )}
      </div>
    </div>
  );
};

// ── BeUI 3D Tilt Card (beui.dev/components/motion/tilt-card) ─────────────────
const SPRING_MOUSE = { stiffness: 280, damping: 24, mass: 0.1 };

export interface TiltCardProps {
  children: React.ReactNode;
  max?: number;
  glare?: boolean;
  className?: string;
  dataTarget?: string;
}

export function TiltCard({ children, max = 10, glare = true, className, dataTarget }: TiltCardProps) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const enabled = !reduce;
  const rx = useMotionValue(0);
  const ry = useMotionValue(0);
  const gx = useMotionValue(50);
  const gy = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const srx = useSpring(rx, SPRING_MOUSE);
  const sry = useSpring(ry, SPRING_MOUSE);
  const sgOpacity = useSpring(glareOpacity, { stiffness: 260, damping: 28 });

  const onMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el || !enabled) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    ry.set((px - 0.5) * max);
    rx.set((0.5 - py) * max);
    gx.set(px * 100);
    gy.set(py * 100);
    glareOpacity.set(0.35);
  };

  const onLeave = () => {
    rx.set(0);
    ry.set(0);
    glareOpacity.set(0);
  };

  const transform = useMotionTemplate`perspective(1000px) rotateX(${srx}deg) rotateY(${sry}deg)`;
  const glareBg = useMotionTemplate`radial-gradient(circle at ${gx}% ${gy}%, rgba(255, 255, 255, 0.85) 0%, rgba(255, 255, 255, 0.2) 35%, transparent 65%)`;

  return (
    <div className="feature-card-wrapper">
      <motion.div
        ref={ref}
        onMouseMove={onMove}
        onMouseLeave={onLeave}
        style={{ transform, transformStyle: 'preserve-3d' }}
        className={`feature-card ${className || ''}`}
        data-feature-target={dataTarget}
      >
        {children}
        {glare && enabled ? (
          <motion.div
            aria-hidden
            style={{ background: glareBg, opacity: sgOpacity }}
            className="feature-card-glare"
          />
        ) : null}
      </motion.div>
    </div>
  );
}

// ── Main Landing Page ─────────────────────────────────────────────────────────
const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth }) => {
  const { loginAsDemo } = useAuth();
  const menuRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const burgerRef = useRef<HTMLButtonElement>(null);
  const isOpen = useRef(false);

  // Problem section refs for animation & parallax
  const problemContentRef = useRef<HTMLDivElement>(null);
  const problemVisualRef = useRef<HTMLDivElement>(null);
  const docStackRef = useRef<HTMLDivElement>(null);
  const pill1Ref = useRef<HTMLDivElement>(null);
  const pill2Ref = useRef<HTMLDivElement>(null);
  const pill3Ref = useRef<HTMLDivElement>(null);
  const pill4Ref = useRef<HTMLDivElement>(null);

  // Clarity section (Section 03) refs for animation & parallax
  const clarityIntroRef = useRef<HTMLDivElement>(null);
  const productShowcaseRef = useRef<HTMLDivElement>(null);
  const outerPill1Ref = useRef<HTMLDivElement>(null);
  const outerPill2Ref = useRef<HTMLDivElement>(null);
  const outerPill3Ref = useRef<HTMLDivElement>(null);

  // How It Works (Section 04) refs for animation
  const howIntroRef = useRef<HTMLDivElement>(null);
  const howVisualRef = useRef<HTMLDivElement>(null);
  const howProcessRef = useRef<HTMLDivElement>(null);
  const featureSectionRef = useRef<HTMLElement>(null);

  // Section 06 Trust / Proof refs
  const proofSectionRef = useRef<HTMLElement>(null);
  const proofDataRef = useRef<HTMLDivElement>(null);
  const proofWaveBackRef = useRef<HTMLDivElement>(null);
  const proofWaveFrontRef = useRef<HTMLDivElement>(null);

  // Section 07 FAQ ref & state
  const faqSectionRef = useRef<HTMLElement>(null);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(null);

  // Section 08 Final CTA refs
  const finalCtaSectionRef = useRef<HTMLElement>(null);
  const finalCtaDataRef = useRef<HTMLDivElement>(null);
  const finalCtaWaveBackRef = useRef<HTMLDivElement>(null);
  const finalCtaWaveFrontRef = useRef<HTMLDivElement>(null);

  // Section 09 Footer ref
  const footerRef = useRef<HTMLElement>(null);

  const openMenu = () => {
    isOpen.current = true;
    burgerRef.current?.setAttribute('aria-expanded', 'true');
    menuRef.current?.removeAttribute('hidden');
    overlayRef.current?.removeAttribute('hidden');
    document.body.classList.add('lp-menu-open');
  };

  const closeMenu = () => {
    isOpen.current = false;
    burgerRef.current?.setAttribute('aria-expanded', 'false');
    menuRef.current?.setAttribute('hidden', '');
    overlayRef.current?.setAttribute('hidden', '');
    document.body.classList.remove('lp-menu-open');
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && isOpen.current) closeMenu(); };
    const onResize = () => { if (window.innerWidth > 720 && isOpen.current) closeMenu(); };
    document.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);

    // Problem section intersection observer
    const contentEl = problemContentRef.current;
    const visualEl = problemVisualRef.current;
    let problemObserver: IntersectionObserver | null = null;

    if (contentEl && visualEl) {
      problemObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              contentEl.classList.add('in-view');
              visualEl.classList.add('in-view');
              problemObserver?.disconnect();
            }
          });
        },
        { threshold: 0.15 }
      );
      problemObserver.observe(contentEl);
    }

    // Section 03 Clarity intersection observer
    const clarityIntroEl = clarityIntroRef.current;
    const productShowcaseEl = productShowcaseRef.current;
    let clarityObserver: IntersectionObserver | null = null;

    if (clarityIntroEl || productShowcaseEl) {
      clarityObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              if (clarityIntroEl) clarityIntroEl.classList.add('in-view');
              if (productShowcaseEl) productShowcaseEl.classList.add('in-view');
              clarityObserver?.disconnect();
            }
          });
        },
        { threshold: 0.12 }
      );
      if (clarityIntroEl) clarityObserver.observe(clarityIntroEl);
      else if (productShowcaseEl) clarityObserver.observe(productShowcaseEl);
    }

    // Section 04 How It Works intersection observer
    const howIntroEl = howIntroRef.current;
    const howVisualEl = howVisualRef.current;
    const howProcessEl = howProcessRef.current;
    let howObserver: IntersectionObserver | null = null;

    if (howIntroEl || howVisualEl || howProcessEl) {
      howObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              if (howIntroEl) howIntroEl.classList.add('in-view');
              if (howVisualEl) howVisualEl.classList.add('in-view');
              if (howProcessEl) howProcessEl.classList.add('in-view');
              howObserver?.disconnect();
            }
          });
        },
        { threshold: 0.10 }
      );
      if (howIntroEl) howObserver.observe(howIntroEl);
      else if (howVisualEl) howObserver.observe(howVisualEl);
      else if (howProcessEl) howObserver.observe(howProcessEl);
    }

    // Section 05 Feature Clarity intersection observer
    const featureEl = featureSectionRef.current;
    let featureObserver: IntersectionObserver | null = null;

    if (featureEl && 'IntersectionObserver' in window) {
      featureObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              featureEl.classList.add('in-view');
              featureObserver?.disconnect();
            }
          });
        },
        { threshold: 0.15 }
      );
      featureObserver.observe(featureEl);
    }

    // Section 06 Trust / Proof intersection observer
    const proofEl = proofSectionRef.current;
    let proofObserver: IntersectionObserver | null = null;

    if (proofEl && 'IntersectionObserver' in window) {
      proofObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              proofEl.classList.add('in-view');
              proofObserver?.disconnect();
            }
          });
        },
        { threshold: 0.15 }
      );
      proofObserver.observe(proofEl);
    }

    // Section 07 FAQ intersection observer
    const faqEl = faqSectionRef.current;
    let faqObserver: IntersectionObserver | null = null;

    if (faqEl && 'IntersectionObserver' in window) {
      faqObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              faqEl.classList.add('in-view');
              faqObserver?.disconnect();
            }
          });
        },
        { threshold: 0.12 }
      );
      faqObserver.observe(faqEl);
    }

    // Section 08 Final CTA intersection observer
    const finalCtaEl = finalCtaSectionRef.current;
    let finalCtaObserver: IntersectionObserver | null = null;

    if (finalCtaEl && 'IntersectionObserver' in window) {
      finalCtaObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              finalCtaEl.classList.add('in-view');
              finalCtaObserver?.disconnect();
            }
          });
        },
        { threshold: 0.15 }
      );
      finalCtaObserver.observe(finalCtaEl);
    }

    // Section 09 Footer intersection observer
    const footerEl = footerRef.current;
    let footerObserver: IntersectionObserver | null = null;

    if (footerEl && 'IntersectionObserver' in window) {
      footerObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              footerEl.classList.add('in-view');
              footerObserver?.disconnect();
            }
          });
        },
        { threshold: 0.10 }
      );
      footerObserver.observe(footerEl);
    }

    // Subtle desktop parallax
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let ticking = false;

    const onScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (!prefersReduced && window.innerWidth >= 900) {
            // Problem Section parallax
            if (visualEl && docStackRef.current) {
              const rect = visualEl.getBoundingClientRect();
              if (rect.top < window.innerHeight && rect.bottom > 0) {
                const progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
                const stackShift = (progress - 0.5) * 16;
                docStackRef.current.style.transform = `translateY(${stackShift.toFixed(1)}px)`;

                const pills = [pill1Ref.current, pill2Ref.current, pill3Ref.current, pill4Ref.current];
                pills.forEach((pill, idx) => {
                  if (pill) {
                    const factor = idx % 2 === 0 ? -1 : 1;
                    const pillShift = (progress - 0.5) * (4 + idx * 1.5) * factor;
                    pill.style.transform = `translateY(${pillShift.toFixed(1)}px)`;
                  }
                });
              }
            }

            // Section 03 Clarity outer pills parallax
            if (productShowcaseEl) {
              const rectC = productShowcaseEl.getBoundingClientRect();
              if (rectC.top < window.innerHeight && rectC.bottom > 0) {
                const progressC = (window.innerHeight - rectC.top) / (window.innerHeight + rectC.height);
                const outerPills = [outerPill1Ref.current, outerPill2Ref.current, outerPill3Ref.current];
                outerPills.forEach((p, idx) => {
                  if (p) {
                    const factor = idx % 2 === 0 ? -1 : 1;
                    const pillShift = (progressC - 0.5) * (6 + idx * 2) * factor;
                    p.style.transform = `translateY(${pillShift.toFixed(1)}px)`;
                  }
                });
              }
            }

            // Section 06 Proof background layers parallax
            if (proofEl && proofWaveBackRef.current && proofWaveFrontRef.current) {
              const rectP = proofEl.getBoundingClientRect();
              if (rectP.top < window.innerHeight && rectP.bottom > 0) {
                const progressP = (window.innerHeight - rectP.top) / (window.innerHeight + rectP.height);
                if (proofDataRef.current) {
                  proofDataRef.current.style.transform = `translateY(${((progressP - 0.5) * 6).toFixed(1)}px)`;
                }
                proofWaveBackRef.current.style.transform = `translateY(${((progressP - 0.5) * -16).toFixed(1)}px)`;
                proofWaveFrontRef.current.style.transform = `translateY(${((progressP - 0.5) * 10).toFixed(1)}px)`;
              }
            }

            // Section 08 Final CTA background layers parallax
            if (finalCtaEl && finalCtaWaveBackRef.current && finalCtaWaveFrontRef.current) {
              const rectFC = finalCtaEl.getBoundingClientRect();
              if (rectFC.top < window.innerHeight && rectFC.bottom > 0) {
                const progressFC = (window.innerHeight - rectFC.top) / (window.innerHeight + rectFC.height);
                if (finalCtaDataRef.current) {
                  finalCtaDataRef.current.style.transform = `translateY(${((progressFC - 0.5) * 6).toFixed(1)}px)`;
                }
                finalCtaWaveBackRef.current.style.transform = `translateY(${((progressFC - 0.5) * -16).toFixed(1)}px)`;
                finalCtaWaveFrontRef.current.style.transform = `translateY(${((progressFC - 0.5) * 10).toFixed(1)}px)`;
              }
            }
          }
          ticking = false;
        });
        ticking = true;
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
      problemObserver?.disconnect();
      clarityObserver?.disconnect();
      howObserver?.disconnect();
      featureObserver?.disconnect();
      proofObserver?.disconnect();
      faqObserver?.disconnect();
      finalCtaObserver?.disconnect();
      footerObserver?.disconnect();
    };
  }, []);

  return (
    <>
      <style>{`
        /* ─── FONTS & GLOBAL VARIABLES ──────────────────────────────────── */
        @font-face {
          font-family: 'BubbledotICG-FinePos';
          src: url('/fonts/BubbledotICG-FinePos.otf') format('opentype'),
               url('/fonts/BubbledotICG-FinePos.woff2') format('woff2');
          font-weight: normal; font-style: normal; font-display: swap;
        }

        :root {
          --font-display: 'BubbledotICG-FinePos', 'Geist Pixel Circle', monospace;
          --font-sans: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          
          /* Hero Trust Pill & Avatars */
          --trust-bg: rgba(16, 16, 18, 0.94);
          --trust-border: rgba(255, 255, 255, 0.18);
          --trust-text: rgba(255, 255, 255, 0.92);
          --trust-size: clamp(38px, 4.4vw, 48px);

          /* ─── STATS FONT SIZES (SLIDERS / TWEAK HERE) ───────────────── */
          --stat-label-size: clamp(15px, 1.55vw, 18.5px);
          --stat-value-size: clamp(18px, 2.1vw, 26px);
          --stat-icon-size: clamp(26px, 3.2vw, 38px);
        }

        /* ─── RESET ───────────────────────────────────────────────────── */
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        /* ─── GLOBAL SKEUOMORPHIC / WEB 2.0 BUTTON SYSTEM ─────────────── */
        .lp-mob-signin,
        .problem-cta,
        .clarity-cta-btn,
        .how-text-cta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: linear-gradient(
            to bottom,
            #3d3d3d 0%,
            #292929 45%,
            #191919 100%
          );
          border: 1px solid #111;
          border-radius: 6px;
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.18),
            0 1px 2px rgba(0, 0, 0, 0.25);
          color: #ffffff !important;
          font-family: var(--font-sans);
          font-size: 12.5px;
          font-weight: 700;
          text-decoration: none;
          cursor: pointer;
          white-space: nowrap;
          transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
        }

        .lp-mob-signin:hover,
        .problem-cta:hover,
        .clarity-cta-btn:hover,
        .how-text-cta:hover {
          background: linear-gradient(
            to bottom,
            #484848 0%,
            #303030 45%,
            #1c1c1c 100%
          );
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.25),
            0 2px 4px rgba(0, 0, 0, 0.35);
          transform: translateY(-1px);
        }

        .lp-mob-signin:active,
        .problem-cta:active,
        .clarity-cta-btn:active,
        .how-text-cta:active {
          background: linear-gradient(
            to bottom,
            #181818 0%,
            #292929 100%
          );
          box-shadow:
            inset 0 1px 3px rgba(0, 0, 0, 0.5),
            0 1px 1px rgba(0, 0, 0, 0.2);
          transform: translateY(1px);
        }

        /* ─── NORMAL CLEAN BUTTON SYSTEM (Hero & Header Sign-In) ─────── */
        .lp-signin-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 32px;
          padding: 0 18px;
          background: rgba(255, 255, 255, 0.95);
          color: #111111 !important;
          border: 1px solid rgba(255, 255, 255, 0.2);
          border-radius: 999px;
          font-family: var(--font-sans);
          font-size: 12.5px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          white-space: nowrap;
          transition: transform 0.2s ease, background 0.2s ease, box-shadow 0.2s ease;
        }
        .lp-signin-btn:hover {
          background: #ffffff;
          transform: translateY(-1px);
          box-shadow: 0 4px 14px rgba(255, 255, 255, 0.25);
        }

        .lp-signin-plain-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 38px;
          padding: 0 22px;
          background: rgba(255, 255, 255, 0.16);
          color: #ffffff !important;
          border: 1px solid rgba(255, 255, 255, 0.35);
          border-radius: 999px;
          font-family: var(--font-sans);
          font-size: 13.5px;
          font-weight: 600;
          letter-spacing: -0.01em;
          text-decoration: none;
          cursor: pointer;
          white-space: nowrap;
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.12), inset 0 1px 0 rgba(255, 255, 255, 0.2);
          transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .lp-signin-plain-btn:hover {
          background: rgba(255, 255, 255, 0.26);
          border-color: rgba(255, 255, 255, 0.55);
          transform: translateY(-1px);
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18), inset 0 1px 0 rgba(255, 255, 255, 0.3);
        }

        .lp-cta-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          height: 42px;
          padding: 0 28px;
          background: #ffffff;
          color: #000000 !important;
          border: 1px solid rgba(255, 255, 255, 0.3);
          border-radius: 999px;
          font-family: var(--font-sans);
          font-size: 14px;
          font-weight: 600;
          text-decoration: none;
          cursor: pointer;
          white-space: nowrap;
          box-shadow: 0 0 0 1px rgba(255,255,255,0.12), 0 0 22px rgba(255,255,255,0.20);
          transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s cubic-bezier(0.22, 1, 0.36, 1);
          animation: lp-revealPulse 0.85s cubic-bezier(.22, 1, .36, 1) both;
          animation-delay: var(--d, 0s);
        }
        .lp-cta-btn:hover {
          transform: translateY(-2px) scale(1.02);
          box-shadow: 0 0 0 1px rgba(255,255,255,0.25), 0 0 32px rgba(255,255,255,0.3);
        }

        .problem-cta {
          height: 36px;
          padding: 0 22px;
          font-size: 13px;
          margin-top: 36px;
        }
        .clarity-cta-btn {
          height: 36px;
          padding: 0 24px;
          font-size: 13px;
        }
        .lp-mob-signin {
          width: 100%;
          height: 40px;
          font-size: 14px;
          margin-top: 14px;
        }

        /* ─── SPLASH SCREEN (mobile only) ─────────────────────────────── */
        .lp-splash {
          position: fixed; inset: 0; z-index: 99999;
          background: #000;
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          cursor: pointer;
          transition: opacity 0.45s ease, visibility 0.45s ease;
        }
        .lp-splash--out { opacity: 0; visibility: hidden; pointer-events: none; }
        .lp-splash-video {
          width: 100vw; height: 100vh;
          object-fit: cover;
          display: block;
        }
        .lp-splash-hint {
          position: absolute; bottom: 28px;
          font-family: var(--font-sans); font-size: 11px;
          letter-spacing: 0.12em; text-transform: uppercase;
          color: rgba(255,255,255,0.4);
          pointer-events: none;
        }

        /* ─── ROOT CONTAINER ──────────────────────────────────────────── */
        .lp-root {
          width: 100%;
          min-height: 100vh;
          background: #f7f6f3;
          position: relative;
          overflow-x: hidden;
        }

        /* ─── BACKGROUND VIDEO ────────────────────────────────────────── */
        .lp-bg {
          position: absolute;
          top: 0; left: 0; width: 100%;
          height: 100vh;
          min-height: 100vh;
          overflow: hidden;
          z-index: 0;
          pointer-events: none;
        }
        .lp-bg video {
          width: 100%; height: 100%;
          object-fit: cover; display: block;
        }
        .lp-bg::after {
          content: '';
          position: absolute; inset: 0;
          background: rgba(0, 0, 0, 0.18);
          pointer-events: none;
        }

        /* ─── PAGE WRAPPER ────────────────────────────────────────────── */
        .lp-page {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          min-height: 100vh;
          height: 100vh;
          padding: clamp(14px, 2.2vh, 24px) clamp(20px, 3.8vw, 44px);
          max-width: 1380px;
          margin: 0 auto;
        }

        /* ─── KEYFRAME ANIMATIONS ─────────────────────────────────────── */
        @keyframes lp-slideDown {
          from { opacity: 0; transform: translateY(-16px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes lp-revealPulse {
          0%   { opacity: 0; transform: translateY(22px) scale(0.97); filter: blur(3px); }
          60%  { opacity: 0.9; transform: translateY(-2px) scale(1.008); filter: blur(0); }
          100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
        }
        @keyframes lp-headlineFade {
          0%   { opacity: 0; transform: translateY(18px) scale(0.98); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes lp-fadeIn {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes lp-linkIn {
          from { opacity: 0; transform: translateX(12px); }
          to   { opacity: 1; transform: translateX(0); }
        }

        .lp-anim {
          animation: lp-revealPulse 0.85s cubic-bezier(0.22, 1, 0.36, 1) both;
          animation-delay: var(--d, 0s);
        }

        /* ─── HEADER ──────────────────────────────────────────────────── */
        .lp-header {
          width: 100%;
          z-index: 50;
          animation: lp-slideDown 0.65s cubic-bezier(0.22, 1, 0.36, 1) both;
          flex-shrink: 0;
        }
        .lp-header-inner {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          max-width: 1200px;
          margin: 0 auto;
        }

        /* Logo - Prominent & Crisp */
        .lp-logo-btn {
          background: none; border: none; cursor: pointer;
          display: flex; align-items: center; padding: 0;
        }
        .lp-logo-img {
          height: clamp(48px, 5.4vw, 62px);
          width: clamp(48px, 5.4vw, 62px);
          border-radius: 50%;
          object-fit: cover;
          display: block;
          box-shadow: 0 4px 16px rgba(0,0,0,0.4);
          transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .lp-logo-img:hover { transform: scale(1.07); }

        /* Nav pill (desktop) */
        .lp-nav-pill {
          display: flex;
          align-items: center;
          background: rgba(18, 18, 20, 0.72);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 999px;
          padding: 4px 6px;
          backdrop-filter: blur(14px);
          -webkit-backdrop-filter: blur(14px);
        }
        .lp-nav-link {
          font-family: var(--font-sans);
          font-weight: 500;
          font-size: 13.5px;
          color: rgba(255, 255, 255, 0.65);
          text-decoration: none;
          padding: 6px 14px;
          border-radius: 999px;
          transition: color 0.2s, background 0.2s;
          white-space: nowrap;
        }
        .lp-nav-link:hover { color: #fff; background: rgba(255, 255, 255, 0.08); }
        .lp-nav-link.active {
          color: #fff;
          background: rgba(255, 255, 255, 0.15);
          font-weight: 600;
        }

        /* Mobile Header */
        .lp-header-mobile {
          display: none;
          align-items: center;
          justify-content: space-between;
          width: 100%;
        }

        /* Burger button */
        .lp-burger-btn {
          display: flex; flex-direction: column; justify-content: center;
          align-items: center; gap: 5px;
          width: 40px; height: 40px;
          border-radius: 50%;
          background: rgba(18, 18, 20, 0.72);
          border: 1px solid rgba(255, 255, 255, 0.14);
          cursor: pointer; padding: 0;
          backdrop-filter: blur(12px);
          -webkit-backdrop-filter: blur(12px);
          transition: background 0.2s, border-color 0.2s;
        }
        .lp-burger-btn:hover { background: rgba(35, 35, 40, 0.9); }
        .lp-burger-bar {
          display: block; width: 17px; height: 1.5px;
          background: #fff; border-radius: 2px;
          transition: transform 0.25s ease, opacity 0.25s ease;
        }

        /* Mobile Overlay */
        .lp-overlay {
          position: fixed; inset: 0; z-index: 800;
          background: rgba(0, 0, 0, 0.65);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          animation: lp-fadeIn 0.25s ease both;
        }
        .lp-overlay[hidden] { display: none; }

        /* Mobile Menu Drawer */
        .lp-mobile-menu {
          position: fixed; top: 0; right: 0; bottom: 0;
          width: min(300px, 82vw);
          z-index: 900;
          background: rgba(14, 14, 16, 0.97);
          border-left: 1px solid rgba(255, 255, 255, 0.1);
          padding: 80px 24px 36px;
          display: flex; flex-direction: column; gap: 8px;
          box-shadow: -10px 0 40px rgba(0, 0, 0, 0.6);
          animation: lp-fadeIn 0.25s ease both;
        }
        .lp-mobile-menu[hidden] { display: none; }

        .lp-mob-link {
          font-family: var(--font-sans); font-weight: 500; font-size: 16px;
          color: rgba(255, 255, 255, 0.75); text-decoration: none;
          padding: 12px 14px; border-radius: 10px;
          transition: background 0.2s, color 0.2s;
          animation: lp-linkIn 0.3s cubic-bezier(0.22, 1, 0.36, 1) both;
        }
        .lp-mob-link:hover { color: #fff; background: rgba(255, 255, 255, 0.08); }
        .lp-mob-link.active { color: #fff; background: rgba(255, 255, 255, 0.14); font-weight: 600; }

        /* ─── HERO ────────────────────────────────────────────────────── */
        .lp-hero {
          flex: 1;
          display: flex; flex-direction: column;
          align-items: center; justify-content: center;
          text-align: center;
          max-width: 900px; width: 100%;
          z-index: 1;
        }

        /* Trust row - Solid / Prominent */
        .lp-trust-row { margin-bottom: clamp(14px, 2.2vh, 24px); }
        .lp-avatar-stack { display: inline-flex; align-items: center; }
        .lp-avatar {
          position: relative;
          width: var(--trust-size); height: var(--trust-size);
          border-radius: 50%;
          background: var(--trust-bg); border: 1px solid var(--trust-border);
          padding: 5px; display: grid; place-items: center; flex-shrink: 0;
          transition: transform 0.35s ease;
        }
        .lp-avatar-inner {
          width: 100%; height: 100%; border-radius: 50%;
          background: #fff; display: grid; place-items: center;
          color: #111; font-size: calc(var(--trust-size) * 0.34);
        }
        .lp-a1 { z-index: 1; }
        .lp-a2 { z-index: 2; margin-left: calc(var(--trust-size) * -0.42); }
        .lp-a3 { z-index: 4; margin-left: calc(var(--trust-size) * -0.42); }
        .lp-a1:hover{transform:translateY(-2px)}
        .lp-a2:hover{transform:translateY(-4px)}
        .lp-a3:hover{transform:translateY(-2px)}

        .lp-trust-pill {
          display:flex; align-items:center;
          height:var(--trust-size);
          background: #101012 !important; border: 1px solid rgba(255, 255, 255, 0.2) !important;
          border-radius:999px;
          margin-left:calc(var(--trust-size)* -.42);
          padding-left:calc(var(--trust-size)* .58);
          padding-right:clamp(12px,1.6vw,18px);
          z-index:5;
          font-family:var(--font-sans); font-weight:500;
          font-size:clamp(12px,1.35vw,13.5px);
          color:var(--trust-text); white-space:nowrap;
          opacity: 1 !important;
        }

        /* Headline - White / Light against video */
        .lp-headline {
          display: flex; flex-direction: column;
          font-family: var(--font-display); font-weight: 400;
          font-size: clamp(28px, 6.2vw, 80px);
          letter-spacing: -0.04em; line-height: 1.12;
          color: #ffffff; margin-bottom: clamp(14px, 2vh, 22px);
          white-space: nowrap;
        }
        .lp-hl-line {
          display: block; overflow: hidden;
          animation: lp-headlineFade .85s cubic-bezier(.22, 1, .36, 1) both;
          animation-delay: var(--d, 0s);
        }

        /* Subhead */
        .lp-subhead {
          max-width: min(500px, 92%);
          font-family: var(--font-sans); font-weight: 400;
          font-size: clamp(14px, 1.55vw, 17px);
          color: #d0d0d0; opacity: .8; line-height: 1.55;
          margin-bottom: clamp(22px, 3vh, 32px);
        }

        /* ─── STATS — Bigger typography (Controlled by CSS variables) ─── */
        .lp-stats-footer {
          flex-shrink: 0;
          width: 100%;
          z-index: 1;
          padding-bottom: clamp(8px, 1.5vh, 20px);
        }
        .lp-stats-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: clamp(16px, 2.4vw, 30px);
          max-width: 1040px;
          margin: 0 auto;
        }
        .lp-stat {
          display: flex;
          align-items: flex-start;
          gap: 12px;
        }
        .lp-stat-icon {
          font-family: var(--font-display);
          font-size: var(--stat-icon-size);
          color: #fff;
          line-height: 1.1;
          flex-shrink: 0;
          margin-top: 1px;
        }
        .lp-stat-body {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
        }

        /* Label = hero */
        .lp-stat-label {
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: var(--stat-label-size);
          color: #fff;
          line-height: 1.35;
          white-space: normal;
          word-break: break-word;
        }
        /* Value = supporting */
        .lp-stat-value {
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: var(--stat-value-size);
          color: #fff;
          letter-spacing: -0.025em;
          font-variant-numeric: tabular-nums;
          line-height: 1.1;
        }

        /* ─── SECTION 02: THE PROBLEM SECTION ─────────────────────────── */
        .problem-section {
          width: 100%;
          background-color: #f7f6f3;
          position: relative;
          z-index: 2;
          padding: clamp(100px, 12vw, 170px) clamp(24px, 5vw, 72px);
          overflow: hidden;
        }

        .problem-glow {
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse at 65% 50%,
            rgba(211, 190, 255, 0.15) 0%,
            rgba(255, 199, 211, 0.10) 28%,
            transparent 65%
          );
          pointer-events: none;
          z-index: 0;
        }

        .problem-inner {
          position: relative;
          z-index: 1;
          max-width: 1200px;
          margin: 0 auto;
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: clamp(40px, 7vw, 100px);
          align-items: center;
        }

        .problem-content {
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          opacity: 0;
          transform: translateY(24px);
          transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1), transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .problem-content.in-view {
          opacity: 1;
          transform: translateY(0);
        }

        .problem-eyebrow {
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #777777;
          margin-bottom: 20px;
        }

        .problem-headline {
          font-family: var(--font-display);
          font-size: clamp(42px, 5.2vw, 74px);
          line-height: 0.98;
          letter-spacing: -0.045em;
          color: #111111;
          margin-bottom: 0;
        }

        .problem-body {
          font-family: var(--font-sans);
          font-weight: 400;
          font-size: clamp(15px, 1.4vw, 17px);
          line-height: 1.6;
          color: #6a6a6a;
          margin-top: 28px;
          max-width: 480px;
        }

        .problem-cta-arrow {
          transition: transform 0.2s ease;
        }
        .problem-cta:hover .problem-cta-arrow {
          transform: translateX(3px);
        }

        .problem-visual-wrap {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: center;
          opacity: 0;
          transform: translateY(32px) scale(0.98);
          transition: opacity 1.0s cubic-bezier(0.22, 1, 0.36, 1) 0.1s, transform 1.0s cubic-bezier(0.22, 1, 0.36, 1) 0.1s;
        }
        .problem-visual-wrap.in-view {
          opacity: 1;
          transform: translateY(0) scale(1);
        }

        .problem-visual-card {
          position: relative;
          width: 100%;
          aspect-ratio: 1 / 0.95;
          max-width: 520px;
          background: linear-gradient(145deg, #fbfbf9 0%, #f1efeb 100%);
          border: 1px solid rgba(0, 0, 0, 0.06);
          border-radius: 28px;
          box-shadow: 0 24px 60px rgba(30, 20, 40, 0.07);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: visible;
        }

        .problem-visual-grain {
          position: absolute;
          inset: 0;
          border-radius: 28px;
          background-image: radial-gradient(rgba(0,0,0,0.08) 1px, transparent 0);
          background-size: 8px 8px;
          opacity: 0.25;
          pointer-events: none;
          z-index: 1;
        }

        .problem-stack-shadow {
          position: absolute;
          width: 65%;
          height: 70%;
          background: radial-gradient(ellipse at 50% 60%, rgba(195, 160, 245, 0.35) 0%, rgba(255, 185, 205, 0.22) 38%, transparent 70%);
          border-radius: 50%;
          transform: translateY(35px) scaleY(0.4);
          z-index: 1;
          pointer-events: none;
        }

        .problem-doc-stack {
          position: relative;
          width: 62%;
          height: 68%;
          z-index: 2;
          display: grid;
          place-items: center;
          will-change: transform;
        }

        .doc-sheet {
          position: absolute;
          width: 100%;
          height: 100%;
          border-radius: 10px;
          padding: 16px 14px;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }

        .doc-sheet--1 {
          transform: rotate(-8deg) translate(-16px, -8px);
          background: linear-gradient(135deg, #ede4ff 0%, #fce7f0 100%);
          border: 1px solid rgba(205, 180, 245, 0.85);
          box-shadow: 0 16px 40px rgba(160, 130, 210, 0.18);
          z-index: 1;
        }
        .doc-sheet--2 {
          transform: rotate(4deg) translate(14px, -3px);
          background: linear-gradient(135deg, #fff0e8 0%, #fae1eb 100%);
          border: 1px solid rgba(245, 195, 210, 0.85);
          box-shadow: 0 18px 45px rgba(220, 150, 175, 0.16);
          z-index: 2;
        }
        .doc-sheet--3 {
          transform: rotate(-3deg) translate(-4px, 4px);
          background: linear-gradient(135deg, #f3ebff 0%, #ffeedd 100%);
          border: 1px solid rgba(215, 195, 245, 0.85);
          box-shadow: 0 20px 50px rgba(180, 150, 220, 0.18);
          z-index: 3;
        }
        .doc-sheet--4 {
          transform: rotate(2deg) translate(2px, 0px);
          background: #ffffff;
          border: 1px solid rgba(255, 255, 255, 0.95);
          box-shadow: 0 24px 60px rgba(45, 25, 60, 0.15);
          z-index: 4;
        }

        .doc-header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 2px;
        }
        .doc-header-block {
          width: 44%;
          height: 7px;
          background: #2b2b2e;
          border-radius: 3px;
          opacity: 0.85;
        }
        .doc-header-block--sm { width: 32%; height: 6px; }
        .doc-chip {
          width: 22px;
          height: 8px;
          background: #d8b4fe;
          border-radius: 999px;
        }
        .doc-stamp {
          width: 14px;
          height: 14px;
          border-radius: 50%;
          border: 1.5px dashed #f43f5e;
        }
        .doc-pill-tag {
          width: 42px;
          height: 7px;
          background: #fbcfe8;
          border-radius: 999px;
          margin-bottom: 2px;
        }

        .doc-line {
          height: 4px;
          background: #8e8e96;
          border-radius: 2px;
          opacity: 0.32;
        }
        .doc-line--full { width: 100%; }
        .doc-line--long { width: 88%; }
        .doc-line--med  { width: 68%; }
        .doc-line--short{ width: 42%; }

        .doc-row {
          display: flex;
          align-items: center;
          gap: 6px;
          margin: 2px 0;
        }
        .doc-box {
          width: 8px;
          height: 8px;
          border: 1.5px solid rgba(0,0,0,0.25);
          border-radius: 2px;
        }
        .doc-highlight-area {
          width: 100%;
          height: 18px;
          background: rgba(254, 215, 170, 0.65);
          border-radius: 4px;
          border-left: 3px solid #f97316;
          margin: 2px 0;
        }
        .doc-highlight-area--soft {
          background: rgba(233, 213, 255, 0.6);
          border-left: 3px solid #a855f7;
        }

        .doc-table-block {
          display: flex;
          flex-direction: column;
          gap: 3px;
          padding: 4px 6px;
          background: rgba(0,0,0,0.03);
          border-radius: 4px;
        }
        .doc-table-row {
          height: 3px;
          background: rgba(0,0,0,0.18);
          border-radius: 2px;
          width: 95%;
        }
        .doc-table-row--highlight {
          width: 72%;
          background: #f472b6;
        }
        .doc-num-block {
          width: 32%;
          height: 6px;
          background: rgba(0,0,0,0.22);
          border-radius: 2px;
        }
        .doc-metrics-row {
          display: flex;
          gap: 6px;
        }
        .doc-metric-item {
          flex: 1;
          height: 12px;
          background: rgba(0,0,0,0.04);
          border-radius: 3px;
        }
        .doc-barcode {
          margin-top: auto;
          width: 48px;
          height: 5px;
          background: repeating-linear-gradient(
            90deg,
            #333 0, #333 2px,
            transparent 2px, transparent 4px
          );
          opacity: 0.35;
        }

        /* Floating annotation pills */
        .floating-pill {
          position: absolute;
          z-index: 5;
          background: rgba(255, 255, 255, 0.84);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(255, 255, 255, 0.6);
          box-shadow: 0 10px 30px rgba(40, 20, 50, 0.08);
          border-radius: 999px;
          padding: 9px 15px;
          font-family: var(--font-sans);
          font-size: 11.5px;
          font-weight: 500;
          color: #292929;
          letter-spacing: -0.01em;
          white-space: nowrap;
          pointer-events: none;
          will-change: transform;
        }
        .pill-deadlines {
          top: 14%;
          right: 12%;
          transform: rotate(2deg);
        }
        .pill-owe {
          top: 36%;
          left: 6%;
          transform: rotate(-3deg);
        }
        .pill-missing {
          bottom: 14%;
          right: 8%;
          transform: rotate(-1.5deg);
        }
        .pill-rules {
          bottom: 22%;
          left: 10%;
          transform: rotate(1deg);
        }

        /* ─── SECTION 03: PRODUCT CLARITY ─────────────────────────────── */
        .clarity-section {
          width: 100%;
          background-color: #edeae3;
          position: relative;
          z-index: 2;
          padding: clamp(100px, 12vw, 170px) clamp(24px, 5vw, 72px);
          overflow: hidden;
          border-top: 1px solid rgba(0, 0, 0, 0.05);
        }

        .clarity-glow {
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse at 50% 45%,
            rgba(205, 185, 255, 0.28) 0%,
            rgba(255, 205, 220, 0.18) 32%,
            rgba(255, 235, 220, 0.08) 55%,
            transparent 72%
          );
          pointer-events: none;
          z-index: 0;
        }

        .clarity-inner {
          position: relative;
          z-index: 1;
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        /* Centered Intro */
        .clarity-intro {
          text-align: center;
          max-width: 800px;
          margin: 0 auto;
          opacity: 0;
          transform: translateY(24px);
          transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1), transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .clarity-intro.in-view {
          opacity: 1;
          transform: translateY(0);
        }

        .clarity-eyebrow {
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #777777;
          margin-bottom: 20px;
        }

        .clarity-headline {
          font-family: var(--font-display);
          font-size: clamp(44px, 5.4vw, 76px);
          line-height: 0.98;
          letter-spacing: -0.045em;
          color: #111111;
          text-align: center;
          margin: 0 auto;
          max-width: 800px;
        }

        .clarity-subhead {
          font-family: var(--font-sans);
          font-weight: 400;
          font-size: clamp(15px, 1.4vw, 17px);
          line-height: 1.6;
          color: #6a6a6a;
          max-width: 550px;
          text-align: center;
          margin: 24px auto 0;
        }

        /* Product Showcase Wrap */
        .product-showcase-wrap {
          position: relative;
          width: 100%;
          max-width: 1120px;
          margin-top: clamp(55px, 7vw, 90px);
          margin-left: auto;
          margin-right: auto;
          opacity: 0;
          transform: translateY(45px) scale(0.975);
          transition: opacity 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.12s, transform 1.1s cubic-bezier(0.22, 1, 0.36, 1) 0.12s;
        }
        .product-showcase-wrap.in-view {
          opacity: 1;
          transform: translateY(0) scale(1);
        }

        /* Outer Floating Annotation Pills */
        .outer-pill {
          position: absolute;
          z-index: 10;
          background: #ffffff;
          border-radius: 999px;
          padding: 8px 16px;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.07);
          font-family: var(--font-sans);
          font-size: 11px;
          font-weight: 500;
          color: #222222;
          pointer-events: none;
          will-change: transform;
        }
        .pill-clarity-topleft {
          top: -18px;
          left: 40px;
        }
        .pill-clarity-topright {
          top: -14px;
          right: 50px;
        }
        .pill-clarity-bottomright {
          bottom: -16px;
          right: 60px;
        }

        /* Product Frame */
        .product-frame {
          width: 100%;
          border-radius: 28px;
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.07);
          box-shadow: 0 30px 90px rgba(25, 15, 35, 0.10), 0 50px 100px rgba(40, 20, 50, 0.12);
          overflow: hidden;
          transform: perspective(1600px) rotateX(1.2deg);
          transition: transform 0.4s ease, box-shadow 0.4s ease;
        }
        .product-frame:hover {
          transform: perspective(1600px) rotateX(0deg) translateY(-2px);
        }

        /* Product Header */
        .product-header {
          height: 68px;
          border-bottom: 1px solid rgba(0, 0, 0, 0.06);
          padding: 0 24px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          background: #ffffff;
        }
        .product-header-left {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .product-logo-circle {
          width: 30px;
          height: 30px;
          border-radius: 50%;
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.08);
          display: grid;
          place-items: center;
          overflow: hidden;
        }
        .product-header-logo {
          width: 18px;
          height: 18px;
          border-radius: 50%;
          object-fit: cover;
        }
        .product-header-title {
          font-family: var(--font-sans);
          font-size: 13px;
          font-weight: 600;
          color: #1b1b1b;
        }
        .product-header-right {
          display: flex;
          align-items: center;
        }
        .product-user-pill {
          display: flex;
          align-items: center;
          gap: 8px;
          background: #f8f8f9;
          border: 1px solid rgba(0,0,0,0.05);
          border-radius: 999px;
          padding: 4px 6px 4px 10px;
        }
        .user-status-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #10b981;
        }
        .user-label {
          font-family: var(--font-sans);
          font-size: 11px;
          font-weight: 500;
          color: #666;
        }
        .user-avatar-mini {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #e5e5e8;
          display: grid;
          place-items: center;
          font-size: 10px;
          color: #555;
        }

        /* Product Body */
        .product-body {
          display: grid;
          grid-template-columns: 190px 1fr;
          min-height: 520px;
          background: #ffffff;
        }

        /* Sidebar */
        .product-sidebar {
          background: #fafafa;
          border-right: 1px solid rgba(0, 0, 0, 0.05);
          padding: 22px 14px;
        }
        .sidebar-nav {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .sidebar-item {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 10px 14px;
          border-radius: 10px;
          font-family: var(--font-sans);
          font-size: 13px;
          font-weight: 500;
          color: #8a8a8a;
          transition: background 0.2s ease, color 0.2s ease;
          text-decoration: none;
        }
        .sidebar-item i {
          font-size: 13px;
          width: 16px;
          text-align: center;
        }
        .sidebar-item:hover {
          background: #f2f2f2;
          color: #333;
        }
        .sidebar-item.active {
          background: #eeeeee;
          color: #111111;
          font-weight: 600;
        }

        /* Main Dashboard Area */
        .product-main {
          padding: clamp(24px, 3vw, 42px);
          background: #ffffff;
          display: flex;
          flex-direction: column;
          gap: 24px;
        }

        .dash-title-block {
          display: flex;
          flex-direction: column;
          gap: 4px;
        }
        .dash-eyebrow {
          font-family: var(--font-sans);
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.14em;
          color: #929292;
        }
        .dash-title {
          font-family: var(--font-sans);
          font-size: 26px;
          font-weight: 600;
          color: #111111;
          letter-spacing: -0.02em;
        }

        /* Top Metrics */
        .dash-metrics-grid {
          display: flex;
          align-items: center;
          gap: clamp(16px, 2.5vw, 36px);
          padding: 16px 20px;
          background: #fafafa;
          border: 1px solid rgba(0,0,0,0.04);
          border-radius: 16px;
        }
        .dash-metric-item {
          display: flex;
          flex-direction: column;
          gap: 4px;
          position: relative;
        }
        .dash-metric-label {
          font-family: var(--font-sans);
          font-size: 12px;
          font-weight: 500;
          color: #858585;
        }
        .dash-metric-value {
          font-family: var(--font-sans);
          font-size: 26px;
          font-weight: 600;
          color: #111111;
          letter-spacing: -0.03em;
          font-variant-numeric: tabular-nums;
        }
        .dash-metric--primary .dash-metric-accent {
          width: 100%;
          height: 3px;
          background: linear-gradient(90deg, #cbb7ff, #ffc2d5);
          border-radius: 999px;
          margin-top: 2px;
        }
        .dash-metric-divider {
          width: 1px;
          height: 36px;
          background: rgba(0,0,0,0.06);
        }

        /* Visualization Container */
        .dash-vis-container {
          display: grid;
          grid-template-columns: 1fr 220px;
          gap: 20px;
          position: relative;
        }

        /* Chart Card */
        .dash-chart-card {
          background: #ffffff;
          border: 1px solid rgba(0,0,0,0.06);
          border-radius: 18px;
          padding: 20px;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }
        .dash-chart-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .dash-chart-title {
          font-family: var(--font-sans);
          font-size: 14px;
          font-weight: 600;
          color: #111111;
        }
        .dash-chart-badge {
          font-family: var(--font-sans);
          font-size: 11px;
          font-weight: 500;
          color: #888;
          background: #f5f5f7;
          padding: 3px 8px;
          border-radius: 6px;
        }

        .dash-chart-svg-wrap {
          width: 100%;
          height: 180px;
          position: relative;
        }
        .dash-chart-svg {
          width: 100%;
          height: 100%;
          overflow: visible;
        }
        .chart-axis-labels {
          display: flex;
          justify-content: space-between;
          padding: 0 10px;
          font-family: var(--font-sans);
          font-size: 11px;
          color: #999;
        }

        /* Floating Right-Side Panels */
        .dash-floating-panel {
          background: rgba(255, 255, 255, 0.96);
          border: 1px solid rgba(0, 0, 0, 0.06);
          border-radius: 18px;
          box-shadow: 0 16px 40px rgba(20, 10, 30, 0.08);
          padding: 18px;
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .panel-clarity {
          align-items: center;
          text-align: center;
        }
        .panel-header-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
        }
        .panel-title {
          font-family: var(--font-sans);
          font-size: 13px;
          font-weight: 600;
          color: #111111;
        }
        .panel-dot-indicator {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: #a78bfa;
        }

        .clarity-circle-wrap {
          position: relative;
          width: 74px;
          height: 74px;
          display: grid;
          place-items: center;
          margin: 4px 0;
        }
        .clarity-circle-svg {
          width: 100%;
          height: 100%;
        }
        .clarity-circle-text {
          position: absolute;
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: 16px;
          color: #111111;
        }
        .panel-desc {
          font-family: var(--font-sans);
          font-size: 11px;
          color: #666;
          line-height: 1.4;
          margin: 0;
        }

        .panel-answers {
          margin-top: 14px;
          grid-column: 2;
        }
        .answers-list {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .answer-row {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .answer-bullet {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: #c4b5fd;
          flex-shrink: 0;
        }
        .answer-text {
          font-family: var(--font-sans);
          font-size: 11.5px;
          font-weight: 500;
          color: #333;
        }

        /* Clarity Section CTA Wrap */
        .clarity-cta-wrap {
          margin-top: 45px;
          text-align: center;
        }

        /* ─── SECTION 04: HOW IT WORKS ────────────────────────────────── */
        .how-it-works-section {
          width: 100%;
          background-color: #f7f6f3;
          position: relative;
          z-index: 2;
          padding: clamp(100px, 12vw, 160px) clamp(24px, 5vw, 72px);
          overflow: hidden;
          border-top: 1px solid rgba(0, 0, 0, 0.05);
        }

        .how-glow {
          position: absolute;
          inset: 0;
          background: radial-gradient(
            ellipse at 50% 50%,
            rgba(214, 194, 255, 0.15) 0%,
            rgba(255, 205, 216, 0.10) 30%,
            transparent 68%
          );
          pointer-events: none;
          z-index: 0;
        }

        .how-inner {
          position: relative;
          z-index: 1;
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          flex-direction: column;
          align-items: center;
        }

        /* Section Intro */
        .how-intro {
          text-align: center;
          max-width: 800px;
          width: 100%;
          margin: 0 auto;
          position: relative;
          opacity: 0;
          transform: translateY(20px);
          transition: opacity 0.75s cubic-bezier(0.22, 1, 0.36, 1), transform 0.75s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .how-intro.in-view {
          opacity: 1;
          transform: translateY(0);
        }

        .how-eyebrow {
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #777777;
          margin-bottom: 20px;
        }

        .how-headline-wrap {
          position: relative;
          width: 100%;
        }

        .how-headline {
          font-family: var(--font-display);
          font-size: clamp(44px, 5.5vw, 76px);
          line-height: 0.98;
          letter-spacing: -0.045em;
          color: #111111;
          text-align: center;
          max-width: 760px;
          margin: 0 auto;
        }

        /* Editorial Note (Desktop Only) */
        .how-editorial-note {
          position: absolute;
          right: 0;
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          font-family: var(--font-sans);
          font-size: 11px;
          font-weight: 500;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #a0a0a0;
          line-height: 1.4;
          text-align: right;
        }

        .how-subhead {
          font-family: var(--font-sans);
          font-weight: 400;
          font-size: clamp(15px, 1.35vw, 17px);
          line-height: 1.6;
          color: #6d6d6d;
          max-width: 450px;
          text-align: center;
          margin: 24px auto 0;
        }

        /* ─── ISOMETRIC FINANCIAL INFRASTRUCTURE VISUALIZATION ───────── */
        .how-isometric-wrap {
          position: relative;
          width: 100%;
          max-width: 1060px;
          margin-top: clamp(60px, 7.5vw, 95px);
          display: flex;
          justify-content: center;
          align-items: center;
          opacity: 0;
          transform: translateY(30px) scale(0.98);
          transition: opacity 1.0s cubic-bezier(0.22, 1, 0.36, 1) 0.15s, transform 1.0s cubic-bezier(0.22, 1, 0.36, 1) 0.15s;
        }
        .how-isometric-wrap.in-view {
          opacity: 1;
          transform: translateY(0) scale(1);
        }

        .how-image-container {
          width: 100%;
          display: flex;
          justify-content: center;
          align-items: center;
          position: relative;
        }

        .how-isometric-img {
          width: 100%;
          max-width: 1080px;
          height: auto;
          display: block;
          object-fit: contain;
          border-radius: 18px;
          filter: drop-shadow(0 20px 48px rgba(25, 20, 45, 0.07));
          transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
        }
        .how-isometric-img:hover {
          transform: translateY(-3px) scale(1.004);
        }

        /* ─── PROCESS AREA (3 CONNECTED STEPS) ────────────────────────── */
        .how-process-grid {
          display: grid;
          grid-template-columns: 1fr auto 1fr auto 1fr;
          align-items: flex-start;
          width: 100%;
          max-width: 1000px;
          margin-top: clamp(50px, 6vw, 75px);
          position: relative;
          opacity: 0;
          transform: translateY(25px);
          transition: opacity 0.85s cubic-bezier(0.22, 1, 0.36, 1) 0.25s, transform 0.85s cubic-bezier(0.22, 1, 0.36, 1) 0.25s;
        }
        .how-process-grid.in-view {
          opacity: 1;
          transform: translateY(0);
        }

        /* Step Article Item */
        .how-step {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          padding: 0 12px;
          position: relative;
        }

        .how-step-top {
          display: flex;
          flex-direction: column;
          align-items: center;
          position: relative;
        }

        .how-step-num {
          font-family: var(--font-sans);
          font-size: 12px;
          font-weight: 600;
          letter-spacing: 0.08em;
          color: #a0a0a0;
          margin-bottom: 16px;
        }

        .how-step-icon-wrap {
          position: relative;
          display: grid;
          place-items: center;
        }

        .how-step-icon {
          width: 44px;
          height: 44px;
          border-radius: 50%;
          background: #ffffff;
          border: 1px solid rgba(0, 0, 0, 0.07);
          box-shadow: 0 8px 25px rgba(0, 0, 0, 0.05);
          display: grid;
          place-items: center;
          font-size: 14px;
          color: #222222;
          transition: transform 0.3s ease, box-shadow 0.3s ease, background 0.4s ease, color 0.4s ease;
        }

        .how-step.active .how-step-icon,
        .how-step:hover .how-step-icon {
          background: #111111;
          color: #ffffff;
          box-shadow: 0 10px 30px rgba(0, 0, 0, 0.12);
        }

        .how-step:hover .how-step-icon {
          transform: translateY(-3px);
        }

        .how-step-title {
          font-family: var(--font-sans);
          font-size: clamp(20px, 2vw, 25px);
          font-weight: 600;
          letter-spacing: -0.025em;
          color: #111111;
          margin-top: 22px;
        }

        .how-step-desc {
          font-family: var(--font-sans);
          font-size: 14px;
          line-height: 1.6;
          font-weight: 400;
          color: #777777;
          max-width: 230px;
          margin: 10px auto 0;
        }

        /* Connectors (Desktop) */
        .how-connector {
          display: flex;
          align-items: center;
          justify-content: center;
          position: relative;
          width: clamp(60px, 9vw, 140px);
          margin-top: 44px;
        }

        .how-connector-line {
          width: 100%;
          height: 1px;
          background: rgba(0, 0, 0, 0.10);
          transform-origin: left;
          transform: scaleX(0);
          transition: transform 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.4s;
        }
        .how-process-grid.in-view .how-connector-line {
          transform: scaleX(1);
        }

        .how-connector-arrow {
          position: absolute;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          font-family: var(--font-sans);
          font-size: 12px;
          color: #9a9a9a;
          background: #f7f6f3;
          padding: 0 4px;
        }

        /* Subtle Progress Line */
        .how-progress-line-wrap {
          width: 100%;
          max-width: 760px;
          margin-top: 50px;
          display: flex;
          justify-content: center;
        }
        .how-progress-line {
          width: 100%;
          height: 2px;
          background: linear-gradient(
            90deg,
            rgba(193, 173, 255, 0.8),
            rgba(255, 176, 198, 0.7),
            rgba(255, 191, 155, 0.8)
          );
          opacity: 0.35;
          border-radius: 999px;
        }

        /* Bottom Text CTA */
        .how-cta-wrap {
          margin-top: 60px;
          text-align: center;
        }
        .how-text-cta {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          height: 38px;
          padding: 0 22px;
          font-family: var(--font-sans);
          font-size: 13px;
          font-weight: 700;
          color: #ffffff !important;
          text-decoration: none;
          cursor: pointer;
          background: linear-gradient(
            to bottom,
            #3d3d3d 0%,
            #292929 45%,
            #191919 100%
          );
          border: 1px solid #111;
          border-radius: 8px;
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.18),
            0 1px 2px rgba(0, 0, 0, 0.25);
          transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
        }
        .how-text-cta:hover {
          background: linear-gradient(
            to bottom,
            #484848 0%,
            #303030 45%,
            #1c1c1c 100%
          );
          box-shadow:
            inset 0 1px 0 rgba(255, 255, 255, 0.25),
            0 2px 4px rgba(0, 0, 0, 0.35);
          transform: translateY(-1px);
        }
        .how-cta-arrow {
          transition: transform 0.2s ease;
          font-size: 14px;
        }
        .how-text-cta:hover .how-cta-arrow {
          transform: translateX(4px);
        }

        /* ─── TABLET BREAKPOINT (721px–899px) ─────────────────────────── */
        @media (min-width: 721px) and (max-width: 899px) {
          .lp-nav-link { padding: 5px 8px; font-size: 13px; }
          .lp-header-inner { gap: 12px; }
          .lp-stats-grid { gap: 12px 14px; }

          .problem-section {
            padding: clamp(70px, 9vw, 100px) clamp(20px, 4vw, 40px);
          }
          .problem-inner {
            gap: clamp(30px, 5vw, 50px);
          }
          .problem-headline {
            font-size: clamp(34px, 4.4vw, 48px);
          }
          .problem-visual-card {
            aspect-ratio: 1 / 0.85;
          }

          .clarity-section {
            padding: 80px 32px;
          }
          .product-body {
            grid-template-columns: 160px 1fr;
          }
          .dash-vis-container {
            grid-template-columns: 1fr;
          }
          .panel-answers {
            grid-column: 1;
          }

          .how-editorial-note {
            display: none;
          }
          .how-it-works-section {
            padding: 80px 32px;
          }
        }

        /* ─── MOBILE (<=720px) ────────────────────────────────────────── */
        @media (max-width: 720px) {
          .lp-page {
            padding: clamp(14px, 2.2vh, 22px) clamp(16px, 4vw, 24px);
          }
          .lp-header-inner  { display: none; }
          .lp-header-mobile { display: flex; }

          .lp-root { --trust-size: clamp(34px, 4.8vw, 40px); }

          .lp-hero {
            padding: 0 4px;
          }

          .lp-trust-row {
            margin-bottom: clamp(14px, 2.8vh, 26px);
          }
          .lp-trust-pill {
            font-size: 12px;
          }

          .lp-headline {
            font-size: clamp(26px, 8.8vw, 46px);
            letter-spacing: -0.08em;
            line-height: 1.05;
            white-space: normal;
            text-align: center;
            margin-bottom: clamp(14px, 2.4vh, 22px);
          }
          .lp-subhead {
            font-size: clamp(13.5px, 4vw, 16px);
            line-height: 1.55;
            max-width: 330px;
            margin-bottom: clamp(20px, 3.4vh, 32px);
          }

          .lp-stats-footer {
            padding-bottom: clamp(8px, 1.8vh, 18px);
          }
          .lp-stats-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 18px 20px;
          }
          .lp-stat {
            gap: 10px;
          }
          .lp-stat-label {
            font-size: 14.5px;
            line-height: 1.35;
          }
          .lp-stat-value {
            font-size: 17px;
            line-height: 1.2;
          }
          .lp-stat-icon {
            font-size: 28px;
          }

          /* Problem Section Mobile */
          .problem-section {
            padding: 80px 24px;
          }
          .problem-inner {
            grid-template-columns: 1fr;
            gap: 0;
          }
          .problem-content {
            transform: none;
          }
          .problem-content.in-view {
            transform: none;
          }
          .problem-headline {
            font-size: clamp(38px, 11vw, 52px);
            line-height: 1.0;
            max-width: 100%;
          }
          .problem-body {
            margin-top: 20px;
            max-width: 100%;
          }
          .problem-cta {
            margin-top: 24px;
          }
          .problem-visual-wrap {
            margin-top: 50px;
          }
          .problem-visual-card {
            aspect-ratio: 1 / 0.92;
            border-radius: 22px;
          }
          .problem-doc-stack {
            width: 68%;
            height: 72%;
          }
          .pill-rules {
            display: none;
          }
          .pill-deadlines {
            top: 10%;
            right: 8%;
          }
          .pill-owe {
            top: 32%;
            left: 4%;
          }
          .pill-missing {
            bottom: 10%;
            right: 6%;
          }

          /* Section 03 Mobile */
          .clarity-section {
            padding: 80px 20px;
          }
          .clarity-headline {
            font-size: clamp(38px, 11vw, 52px);
            line-height: 1.0;
          }
          .outer-pill {
            display: none;
          }
          .product-frame {
            border-radius: 20px;
            transform: none;
          }
          .product-frame:hover {
            transform: none;
          }
          .product-body {
            grid-template-columns: 1fr;
          }
          .product-sidebar {
            display: none;
          }
          .product-header {
            height: 58px;
            padding: 0 18px;
          }
          .product-main {
            padding: 20px;
            gap: 18px;
          }
          .dash-metrics-grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 12px;
            padding: 14px;
          }
          .dash-metric-divider {
            display: none;
          }
          .dash-metric-value {
            font-size: 22px;
          }
          .dash-vis-container {
            grid-template-columns: 1fr;
            gap: 16px;
          }
          .panel-answers {
            grid-column: 1;
            margin-top: 0;
          }

          /* Section 04 Mobile (Vertical Process) */
          .how-it-works-section {
            padding: 80px 20px;
          }
          .how-headline {
            font-size: clamp(38px, 11vw, 52px);
            line-height: 1.0;
          }
          .how-editorial-note {
            display: none;
          }
          .how-isometric-wrap {
            margin-top: 40px;
          }
          .how-process-grid {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 0;
            margin-top: 45px;
            padding-left: 8px;
          }
          .how-step {
            display: grid;
            grid-template-columns: 44px 1fr;
            column-gap: 18px;
            align-items: start;
            text-align: left;
            padding: 0;
            width: 100%;
          }
          .how-step-top {
            grid-column: 1;
            grid-row: 1 / span 2;
            align-items: center;
          }
          .how-step-num {
            margin-bottom: 8px;
          }
          .how-step-title {
            grid-column: 2;
            grid-row: 1;
            margin-top: 0;
            font-size: 20px;
          }
          .how-step-desc {
            grid-column: 2;
            grid-row: 2;
            margin-top: 6px;
            max-width: 100%;
            font-size: 14px;
          }
          .how-connector {
            width: 1px;
            height: 44px;
            margin: 10px 0 10px 21px;
          }
          .how-connector-line {
            width: 1px;
            height: 100%;
            transform-origin: top;
            transform: scaleY(0);
          }
          .how-process-grid.in-view .how-connector-line {
            transform: scaleY(1);
          }
          .how-connector-arrow {
            transform: translate(-50%, -50%) rotate(90deg);
            padding: 2px 0;
          }
          .how-progress-line-wrap {
            margin-top: 36px;
          }
          .how-cta-wrap {
            margin-top: 40px;
          }
        }

        @media (max-height: 700px) {
          .lp-page { padding-top: 8px; padding-bottom: 8px; }
          .lp-trust-row { margin-bottom: 8px; }
          .lp-subhead   { margin-bottom: 12px; }
          .lp-headline  { margin-bottom: 8px; }
          .lp-stats-footer { padding-bottom: 4px; }
          .lp-stats-grid { gap: 10px 14px; }
        }

        /* ─── VERY SMALL MOBILE (<=420px) ─────────────────────────────── */
        @media (max-width: 420px) {
          .lp-headline {
            font-size: clamp(24px, 8.4vw, 36px);
            letter-spacing: -0.09em;
            line-height: 1.04;
          }
          .problem-section {
            padding: 72px 20px;
          }
          .problem-headline {
            font-size: clamp(36px, 10.8vw, 46px);
          }
          .problem-body {
            font-size: 15px;
          }
          .problem-visual-card {
            border-radius: 20px;
          }
          .floating-pill {
            padding: 7px 12px;
            font-size: 10.5px;
          }

          .clarity-section {
            padding: 80px 20px;
          }
          .clarity-headline {
            font-size: clamp(34px, 10.5vw, 44px);
          }
          .product-frame {
            border-radius: 18px;
          }
          .product-main {
            padding: 16px;
          }
          .dash-metric-value {
            font-size: 20px;
          }
          .dash-chart-svg-wrap {
            height: 140px;
          }

          /* Section 04 very small mobile */
          .how-it-works-section {
            padding: 72px 20px;
          }
          .how-headline {
            font-size: clamp(34px, 10.5vw, 44px);
          }
          .how-step-title {
            font-size: 19px;
          }
          .how-step-desc {
            font-size: 14px;
          }
          .how-step-icon {
            width: 42px;
            height: 42px;
          }
        }

        
        
        
        /* ═══════════════════════════════════════════════════════════════════
           SECTION 05 — FEATURE / CLARITY SYSTEM (BEUI TILT CARDS)
           ═══════════════════════════════════════════════════════════════════ */
        .feature-clarity-section {
          position: relative;
          background: radial-gradient(ellipse at 50% 15%, #f4f0e7 0%, #eae4da 100%);
          padding: clamp(90px, 10vw, 150px) 40px;
          overflow: hidden;
          border-top: 1px solid rgba(0, 0, 0, 0.08);
          box-shadow: inset 0 3px 12px rgba(0, 0, 0, 0.025);
        }

        .feature-glow {
          position: absolute;
          top: 0;
          left: 50%;
          transform: translateX(-50%);
          width: 900px;
          height: 380px;
          background: radial-gradient(
            circle,
            rgba(255, 255, 255, 0.65) 0%,
            rgba(235, 228, 250, 0.35) 45%,
            rgba(234, 228, 218, 0) 75%
          );
          pointer-events: none;
        }

        .feature-inner {
          position: relative;
          width: calc(100% - 80px);
          max-width: 1180px;
          margin: 0 auto;
        }

        /* Two-Column Heading Grid */
        .feature-header-grid {
          display: grid;
          grid-template-columns: 1fr auto;
          justify-content: space-between;
          align-items: flex-end;
          gap: 40px;
          margin-bottom: clamp(48px, 6vw, 72px);
        }

        .feature-header-left {
          display: flex;
          flex-direction: column;
        }

        .feature-eyebrow {
          font-family: var(--font-sans);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.16em;
          color: #666666;
          text-transform: uppercase;
          margin-bottom: 18px;
        }

        .feature-headline {
          font-family: var(--font-display);
          font-size: clamp(42px, 5vw, 68px);
          line-height: 1.0;
          letter-spacing: -0.04em;
          color: #111111;
          font-weight: 400;
          max-width: 600px;
          margin: 0;
        }

        .feature-header-right {
          padding-bottom: 6px;
        }

        .feature-description {
          font-family: var(--font-sans);
          font-size: clamp(14px, 1.2vw, 16px);
          line-height: 1.55;
          color: #666666;
          max-width: 300px;
          margin: 0;
        }

        /* Metallic 3D Tilt Cards Grid (Equal Heights Guaranteed) */
        .feature-cards-grid {
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          align-items: stretch;
          gap: clamp(18px, 2.2vw, 24px);
          width: 100%;
          perspective: 1200px;
        }

        .feature-card-wrapper {
          position: relative;
          height: 100%;
          display: flex;
          transform-style: preserve-3d;
          perspective: 1000px;
        }

        /* BeUI Metallic Titanium / Platinum Surface */
        .feature-card {
          position: relative;
          width: 100%;
          height: 100%;
          min-height: 205px;
          background: linear-gradient(
            135deg,
            #ffffff 0%,
            #faf9fd 25%,
            #f0eff7 50%,
            #ffffff 75%,
            #f4f3f9 100%
          );
          border: 1px solid rgba(255, 255, 255, 0.95);
          border-radius: 20px;
          box-shadow:
            0 14px 34px rgba(25, 20, 45, 0.06),
            0 2px 6px rgba(0, 0, 0, 0.04),
            inset 0 1.5px 1.5px rgba(255, 255, 255, 1),
            inset 0 -1.5px 2px rgba(0, 0, 0, 0.05);
          padding: 28px 24px 24px 24px;
          display: flex;
          flex-direction: column;
          justify-content: flex-start;
          text-align: left;
          overflow: hidden;
          cursor: pointer;
          transform-style: preserve-3d;
          will-change: transform;
        }

        /* BeUI Specular Glare Overlay */
        .feature-card-glare {
          position: absolute;
          inset: 0;
          border-radius: 20px;
          pointer-events: none;
          z-index: 3;
          mix-blend-mode: overlay;
        }

        .feature-card-content {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          height: 100%;
          transform: translateZ(20px);
        }

        /* Metallic Icon Container */
        .feature-card-icon-wrap {
          width: 40px;
          height: 40px;
          border-radius: 50%;
          background: linear-gradient(135deg, #ffffff 0%, #ebe8f5 100%);
          border: 1px solid rgba(255, 255, 255, 0.95);
          box-shadow:
            0 4px 12px rgba(0, 0, 0, 0.06),
            inset 0 1.5px 1px rgba(255, 255, 255, 1),
            inset 0 -1px 1.5px rgba(0, 0, 0, 0.08);
          display: flex;
          align-items: center;
          justify-content: center;
          color: #111111;
          font-size: 14.5px;
          margin-bottom: 20px;
        }

        .feature-card-title {
          font-family: var(--font-sans);
          font-size: 17.5px;
          font-weight: 600;
          letter-spacing: -0.02em;
          color: #111111;
          line-height: 1.25;
          margin: 0 0 8px 0;
          min-height: 44px;
          display: flex;
          align-items: flex-start;
        }

        .feature-card-desc {
          font-family: var(--font-sans);
          font-size: 13.5px;
          line-height: 1.55;
          color: #666666;
          font-weight: 400;
          max-width: 260px;
          margin: 0;
        }

        /* Atmospheric Pastel Underglows */
        .feature-card-atmosphere {
          position: absolute;
          right: -25px;
          bottom: -25px;
          width: 150px;
          height: 150px;
          border-radius: 50%;
          filter: blur(36px);
          opacity: 0.55;
          pointer-events: none;
          z-index: 1;
        }

        .feature-card-atmosphere--lavender {
          background: radial-gradient(circle, rgba(196, 181, 253, 0.95) 0%, rgba(224, 231, 255, 0.5) 60%, transparent 100%);
        }

        .feature-card-atmosphere--pink {
          background: radial-gradient(circle, rgba(251, 207, 232, 0.95) 0%, rgba(254, 240, 245, 0.5) 60%, transparent 100%);
        }

        .feature-card-atmosphere--peach {
          background: radial-gradient(circle, rgba(254, 215, 170, 0.95) 0%, rgba(255, 247, 237, 0.5) 60%, transparent 100%);
        }

        /* Staggered Scroll Reveal Animations */
        .feature-eyebrow,
        .feature-headline,
        .feature-description,
        .feature-card-wrapper {
          opacity: 0;
          transform: translateY(24px);
          transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1), transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .feature-clarity-section.in-view .feature-eyebrow {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0s;
        }

        .feature-clarity-section.in-view .feature-headline {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.08s;
        }

        .feature-clarity-section.in-view .feature-description {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.16s;
        }

        .feature-clarity-section.in-view .feature-card-wrapper:nth-child(1) {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.24s;
        }

        .feature-clarity-section.in-view .feature-card-wrapper:nth-child(2) {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.32s;
        }

        .feature-clarity-section.in-view .feature-card-wrapper:nth-child(3) {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.40s;
        }

        /* Tablet Responsive (<=900px) */
        @media (max-width: 900px) {
          .feature-header-grid {
            gap: 24px;
          }
          .feature-headline {
            font-size: clamp(36px, 4.5vw, 52px);
          }
          .feature-card {
            min-height: 185px;
            padding: 24px 20px;
          }
        }

        /* Mobile Responsive (<=720px) */
        @media (max-width: 720px) {
          .feature-clarity-section {
            padding: 80px 20px;
          }
          .feature-inner {
            width: 100%;
          }
          .feature-header-grid {
            grid-template-columns: 1fr;
            gap: 16px;
            margin-bottom: 36px;
          }
          .feature-headline {
            font-size: clamp(38px, 11vw, 52px);
            max-width: 100%;
          }
          .feature-description {
            max-width: 100%;
            font-size: 14.5px;
          }
          .feature-cards-grid {
            grid-template-columns: 1fr;
            gap: 14px;
          }
          .feature-card {
            min-height: 155px;
            border-radius: 18px;
            padding: 22px 20px;
          }
          .feature-card-title {
            min-height: auto;
          }
          .feature-card-br {
            display: none;
          }
        }


        /* ═══════════════════════════════════════════════════════════════════
           SECTION 06 — TRUST / PROOF (CINEMATIC FULL-WIDTH)
           ═══════════════════════════════════════════════════════════════════ */
        .proof-section {
          position: relative;
          width: 100vw;
          left: 50%;
          right: 50%;
          margin-left: -50vw;
          margin-right: -50vw;
          min-height: clamp(430px, 45vh, 500px);
          height: clamp(430px, 45vh, 500px);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          background: #08080a;
          color: #ffffff;
        }

        .proof-bg {
          position: absolute;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
          background: radial-gradient(circle at 50% 50%, #110e1b 0%, #08080a 100%);
        }

        /* Layer: Data texture & binary characters */
        .proof-bg-data {
          position: absolute;
          inset: -10%;
          background-image: radial-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 0);
          background-size: 24px 24px;
          opacity: 0.65;
          will-change: transform;
        }
        .proof-bg-data::after {
          content: '01001 10110 00101 11010 01100 10011 01010 11001 00110';
          position: absolute;
          top: 18%;
          left: 6%;
          right: 6%;
          font-family: monospace;
          font-size: 11px;
          letter-spacing: 16px;
          color: rgba(255, 255, 255, 0.038);
          word-break: break-all;
          user-select: none;
          pointer-events: none;
        }

        /* Layer: Wave back (purple, lavender, dusty pink, peach highlights) */
        .proof-bg-wave-back {
          position: absolute;
          top: -35%;
          left: -20%;
          width: 140%;
          height: 170%;
          background: radial-gradient(
            ellipse at 35% 25%,
            rgba(180, 110, 190, 0.26) 0%,
            rgba(130, 70, 160, 0.18) 25%,
            rgba(215, 140, 140, 0.12) 45%,
            rgba(235, 175, 145, 0.08) 60%,
            transparent 75%
          );
          filter: blur(50px);
          will-change: transform;
        }

        /* Layer: Wave front (deep black curved shape behind typography for high contrast) */
        .proof-bg-wave-front {
          position: absolute;
          bottom: -25%;
          left: -10%;
          width: 120%;
          height: 140%;
          background: radial-gradient(
            ellipse at 50% 65%,
            #050507 0%,
            #0a0810 50%,
            transparent 85%
          );
          filter: blur(30px);
          will-change: transform;
        }

        /* Fine grain texture overlay */
        .proof-bg-grain {
          position: absolute;
          inset: 0;
          background-image: radial-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 0);
          background-size: 4px 4px;
          opacity: 0.7;
          pointer-events: none;
        }

        /* Content Container */
        .proof-content {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 40px 24px;
          max-width: 840px;
          width: 100%;
          margin: 0 auto;
        }

        /* Eyebrow */
        .proof-eyebrow {
          font-family: var(--font-sans);
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.72);
          margin-bottom: 20px;
        }

        /* Headline */
        .proof-headline {
          font-family: var(--font-display);
          font-weight: 400;
          font-size: clamp(32px, 3.8vw, 54px);
          line-height: 1.08;
          letter-spacing: -0.04em;
          color: #ffffff;
          max-width: 1000px;
          margin-bottom: 30px;
          white-space: pre-line;
        }

        .proof-hl-line {
          display: block;
          white-space: nowrap;
        }

        /* CTA Wrap & Button */
        .proof-cta-wrap {
          display: flex;
          justify-content: center;
        }

        .proof-cta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #ffffff;
          color: #000000;
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: 14px;
          padding: 12px 25px;
          border-radius: 999px;
          border: none;
          cursor: pointer;
          text-decoration: none;
          box-shadow: 0 0 0 1px rgba(255,255,255,0.12), 0 0 24px rgba(255,255,255,0.18);
          transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .proof-cta:hover {
          transform: translateY(-2px) scale(1.02);
          box-shadow: 0 0 0 1px rgba(255,255,255,0.25), 0 0 32px rgba(255,255,255,0.3);
        }

        .proof-cta-arrow {
          display: inline-block;
          transition: transform 0.2s ease;
        }

        .proof-cta:hover .proof-cta-arrow {
          transform: translateX(3px);
        }

        /* Target Animation */
        [data-proof-eyebrow],
        [data-proof-heading],
        [data-proof-cta] {
          opacity: 0;
          transform: translateY(24px);
          transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1), transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .proof-section.in-view [data-proof-eyebrow] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0s;
        }

        .proof-section.in-view [data-proof-heading] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.12s;
        }

        .proof-section.in-view [data-proof-cta] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.28s;
        }

        /* Mobile adjustments (<=720px) */
        @media (max-width: 720px) {
          .proof-section {
            min-height: clamp(420px, 50vh, 500px);
            height: clamp(420px, 50vh, 500px);
          }
          .proof-eyebrow {
            font-size: 9.5px;
            margin-bottom: 16px;
          }
          .proof-headline {
            font-size: clamp(28px, 8.5vw, 42px);
            max-width: 90%;
            margin-bottom: 26px;
          }
          .proof-hl-line {
            white-space: normal;
          }
        }


        /* ═══════════════════════════════════════════════════════════════════
           SECTION 07 — FAQ (LIGHT & RESTRAINED)
           ═══════════════════════════════════════════════════════════════════ */
        .faq-section {
          position: relative;
          background: #f8f7f5;
          padding: clamp(90px, 10vw, 140px) 40px;
          border-top: 1px solid rgba(20, 20, 20, 0.06);
        }

        .faq-inner {
          max-width: 1080px;
          margin: 0 auto;
          width: 100%;
        }

        /* Two-Column Header */
        .faq-header-grid {
          display: grid;
          grid-template-columns: 1fr auto;
          align-items: flex-end;
          gap: 40px;
          margin-bottom: clamp(48px, 6vw, 72px);
        }

        .faq-header-left {
          display: flex;
          flex-direction: column;
        }

        .faq-eyebrow {
          font-family: var(--font-sans);
          font-size: 11px;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #666666;
          margin-bottom: 12px;
        }

        .faq-heading {
          font-family: var(--font-display);
          font-size: clamp(42px, 5vw, 62px);
          line-height: 1;
          letter-spacing: -0.04em;
          color: #111111;
          margin: 0;
        }

        .faq-header-right {
          max-width: 220px;
          padding-bottom: 6px;
        }

        .faq-description {
          font-family: var(--font-sans);
          font-size: 14px;
          line-height: 1.5;
          color: #666666;
          margin: 0;
        }

        /* FAQ List */
        .faq-list {
          width: 100%;
          display: flex;
          flex-direction: column;
        }

        .faq-item {
          border-top: 1px solid rgba(20, 20, 20, 0.10);
        }

        .faq-item:last-child {
          border-bottom: 1px solid rgba(20, 20, 20, 0.10);
        }

        .faq-question-btn {
          width: 100%;
          min-height: 60px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 18px 0;
          background: transparent;
          border: none;
          cursor: pointer;
          text-align: left;
          color: #151515;
          transition: color 0.2s ease;
        }

        .faq-question-btn:hover .faq-question-text {
          color: #000000;
        }

        .faq-question-btn:hover .faq-plus-icon {
          transform: translateX(2px);
        }

        .faq-item.is-open .faq-question-btn:hover .faq-plus-icon {
          transform: rotate(45deg) translateX(1px);
        }

        .faq-question-text {
          font-family: var(--font-sans);
          font-size: 15px;
          font-weight: 500;
          color: #151515;
          transition: color 0.2s ease;
        }

        .faq-plus-icon {
          font-family: var(--font-sans);
          font-size: 20px;
          font-weight: 400;
          color: #222222;
          line-height: 1;
          display: inline-block;
          transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
          margin-left: 16px;
          flex-shrink: 0;
        }

        .faq-item.is-open .faq-plus-icon {
          transform: rotate(45deg);
        }

        /* Answer Collapse Container */
        .faq-answer-collapse {
          max-height: 0;
          opacity: 0;
          overflow: hidden;
          transition: max-height 0.35s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.35s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .faq-item.is-open .faq-answer-collapse {
          max-height: 200px;
          opacity: 1;
        }

        .faq-answer-text {
          font-family: var(--font-sans);
          font-size: 14px;
          line-height: 1.6;
          color: #666666;
          max-width: 650px;
          padding: 0 40px 22px 0;
          margin: 0;
        }

        /* Target Animations */
        [data-faq-eyebrow],
        [data-faq-heading],
        [data-faq-description],
        [data-faq-item] {
          opacity: 0;
          transform: translateY(20px);
          transition: opacity 0.7s cubic-bezier(0.22, 1, 0.36, 1), transform 0.7s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .faq-section.in-view [data-faq-eyebrow] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0s;
        }

        .faq-section.in-view [data-faq-heading] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.08s;
        }

        .faq-section.in-view [data-faq-description] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.14s;
        }

        .faq-section.in-view [data-faq-item]:nth-child(1) { opacity: 1; transform: translateY(0); transition-delay: 0.20s; }
        .faq-section.in-view [data-faq-item]:nth-child(2) { opacity: 1; transform: translateY(0); transition-delay: 0.26s; }
        .faq-section.in-view [data-faq-item]:nth-child(3) { opacity: 1; transform: translateY(0); transition-delay: 0.32s; }
        .faq-section.in-view [data-faq-item]:nth-child(4) { opacity: 1; transform: translateY(0); transition-delay: 0.38s; }
        .faq-section.in-view [data-faq-item]:nth-child(5) { opacity: 1; transform: translateY(0); transition-delay: 0.44s; }

        /* Mobile Responsive (<=720px) */
        @media (max-width: 720px) {
          .faq-section {
            padding: 80px 20px;
          }
          .faq-header-grid {
            grid-template-columns: 1fr;
            gap: 16px;
            margin-bottom: 40px;
          }
          .faq-heading {
            font-size: clamp(38px, 11vw, 50px);
          }
          .faq-header-right {
            max-width: 100%;
            padding-bottom: 0;
          }
          .faq-question-text {
            font-size: 14px;
          }
          .faq-question-btn {
            padding: 16px 0;
          }
          .faq-answer-text {
            font-size: 13.5px;
            padding-right: 20px;
          }
        }


        /* ═══════════════════════════════════════════════════════════════════
           SECTION 08 — FINAL CINEMATIC CTA
           ═══════════════════════════════════════════════════════════════════ */
        .final-cta-section {
          position: relative;
          width: 100vw;
          left: 50%;
          right: 50%;
          margin-left: -50vw;
          margin-right: -50vw;
          min-height: clamp(430px, 45vh, 500px);
          height: clamp(430px, 45vh, 500px);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          background: #08080a;
          color: #ffffff;
        }

        .final-cta-bg {
          position: absolute;
          inset: 0;
          z-index: 0;
          pointer-events: none;
          overflow: hidden;
          background: radial-gradient(circle at 50% 50%, #110e1b 0%, #08080a 100%);
        }

        /* Layer: Data texture & binary characters */
        .final-cta-data {
          position: absolute;
          inset: -10%;
          background-image: radial-gradient(rgba(255, 255, 255, 0.04) 1px, transparent 0);
          background-size: 24px 24px;
          opacity: 0.65;
          will-change: transform;
        }
        .final-cta-data::after {
          content: '01001 10110 00101 11010 01100 10011 01010 11001 00110';
          position: absolute;
          top: 20%;
          left: 6%;
          right: 6%;
          font-family: monospace;
          font-size: 11px;
          letter-spacing: 16px;
          color: rgba(255, 255, 255, 0.038);
          word-break: break-all;
          user-select: none;
          pointer-events: none;
        }

        /* Layer: Wave back (purple, lavender, dusty pink, peach highlights) */
        .final-cta-wave-back {
          position: absolute;
          top: -35%;
          left: -20%;
          width: 140%;
          height: 170%;
          background: radial-gradient(
            ellipse at 35% 25%,
            rgba(180, 110, 190, 0.26) 0%,
            rgba(130, 70, 160, 0.18) 25%,
            rgba(215, 140, 140, 0.12) 45%,
            rgba(235, 175, 145, 0.08) 60%,
            transparent 75%
          );
          filter: blur(50px);
          will-change: transform;
        }

        /* Layer: Wave front (deep black curved shape behind typography for high contrast) */
        .final-cta-wave-front {
          position: absolute;
          bottom: -25%;
          left: -10%;
          width: 120%;
          height: 140%;
          background: radial-gradient(
            ellipse at 50% 65%,
            #050507 0%,
            #0a0810 50%,
            transparent 85%
          );
          filter: blur(30px);
          will-change: transform;
        }

        /* Fine grain texture overlay */
        .final-cta-grain {
          position: absolute;
          inset: 0;
          background-image: radial-gradient(rgba(255, 255, 255, 0.03) 1px, transparent 0);
          background-size: 4px 4px;
          opacity: 0.7;
          pointer-events: none;
        }

        /* Content Container */
        .final-cta-content {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          padding: 40px 24px;
          max-width: 840px;
          width: 100%;
          margin: 0 auto;
        }

        /* Eyebrow */
        .final-cta-eyebrow {
          font-family: var(--font-sans);
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: rgba(255, 255, 255, 0.72);
          margin-bottom: 18px;
        }

        /* Headline */
        .final-cta-headline {
          font-family: var(--font-display);
          font-weight: 400;
          font-size: clamp(32px, 3.8vw, 54px);
          line-height: 1.08;
          letter-spacing: -0.04em;
          color: #ffffff;
          max-width: 960px;
          margin-bottom: 28px;
          text-align: center;
        }

        .final-hl-line {
          display: block;
          white-space: nowrap;
        }

        /* CTA Wrap & Button */
        .final-cta-btn-wrap {
          display: flex;
          justify-content: center;
        }

        .final-cta-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          background: #ffffff;
          color: #000000;
          font-family: var(--font-sans);
          font-weight: 600;
          font-size: 14px;
          padding: 12px 24px;
          border-radius: 999px;
          border: none;
          cursor: pointer;
          text-decoration: none;
          box-shadow: 0 0 0 1px rgba(255,255,255,0.12), 0 0 22px rgba(255,255,255,0.20), 0 0 40px rgba(255,255,255,0.08);
          transition: transform 0.3s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.3s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .final-cta-btn:hover {
          transform: translateY(-2px) scale(1.02);
          box-shadow: 0 0 0 1px rgba(255,255,255,0.25), 0 0 32px rgba(255,255,255,0.30), 0 0 48px rgba(255,255,255,0.14);
        }

        .final-cta-arrow {
          display: inline-block;
          transition: transform 0.2s ease;
        }

        .final-cta-btn:hover .final-cta-arrow {
          transform: translateX(3px);
        }

        /* Target Animations */
        [data-final-eyebrow],
        [data-final-heading],
        [data-final-cta] {
          opacity: 0;
          transform: translateY(24px);
          transition: opacity 0.85s cubic-bezier(0.22, 1, 0.36, 1), transform 0.85s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .final-cta-section.in-view [data-final-eyebrow] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0s;
        }

        .final-cta-section.in-view [data-final-heading] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.12s;
        }

        .final-cta-section.in-view [data-final-cta] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.28s;
        }

        /* Mobile adjustments (<=720px) */
        @media (max-width: 720px) {
          .final-cta-section {
            min-height: clamp(440px, 50vh, 520px);
            height: clamp(440px, 50vh, 520px);
          }
          .final-cta-eyebrow {
            font-size: 9.5px;
            margin-bottom: 14px;
          }
          .final-cta-headline {
            font-size: clamp(28px, 8.5vw, 42px);
            max-width: 90%;
            margin-bottom: 24px;
          }
          .final-hl-line {
            white-space: normal;
          }
        }


        /* ═══════════════════════════════════════════════════════════════════
           SECTION 09 — FOOTER (1:1 REFERENCE RECREATION)
           ═══════════════════════════════════════════════════════════════════ */
        .footer-artistic-section {
          position: relative;
          width: 100vw;
          left: 50%;
          right: 50%;
          margin-left: -50vw;
          margin-right: -50vw;
          min-height: clamp(560px, 60vh, 640px);
          height: clamp(560px, 60vh, 640px);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          overflow: hidden;
          background: #f4f1f3;
          color: #111111;
        }

        /* Hazy Atmospheric Background */
        .footer-bg-atmosphere {
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background:
            radial-gradient(ellipse at 50% 100%, rgba(220, 205, 235, 0.55) 0%, rgba(240, 225, 235, 0.35) 40%, transparent 80%),
            radial-gradient(circle at 15% 75%, rgba(235, 215, 225, 0.4) 0%, transparent 60%),
            radial-gradient(circle at 85% 80%, rgba(215, 210, 240, 0.45) 0%, transparent 60%);
        }

        .footer-bg-grain {
          position: absolute;
          inset: 0;
          z-index: 1;
          pointer-events: none;
          background-image: radial-gradient(rgba(0, 0, 0, 0.035) 1px, transparent 0);
          background-size: 4px 4px;
          opacity: 0.8;
        }

        /* Main Container */
        .footer-content-inner {
          position: relative;
          z-index: 2;
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          padding: clamp(60px, 7vw, 90px) clamp(24px, 4vw, 56px) 0;
          margin: 0 auto;
        }

        /* ─── TOP LINK AREA ───────────────────────────────────────────── */
        .footer-top-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(130px, 180px)) 1fr;
          gap: clamp(24px, 4vw, 64px);
          width: 100%;
        }

        .footer-col {
          display: flex;
          flex-direction: column;
        }

        .footer-col-eyebrow {
          font-family: var(--font-sans);
          font-size: 10px;
          font-weight: 600;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #888888;
          margin-bottom: 16px;
        }

        .footer-col-links {
          display: flex;
          flex-direction: column;
          gap: 10px;
          list-style: none;
          margin: 0;
          padding: 0;
        }

        .footer-col-link {
          font-family: var(--font-sans);
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.04em;
          text-transform: uppercase;
          color: #222222;
          text-decoration: none;
          transition: transform 0.2s ease, opacity 0.2s ease;
        }

        .footer-col-link:hover {
          opacity: 0.6;
          transform: translateY(-1px);
        }

        /* ─── DISTRIBUTED SOCIAL LINKS (WIDE SPAN) ───────────────────── */
        .footer-social-span {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          width: 100%;
          padding-left: clamp(20px, 4vw, 60px);
        }

        .footer-social-link {
          font-family: var(--font-sans);
          font-size: 10.5px;
          font-weight: 500;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #222222;
          text-decoration: none;
          transition: transform 0.2s ease, opacity 0.2s ease;
        }

        .footer-social-link:hover {
          opacity: 0.6;
          transform: translateY(-1px);
        }

        /* ─── LOWER LEGAL & COPYRIGHT ROW ────────────────────────────── */
        .footer-lower-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          width: 100%;
          padding-bottom: clamp(16px, 2vh, 28px);
          position: relative;
          z-index: 3;
        }

        .footer-copyright {
          font-family: var(--font-sans);
          font-size: 10px;
          font-weight: 500;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #777777;
        }

        .footer-legal-links {
          display: flex;
          align-items: center;
          gap: 28px;
        }

        .footer-legal-link {
          font-family: var(--font-sans);
          font-size: 10px;
          font-weight: 500;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: #777777;
          text-decoration: none;
          transition: opacity 0.2s ease;
        }

        .footer-legal-link:hover {
          opacity: 0.6;
        }

        /* ─── GIANT OVERSIZED BRAND WORDMARK ──────────────────────────── */
        .footer-wordmark-wrap {
          position: absolute;
          bottom: -15px;
          left: 50%;
          transform: translateX(-50%);
          width: 100vw;
          z-index: 4;
          pointer-events: none;
          overflow: visible;
          text-align: center;
          line-height: 0.75;
        }

        .footer-wordmark {
          display: inline-block;
          font-family: var(--font-sans);
          font-size: clamp(180px, 27vw, 420px);
          font-weight: 900;
          line-height: 0.75;
          letter-spacing: -0.09em;
          color: #000000;
          text-transform: uppercase;
          white-space: nowrap;
          user-select: none;
          transform: scaleX(1.04);
        }

        /* ─── OVERLAPPING 3D OBJECTS ──────────────────────────────────── */
        .footer-3d-objects {
          position: absolute;
          inset: 0;
          z-index: 5;
          pointer-events: none;
        }

        /* Object 1: Lower-left edge (document sheet / tax badge) */
        .footer-object-1 {
          position: absolute;
          bottom: 4%;
          left: 3%;
          width: clamp(70px, 10vw, 130px);
          height: clamp(70px, 10vw, 130px);
          background: linear-gradient(135deg, #1f1f24 0%, #0d0d10 100%);
          border-radius: 24px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          box-shadow:
            0 24px 48px rgba(0, 0, 0, 0.45),
            inset 0 1px 1px rgba(255, 255, 255, 0.25);
          transform: rotate(-18deg) translateY(10px);
          display: flex;
          align-items: center;
          justify-content: center;
          color: rgba(255, 255, 255, 0.85);
          font-size: clamp(24px, 3.5vw, 42px);
        }

        /* Object 2: Left/middle region (floating black metallic sphere) */
        .footer-object-2 {
          position: absolute;
          bottom: 32%;
          left: 18%;
          width: clamp(45px, 6vw, 75px);
          height: clamp(45px, 6vw, 75px);
          border-radius: 50%;
          background: radial-gradient(circle at 35% 30%, #44444e 0%, #15151a 60%, #08080a 100%);
          box-shadow:
            0 16px 32px rgba(0, 0, 0, 0.35),
            inset 0 2px 4px rgba(255, 255, 255, 0.4);
          transform: translateY(-10px);
        }

        /* Object 3: Upper area overlapping giant wordmark */
        .footer-object-3 {
          position: absolute;
          bottom: 42%;
          right: 28%;
          width: clamp(55px, 7vw, 90px);
          height: clamp(35px, 4.5vw, 55px);
          background: linear-gradient(140deg, #2b2b32 0%, #111115 100%);
          border-radius: 12px;
          border: 1px solid rgba(255, 255, 255, 0.15);
          box-shadow:
            0 20px 40px rgba(0, 0, 0, 0.4),
            inset 0 1px 1px rgba(255, 255, 255, 0.3);
          transform: rotate(14deg);
        }

        /* Object 4: Lower-right edge (sculptural dark geometric element) */
        .footer-object-4 {
          position: absolute;
          bottom: 2%;
          right: 4%;
          width: clamp(80px, 11vw, 150px);
          height: clamp(80px, 11vw, 150px);
          background: linear-gradient(135deg, #18181c 0%, #0a0a0d 100%);
          border-radius: 50% 20% 50% 20%;
          border: 1px solid rgba(255, 255, 255, 0.1);
          box-shadow:
            0 30px 60px rgba(0, 0, 0, 0.5),
            inset 0 1.5px 2px rgba(255, 255, 255, 0.2);
          transform: rotate(32deg);
        }

        /* ─── TARGET ANIMATIONS ───────────────────────────────────────── */
        [data-footer-nav],
        [data-footer-social] {
          opacity: 0;
          transform: translateY(15px);
          transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1), transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }

        [data-footer-legal] {
          opacity: 0;
          transform: translateY(15px);
          transition: opacity 0.8s cubic-bezier(0.22, 1, 0.36, 1), transform 0.8s cubic-bezier(0.22, 1, 0.36, 1);
        }

        [data-footer-wordmark] {
          opacity: 0;
          transform: scaleX(1.04) translateY(30px) scale(0.98);
          transition: opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
        }

        [data-footer-object] {
          opacity: 0;
          transition: opacity 0.9s cubic-bezier(0.22, 1, 0.36, 1), transform 0.9s cubic-bezier(0.22, 1, 0.36, 1);
        }

        .footer-artistic-section.in-view [data-footer-nav],
        .footer-artistic-section.in-view [data-footer-social] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.1s;
        }

        .footer-artistic-section.in-view [data-footer-legal] {
          opacity: 1;
          transform: translateY(0);
          transition-delay: 0.2s;
        }

        .footer-artistic-section.in-view [data-footer-wordmark] {
          opacity: 1;
          transform: scaleX(1.04) translateY(0) scale(1);
          transition-delay: 0.25s;
        }

        .footer-artistic-section.in-view [data-footer-object="1"] { opacity: 1; transition-delay: 0.32s; }
        .footer-artistic-section.in-view [data-footer-object="2"] { opacity: 1; transition-delay: 0.38s; }
        .footer-artistic-section.in-view [data-footer-object="3"] { opacity: 1; transition-delay: 0.44s; }
        .footer-artistic-section.in-view [data-footer-object="4"] { opacity: 1; transition-delay: 0.50s; }

        /* ─── MOBILE RESPONSIVE (<=720px) ─────────────────────────────── */
        @media (max-width: 720px) {
          .footer-artistic-section {
            min-height: 520px;
            height: auto;
            padding-bottom: 40px;
          }
          .footer-content-inner {
            padding: 50px 20px 0;
          }
          .footer-top-grid {
            grid-template-columns: 1fr 1fr;
            gap: 32px 20px;
          }
          .footer-social-span {
            grid-column: span 2;
            padding-left: 0;
            gap: 16px;
            flex-wrap: wrap;
            margin-top: 10px;
          }
          .footer-lower-row {
            flex-direction: column;
            align-items: flex-start;
            gap: 12px;
            margin-top: 40px;
            padding-bottom: 20px;
          }
          .footer-wordmark {
            font-size: clamp(130px, 30vw, 240px);
          }
          .footer-wordmark-wrap {
            bottom: -5px;
          }
        }


        /* ─── REDUCED MOTION ──────────────────────────────────────────── */
        @media (prefers-reduced-motion:reduce) {
          .lp-anim,.lp-hl-line,.lp-cta-btn,.lp-header,
          .lp-overlay,.lp-mobile-menu,.lp-mob-link,.lp-mob-signin,
          .problem-content,.problem-visual-wrap,.problem-cta,
          .clarity-intro,.product-showcase-wrap,.product-frame,
          .how-intro,.how-isometric-wrap,.how-process-grid,.how-connector-line {
            animation:none !important; opacity:1 !important;
            transform:none !important; filter:none !important;
          }
          .lp-headline { color:#ffffff; }
          .lp-hl-line  { opacity:1; transform:none; }
          .lp-splash   { display:none !important; }
          .problem-doc-stack,
          .floating-pill,
          .product-frame {
            transform: none !important;
          }
        }
      `}</style>

      {/* ── Landing root ─────────────────────────────────────────────────── */}
      <div className="lp-root">

        {/* BG Video */}
        <div className="lp-bg">
          <video autoPlay muted loop playsInline>
            <source
              src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260809_012548_ef22562c-c0ae-4816-ad9d-f8922af4e6a7.mp4"
              type="video/mp4"
            />
          </video>
        </div>

        {/* Page */}
        <div className="lp-page">

          {/* ── HEADER ────────────────────────────────────────────────── */}
          <header className="lp-header">

            {/* Desktop */}
            <div className="lp-header-inner">
              <button className="lp-logo-btn" aria-label="Home">
                <img src="/assets/ntax-logo.png" alt="ntax logo" className="lp-logo-img" />
              </button>
              <nav className="lp-nav-pill" aria-label="Primary navigation">
                <a href="#" className="lp-nav-link active">Home</a>
                <a href="#" className="lp-nav-link">Products</a>
                <a href="#" className="lp-nav-link">Case Studies</a>
                <a href="#" className="lp-nav-link">Contact</a>
              </nav>
              <button
                type="button"
                className="lp-signin-plain-btn"
                onClick={() => onOpenAuth('login')}
              >
                Sign in
              </button>
            </div>

            {/* Mobile */}
            <div className="lp-header-mobile">
              <button className="lp-logo-btn" aria-label="Home">
                <img src="/assets/ntax-logo.png" alt="ntax logo" className="lp-logo-img" />
              </button>
              <button
                ref={burgerRef}
                className="lp-burger-btn"
                aria-expanded="false"
                aria-controls="lp-mobile-menu"
                aria-label="Open menu"
                onClick={() => isOpen.current ? closeMenu() : openMenu()}
              >
                <span className="lp-burger-bar" />
                <span className="lp-burger-bar" />
                <span className="lp-burger-bar" />
              </button>
            </div>

          </header>

          {/* Mobile overlay */}
          <div ref={overlayRef} className="lp-overlay" hidden onClick={closeMenu} />

          {/* Mobile menu sheet */}
          <nav ref={menuRef} className="lp-mobile-menu" id="lp-mobile-menu" hidden>
            <a href="#" className="lp-mob-link active" onClick={closeMenu}>Home</a>
            <a href="#" className="lp-mob-link" onClick={closeMenu}>Products</a>
            <a href="#" className="lp-mob-link" onClick={closeMenu}>Case Studies</a>
            <a href="#" className="lp-mob-link" onClick={closeMenu}>Contact</a>
            <button className="lp-mob-signin" onClick={() => { closeMenu(); onOpenAuth('login'); }}>
              Sign in
            </button>
          </nav>

          {/* ── HERO ──────────────────────────────────────────────────── */}
          <main className="lp-hero">

            {/* Trust row */}
            <div className="lp-trust-row lp-anim" style={{ '--d': '0.05s' } as React.CSSProperties}>
              <div className="lp-avatar-stack">
                <div className="lp-avatar lp-a1">
                  <div className="lp-avatar-inner"><i className="fa-brands fa-microsoft" /></div>
                </div>
                <div className="lp-avatar lp-a2">
                  <div className="lp-avatar-inner"><i className="fa-brands fa-amazon" /></div>
                </div>
                <div className="lp-avatar lp-a3">
                  <div className="lp-avatar-inner"><i className="fa-brands fa-google" /></div>
                </div>
                <div className="lp-trust-pill">Trusted by 2000+ Enterprises</div>
              </div>
            </div>

            {/* Headline */}
            <h1 className="lp-headline">
              <span className="lp-hl-line" style={{ '--d': '0.12s' } as React.CSSProperties}>
                Take the Guesswork
              </span>
              <span className="lp-hl-line" style={{ '--d': '0.3s' } as React.CSSProperties}>
                Out of Taxes
              </span>
            </h1>

            {/* Subhead */}
            <p className="lp-subhead lp-anim" style={{ '--d': '0.28s' } as React.CSSProperties}>
              Understand your taxes, know what you owe, and never miss what matters.
            </p>

            {/* CTA */}
            <div className="lp-anim" style={{ '--d': '0.4s' } as React.CSSProperties}>
              <MagicButton variant="default" size="lg" rainbow={true} onClick={() => onOpenAuth('register')}>
                Get Started
              </MagicButton>
            </div>

          </main>

          {/* ── STATS ─────────────────────────────────────────────────── */}
          <footer className="lp-stats-footer">
            <div className="lp-stats-grid">
              <StatItem icon="<" target={24} decimals={0} suffix="/7" label="Tax Guidance" index={0} />
              <StatItem icon="%" target={100} decimals={0} suffix="%" label="Tax Clarity" index={1} />
              <StatItem icon="*" target={24} decimals={0} suffix="/7" label="Clear Answers When You Need Them" index={2} hideValue />
              <StatItem icon="#" target={2.4} decimals={1} suffix="M" label="Built For SMEs & Individuals" index={3} hideValue />
            </div>
          </footer>

        </div>

        {/* ── THE PROBLEM SECTION (STORYTELLING) ─────────────────────────── */}
        <section className="problem-section" aria-labelledby="problem-heading">
          <div className="problem-glow" aria-hidden="true" />
          <div className="problem-inner">

            {/* LEFT COLUMN: Narrative */}
            <div ref={problemContentRef} className="problem-content" id="problem-content">
              <div className="problem-eyebrow">THE PROBLEM</div>
              <h2 id="problem-heading" className="problem-headline">
                Taxes can feel<br />
                confusing, stressful<br />
                and uncertain.
              </h2>
              <p className="problem-body">
                Rules change. Deadlines creep up. And it isn't always clear
                what you owe, what you might be missing, or what actually
                matters.
              </p>
              <button
                className="problem-cta"
                type="button"
                onClick={() => onOpenAuth('register')}
              >
                <span>Take the Guesswork Out of Taxes</span>
                <span className="problem-cta-arrow" aria-hidden="true">→</span>
              </button>
            </div>

            {/* RIGHT COLUMN: Document Stack & Floating UI Labels */}
            <div ref={problemVisualRef} className="problem-visual-wrap" id="problem-visual" aria-hidden="true">
              <div className="problem-visual-card">
                <div className="problem-visual-grain" />
                <div className="problem-stack-shadow" />

                {/* Document Stack */}
                <div ref={docStackRef} className="problem-doc-stack" id="doc-stack">

                  {/* Layer 1 (Back, -8deg) */}
                  <div className="doc-sheet doc-sheet--1">
                    <div className="doc-header-row">
                      <div className="doc-header-block" />
                      <div className="doc-stamp" />
                    </div>
                    <div className="doc-line doc-line--long" />
                    <div className="doc-line doc-line--med" />
                    <div className="doc-row">
                      <div className="doc-box" />
                      <div className="doc-line doc-line--short" />
                    </div>
                    <div className="doc-table-block">
                      <div className="doc-table-row" />
                      <div className="doc-table-row" />
                    </div>
                  </div>

                  {/* Layer 2 (4deg) */}
                  <div className="doc-sheet doc-sheet--2">
                    <div className="doc-pill-tag" />
                    <div className="doc-line doc-line--full" />
                    <div className="doc-line doc-line--long" />
                    <div className="doc-highlight-area" />
                    <div className="doc-row">
                      <div className="doc-num-block" />
                      <div className="doc-num-block" />
                    </div>
                  </div>

                  {/* Layer 3 (-3deg) */}
                  <div className="doc-sheet doc-sheet--3">
                    <div className="doc-header-row">
                      <div className="doc-header-block doc-header-block--sm" />
                      <div className="doc-chip" />
                    </div>
                    <div className="doc-line doc-line--long" />
                    <div className="doc-line doc-line--med" />
                    <div className="doc-table-block">
                      <div className="doc-table-row" />
                      <div className="doc-table-row doc-table-row--highlight" />
                    </div>
                    <div className="doc-row">
                      <div className="doc-box" />
                      <div className="doc-line doc-line--med" />
                    </div>
                  </div>

                  {/* Layer 4 (Front, 2deg) */}
                  <div className="doc-sheet doc-sheet--4">
                    <div className="doc-header-row">
                      <div className="doc-header-block" />
                      <div className="doc-chip" />
                    </div>
                    <div className="doc-line doc-line--long" />
                    <div className="doc-line doc-line--full" />
                    <div className="doc-highlight-area doc-highlight-area--soft" />
                    <div className="doc-metrics-row">
                      <div className="doc-metric-item" />
                      <div className="doc-metric-item" />
                    </div>
                    <div className="doc-line doc-line--short" />
                    <div className="doc-barcode" />
                  </div>

                </div>

                {/* Floating UI Annotation Pills */}
                <div ref={pill1Ref} className="floating-pill pill-deadlines" id="pill-1">
                  <span>Deadlines</span>
                </div>
                <div ref={pill2Ref} className="floating-pill pill-owe" id="pill-2">
                  <span>What do I owe?</span>
                </div>
                <div ref={pill3Ref} className="floating-pill pill-missing" id="pill-3">
                  <span>Am I missing something?</span>
                </div>
                <div ref={pill4Ref} className="floating-pill pill-rules" id="pill-4">
                  <span>Rules change so often</span>
                </div>

              </div>
            </div>

          </div>
        </section>

        {/* ── SECTION 03: PRODUCT CLARITY ─────────────────────────────────── */}
        <section className="clarity-section" aria-labelledby="clarity-heading">
          <div className="clarity-glow" aria-hidden="true" />
          <div className="clarity-inner">

            {/* Centered Intro Header */}
            <div ref={clarityIntroRef} className="clarity-intro" id="clarity-intro">
              <div className="clarity-eyebrow">A CLEARER WAY FORWARD</div>
              <h2 id="clarity-heading" className="clarity-headline">
                Understand your taxes<br />
                at a glance.
              </h2>
              <p className="clarity-subhead">
                A simple view of what matters — so you can understand your taxes,
                know what you owe, and never miss what matters.
              </p>
            </div>

            {/* Product Showcase Container */}
            <div ref={productShowcaseRef} className="product-showcase-wrap" id="product-showcase">

              {/* Outer Floating UI Annotation Pills */}
              <div ref={outerPill1Ref} className="outer-pill pill-clarity-topleft" aria-hidden="true">
                <span>Tax clarity</span>
              </div>
              <div ref={outerPill2Ref} className="outer-pill pill-clarity-topright" aria-hidden="true">
                <span>What matters</span>
              </div>
              <div ref={outerPill3Ref} className="outer-pill pill-clarity-bottomright" aria-hidden="true">
                <span>Never miss a deadline</span>
              </div>

              {/* Main Product Frame */}
              <div className="product-frame">

                {/* Product Header */}
                <div className="product-header">
                  <div className="product-header-left">
                    <div className="product-logo-circle">
                      <img src="/assets/ntax-logo.png" alt="ntax" width="18" height="18" className="product-header-logo" />
                    </div>
                    <span className="product-header-title">Tax overview</span>
                  </div>
                  <div className="product-header-right">
                    <div className="product-user-pill">
                      <span className="user-status-dot" />
                      <span className="user-label">Active</span>
                      <div className="user-avatar-mini"><i className="fa-solid fa-user" /></div>
                    </div>
                  </div>
                </div>

                {/* Product Body Layout */}
                <div className="product-body">

                  {/* Left Sidebar Navigation */}
                  <aside className="product-sidebar">
                    <nav className="sidebar-nav">
                      <a href="#" className="sidebar-item active">
                        <i className="fa-solid fa-chart-pie" />
                        <span>Overview</span>
                      </a>
                      <a href="#" className="sidebar-item">
                        <i className="fa-solid fa-sparkles" />
                        <span>Tax clarity</span>
                      </a>
                      <a href="#" className="sidebar-item">
                        <i className="fa-solid fa-folder-open" />
                        <span>Documents</span>
                      </a>
                      <a href="#" className="sidebar-item">
                        <i className="fa-solid fa-circle-question" />
                        <span>Answers</span>
                      </a>
                    </nav>
                  </aside>

                  {/* Main Dashboard Area */}
                  <div className="product-main">

                    {/* Dashboard Title & Eyebrow */}
                    <div className="dash-title-block">
                      <span className="dash-eyebrow">TAX OVERVIEW</span>
                      <h3 className="dash-title">Your tax picture</h3>
                    </div>

                    {/* Top Metrics Row */}
                    <div className="dash-metrics-grid">
                      <div className="dash-metric-item dash-metric--primary">
                        <span className="dash-metric-label">Estimated tax</span>
                        <span className="dash-metric-value">$8,420</span>
                        <div className="dash-metric-accent" />
                      </div>
                      <div className="dash-metric-divider" />
                      <div className="dash-metric-item">
                        <span className="dash-metric-label">Paid so far</span>
                        <span className="dash-metric-value">$6,240</span>
                      </div>
                      <div className="dash-metric-divider" />
                      <div className="dash-metric-item">
                        <span className="dash-metric-label">Remaining</span>
                        <span className="dash-metric-value">$2,180</span>
                      </div>
                    </div>

                    {/* Main Visualization & Floating Panels Grid */}
                    <div className="dash-vis-container">

                      {/* Main Chart Card */}
                      <div className="dash-chart-card">
                        <div className="dash-chart-header">
                          <span className="dash-chart-title">Tax position</span>
                          <span className="dash-chart-badge">Annual progression</span>
                        </div>

                        {/* SVG Area & Line Chart */}
                        <div className="dash-chart-svg-wrap" aria-hidden="true">
                          <svg viewBox="0 0 540 200" preserveAspectRatio="none" className="dash-chart-svg">
                            <defs>
                              <linearGradient id="chartFillGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#d8c8ff" stopOpacity="0.55" />
                                <stop offset="50%" stopColor="#ffd0e0" stopOpacity="0.30" />
                                <stop offset="100%" stopColor="#ffe4d8" stopOpacity="0.04" />
                              </linearGradient>
                              <linearGradient id="chartStrokeGradient" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#9a7cf0" />
                                <stop offset="60%" stopColor="#f088ad" />
                                <stop offset="100%" stopColor="#f7a078" />
                              </linearGradient>
                            </defs>
                            {/* Subtle Grid Lines */}
                            <line x1="0" y1="40" x2="540" y2="40" stroke="rgba(0,0,0,0.04)" strokeDasharray="4 4" />
                            <line x1="0" y1="90" x2="540" y2="90" stroke="rgba(0,0,0,0.04)" strokeDasharray="4 4" />
                            <line x1="0" y1="140" x2="540" y2="140" stroke="rgba(0,0,0,0.04)" strokeDasharray="4 4" />

                            {/* Area Gradient */}
                            <path
                              d="M 0 160 C 90 145, 150 115, 230 110 C 310 105, 380 65, 460 48 C 500 40, 525 36, 540 34 L 540 190 L 0 190 Z"
                              fill="url(#chartFillGradient)"
                            />
                            {/* Line Stroke */}
                            <path
                              d="M 0 160 C 90 145, 150 115, 230 110 C 310 105, 380 65, 460 48 C 500 40, 525 36, 540 34"
                              fill="none"
                              stroke="url(#chartStrokeGradient)"
                              strokeWidth="2.5"
                              strokeLinecap="round"
                            />
                            {/* Key Data Points */}
                            <circle cx="230" cy="110" r="4.5" fill="#ffffff" stroke="#9a7cf0" strokeWidth="2" />
                            <circle cx="460" cy="48" r="4.5" fill="#ffffff" stroke="#f088ad" strokeWidth="2" />
                          </svg>
                        </div>

                        {/* Axis labels */}
                        <div className="chart-axis-labels">
                          <span>Q1</span>
                          <span>Q2</span>
                          <span>Q3</span>
                          <span>Q4</span>
                        </div>
                      </div>

                      {/* Floating Right-Side Clarity Panel */}
                      <div className="dash-floating-panel panel-clarity">
                        <div className="panel-header-row">
                          <span className="panel-title">Tax clarity</span>
                          <span className="panel-dot-indicator" />
                        </div>
                        <div className="clarity-circle-wrap">
                          <svg viewBox="0 0 80 80" className="clarity-circle-svg">
                            <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(0,0,0,0.06)" strokeWidth="6" />
                            <circle
                              cx="40" cy="40" r="32" fill="none"
                              stroke="url(#chartStrokeGradient)"
                              strokeWidth="6"
                              strokeDasharray="201"
                              strokeDashoffset="36"
                              strokeLinecap="round"
                              transform="rotate(-90 40 40)"
                            />
                          </svg>
                          <span className="clarity-circle-text">82%</span>
                        </div>
                        <p className="panel-desc">Everything important is in view.</p>
                      </div>

                      {/* Floating Answers Panel */}
                      <div className="dash-floating-panel panel-answers">
                        <div className="panel-header-row">
                          <span className="panel-title">Answers</span>
                        </div>
                        <div className="answers-list">
                          <div className="answer-row">
                            <span className="answer-bullet" />
                            <span className="answer-text">How much do I owe?</span>
                          </div>
                          <div className="answer-row">
                            <span className="answer-bullet" />
                            <span className="answer-text">When is my deadline?</span>
                          </div>
                          <div className="answer-row">
                            <span className="answer-bullet" />
                            <span className="answer-text">Am I missing anything?</span>
                          </div>
                        </div>
                      </div>

                    </div>

                  </div>

                </div>

              </div>

            </div>

            {/* Section CTA */}
            <div className="clarity-cta-wrap">
              <button
                className="clarity-cta-btn"
                type="button"
                onClick={() => onOpenAuth('register')}
              >
                <span>See how it works</span>
                <span className="clarity-cta-arrow" aria-hidden="true">→</span>
              </button>
            </div>

          </div>
        </section>

        {/* ── SECTION 04: HOW IT WORKS (EDITORIAL PROCESS WITH ISOMETRIC VISUAL) ── */}
        <section className="how-it-works-section" aria-labelledby="how-it-works-heading">
          <div className="how-glow" aria-hidden="true" />
          <div className="how-inner">

            {/* Centered Section Intro */}
            <div ref={howIntroRef} className="how-intro" id="how-intro">
              <div className="how-eyebrow">HOW IT WORKS</div>
              <div className="how-headline-wrap">
                <h2 id="how-it-works-heading" className="how-headline">
                  A simpler way<br />
                  to get tax clarity.
                </h2>
                {/* Editorial Note (Desktop only) */}
                <div className="how-editorial-note" aria-hidden="true">
                  <span>From confusion</span>
                  <span>to clarity.</span>
                </div>
              </div>
              <p className="how-subhead">
                Go from confusion to confidence in three simple steps.
              </p>
            </div>

            {/* ── LARGE ISOMETRIC FINANCIAL INFRASTRUCTURE VISUALIZATION ── */}
            {/* ── CINEMATIC LARGE-SCALE ISOMETRIC FINANCIAL INFRASTRUCTURE VISUALIZATION ── */}
            {/* ── CINEMATIC LARGE-SCALE ISOMETRIC FINANCIAL INFRASTRUCTURE VISUALIZATION ── */}
            <div ref={howVisualRef} className="how-isometric-wrap" id="how-isometric-visual">
              <div className="how-image-container">
                <img
                  src="/how-it-works-diagram.png"
                  alt="NTAX Financial Infrastructure & Central Tax Intelligence Visualization"
                  className="how-isometric-img"
                />
              </div>
            </div>

            {/* ── PROCESS AREA (3 CONNECTED STEPS) ────────────────────────── */}
            <div ref={howProcessRef} className="how-process-grid" id="how-process">

              {/* Step 01 */}
              <article className="how-step how-step--1 active">
                <div className="how-step-top">
                  <span className="how-step-num">01</span>
                  <div className="how-step-icon-wrap">
                    <div className="how-step-icon">
                      <i className="fa-solid fa-link" aria-hidden="true" />
                    </div>
                  </div>
                </div>
                <h3 className="how-step-title">Connect</h3>
                <p className="how-step-desc">Bring your tax information into one clear place.</p>
              </article>

              {/* Connector 1-2 */}
              <div className="how-connector how-connector--1" aria-hidden="true">
                <div className="how-connector-line" />
                <span className="how-connector-arrow">→</span>
              </div>

              {/* Step 02 */}
              <article className="how-step how-step--2">
                <div className="how-step-top">
                  <span className="how-step-num">02</span>
                  <div className="how-step-icon-wrap">
                    <div className="how-step-icon">
                      <i className="fa-solid fa-magnifying-glass" aria-hidden="true" />
                    </div>
                  </div>
                </div>
                <h3 className="how-step-title">Understand</h3>
                <p className="how-step-desc">See what you owe, what matters, and what needs your attention.</p>
              </article>

              {/* Connector 2-3 */}
              <div className="how-connector how-connector--2" aria-hidden="true">
                <div className="how-connector-line" />
                <span className="how-connector-arrow">→</span>
              </div>

              {/* Step 03 */}
              <article className="how-step how-step--3">
                <div className="how-step-top">
                  <span className="how-step-num">03</span>
                  <div className="how-step-icon-wrap">
                    <div className="how-step-icon">
                      <i className="fa-solid fa-check" aria-hidden="true" />
                    </div>
                  </div>
                </div>
                <h3 className="how-step-title">Stay on top</h3>
                <p className="how-step-desc">Keep important tax information and deadlines within reach.</p>
              </article>

            </div>

            {/* Process Highlight Line */}
            <div className="how-progress-line-wrap" aria-hidden="true">
              <div className="how-progress-line" />
            </div>

            {/* Bottom Text CTA */}
            <div className="how-cta-wrap">
              <a
                href="#"
                className="how-text-cta"
                onClick={(e) => {
                  e.preventDefault();
                  onOpenAuth('login');
                }}
              >
                <span>See how it works</span>
                <span className="how-cta-arrow" aria-hidden="true">→</span>
              </a>
            </div>

          </div>
        </section>

        {/* ── SECTION 05: FEATURE / CLARITY SYSTEM ───────────────────────── */}
        <section
          ref={featureSectionRef}
          className="feature-clarity-section"
          aria-labelledby="feature-heading"
          data-feature-reveal
        >
          <div className="feature-glow" aria-hidden="true" />
          <div className="feature-inner">

            {/* Two-Column Heading Area */}
            <div className="feature-header-grid">
              {/* Left Side: Eyebrow + Headline */}
              <div className="feature-header-left">
                <div className="feature-eyebrow" data-feature-target="eyebrow">
                  BUILT FOR CLARITY
                </div>
                <h2 id="feature-heading" className="feature-headline" data-feature-target="heading">
                  Everything you need<br />
                  to stay on top of taxes.
                </h2>
              </div>

              {/* Right Side: Supporting Copy */}
              <div className="feature-header-right">
                <p className="feature-description" data-feature-target="description">
                  Simple tools and clear answers to help you understand your taxes and stay focused on what matters.
                </p>
              </div>
            </div>

            {/* Feature Cards Grid (3 Columns) */}
            <div className="feature-cards-grid" data-feature-target="cards">
              {/* Card 01: Tax guidance 24/7 */}
              <TiltCard className="feature-card--1" dataTarget="card-1">
                <div className="feature-card-atmosphere feature-card-atmosphere--lavender" aria-hidden="true" />
                <div className="feature-card-content">
                  <div className="feature-card-icon-wrap">
                    <i className="fa-regular fa-comment-dots" aria-hidden="true" />
                  </div>
                  <h3 className="feature-card-title">Tax guidance 24/7</h3>
                  <p className="feature-card-desc">
                    Get clear, reliable guidance whenever you need it.
                  </p>
                </div>
              </TiltCard>

              {/* Card 02: Complete tax clarity */}
              <TiltCard className="feature-card--2" dataTarget="card-2">
                <div className="feature-card-atmosphere feature-card-atmosphere--pink" aria-hidden="true" />
                <div className="feature-card-content">
                  <div className="feature-card-icon-wrap">
                    <i className="fa-solid fa-shapes" aria-hidden="true" />
                  </div>
                  <h3 className="feature-card-title">Complete tax clarity</h3>
                  <p className="feature-card-desc">
                    Understand what you owe with confidence.
                  </p>
                </div>
              </TiltCard>

              {/* Card 03: Clear answers when you need them */}
              <TiltCard className="feature-card--3" dataTarget="card-3">
                <div className="feature-card-atmosphere feature-card-atmosphere--peach" aria-hidden="true" />
                <div className="feature-card-content">
                  <div className="feature-card-icon-wrap">
                    <i className="fa-regular fa-bell" aria-hidden="true" />
                  </div>
                  <h3 className="feature-card-title">Clear answers<br className="feature-card-br" />when you need them</h3>
                  <p className="feature-card-desc">
                    Get straightforward answers to your tax questions.
                  </p>
                </div>
              </TiltCard>
            </div></div>
        </section>

        {/* ── SECTION 06: TRUST / PROOF ────────────────────────────────────── */}
        <section
          ref={proofSectionRef}
          className="proof-section"
          aria-label="Trust and Proof"
        >
          {/* Targetable Background Layers */}
          <div className="proof-bg" aria-hidden="true">
            <div className="proof-bg-data" ref={proofDataRef} />
            <div className="proof-bg-wave-back" ref={proofWaveBackRef} />
            <div className="proof-bg-wave-front" ref={proofWaveFrontRef} />
            <div className="proof-bg-grain" />
          </div>

          {/* Centered Content */}
          <div className="proof-content">
            <div className="proof-eyebrow" data-proof-eyebrow>
              LESS CONFUSION. MORE CLARITY.
            </div>

            <h2 className="proof-headline" data-proof-heading>
              <span className="proof-hl-line">Understand your taxes,</span>
              <span className="proof-hl-line">know what you owe, and</span>
              <span className="proof-hl-line">never miss what matters.</span>
            </h2>

            <div className="proof-cta-wrap">
              <button
                type="button"
                className="proof-cta"
                data-proof-cta
                onClick={() => onOpenAuth('register')}
              >
                <span>Get Started</span>
                <span className="proof-cta-arrow" aria-hidden="true">→</span>
              </button>
            </div>
          </div>
        </section>

        {/* ── SECTION 07: FAQ ───────────────────────────────────────────────── */}
        <section
          ref={faqSectionRef}
          className="faq-section"
          aria-labelledby="faq-heading"
        >
          <div className="faq-inner">
            {/* Two-Column Header */}
            <div className="faq-header-grid">
              <div className="faq-header-left">
                <div className="faq-eyebrow" data-faq-eyebrow>
                  FAQ
                </div>
                <h2 id="faq-heading" className="faq-heading" data-faq-heading>
                  Common questions
                </h2>
              </div>

              <div className="faq-header-right">
                <p className="faq-description" data-faq-description>
                  Quick answers to help you get started.
                </p>
              </div>
            </div>

            {/* FAQ List */}
            <div className="faq-list">
              {[
                {
                  q: "How does this help me with my taxes?",
                  a: "NTAX automates tax calculations, tracks applicable legal deductions, and ensures full compliance with local and federal tax guidelines."
                },
                {
                  q: "Who is this for?",
                  a: "Built for businesses, SMEs, startups, and individuals looking for stress-free, accurate tax management."
                },
                {
                  q: "Can I get guidance anytime?",
                  a: "Yes. Our automated guidance system and support tools are available 24/7 whenever you have tax questions."
                },
                {
                  q: "Will this help me understand what I owe?",
                  a: "Absolutely. NTAX provides clear, real-time breakdowns of your tax obligations before deadlines."
                },
                {
                  q: "How do I get started?",
                  a: "Simply create your account, connect your business profile, and get your instant tax clarity breakdown."
                }
              ].map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`faq-item${isOpen ? ' is-open' : ''}`}
                    data-faq-item
                  >
                    <button
                      type="button"
                      className="faq-question-btn"
                      onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                      aria-expanded={isOpen}
                    >
                      <span className="faq-question-text">{item.q}</span>
                      <span className="faq-plus-icon" aria-hidden="true">+</span>
                    </button>
                    <div className="faq-answer-collapse">
                      <p className="faq-answer-text">{item.a}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>


        {/* ── SECTION 09: RED BRAND FOOTER & BLENDED VIDEO ── */}
        <LiquidGlassFooter />

      </div>
    </>
  );
};

export default LandingPage;
