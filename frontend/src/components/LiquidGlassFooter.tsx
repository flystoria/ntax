import React, { useState } from 'react';

export default function NtaxFooter({ className = '' }: { className?: string }) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      setSubscribed(true);
      setTimeout(() => setSubscribed(false), 4000);
      setEmail('');
    }
  };

  return (
    <footer
      className={`w-full bg-[#fafafa] pt-16 pb-6 border-t border-[#f0f0f0] ${className}`}
      style={{ fontFamily: "'Inter', sans-serif" }}
    >
      <div className="max-w-[1100px] w-full mx-auto px-5">
        <div className="grid grid-cols-[2fr_1fr_2fr] gap-10 mb-[50px] max-[900px]:grid-cols-2 max-[640px]:grid-cols-1">
          {/* 1. Logo & Brand Summary */}
          <div>
            <div className="flex items-center gap-2 mb-[15px]">
              <img
                src="/assets/ntax-logo.png"
                alt="ntax logo"
                className="h-7 w-auto object-contain"
              />
              <span className="font-bold text-[1.15rem] tracking-tight text-neutral-900">
                ntax
              </span>
            </div>
            <p className="text-[0.85rem] text-[#888] leading-[1.6] max-w-[280px]">
              Autonomous tax intelligence, real-time NTA 2025 compliance, and effortless financial infrastructure for modern businesses.
            </p>
          </div>

          {/* 2. Navigation */}
          <div>
            <h4 className="font-semibold mb-5 text-[0.95rem] text-neutral-900">
              Navigation
            </h4>
            <ul className="list-none p-0 m-0">
              {[
                { label: 'Features', href: '#features' },
                { label: 'Tax Engine', href: '#engine' },
                { label: 'Mono Connect', href: '#banking' },
                { label: 'Refund Claims', href: '#refunds' },
                { label: 'Pricing', href: '#pricing' },
              ].map((item) => (
                <li key={item.label} className="mb-3">
                  <a
                    href={item.href}
                    className="text-[#888] no-underline text-[0.85rem] transition-colors duration-200 hover:text-neutral-900"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* 3. Newsletter */}
          <div>
            <h4 className="font-semibold mb-5 text-[0.95rem] text-neutral-900">
              Newsletter
            </h4>
            <p className="text-[0.85rem] text-[#888] mb-[15px]">
              Stay ahead with Nigerian tax regulation updates and platform intelligence.
            </p>
            <style>{`
              .skeuo-subscribe-btn {
                background: linear-gradient(to bottom, #3d3d3d 0%, #292929 45%, #191919 100%);
                border: 1px solid #111;
                border-radius: 10px;
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.22), 0 2px 5px rgba(0, 0, 0, 0.35);
                color: #ffffff !important;
                text-shadow: 0 1px 1px rgba(0, 0, 0, 0.5);
                font-family: inherit;
                cursor: pointer;
                white-space: nowrap;
                transition: background 0.15s ease, box-shadow 0.15s ease, transform 0.12s ease;
              }
              .skeuo-subscribe-btn:hover {
                background: linear-gradient(to bottom, #484848 0%, #303030 45%, #1c1c1c 100%);
                box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3), 0 4px 8px rgba(0, 0, 0, 0.45);
                transform: translateY(-1px);
              }
              .skeuo-subscribe-btn:active {
                background: linear-gradient(to bottom, #181818 0%, #292929 100%);
                box-shadow: inset 0 1px 3px rgba(0, 0, 0, 0.6), 0 1px 1px rgba(0, 0, 0, 0.2);
                transform: translateY(1px);
              }
            `}</style>
            <form onSubmit={handleSubscribe} className="flex gap-[10px] max-[480px]:flex-col">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email..."
                required
                className="flex-grow border border-[#f0f0f0] bg-white outline-none transition-colors duration-200 focus:border-[#ccc] text-[0.9rem]"
                style={{
                  padding: '12px 16px',
                  borderRadius: '10px',
                  boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.02)',
                }}
              />
              <button
                type="submit"
                className="skeuo-subscribe-btn font-semibold text-[0.9rem] shrink-0 inline-flex items-center justify-center"
                style={{
                  padding: '12px 28px',
                }}
              >
                {subscribed ? 'Subscribed!' : 'Subscribe'}
              </button>
            </form>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-[#f0f0f0] pt-[25px] pb-[10px] flex justify-between text-[0.85rem] text-[#888] max-[480px]:flex-col max-[480px]:gap-[15px] max-[480px]:items-center">
          <div>All rights reserved. © 2026 ntax</div>
          <div>Intelligence Designed To Evolve</div>
        </div>
      </div>
    </footer>
  );
}
