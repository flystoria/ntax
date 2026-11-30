import { motion } from 'framer-motion';
import LiquidGlassFooter from '../components/LiquidGlassFooter';

interface LuminaLandingProps {
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

export default function LuminaLanding({ onOpenAuth }: LuminaLandingProps) {
  return (
    <main className="relative w-full min-h-[115vh] overflow-x-hidden flex flex-col items-center font-sans selection:bg-white/20 selection:text-white">
      {/* Fixed Background Video */}
      <video
        className="fixed inset-0 w-full h-full object-cover z-[0]"
        autoPlay
        loop
        muted
        playsInline
        src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260429_114316_1c7889ad-2885-410e-b493-98119fee0ddb.mp4"
      />

      {/* Background Overlay for Contrast */}
      <div className="fixed inset-0 bg-black/40 z-[1] pointer-events-none" />

      {/* Content Wrapper */}
      <div className="relative z-10 w-full max-w-7xl px-4 sm:px-6 lg:px-8 min-h-screen flex flex-col justify-between pt-16 md:pt-24 pb-12">
        {/* Upper Header & Hero / CTA Section */}
        <div className="w-full flex flex-col items-center text-center space-y-8 my-auto pt-12">
          {/* Top Pill */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: 'easeOut' }}
            className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full liquid-glass text-xs uppercase tracking-widest text-white/90 border border-white/15"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>Autonomous Intelligence & Global Clarity</span>
          </motion.div>

          {/* Hero Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.1, ease: 'easeOut' }}
            className="text-4xl sm:text-6xl md:text-7xl lg:text-8xl font-medium tracking-tight text-white max-w-5xl leading-[1.05]"
          >
            Clarity for the Next <br />
            <span className="bg-gradient-to-r from-white via-white/90 to-white/60 bg-clip-text text-transparent">
              Cosmic Frontier
            </span>
          </motion.h1>

          {/* Subtitle */}
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.2, ease: 'easeOut' }}
            className="text-base sm:text-lg md:text-xl text-white/70 max-w-2xl font-normal leading-relaxed"
          >
            Explore deep insights, computational intelligence, and real-time clarity across global events and digital frontiers.
          </motion.p>

          {/* CTA Buttons */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay: 0.3, ease: 'easeOut' }}
            className="flex flex-wrap items-center justify-center gap-4 pt-4"
          >
            <a
              href="dashboard.html"
              className="px-8 py-3.5 rounded-full bg-white text-black font-medium text-sm hover:bg-white/90 transition-all shadow-lg hover:shadow-white/20 active:scale-95"
            >
              Enter Dashboard
            </a>
            <button
              onClick={() => onOpenAuth?.('login')}
              className="px-8 py-3.5 rounded-full liquid-glass text-white font-medium text-sm hover:bg-white/10 transition-all border border-white/20 active:scale-95"
            >
              Sign In
            </button>
          </motion.div>
        </div>

        {/* Liquid Glass Footer */}
        <LiquidGlassFooter />
      </div>
    </main>
  );
}
