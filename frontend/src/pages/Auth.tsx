import { supabase } from '../utils/supabase';
import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Connect from '@mono.co/connect.js';
import { parseSpreadsheetStatement, parsePdfStatement, persistParsedTransactionsToDB } from '../utils/statementParser';
import { syncMonoBankFeed, syncMonoWithCode } from '../utils/monoSandboxService';
import { useAuth } from '../context/AuthContext';
import type { UserProfile } from '../context/AuthContext';
import {
  EyeIcon,
  EyeSlashIcon,
  EnvelopeIcon,
  LockClosedIcon,
  UserIcon,
  BuildingOffice2Icon,
} from '@heroicons/react/24/outline';
import LandingPage from './LandingPage';

// ─── Types ────────────────────────────────────────────────────────────────────

type AuthView =
  | 'welcome'
  | 'login'
  | 'register'
  | 'verify_email'
  | 'terms'
  | 'tax_profile'
  | 'import_tax_info'
  | 'review_confirm'
  | 'all_set'
  | 'forgot';

// ─── Constants ────────────────────────────────────────────────────────────────

const BUSINESS_TYPES = [
  {
    value: 'Individual',
    label: 'Just me (Individual)',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle cx="12" cy="8" r="4" fill="#7c6fe0"/>
        <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" stroke="#7c6fe0" strokeWidth="2" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    value: 'Sole Trader',
    label: 'My own business (Sole Trader)',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M4 20V9l8-5 8 5v11H4z" fill="#e8a838" stroke="#e8a838" strokeWidth="0.5"/>
        <rect x="9" y="13" width="6" height="7" rx="1" fill="#fff" opacity="0.85"/>
        <path d="M2 9l10-7 10 7" stroke="#c98a20" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
  },
  {
    value: 'Limited Company',
    label: 'Registered company (Ltd)',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <rect x="3" y="7" width="18" height="14" rx="1.5" fill="#6b7aab"/>
        <rect x="8" y="3" width="8" height="4" rx="1" fill="#8a97c2"/>
        <rect x="7" y="11" width="3" height="3" rx="0.5" fill="#fff" opacity="0.8"/>
        <rect x="11" y="11" width="3" height="3" rx="0.5" fill="#fff" opacity="0.8"/>
        <rect x="15" y="11" width="3" height="3" rx="0.5" fill="#fff" opacity="0.8"/>
        <rect x="7" y="16" width="3" height="3" rx="0.5" fill="#fff" opacity="0.8"/>
        <rect x="11" y="16" width="3" height="3" rx="0.5" fill="#fff" opacity="0.5"/>
        <rect x="15" y="16" width="3" height="3" rx="0.5" fill="#fff" opacity="0.8"/>
      </svg>
    ),
  },

];

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT - Abuja', 'Gombe',
  'Imo', 'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara',
  'Lagos', 'Nasarawa', 'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau',
  'Rivers', 'Sokoto', 'Taraba', 'Yobe', 'Zamfara'
];

const EMPLOYMENT_OPTIONS = [
  'Employed (Full-time)',
  'Employed (Part-time)',
  'Self-employed / Freelancer',
  'Business Owner / Director',
  'Unemployed',
  'Student',
  'Retired'
];

const INCOME_SOURCE_OPTIONS = [
  'Salary / Employment',
  'Business Revenue & Sales',
  'Freelance & Consulting Fees',
  'Rental & Real Estate Income',
  'Investments & Dividends',
  'Other'
];

const INCOME_RANGE_OPTIONS = [
  'Under ₦3,000,000',
  '₦3,000,000 – ₦10,000,000',
  '₦10,000,000 – ₦25,000,000',
  '₦25,000,000 – ₦50,000,000',
  'Above ₦50,000,000'
];

const OTHER_INCOME_CATEGORY_OPTIONS = [
  'Side Hustle & Freelance',
  'Rental & Real Estate',
  'Dividends & Investments',
  'E-Commerce & Digital Store',
  'Crypto & Web3 Assets',
  'Consulting & Professional Services',
  'Agriculture & Farming',
  'Other Business Activity',
];

const OTHER_INCOME_RANGE_OPTIONS = [
  'Under ₦1,000,000',
  '₦1,000,000 – ₦3,000,000',
  '₦3,000,000 – ₦10,000,000',
  '₦10,000,000 – ₦25,000,000',
  'Above ₦25,000,000',
];


const SOLE_TRADER_INDUSTRIES = [
  'Retail & General Trading',
  'Technology & Digital Services',
  'Food & Restaurant / Catering',
  'Creative & Media Production',
  'Fashion & Apparel',
  'Logistics & Transportation',
  'Professional Consulting',
  'Agriculture & Farming',
  'Other Trade'
];

const SOLE_TRADER_TURNOVER_OPTIONS = [
  'Under ₦5,000,000',
  '₦5,000,000 – ₦15,000,000',
  '₦15,000,000 – ₦25,000,000 (Small Business Tier)',
  '₦25,000,000 – ₦50,000,000',
  'Above ₦50,000,000'
];

const LTD_TURNOVER_TIERS = [
  'Under ₦50,000,000 (0% CIT Exemption + VAT Exempt - NTA 2025)',
  '₦50,000,000 – ₦100,000,000 (0% CIT Small Company Tier)',
  '₦100,000,000 – ₦1,000,000,000 (20% Medium Company CIT)',
  'Above ₦1,000,000,000 (30% Large Company CIT)'
];

const LTD_ASSET_TIERS = [
  'Under ₦100,000,000',
  '₦100,000,000 – ₦250,000,000 (Within Small Company Exemption)',
  'Above ₦250,000,000'
];

const PARTNERSHIP_STATUS_OPTIONS = [
  'Registered Business Name with CAC',
  'Formal Executed Partnership Deed',
  'Informal / Joint Venture Agreement'
];

const PARTNERSHIP_SHARE_OPTIONS = [
  '50% Equal Partner',
  '33.3% Three-way Partner',
  '25% Four-way Partner',
  'Majority Partner (> 50%)',
  'Minority Partner (< 25%)',
  'Custom Performance-based Share'
];

const CAC_STATUS_OPTIONS = [
  'Registered with CAC (Business Name / RC Number)',
  'Sole Trader / Unregistered Individual',
  'CAC Registration in Progress',
];

const ExcelFileSVG = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="#059669" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="#ecfdf5"/>
    <polyline points="14 2 14 8 20 8" stroke="#059669" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M8 13l3 4m0-4l-3 4" stroke="#059669" strokeWidth="1.6" strokeLinecap="round"/>
    <path d="M14 13h2m-2 2h2m-2 2h2" stroke="#059669" strokeWidth="1.6" strokeLinecap="round"/>
  </svg>
);

const PdfFileSVG = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="#dc2626" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="#fef2f2"/>
    <polyline points="14 2 14 8 20 8" stroke="#dc2626" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
    <text x="7" y="16.5" fill="#dc2626" fontSize="5.5" fontWeight="bold" fontFamily="sans-serif">PDF</text>
  </svg>
);

// ─── Inline Auth CSS ──────────────────────────────────────────────────────────

const AUTH_CSS = `
  @font-face {
    font-family: 'BubbledotICG-FinePos';
    src: url('/fonts/BubbledotICG-FinePos.otf') format('opentype'),
         url('/fonts/BubbledotICG-FinePos.woff2') format('woff2');
    font-weight: normal;
    font-style: normal;
    font-display: swap;
  }

  :root {
    --auth-bg:           #050509;
    --auth-card-bg:      #ffffff;
    --auth-card-radius:  24px;
    --auth-card-shadow:  0 30px 80px rgba(0,0,0,0.55), 0 2px 12px rgba(0,0,0,0.25);
    --auth-card-border:  rgba(0,0,0,0.06);
    --auth-heading-col:  #101114;
    --auth-sub-col:      #7b8190;
    --auth-label-col:    #17191d;
    --auth-input-bg:     #f5f5f7;
    --auth-input-border: #d9dde5;
    --auth-input-focus:  #b7bdc8;
    --auth-input-text:   #1c1d21;
    --auth-input-ph:     #9aa1af;
    --auth-icon-col:     #8d94a1;
    --auth-back-col:     #667085;
    --auth-close-col:    #9aa0aa;
    --auth-divider-col:  #e3e5ea;
    --auth-btn-bg:       #111111;
    --auth-btn-hover:    #222222;
    --auth-btn-text:     #ffffff;
    --auth-forgot-col:   #111111;
    --auth-reg-col:      #626875;
    --auth-reg-link:     #111111;
    --auth-font:         'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    --auth-display-font: 'BubbledotICG-FinePos', 'Courier New', monospace;
    --auth-duration:     750ms;
    --auth-ease:         cubic-bezier(0.22, 1, 0.36, 1);
  }

  .auth-screen {
    position: fixed;
    inset: 0;
    z-index: 2000;
    width: 100vw;
    height: 100dvh;
    overflow-x: hidden;
    overflow-y: auto;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 24px 16px;
    box-sizing: border-box;
    background: var(--auth-bg);
    animation: auth-bg-in var(--auth-duration) var(--auth-ease) both;
  }

  @keyframes auth-bg-in {
    from { opacity: 0; }
    to   { opacity: 1; }
  }

  .auth-bg-layer {
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;
  }

  .auth-bg-video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    filter: blur(8px) brightness(0.35) saturate(1.4);
    transform: scale(1.08);
    will-change: transform;
  }

  .auth-orb {
    position: absolute;
    border-radius: 50%;
    pointer-events: none;
  }
  .auth-orb--purple {
    width: 70vw;
    height: 70vw;
    max-width: 900px;
    max-height: 900px;
    top: -20%;
    left: -15%;
    background: radial-gradient(ellipse, #563047 0%, #33203d 35%, #1b1326 65%, transparent 80%);
    filter: blur(90px);
    opacity: 0.65;
    animation: auth-orb-drift1 28s ease-in-out infinite alternate;
  }
  .auth-orb--pink {
    width: 60vw;
    height: 60vw;
    max-width: 800px;
    max-height: 800px;
    bottom: -25%;
    right: -10%;
    background: radial-gradient(ellipse, #8a5064 0%, #563047 35%, #33203d 65%, transparent 80%);
    filter: blur(80px);
    opacity: 0.55;
    animation: auth-orb-drift2 32s ease-in-out infinite alternate;
  }
  .auth-orb--dark {
    width: 80vw;
    height: 60vw;
    max-width: 1100px;
    max-height: 700px;
    top: 30%;
    left: 50%;
    transform: translateX(-50%);
    background: radial-gradient(ellipse, #11101c 0%, #050509 50%, transparent 80%);
    filter: blur(60px);
    opacity: 0.8;
  }
  .auth-orb--glow {
    width: 50vw;
    height: 50vh;
    max-width: 600px;
    max-height: 500px;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    background: radial-gradient(ellipse, rgba(100,70,110,0.3) 0%, transparent 70%);
    filter: blur(50px);
    opacity: 0.6;
  }

  @keyframes auth-orb-drift1 {
    0%   { transform: translate(0px, 0px) rotate(-8deg) scale(1); }
    50%  { transform: translate(3vw, 2vh) rotate(0deg) scale(1.04); }
    100% { transform: translate(-2vw, -3vh) rotate(8deg) scale(0.98); }
  }
  @keyframes auth-orb-drift2 {
    0%   { transform: translate(0px, 0px) rotate(5deg) scale(1); }
    50%  { transform: translate(-3vw, -2vh) rotate(-3deg) scale(1.05); }
    100% { transform: translate(2vw, 3vh) rotate(-10deg) scale(0.97); }
  }

  .auth-grain {
    position: absolute;
    inset: 0;
    opacity: 0.028;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 512 512' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.72' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
    background-size: 256px 256px;
    pointer-events: none;
  }

  .auth-data-texture {
    position: absolute;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: 1;
  }
  .auth-data-row {
    position: absolute;
    font-family: 'Courier New', Courier, monospace;
    font-size: 10px;
    letter-spacing: 0.22em;
    white-space: nowrap;
    user-select: none;
    opacity: 0;
    color: #ffffff;
  }

  /* Watermark branding labels on edges */
  .auth-watermark {
    position: absolute;
    font-family: var(--auth-font);
    font-size: 9.5px;
    font-weight: 700;
    letter-spacing: 0.18em;
    color: rgba(255, 255, 255, 0.25);
    text-transform: uppercase;
    line-height: 1.4;
    pointer-events: none;
    user-select: none;
    z-index: 2;
  }
  .auth-watermark--tl { top: 32px; left: 36px; text-align: left; }
  .auth-watermark--tr { top: 32px; right: 36px; text-align: right; }
  .auth-watermark--bl { bottom: 32px; left: 36px; text-align: left; }
  .auth-watermark--br { bottom: 32px; right: 36px; text-align: right; }

  @media (max-width: 850px) {
    .auth-watermark { display: none; }
  }

  .auth-vignette {
    position: absolute;
    inset: 0;
    background: radial-gradient(
      ellipse at 50% 50%,
      transparent 25%,
      rgba(5,5,9,0.55) 60%,
      rgba(5,5,9,0.92) 100%
    );
    pointer-events: none;
  }

  /* ── Auth Card ──────────────────────────────────── */
  .auth-card {
    position: relative;
    z-index: 10;
    width: 440px;
    max-width: 100%;
    margin: auto;
    background: var(--auth-card-bg);
    border-radius: var(--auth-card-radius);
    border: 1px solid var(--auth-card-border);
    box-shadow: var(--auth-card-shadow);
    padding: 32px 38px 36px;
    overflow: hidden;
    animation: auth-card-in var(--auth-duration) var(--auth-ease) both;
    animation-delay: 80ms;
  }

  .auth-card--wide {
    width: 600px;
    max-width: 100%;
    padding: 26px 36px 28px;
  }

  .auth-card--extra-wide {
    width: 1040px;
    max-width: 100%;
    padding: 30px 44px 34px 38px;
    border-radius: 26px;
  }

  @keyframes auth-card-in {
    from {
      opacity: 0;
      transform: translateY(18px) scale(0.985);
      filter: blur(6px);
    }
    to {
      opacity: 1;
      transform: translateY(0) scale(1);
      filter: blur(0);
    }
  }

  /* ── EXACT TOP-RIGHT CARD GLOW MATCH ──────────────── */
  .auth-card-bloom--tr {
    content: "";
    position: absolute;
    top: -80px;
    right: -80px;
    width: 360px;
    height: 300px;
    pointer-events: none;
    background: radial-gradient(
      ellipse at center,
      rgba(201, 165, 232, 0.72) 0%,
      rgba(216, 180, 240, 0.52) 25%,
      rgba(233, 169, 210, 0.32) 48%,
      rgba(242, 197, 220, 0.12) 65%,
      transparent 78%
    );
    filter: blur(35px);
    z-index: 0;
  }

  .auth-card-bloom--bl {
    content: "";
    position: absolute;
    bottom: -70px;
    left: -70px;
    width: 280px;
    height: 280px;
    pointer-events: none;
    border-radius: 50%;
    background: radial-gradient(
      ellipse at center,
      rgba(201, 165, 232, 0.55) 0%,
      rgba(233, 169, 210, 0.35) 30%,
      rgba(242, 197, 220, 0.12) 55%,
      transparent 75%
    );
    filter: blur(35px);
    z-index: 0;
  }

  .auth-card-grain {
    position: absolute;
    inset: 0;
    opacity: 0.035;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='ng'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23ng)'/%3E%3C/svg%3E");
    background-size: 180px 180px;
    pointer-events: none;
    mix-blend-mode: multiply;
    border-radius: inherit;
    z-index: 1;
  }

  .auth-inner {
    position: relative;
    z-index: 2;
    display: flex;
    flex-direction: column;
  }

  .auth-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 22px;
  }
  .auth-back-btn {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 400;
    color: var(--auth-back-col);
    background: none;
    border: none;
    cursor: pointer;
    padding: 0;
    line-height: 1;
    transition: color 180ms ease;
    text-decoration: none;
  }
  .auth-back-btn:hover  { color: #111111; }
  .auth-back-btn:focus  { outline: 2px solid rgba(80,70,130,0.35); outline-offset: 3px; border-radius: 3px; }

  .auth-back-arrow {
    display: inline-block;
    font-size: 14px;
    line-height: 1;
    margin-top: 1px;
  }

  .auth-close-btn {
    width: 32px;
    height: 32px;
    border-radius: 50%;
    background: none;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 20px;
    line-height: 1;
    color: var(--auth-close-col);
    transition: color 180ms ease, background 180ms ease;
    padding: 0;
  }
  .auth-close-btn:hover  { color: #111111; background: #f5f5f5; }
  .auth-close-btn:focus  { outline: 2px solid rgba(80,70,130,0.35); outline-offset: 2px; }

  .auth-heading-block {
    margin-bottom: 20px;
    animation: auth-item-in 0.6s var(--auth-ease) both;
    animation-delay: 160ms;
  }
  .auth-heading {
    font-family: var(--auth-display-font);
    font-size: 28px;
    font-weight: 400;
    letter-spacing: -0.01em;
    line-height: 1.1;
    color: var(--auth-heading-col);
    margin: 0 0 7px;
  }
  .auth-subheading {
    font-family: var(--auth-font);
    font-size: 12.5px;
    font-weight: 400;
    color: var(--auth-sub-col);
    margin: 0;
    line-height: 1.45;
  }

  @keyframes auth-item-in {
    from { opacity: 0; transform: translateY(10px); }
    to   { opacity: 1; transform: translateY(0); }
  }

  .auth-form {
    display: flex;
    flex-direction: column;
    animation: auth-item-in 0.6s var(--auth-ease) both;
    animation-delay: 220ms;
  }

  .auth-field {
    display: flex;
    flex-direction: column;
    margin-bottom: 13px;
  }

  .auth-label {
    font-family: var(--auth-font);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--auth-label-col);
    margin-bottom: 6px;
    line-height: 1;
  }

  .auth-input-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }
  .auth-input-icon {
    position: absolute;
    left: 12px;
    color: var(--auth-icon-col);
    pointer-events: none;
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }
  .auth-input-icon svg {
    width: 15px;
    height: 15px;
  }

  .auth-input {
    width: 100%;
    height: 42px;
    background: var(--auth-input-bg);
    border: 1px solid var(--auth-input-border);
    border-radius: 10px;
    padding: 0 14px 0 38px;
    font-family: var(--auth-font);
    font-size: 12.5px;
    font-weight: 400;
    color: var(--auth-input-text);
    outline: none;
    transition: border-color 180ms ease, box-shadow 180ms ease, background 180ms ease;
    -webkit-appearance: none;
    appearance: none;
  }
  .auth-input::placeholder { color: var(--auth-input-ph); }
  .auth-input:focus {
    background: #ffffff;
    border-color: var(--auth-input-focus);
    box-shadow: 0 0 0 3px rgba(120,110,180,0.08);
  }

  .auth-input--has-right { padding-right: 40px; }

  .auth-eye-btn {
    position: absolute;
    right: 10px;
    padding: 4px;
    background: none;
    border: none;
    cursor: pointer;
    color: var(--auth-icon-col);
    display: flex;
    align-items: center;
    transition: color 180ms ease;
  }
  .auth-eye-btn:hover { color: #111111; }
  .auth-eye-btn:focus { outline: 2px solid rgba(80,70,130,0.3); outline-offset: 2px; border-radius: 4px; }
  .auth-eye-btn svg { width: 16px; height: 16px; }

  .auth-forgot-row {
    display: flex;
    justify-content: flex-end;
    margin-top: -4px;
    margin-bottom: 18px;
  }
  .auth-forgot-btn {
    font-family: var(--auth-font);
    font-size: 12px;
    font-weight: 400;
    color: var(--auth-forgot-col);
    background: none;
    border: none;
    cursor: pointer;
    padding: 0;
    text-decoration: none;
    transition: text-decoration 180ms ease, opacity 180ms ease;
  }
  .auth-forgot-btn:hover { text-decoration: underline; opacity: 0.85; }

  
  /* Skeuomorphic Action Buttons */
  .auth-btn-skeuo-dark {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 9px 16px;
    height: 38px;
    background: linear-gradient(
      to bottom,
      #3d3d3d 0%,
      #252525 48%,
      #161616 100%
    );
    color: #ffffff;
    border: 1px solid #0d0d0d;
    border-radius: 10px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.18),
      inset 0 -1px 0 rgba(0, 0, 0, 0.4),
      0 2px 6px rgba(0, 0, 0, 0.35),
      0 1px 2px rgba(0, 0, 0, 0.2);
    font-family: var(--auth-font);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    text-decoration: none;
    transition: all 150ms ease;
    letter-spacing: 0.01em;
  }
  .auth-btn-skeuo-dark:hover {
    background: linear-gradient(
      to bottom,
      #484848 0%,
      #2e2e2e 48%,
      #1a1a1a 100%
    );
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.25),
      inset 0 -1px 0 rgba(0, 0, 0, 0.45),
      0 4px 12px rgba(0, 0, 0, 0.4);
    transform: translateY(-1px);
    color: #ffffff;
  }
  .auth-btn-skeuo-dark:active {
    background: linear-gradient(
      to bottom,
      #181818 0%,
      #282828 100%
    );
    box-shadow:
      inset 0 2px 4px rgba(0, 0, 0, 0.55),
      0 1px 1px rgba(0, 0, 0, 0.2);
    transform: translateY(1px);
  }
  .auth-btn-skeuo-dark:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }

  .auth-btn-skeuo-light {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    padding: 9px 16px;
    height: 38px;
    background: linear-gradient(
      to bottom,
      #ffffff 0%,
      #f8fafc 48%,
      #edf2f7 100%
    );
    color: #0f172a;
    border: 1px solid #cbd5e1;
    border-radius: 10px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.95),
      inset 0 -1px 0 rgba(0, 0, 0, 0.08),
      0 2px 6px rgba(0, 0, 0, 0.08),
      0 1px 2px rgba(0, 0, 0, 0.04);
    font-family: var(--auth-font);
    font-size: 12px;
    font-weight: 700;
    cursor: pointer;
    text-decoration: none;
    transition: all 150ms ease;
    letter-spacing: 0.01em;
  }
  .auth-btn-skeuo-light:hover {
    background: linear-gradient(
      to bottom,
      #ffffff 0%,
      #f1f5f9 48%,
      #e2e8f0 100%
    );
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 1),
      inset 0 -1px 0 rgba(0, 0, 0, 0.12),
      0 4px 12px rgba(0, 0, 0, 0.12);
    transform: translateY(-1px);
    color: #0f172a;
  }
  .auth-btn-skeuo-light:active {
    background: linear-gradient(
      to bottom,
      #e2e8f0 0%,
      #f1f5f9 100%
    );
    box-shadow:
      inset 0 2px 4px rgba(0, 0, 0, 0.12),
      0 1px 1px rgba(0, 0, 0, 0.05);
    transform: translateY(1px);
  }
  .auth-btn-skeuo-light:disabled {
    opacity: 0.6;
    cursor: not-allowed;
    transform: none;
  }

  .auth-btn-primary {
    width: 100%;
    height: 46px;
    background: linear-gradient(
      to bottom,
      #3d3d3d 0%,
      #252525 48%,
      #161616 100%
    );
    color: #ffffff;
    border: 1px solid #0d0d0d;
    border-radius: 12px;
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.16),
      inset 0 -1px 0 rgba(0, 0, 0, 0.4),
      0 2px 6px rgba(0, 0, 0, 0.4),
      0 1px 2px rgba(0, 0, 0, 0.3);
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 7px;
    transition: background 150ms ease, box-shadow 150ms ease, transform 120ms ease;
    margin-bottom: 0;
    letter-spacing: 0.01em;
    animation: auth-item-in 0.6s var(--auth-ease) both;
    animation-delay: 300ms;
  }
  .auth-btn-primary:hover {
    background: linear-gradient(
      to bottom,
      #484848 0%,
      #2e2e2e 48%,
      #1a1a1a 100%
    );
    box-shadow:
      inset 0 1px 0 rgba(255, 255, 255, 0.22),
      inset 0 -1px 0 rgba(0, 0, 0, 0.45),
      0 4px 12px rgba(0, 0, 0, 0.45);
    transform: translateY(-1px);
  }
  .auth-btn-primary:active {
    background: linear-gradient(
      to bottom,
      #181818 0%,
      #282828 100%
    );
    box-shadow:
      inset 0 2px 4px rgba(0, 0, 0, 0.55),
      0 1px 1px rgba(0, 0, 0, 0.2);
    transform: translateY(1px);
  }
  .auth-btn-primary:disabled { opacity: 0.6; cursor: not-allowed; transform: none; }
  .auth-btn-primary:focus { outline: 2px solid rgba(80,70,130,0.5); outline-offset: 3px; }

  .auth-btn-arrow {
    font-size: 15px;
    line-height: 1;
  }

  .auth-spinner {
    width: 16px;
    height: 16px;
    border: 2px solid rgba(255,255,255,0.25);
    border-top-color: #ffffff;
    border-radius: 50%;
    animation: auth-spin 0.7s linear infinite;
  }
  @keyframes auth-spin {
    to { transform: rotate(360deg); }
  }

  .auth-divider {
    display: flex;
    align-items: center;
    gap: 12px;
    margin: 16px 0;
    animation: auth-item-in 0.6s var(--auth-ease) both;
    animation-delay: 340ms;
  }
  .auth-divider-line {
    flex: 1;
    height: 1px;
    background: var(--auth-divider-col);
  }
  .auth-divider-label {
    font-family: var(--auth-font);
    font-size: 10.5px;
    font-weight: 600;
    color: var(--auth-close-col);
    letter-spacing: 0.08em;
    text-transform: uppercase;
    flex-shrink: 0;
  }

  .auth-socials {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 10px;
    margin-bottom: 18px;
    animation: auth-item-in 0.6s var(--auth-ease) both;
    animation-delay: 380ms;
  }
  .auth-social-btn {
    height: 40px;
    border: 1px solid var(--auth-divider-col);
    border-radius: 10px;
    background: #ffffff;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: background 180ms ease, border-color 180ms ease, transform 180ms ease;
  }
  .auth-social-btn:hover { background: #f7f7f8; border-color: #c4c7d0; transform: translateY(-1px); }
  .auth-social-btn:active { transform: translateY(0); }

  .auth-switch-row {
    text-align: center;
    font-family: var(--auth-font);
    font-size: 12px;
    font-weight: 400;
    color: var(--auth-reg-col);
    animation: auth-item-in 0.6s var(--auth-ease) both;
    animation-delay: 430ms;
    margin: 0;
  }
  .auth-switch-link {
    font-weight: 600;
    color: var(--auth-reg-link);
    background: none;
    border: none;
    cursor: pointer;
    padding: 0;
    font-family: inherit;
    font-size: inherit;
    text-decoration: none;
    transition: text-decoration 180ms ease;
  }
  .auth-switch-link:hover { text-decoration: underline; }

  .auth-error-box {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    background: #fff5f5;
    border: 1px solid #fecaca;
    border-radius: 9px;
    padding: 9px 12px;
    margin-bottom: 14px;
    font-family: var(--auth-font);
    font-size: 12px;
    color: #b91c1c;
  }

  .auth-field-error {
    font-family: var(--auth-font);
    font-size: 11px;
    color: #dc2626;
    margin-top: 4px;
    line-height: 1.4;
  }

  .auth-biz-section {
    margin-bottom: 14px;
  }
  .auth-biz-label {
    display: flex;
    align-items: center;
    gap: 6px;
    font-family: var(--auth-font);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--auth-label-col);
    margin-bottom: 8px;
  }
  .auth-biz-label svg {
    width: 14px;
    height: 14px;
    color: var(--auth-icon-col);
    flex-shrink: 0;
  }
  .auth-biz-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .auth-biz-option {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 10px;
    border-radius: 9px;
    border: 1.5px solid #e6e8ef;
    background: #f8f8fb;
    cursor: pointer;
    transition: border-color 160ms ease, background 160ms ease;
    text-align: left;
    width: 100%;
  }
  .auth-biz-option:hover {
    border-color: #ccc8e8;
    background: #f4f3fd;
  }
  .auth-biz-option--selected {
    border-color: #b8b0e8;
    background: #f0eeff;
  }
  .auth-biz-icon {
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 24px;
    height: 24px;
  }
  .auth-biz-text {
    flex: 1;
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 500;
    color: #2c2d32;
    line-height: 1.3;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .auth-biz-radio {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1.5px solid #c4c7d6;
    background: #ffffff;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .auth-biz-option--selected .auth-biz-radio {
    border-color: #7c6fe0;
    background: #7c6fe0;
  }
  .auth-biz-radio-dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: #ffffff;
  }

  .auth-reg-socials {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
    margin-bottom: 16px;
  }
  .auth-reg-social-btn {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 4px;
    padding: 8px 6px;
    border: 1px solid var(--auth-divider-col);
    border-radius: 10px;
    background: #ffffff;
    cursor: pointer;
    transition: background 160ms ease, border-color 160ms ease, transform 160ms ease;
    font-family: var(--auth-font);
    font-size: 9.5px;
    font-weight: 500;
    color: #4a4e5a;
    line-height: 1.25;
    text-align: center;
  }
  .auth-reg-social-btn:hover {
    background: #f7f7f8;
    border-color: #c4c7d0;
    transform: translateY(-1px);
  }

  /* ── OTP Verification Styles ─────────────────────── */
  .auth-otp-badge {
    width: 48px;
    height: 48px;
    border-radius: 14px;
    background: #f4ecfc;
    border: 1px solid #e9d5ff;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 16px;
    color: #111111;
  }
  .auth-otp-badge svg {
    width: 24px;
    height: 24px;
  }
  .auth-otp-group {
    display: flex;
    justify-content: center;
    gap: 8px;
    margin: 22px 0 20px;
  }
  .auth-otp-box {
    width: 46px;
    height: 52px;
    border-radius: 12px;
    border: 1.5px solid #d9dde5;
    background: #f8f8fa;
    font-family: var(--auth-font);
    font-size: 20px;
    font-weight: 700;
    color: #111111;
    text-align: center;
    outline: none;
    transition: all 160ms ease;
  }
  .auth-otp-box:focus {
    background: #ffffff;
    border-color: #9333ea;
    box-shadow: 0 0 0 3.5px rgba(147, 51, 234, 0.14);
  }

  /* ── Terms & Conditions Styles ─────────────────── */
  .auth-terms-badge {
    font-family: var(--auth-font);
    font-size: 10.5px;
    font-weight: 700;
    color: #9aa1af;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    margin-bottom: 8px;
    display: inline-block;
  }
  .auth-terms-list {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 18px;
  }
  .auth-terms-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 14px;
    border-radius: 12px;
    border: 1px solid #e8ebf2;
    background: #fbfbfd;
    cursor: pointer;
    transition: all 160ms ease;
    text-decoration: none;
  }
  .auth-terms-card:hover {
    background: #f5f4fb;
    border-color: #d2c8f0;
  }
  .auth-terms-card-left {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .auth-terms-icon {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: #f4f4f6;
    color: #111111;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .auth-terms-title {
    font-family: var(--auth-font);
    font-size: 12.5px;
    font-weight: 700;
    color: #17191d;
    margin: 0 0 2px;
  }
  .auth-terms-desc {
    font-family: var(--auth-font);
    font-size: 11px;
    color: #7b8190;
    margin: 0;
    line-height: 1.35;
  }
  .auth-terms-chevron {
    color: #9aa1af;
    font-size: 16px;
    font-weight: 600;
  }

  .auth-check-group {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin-bottom: 22px;
  }
  .auth-checkbox-label {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    font-family: var(--auth-font);
    font-size: 11.5px;
    color: #3b3e48;
    line-height: 1.35;
    cursor: pointer;
    user-select: none;
  }
  .auth-checkbox-box {
    width: 17px;
    height: 17px;
    border-radius: 5px;
    border: 1.5px solid #c8ccd6;
    background: #ffffff;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    margin-top: 1px;
    transition: all 140ms ease;
  }
  .auth-checkbox-box--checked {
    background: #111111;
    border-color: #111111;
    color: #ffffff;
  }

  /* ── Tax Profile Layout ────────────────────────── */
  .tp-container {
    display: flex;
    gap: 32px;
    width: 100%;
  }

  .tp-sidebar {
    width: 195px;
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
  }

  .tp-stepper {
    display: flex;
    flex-direction: column;
    margin-bottom: 22px;
  }

  .tp-step-item {
    display: flex;
    align-items: flex-start;
    gap: 12px;
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    text-align: left;
    transition: opacity 150ms ease, transform 150ms ease;
  }
  .tp-step-item:hover {
    opacity: 0.82;
    transform: translateX(1px);
  }

  .tp-step-circle {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 700;
    flex-shrink: 0;
  }

  .tp-step-circle--done {
    background: #111111;
    color: #ffffff;
  }

  .tp-step-circle--active {
    border: 2px solid #111111;
    background: #111111;
    color: #ffffff;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);
  }

  .tp-step-circle--pending {
    border: 1.5px solid #d4d7e1;
    background: #ffffff;
    color: #9aa1af;
  }

  .tp-step-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    padding-top: 2px;
  }

  .tp-step-title {
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 600;
    color: #17191d;
    line-height: 1.2;
  }

  .tp-step-title--active {
    color: #111111;
    font-weight: 700;
  }

  .tp-step-title--pending {
    color: #7b8190;
    font-weight: 500;
  }

  .tp-step-sub {
    font-family: var(--auth-font);
    font-size: 11px;
    color: #9aa1af;
    line-height: 1.2;
  }

  .tp-step-sub--active {
    color: #111111;
    font-weight: 600;
  }

  .tp-step-line {
    width: 1.5px;
    height: 18px;
    background: #e3e5ea;
    margin-left: 11px;
    margin-top: 3px;
    margin-bottom: 3px;
  }

  .tp-sidebar-divider {
    height: 1px;
    background: #eaedf2;
    margin-bottom: 22px;
    width: 100%;
  }

  .tp-why-card {
    display: flex;
    flex-direction: column;
  }

  .tp-why-icon {
    width: 28px;
    height: 28px;
    border-radius: 8px;
    background: #f4f4f6;
    color: #111111;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 10px;
  }

  .tp-why-title {
    font-family: var(--auth-font);
    font-size: 12.5px;
    font-weight: 700;
    color: #111111;
    margin: 0 0 5px;
  }

  .tp-why-desc {
    font-family: var(--auth-font);
    font-size: 11px;
    color: #7b8190;
    line-height: 1.5;
    margin: 0;
  }

  .tp-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .tp-topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 6px;
  }

  .tp-step-badge {
    font-family: var(--auth-font);
    font-size: 10.5px;
    font-weight: 700;
    color: #9aa1af;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .tp-header {
    margin-bottom: 20px;
  }

  .tp-title {
    font-family: var(--auth-font);
    font-size: 26px;
    font-weight: 800;
    letter-spacing: -0.025em;
    line-height: 1.15;
    color: var(--auth-heading-col);
    margin: 0 0 6px;
  }

  .tp-subtitle {
    font-family: var(--auth-font);
    font-size: 12.5px;
    color: var(--auth-sub-col);
    margin: 0;
    line-height: 1.45;
  }

  .tp-subtitle strong {
    color: #111111;
    font-weight: 600;
  }

  .tp-section {
    margin-bottom: 14px;
  }

  .tp-section-header {
    margin-bottom: 10px;
  }

  .tp-section-title {
    font-family: var(--auth-font);
    font-size: 13.5px;
    font-weight: 700;
    color: #111111;
    margin: 0 0 3px;
  }

  .tp-section-subtitle {
    font-family: var(--auth-font);
    font-size: 11.5px;
    color: #7b8190;
    margin: 0;
  }

  .tp-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 16px 20px;
  }

  .tp-field {
    display: flex;
    flex-direction: column;
  }

  .tp-label {
    font-family: var(--auth-font);
    font-size: 11.5px;
    font-weight: 600;
    color: var(--auth-label-col);
    margin-bottom: 6px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tp-input-wrap {
    position: relative;
    display: flex;
    align-items: center;
  }

  .tp-input-icon {
    position: absolute;
    left: 12px;
    color: var(--auth-icon-col);
    pointer-events: none;
    display: flex;
    align-items: center;
    flex-shrink: 0;
  }
  .tp-input-icon svg {
    width: 15px;
    height: 15px;
  }

  .tp-input, .tp-select {
    width: 100%;
    height: 44px;
    background: #f6f6f8;
    border: 1px solid #d9dde5;
    border-radius: 10px;
    padding: 0 12px 0 36px;
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 400;
    color: var(--auth-input-text);
    outline: none;
    transition: border-color 160ms ease, box-shadow 160ms ease, background 160ms ease;
    -webkit-appearance: none;
    appearance: none;
  }

  .tp-input[type="date"],
  .tp-input--date {
    -webkit-appearance: auto;
    appearance: auto;
    cursor: pointer;
    padding-right: 12px;
  }
  .tp-input[type="date"]::-webkit-calendar-picker-indicator {
    cursor: pointer;
    opacity: 0.7;
    filter: invert(0.2);
    padding: 4px;
    transition: opacity 160ms ease, transform 160ms ease;
  }
  .tp-input[type="date"]::-webkit-calendar-picker-indicator:hover {
    opacity: 1;
    transform: scale(1.1);
  }

  .tp-input::placeholder {
    color: var(--auth-input-ph);
  }

  .tp-input:focus, .tp-select:focus {
    background: #ffffff;
    border-color: #111111;
    box-shadow: 0 0 0 3px rgba(17, 17, 17, 0.08);
  }

  .tp-select {
    padding-right: 32px;
    cursor: pointer;
  }

  .tp-select-chevron {
    position: absolute;
    right: 12px;
    color: var(--auth-icon-col);
    pointer-events: none;
    display: flex;
    align-items: center;
  }

  .tp-phone-prefix {
    position: absolute;
    left: 34px;
    display: flex;
    align-items: center;
    gap: 5px;
    font-family: var(--auth-font);
    font-size: 12px;
    font-weight: 600;
    color: #1c1d21;
    pointer-events: none;
  }

  /* Prefix positioning inside input field */
  .tp-input-prefix {
    position: absolute;
    left: 14px;
    top: 50%;
    transform: translateY(-50%);
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 600;
    color: #475569;
    pointer-events: none;
    z-index: 2;
    display: inline-flex;
    align-items: center;
    line-height: 1;
    user-select: none;
  }

  .tp-input-prefix--phone {
    font-size: 12px;
    font-weight: 600;
    color: #334155;
    letter-spacing: 0.02em;
  }

  .tp-input-prefix-divider {
    display: inline-block;
    width: 1px;
    height: 16px;
    background: #cbd5e1;
    margin-left: 8px;
    margin-right: 2px;
  }

  .tp-input-prefix--naira {
    font-size: 14.5px;
    font-weight: 700;
    color: #1e293b;
  }

  .tp-input--has-phone {
    padding-left: 64px !important;
  }

  .tp-input--has-naira {
    padding-left: 34px !important;
  }

  .tp-input--has-prefix {
    padding-left: 34px !important;
  }

  .tp-input--error,
  .tp-select--error {
    border-color: #ef4444 !important;
    background: #fff5f5 !important;
    box-shadow: 0 0 0 2px rgba(239, 68, 68, 0.15) !important;
  }

  .tp-error-msg {
    font-family: var(--auth-font);
    font-size: 11px;
    color: #dc2626;
    margin-top: 5px;
    font-weight: 500;
    display: flex;
    align-items: center;
    gap: 4px;
  }

  /* Skeuomorphic Entity Type Selection Buttons */
  .tp-entity-skeuo-btn {
    padding: 6px 10px;
    height: 32px;
    border-radius: 9px;
    background: linear-gradient(180deg, #ffffff 0%, #f1f3f7 100%);
    border: 1.5px solid #cbd5e1;
    color: #334155;
    display: flex;
    align-items: center;
    gap: 7px;
    cursor: pointer;
    font-family: var(--auth-font);
    font-weight: 600;
    font-size: 11px;
    text-align: left;
    box-shadow: inset 0 1px 0 #ffffff, 0 1px 2px rgba(0, 0, 0, 0.04);
    transition: all 160ms cubic-bezier(0.3, 0.7, 0.4, 1);
    position: relative;
    user-select: none;
    min-width: 0;
    white-space: normal;
    line-height: 1.2;
  }

  .tp-entity-skeuo-btn > span:last-child {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .tp-entity-switcher-grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }

  .tp-entity-skeuo-btn:hover:not(.tp-entity-skeuo-btn--active) {
    background: linear-gradient(180deg, #ffffff 0%, #e2e8f0 100%);
    border-color: #94a3b8;
    box-shadow: inset 0 1px 0 #ffffff, 0 4px 8px rgba(0, 0, 0, 0.08);
    transform: translateY(-1px);
    color: #0f172a;
  }

  .tp-entity-skeuo-btn:active {
    transform: translateY(1px);
  }

  .tp-entity-skeuo-btn--active {
    background: linear-gradient(180deg, #1e293b 0%, #0f172a 100%) !important;
    border-color: #020617 !important;
    color: #ffffff !important;
    box-shadow: inset 0 2px 5px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.2), 0 1px 2px rgba(0, 0, 0, 0.15) !important;
    transform: translateY(1px);
  }

  .tp-entity-skeuo-bullet {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 1.5px solid #94a3b8;
    background: #ffffff;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.1);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    transition: all 150ms ease;
  }

  .tp-entity-skeuo-btn--active .tp-entity-skeuo-bullet {
    border-color: #38bdf8;
    background: #0f172a;
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.6), 0 0 6px rgba(56, 189, 248, 0.6);
  }

  .tp-entity-skeuo-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #38bdf8;
    box-shadow: 0 0 4px #38bdf8;
  }

  /* Bank Modal Styles */
  .bank-modal-overlay {
    position: fixed;
    inset: 0;
    background: rgba(15, 23, 42, 0.7);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 16px;
  }
  .bank-modal-content {
    background: #ffffff;
    border-radius: 20px;
    max-width: 520px;
    width: 100%;
    box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
    padding: 24px;
    position: relative;
    max-height: 90vh;
    display: flex;
    flex-direction: column;
  }
  .bank-modal-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin: 16px 0;
    max-height: 340px;
    overflow-y: auto;
    padding-right: 4px;
  }
  .bank-card-item {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px;
    border-radius: 12px;
    border: 1px solid #e2e8f0;
    background: #f8fafc;
    cursor: pointer;
    transition: all 140ms ease;
    text-align: left;
  }
  .bank-card-item:hover {
    border-color: #0f172a;
    background: #ffffff;
    box-shadow: 0 4px 10px rgba(0, 0, 0, 0.06);
    transform: translateY(-1px);
  }

  .tp-divider {
    height: 1px;
    background: #eaedf2;
    margin: 22px 0;
  }

  .tp-toggle-group {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
    height: 44px;
  }

  .tp-toggle-btn {
    height: 100%;
    border-radius: 9px;
    border: 1.5px solid #e2e5eb;
    background: #f8f9fb;
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 600;
    color: #64748b;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 160ms ease;
    user-select: none;
  }

  .tp-toggle-btn:hover:not(.tp-toggle-btn--active) {
    background: #eef1f6;
    border-color: #cbd2df;
    color: #111111;
  }

  .tp-toggle-btn--active,
  .tp-toggle-btn--active:hover {
    background: #111111 !important;
    border-color: #111111 !important;
    color: #ffffff !important;
    font-weight: 700;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.14);
  }

  .tp-submit-btn {
    margin-top: 20px;
    height: 48px;
  }

  /* ── Import Tax Information View Styles ──────────────── */
  .import-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 10px;
    margin-bottom: 18px;
    gap: 12px;
  }

  .import-security-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 12px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    border-radius: 20px;
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 500;
    color: #475569;
    flex-shrink: 0;
  }

  .import-quick-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
    margin-bottom: 14px;
    padding: 0;
  }

  .import-connect-card,
  .import-bank-card {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 12px;
    min-height: 48px;
    border-radius: 12px;
    border: 1.5px solid #e2e8f0;
    background: #ffffff;
    cursor: pointer;
    transition: all 160ms ease;
    text-align: left;
    width: 100%;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.03);
  }

  .import-bank-card:hover {
    background: #f8fafc;
    border-color: #0f172a;
    transform: translateY(-1px);
    box-shadow: 0 3px 10px rgba(0, 0, 0, 0.06);
  }

  .import-bank-card--connected {
    background: #f0fdf4 !important;
    border-color: #22c55e !important;
    box-shadow: 0 1px 3px rgba(34, 197, 94, 0.15);
  }

  .import-card-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 1;
  }

  .import-logo-box {
    width: 28px;
    height: 28px;
    border-radius: 7px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    overflow: hidden;
  }

  .import-card-info {
    min-width: 0;
    flex: 1;
  }

  .import-card-title {
    font-family: var(--auth-font);
    font-size: 11.5px;
    font-weight: 700;
    color: #0f172a;
    margin: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .import-card-desc {
    font-family: var(--auth-font);
    font-size: 10px;
    color: #64748b;
    margin: 0;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .import-card-chevron {
    color: #94a3b8;
    font-size: 14px;
    margin-left: 4px;
    flex-shrink: 0;
    font-weight: 600;
  }

  /* ── BEUI Attachment Upload Styles ── */
  .beui-upload-container {
    width: 100%;
    margin-bottom: 10px;
  }

  .beui-dropzone {
    position: relative;
    display: flex;
    flex-direction: row;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: 54px;
    width: 100%;
    padding: 10px 14px;
    border-radius: 12px;
    background: #f8fafc;
    border: 1.5px dashed #cbd5e1;
    cursor: pointer;
    outline: none;
    text-align: left;
    transition: all 180ms ease;
  }

  .beui-dropzone:hover, .beui-dropzone[data-dragging="true"] {
    background: #f1f5f9;
    border-color: #0f172a;
  }

  .beui-dropzone-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: 7px;
    background: #ffffff;
    color: #0f172a;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    flex-shrink: 0;
    transition: all 180ms ease;
  }

  .beui-dropzone:hover .beui-dropzone-icon {
    background: #0f172a;
    color: #ffffff;
    transform: translateY(-1px);
  }

  .beui-dropzone-title {
    font-family: var(--auth-font);
    font-size: 11.5px;
    font-weight: 600;
    color: #0f172a;
    margin: 0;
  }

  .beui-dropzone-desc {
    font-family: var(--auth-font);
    font-size: 10px;
    color: #64748b;
    margin: 0;
  }

  .beui-file-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-top: 10px;
    list-style: none;
    padding: 0;
    max-height: 140px;
    overflow-y: auto;
  }

  .beui-file-row {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 7px 10px;
    border-radius: 10px;
    background: #ffffff;
    border: 1px solid #e2e8f0;
    overflow: hidden;
  }

  .beui-file-progress {
    position: absolute;
    top: 0;
    left: 0;
    bottom: 0;
    background: rgba(16, 185, 129, 0.16);
    pointer-events: none;
    z-index: 0;
  }

  .beui-file-left {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
    flex: 1;
  }

  .beui-file-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 26px;
    height: 26px;
    border-radius: 6px;
    background: #f1f5f9;
    color: #111111;
    flex-shrink: 0;
  }

  .beui-file-info {
    min-width: 0;
    flex: 1;
  }

  .beui-file-name {
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 600;
    color: #0f172a;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    margin: 0;
  }

  .beui-file-size {
    font-family: var(--auth-font);
    font-size: 9.5px;
    color: #64748b;
    margin: 0;
  }

  .beui-file-actions {
    position: relative;
    z-index: 1;
    display: flex;
    align-items: center;
    gap: 6px;
  }

  .beui-status-badge {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-size: 10px;
    font-weight: 600;
    color: #059669;
  }

  .beui-remove-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 22px;
    height: 22px;
    border-radius: 6px;
    background: #f1f5f9;
    color: #64748b;
    border: none;
    cursor: pointer;
    transition: all 140ms ease;
  }
  .beui-remove-btn:hover {
    background: #fee2e2;
    color: #dc2626;
  }

  /* ── Cloud & Accounting Import Pills ── */
  .import-cloud-divider {
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 10px 0 8px;
    position: relative;
  }

  .import-cloud-line {
    position: absolute;
    left: 0;
    right: 0;
    height: 1px;
    background: #e8ebf2;
  }

  .import-cloud-title {
    position: relative;
    background: #ffffff;
    padding: 0 10px;
    font-family: var(--auth-font);
    font-size: 10.5px;
    color: #64748b;
    font-weight: 500;
  }

  .import-cloud-row {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    flex-wrap: wrap;
    margin-bottom: 12px;
  }

  .import-cloud-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 5px 11px;
    border-radius: 20px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 600;
    color: #1e293b;
    cursor: pointer;
    transition: all 150ms ease;
  }

  .import-cloud-pill:hover {
    background: #f1f5f9;
    border-color: #cbd5e1;
    transform: translateY(-1px);
  }

  .import-skip-btn {
    display: block;
    margin: 10px auto 0;
    font-family: var(--auth-font);
    font-size: 12px;
    font-weight: 500;
    color: #4b5563;
    background: none;
    border: none;
    cursor: pointer;
    text-decoration: underline;
    transition: color 150ms ease;
  }

  .import-skip-btn:hover {
    color: #111111;
  }

  /* ── Review and Confirm (Step 4 of 4) Styles ────────── */
  .rc-container {
    display: flex;
    gap: 20px;
    width: 100%;
  }

  .rc-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  .rc-card {
    background: #ffffff;
    border: 1px solid #e8ebf2;
    border-radius: 13px;
    padding: 12px 16px;
    margin-bottom: 9px;
  }

  .rc-card-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 8px;
  }

  .rc-card-title-group {
    display: flex;
    align-items: center;
    gap: 9px;
  }

  .rc-card-icon {
    width: 26px;
    height: 26px;
    border-radius: 7px;
    background: #f4f4f6;
    color: #111111;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .rc-card-icon svg {
    width: 14px;
    height: 14px;
  }

  .rc-card-title {
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 700;
    color: #111111;
    margin: 0;
  }

  .rc-edit-btn {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 600;
    color: #4b5563;
    background: none;
    border: none;
    cursor: pointer;
    padding: 0;
    transition: color 150ms ease;
  }

  .rc-edit-btn:hover {
    color: #111111;
    text-decoration: underline;
  }

  .rc-kv-grid {
    display: grid;
    grid-template-columns: 140px 1fr;
    gap: 4px 12px;
    padding-left: 35px;
  }

  .rc-kv-key {
    font-family: var(--auth-font);
    font-size: 10.5px;
    color: #6b7280;
    line-height: 1.35;
  }

  .rc-kv-val {
    font-family: var(--auth-font);
    font-size: 10.5px;
    font-weight: 600;
    color: #111111;
    line-height: 1.35;
  }

  .rc-item-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 5px 0 5px 35px;
    border-bottom: 1px solid #f6f7fa;
  }
  .rc-item-row:last-child {
    border-bottom: none;
  }

  .rc-item-left {
    display: flex;
    align-items: center;
    gap: 8px;
    min-width: 0;
  }

  .rc-item-logo {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    overflow: hidden;
  }

  .rc-item-title {
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 700;
    color: #111111;
    margin: 0;
  }

  .rc-item-sub {
    font-family: var(--auth-font);
    font-size: 9.5px;
    color: #7b8190;
    margin: 0;
  }

  .rc-badge-status {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 8px;
    background: #ecfdf5;
    border: 1px solid #a7f3d0;
    border-radius: 20px;
    font-family: var(--auth-font);
    font-size: 10px;
    font-weight: 600;
    color: #059669;
    flex-shrink: 0;
  }

  .rc-right-sidebar {
    width: 240px;
    flex-shrink: 0;
    background: #f8fafc;
    border: 1px solid #eef2f6;
    border-radius: 16px;
    padding: 16px 14px;
    display: flex;
    flex-direction: column;
  }

  .rc-almost-badge {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    background: #f4f4f6;
    color: #111111;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 10px;
  }

  .rc-almost-title {
    font-family: var(--auth-font);
    font-size: 14px;
    font-weight: 800;
    color: #111111;
    margin: 0 0 4px;
  }

  .rc-almost-desc {
    font-family: var(--auth-font);
    font-size: 10.5px;
    color: #6b7280;
    line-height: 1.4;
    margin: 0 0 14px;
  }

  .rc-feature-list {
    display: flex;
    flex-direction: column;
    gap: 11px;
    margin-bottom: 16px;
  }

  .rc-feature-item {
    display: flex;
    align-items: flex-start;
    gap: 8px;
  }

  .rc-feature-icon {
    color: #111111;
    margin-top: 1px;
    flex-shrink: 0;
  }
  .rc-feature-icon svg {
    width: 14px;
    height: 14px;
  }

  .rc-feature-title {
    font-family: var(--auth-font);
    font-size: 11px;
    font-weight: 700;
    color: #111111;
    margin: 0 0 1px;
  }

  .rc-feature-desc {
    font-family: var(--auth-font);
    font-size: 9.5px;
    color: #6b7280;
    line-height: 1.3;
    margin: 0;
  }

  .rc-disclaimer {
    font-family: var(--auth-font);
    font-size: 9.5px;
    color: #9ca3af;
    line-height: 1.35;
    text-align: center;
    margin-top: 10px;
  }

  .rc-disclaimer a {
    color: #6b7280;
    text-decoration: underline;
  }

  /* ── All Set (Step 5 of 5) Styles ── */
  .allset-container {
    display: flex;
    gap: 32px;
    width: 100%;
  }

  .allset-main {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
  }

  .allset-topbar {
    width: 100%;
    display: flex;
    justify-content: flex-end;
    margin-bottom: 4px;
  }

  .allset-hero-wrap {
    position: relative;
    width: 100%;
    max-width: 440px;
    height: 160px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 0 auto 16px;
  }

  .allset-hero-img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    filter: drop-shadow(0 12px 24px rgba(0, 0, 0, 0.12));
  }

  .allset-title {
    font-family: var(--auth-display-font);
    font-size: 28px;
    font-weight: 800;
    color: #111111;
    margin: 0 0 6px;
    letter-spacing: -0.01em;
  }

  .allset-subtitle {
    font-family: var(--auth-font);
    font-size: 12.5px;
    color: #64748b;
    line-height: 1.45;
    margin: 0 0 20px;
    max-width: 440px;
  }

  .allset-list-card {
    width: 100%;
    max-width: 520px;
    background: #ffffff;
    border: 1px solid #e8ebf2;
    border-radius: 16px;
    overflow: hidden;
    margin-bottom: 20px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.02);
  }

  .allset-item-btn {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 16px;
    background: none;
    border: none;
    border-bottom: 1px solid #f1f5f9;
    cursor: pointer;
    text-align: left;
    transition: background 140ms ease;
  }

  .allset-item-btn:last-child {
    border-bottom: none;
  }

  .allset-item-btn:hover {
    background: #fafafa;
  }

  .allset-item-left {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
    flex: 1;
  }

  .allset-item-icon {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    background: #f4f4f6;
    color: #111111;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .allset-item-title {
    font-family: var(--auth-font);
    font-size: 12.5px;
    font-weight: 700;
    color: #111111;
    margin: 0 0 2px;
  }

  .allset-item-desc {
    font-family: var(--auth-font);
    font-size: 10.5px;
    color: #64748b;
    line-height: 1.35;
    margin: 0;
  }

  .allset-item-chevron {
    color: #94a3b8;
    font-size: 16px;
    margin-left: 12px;
    flex-shrink: 0;
  }

  .allset-actions-row {
    width: 100%;
    max-width: 520px;
    display: flex;
    gap: 12px;
  }

  .allset-btn-primary {
    flex: 1;
    height: 44px;
    background: #111111;
    color: #ffffff;
    border: none;
    border-radius: 12px;
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    cursor: pointer;
    transition: all 150ms ease;
  }

  .allset-btn-primary:hover {
    background: #222222;
    transform: translateY(-1px);
    box-shadow: 0 4px 14px rgba(0,0,0,0.15);
  }

  .allset-btn-secondary {
    flex: 1;
    height: 44px;
    background: #ffffff;
    color: #111111;
    border: 1.5px solid #e2e8f0;
    border-radius: 12px;
    font-family: var(--auth-font);
    font-size: 13px;
    font-weight: 600;
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all 150ms ease;
  }

  .allset-btn-secondary:hover {
    background: #f8fafc;
    border-color: #cbd5e1;
  }

  @media (max-width: 960px) {
    .rc-container, .allset-container {
      flex-direction: column;
    }
    .rc-right-sidebar {
      width: 100%;
    }
    .rc-kv-grid {
      grid-template-columns: 1fr;
      padding-left: 0;
    }
    .rc-item-row {
      padding-left: 0;
    }
  }

  @media (max-width: 768px) {
    .auth-card--extra-wide {
      width: calc(100vw - 24px);
      padding: 24px 18px;
      max-height: 92vh;
      overflow-y: auto;
    }
    .tp-container, .rc-container, .allset-container {
      flex-direction: column;
      gap: 20px;
    }
    .tp-sidebar {
      width: 100%;
    }
    .tp-grid, .import-quick-grid, .import-docs-grid {
      grid-template-columns: 1fr;
    }
    .tp-entity-switcher-grid {
      grid-template-columns: 1fr;
      gap: 8px;
    }
    .tp-entity-skeuo-btn {
      min-height: 44px;
      height: auto;
      padding: 10px 12px;
    }
  }
`;

// ─── SVG Icons ────────────────────────────────────────────────────────────────

const CogSVG = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="3"/>
    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
  </svg>
);

const GoogleSVG = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"/>
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"/>
  </svg>
);

const AppleSVG = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="#000" aria-hidden="true">
    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.32c.67-.82 1.12-1.96.99-3.11-1 .04-2.21.67-2.9 1.47-.62.72-1.16 1.88-1.01 3.01 1.12.09 2.25-.55 2.92-1.37z"/>
  </svg>
);


const BankBuildingSVG = () => (
  <svg width="20" height="20" viewBox="0 0 36 36" fill="none" aria-hidden="true">
    <rect width="36" height="36" rx="8" fill="#0f172a" />
    <path
      d="M18 10L10 14V16H26V14L18 10ZM12 17V22H14V17H12ZM17 17V22H19V17H17ZM22 17V22H24V17H22ZM10 23V25H26V23H10Z"
      fill="#FFFFFF"
    />
  </svg>
);

const GoogleDriveSVG = () => (
  <img src="/drive.png" alt="Google Drive" style={{ width: 18, height: 18, objectFit: 'contain', display: 'block' }} />
);

const DropboxSVG = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="#0061FF" aria-hidden="true">
    <path d="M6 3.5L12 7.5L6 11.5L0 7.5L6 3.5ZM18 3.5L24 7.5L18 11.5L12 7.5L18 3.5ZM0 15.5L6 19.5L12 15.5L6 11.5L0 15.5ZM24 15.5L18 11.5L12 15.5L18 19.5L24 15.5ZM6 20.5L12 16.5L18 20.5L12 24.5L6 20.5Z"/>
  </svg>
);

const QuickBooksMiniSVG = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect width="24" height="24" rx="6" fill="#2CA01C"/>
    <path d="M8.5 7.5C6.567 7.5 5 9.067 5 11c0 1.933 1.567 3.5 3.5 3.5S12 12.933 12 11V18.5H10C8.067 18.5 6.5 16.933 6.5 15" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M15.5 16.5c1.933 0 3.5-1.567 3.5-3.5 0-1.933-1.567-3.5-3.5-3.5S12 11.067 12 13V5.5h2c1.933 0 3.5 1.567 3.5 3.5" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
);

const SageMiniSVG = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect width="24" height="24" rx="6" fill="#00D639"/>
    <path d="M7 15.5C7 12 9.5 9.5 13 9.5C16.5 9.5 18 11.5 18 14C18 16.5 16 17.5 13 17.5C9 17.5 7 15.5 7 15.5Z" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round"/>
    <path d="M17 8.5C17 12 14.5 14.5 11 14.5C7.5 14.5 6 12.5 6 10C6 7.5 8 6.5 11 6.5C15 6.5 17 8.5 17 8.5Z" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round"/>
  </svg>
);

const ShieldLockSVG = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    <path d="M9 12l2 2 4-4" />
  </svg>
);

const NigeriaFlagSVG = () => (
  <svg width="18" height="12" viewBox="0 0 18 12" fill="none" style={{ borderRadius: 2, flexShrink: 0 }} aria-hidden="true">
    <rect width="18" height="12" rx="1.5" fill="#008751" />
    <rect x="6" width="6" height="12" fill="#FFFFFF" />
  </svg>
);

const CalendarSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
    <line x1="16" y1="2" x2="16" y2="6"/>
    <line x1="8" y1="2" x2="8" y2="6"/>
    <line x1="3" y1="10" x2="21" y2="10"/>
  </svg>
);

const PhoneSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>
  </svg>
);

const PinSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
    <circle cx="12" cy="10" r="3"/>
  </svg>
);

const DocumentSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
    <polyline points="14 2 14 8 20 8"/>
    <line x1="16" y1="13" x2="8" y2="13"/>
    <line x1="16" y1="17" x2="8" y2="17"/>
    <polyline points="10 9 9 9 8 9"/>
  </svg>
);

const BriefcaseSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
  </svg>
);

const CoinsSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <ellipse cx="12" cy="5" rx="9" ry="3"/>
    <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/>
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>
  </svg>
);

const ChartBarSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <line x1="18" y1="20" x2="18" y2="10"/>
    <line x1="12" y1="20" x2="12" y2="4"/>
    <line x1="6" y1="20" x2="6" y2="14"/>
  </svg>
);

const ChevronDownSVG = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="6 9 12 15 18 9"/>
  </svg>
);

const CheckSVG = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

const SparklePinSVG = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
    <circle cx="12" cy="10" r="3"/>
  </svg>
);

const PencilSVG = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
  </svg>
);

const DocumentCheckSVG = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
    <polyline points="14 2 14 8 20 8" />
    <path d="m9 15 2 2 4-4" />
  </svg>
);

const DATA_ROWS: { text: string; opacity: number; top: string; left: string }[] = [
  { text: '1 0 0 1 1 0 0 1 1 0 1 0 0 0 1 1 0 0 1 0 0 0 1 0 1 1',        opacity: 0.045, top: '6%',   left: '3%'   },
  { text: '0 1 1 0 0 1 3 1 0 0 8 0 1 0 0 1 1 0 0 9 0 1 1 1 0 0 1',       opacity: 0.038, top: '14%',  left: '-2%'  },
  { text: '1 1 0 0 1 0 0 0 0 3 1 0 0 2 0 1 0 0 8 1 1 0 0 1 0 0 1 1',     opacity: 0.032, top: '22%',  left: '8%'   },
  { text: '0 0 0 1 1 1 0 0 9 0 0 0 1 0 1 1 0 3 0 0 1 0 0 0 1 1 0',       opacity: 0.055, top: '36%',  left: '-4%'  },
  { text: '1 0 0 0 0 1 0 0 0 1 1 0 0 3 0 8 0 0 1 0 1 0 0 1',             opacity: 0.040, top: '48%',  left: '12%'  },
  { text: '0 1 0 0 1 1 0 0 0 0 0 1 0 0 1 1 0 0 0 0 1 1 0 0 1',           opacity: 0.030, top: '62%',  left: '1%'   },
  { text: '1 1 1 0 0 0 1 0 0 1 0 0 1 1 1 0 0 0 0 9 0 0 1 1 0 0 1',       opacity: 0.048, top: '74%',  left: '-1%'  },
  { text: '0 0 1 0 0 0 1 1 0 0 1 0 3 0 0 1 0 8 1 0 0 0 1 1 0 0',         opacity: 0.035, top: '84%',  left: '6%'   },
  { text: '1 0 0 1 0 0 1 0 0 1 1 0 0 0 1 0 0 1 0 1 0 0 1 1 0 0 1 0',     opacity: 0.028, top: '92%',  left: '-3%'  },
  { text: '0 1 1 0 1 0 0 1 0 0 1 1 0 0 3 0 8 1 1 0 0 0 1',               opacity: 0.050, top: '8%',   left: '62%'  },
  { text: '1 0 0 1 1 0 0 0 0 1 0 0 1 1 0 0 9 0 1 0 0 1 1 0',             opacity: 0.038, top: '18%',  left: '68%'  },
  { text: '0 0 0 1 0 0 1 0 0 0 1 1 0 0 2 1 1 0 0 1 0 0 1',               opacity: 0.032, top: '30%',  left: '55%'  },
  { text: '1 1 0 0 0 1 0 0 1 0 0 1 0 0 1 1 8 0 0 0 1 1 0',               opacity: 0.042, top: '44%',  left: '72%'  },
  { text: '0 1 0 0 1 1 0 0 0 1 0 3 0 0 1 0 0 1 1 0 0 1 0',               opacity: 0.036, top: '58%',  left: '58%'  },
  { text: '1 0 0 0 1 0 0 1 1 0 0 1 0 0 0 1 1 0 9 0 1 0 0 1',             opacity: 0.028, top: '70%',  left: '65%'  },
  { text: '0 0 1 0 0 1 1 0 0 0 3 0 1 0 0 1 0 0 1 1 0 0 1',               opacity: 0.045, top: '82%',  left: '70%'  },
];

const ErrorBox: React.FC<{ message: string }> = ({ message }) => (
  <div className="auth-error-box" role="alert">
    <span>⚠️</span>
    <p style={{ margin: 0 }}>{message.replace(/server/gi, 'system')}</p>
  </div>
);

// ─── Auth Card Shell ──────────────────────────────────────────────────────────

const AuthCardShell: React.FC<{
  onClose?: () => void;
  wide?: boolean;
  extraWide?: boolean;
  children: React.ReactNode;
}> = ({ wide = false, extraWide = false, children }) => {
  const heroVideoSrc = 'https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260809_012548_ef22562c-c0ae-4816-ad9d-f8922af4e6a7.mp4';

  return (
    <section className="auth-screen" aria-label="Authentication">
      {/* Background layer */}
      <div className="auth-bg-layer" aria-hidden="true">
        <video
          className="auth-bg-video"
          src={heroVideoSrc}
          autoPlay
          muted
          loop
          playsInline
          aria-hidden="true"
        />
        <div className="auth-orb auth-orb--purple" />
        <div className="auth-orb auth-orb--pink" />
        <div className="auth-orb auth-orb--dark" />
        <div className="auth-orb auth-orb--glow" />
        <div className="auth-grain" />

        {/* Binary data */}
        <div className="auth-data-texture">
          {DATA_ROWS.map((row, i) => (
            <span
              key={i}
              className="auth-data-row"
              style={{
                top: row.top,
                left: row.left,
                opacity: row.opacity,
              }}
            >
              {row.text}
            </span>
          ))}
        </div>

        {/* Corner Watermarks */}
        <div className="auth-watermark auth-watermark--tl">
          SMARTER<br />TAXES<br />BRIGHTER<br />TOMORROW
        </div>
        <div className="auth-watermark auth-watermark--tr">
          LESS<br />CONFUSION<br />MORE<br />CLARITY
        </div>
        <div className="auth-watermark auth-watermark--bl">
          BUILT<br />FOR<br />INDIVIDUALS<br />AND BUSINESSES
        </div>
        <div className="auth-watermark auth-watermark--br">
          TAX<br />GUIDANCE<br />THAT<br />WORKS
        </div>

        <div className="auth-vignette" />
      </div>

      {/* Auth card */}
      <div
        className={`auth-card${extraWide ? ' auth-card--extra-wide' : wide ? ' auth-card--wide' : ''}`}
        role="main"
      >
        {/* Exact Top-Right Radial Bloom & Bottom-Left Glow */}
        <div className="auth-card-bloom--tr" aria-hidden="true" />
        <div className="auth-card-bloom--bl" aria-hidden="true" />
        <div className="auth-card-grain" aria-hidden="true" />

        <div className="auth-inner">
          {children}
        </div>
      </div>
    </section>
  );
};

const AuthTopBar: React.FC<{
  onBack: () => void;
  onClose: () => void;
  backLabel?: string;
}> = ({ onBack, onClose, backLabel = 'Back' }) => (
  <div className="auth-topbar">
    <button
      type="button"
      className="auth-back-btn"
      onClick={onBack}
      aria-label="Go back"
    >
      <span className="auth-back-arrow">←</span>
      {backLabel}
    </button>
    <button
      type="button"
      className="auth-close-btn"
      onClick={onClose}
      aria-label="Close"
    >
      ×
    </button>
  </div>
);

// ─── Login View ───────────────────────────────────────────────────────────────

const LoginView: React.FC<{
  onBack: () => void;
  onClose: () => void;
  onForgot: () => void;
  onRegister: () => void;
}> = ({ onBack, onClose, onForgot, onRegister }) => {
  const { login, loginWithGoogle, error } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    await login(email, password);
    setLoading(false);
  };

  return (
    <>
      <AuthTopBar onBack={onBack} onClose={onClose} />

      <div className="auth-heading-block">
        <h1 className="auth-heading">Welcome back!</h1>
        <p className="auth-subheading">Log in to see your tax summary</p>
      </div>

      {error && <ErrorBox message={error} />}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div className="auth-field">
          <label className="auth-label" htmlFor="auth-email">Email</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon"><EnvelopeIcon /></span>
            <input
              id="auth-email"
              type="email"
              className="auth-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div className="auth-field" style={{ marginBottom: 4 }}>
          <label className="auth-label" htmlFor="auth-password">Password</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon"><LockClosedIcon /></span>
            <input
              id="auth-password"
              type={showPw ? 'text' : 'password'}
              className="auth-input auth-input--has-right"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="auth-eye-btn"
              onClick={() => setShowPw(v => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeSlashIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>

        <div className="auth-forgot-row">
          <button type="button" className="auth-forgot-btn" onClick={onForgot}>
            Forgot password?
          </button>
        </div>

        <button type="submit" className="auth-btn-primary" disabled={loading}>
          {loading
            ? <span className="auth-spinner" />
            : <><span>Log In</span><span className="auth-btn-arrow">→</span></>
          }
        </button>
      </form>

      <div className="auth-divider">
        <div className="auth-divider-line" />
        <span className="auth-divider-label">OR</span>
        <div className="auth-divider-line" />
      </div>

      <div className="auth-socials">
        <button type="button" className="auth-social-btn" aria-label="Continue with Google" onClick={() => loginWithGoogle()}>
          <GoogleSVG />
        </button>
        <button type="button" className="auth-social-btn" aria-label="Continue with Apple">
          <AppleSVG />
        </button>
      </div>

      <p className="auth-switch-row">
        Don't have an account?{' '}
        <button type="button" className="auth-switch-link" onClick={onRegister}>
          Register
        </button>
      </p>
    </>
  );
};

// ─── Register View ────────────────────────────────────────────────────────────

const RegisterView: React.FC<{
  onBack: () => void;
  onClose: () => void;
  onLogin: () => void;
  onSuccess: (email: string, name: string, bizType: string, requiresVerification?: boolean) => void;
}> = ({ onBack, onClose, onLogin, onSuccess }) => {
  const { register, loginWithGoogle, error } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [businessType, setBusinessType] = useState('Individual');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const validate = () => {
    const errs: Record<string, string> = {};
    if (!name.trim()) errs.name = 'Please enter your name';
    if (!email.trim()) errs.email = 'Please enter your email';
    else if (!/\S+@\S+\.\S+/.test(email)) errs.email = 'Email looks invalid';
    if (!password) errs.password = 'Please create a password';
    else if (password.length < 6) errs.password = 'At least 6 characters required';
    return errs;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validate();
    if (Object.keys(errs).length) { setFieldErrors(errs); return; }
    setFieldErrors({});
    setLoading(true);
    const res = await register(name.trim(), email.trim(), password, businessType);
    setLoading(false);
    const isOk = typeof res === 'object' && res !== null ? (res as any).ok : Boolean(res);
    const reqVerify = typeof res === 'object' && res !== null ? Boolean((res as any).requiresVerification) : false;
    if (isOk) onSuccess(email.trim(), name.trim(), businessType, reqVerify);
  };

  return (
    <>
      <AuthTopBar onBack={onBack} onClose={onClose} />

      <div className="auth-heading-block">
        <h1 className="auth-heading" style={{ fontSize: 28, lineHeight: 1.12 }}>
          Create your<br />account
        </h1>
        <p className="auth-subheading">Let's get your taxes sorted.</p>
      </div>

      {error && <ErrorBox message={error} />}

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {/* Full name */}
        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-name">
            Your full name or business name
          </label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon"><UserIcon /></span>
            <input
              id="reg-name"
              type="text"
              className="auth-input"
              placeholder="e.g. Ade Kolade or Kolade Ventures"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoComplete="name"
            />
          </div>
          {fieldErrors.name && <p className="auth-field-error">{fieldErrors.name}</p>}
        </div>

        {/* Email */}
        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-email">Email address</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon"><EnvelopeIcon /></span>
            <input
              id="reg-email"
              type="email"
              className="auth-input"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
            />
          </div>
          {fieldErrors.email && <p className="auth-field-error">{fieldErrors.email}</p>}
        </div>

        {/* Password */}
        <div className="auth-field">
          <label className="auth-label" htmlFor="reg-password">Password</label>
          <div className="auth-input-wrap">
            <span className="auth-input-icon"><LockClosedIcon /></span>
            <input
              id="reg-password"
              type={showPw ? 'text' : 'password'}
              className="auth-input auth-input--has-right"
              placeholder="At least 6 characters"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="auth-eye-btn"
              onClick={() => setShowPw(v => !v)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
            >
              {showPw ? <EyeSlashIcon /> : <EyeIcon />}
            </button>
          </div>
          {fieldErrors.password && <p className="auth-field-error">{fieldErrors.password}</p>}
        </div>

        

        {/* Submit */}
        <button type="submit" className="auth-btn-primary" disabled={loading}>
          {loading
            ? <span className="auth-spinner" />
            : <><span>Create Account</span><span className="auth-btn-arrow">→</span></>
          }
        </button>
      </form>

      <div className="auth-divider">
        <div className="auth-divider-line" />
        <span className="auth-divider-label">OR</span>
        <div className="auth-divider-line" />
      </div>

      <div className="auth-reg-socials">
        <button type="button" className="auth-reg-social-btn" aria-label="Continue with Google" onClick={() => loginWithGoogle()}>
          <GoogleSVG />
          <span>Continue<br />with Google</span>
        </button>
        <button type="button" className="auth-reg-social-btn" aria-label="Continue with Apple">
          <AppleSVG />
          <span>Continue<br />with Apple</span>
        </button>
      </div>

      <p className="auth-switch-row">
        Already have an account?{' '}
        <button type="button" className="auth-switch-link" onClick={onLogin}>
          Log in
        </button>
      </p>
    </>
  );
};

// ─── Verify Email View (1:1 Reference Match) ──────────────────────────────────

const VerifyEmailView: React.FC<{
  email: string;
  onBack: () => void;
  onClose: () => void;
  onVerified: () => void;
}> = ({ email, onBack, onClose, onVerified }) => {
  const { verifyEmailOtp, resendVerificationEmail, hydrateAuthenticatedUser, error: authError } = useAuth();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [checkingLink, setCheckingLink] = useState(false);
  const [countdown, setCountdown] = useState(58);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // 1. Live listener: Automatically advances if user clicks the confirmation link in email
  useEffect(() => {
    let active = true;
    const checkStatus = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user && active) {
          await hydrateAuthenticatedUser(session);
          onVerified();
        }
      } catch (_e) {}
    };

    const interval = setInterval(checkStatus, 3000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [email, onVerified, hydrateAuthenticatedUser]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setInterval(() => setCountdown(c => c - 1), 1000);
    return () => clearInterval(timer);
  }, [countdown]);

  const handleOtpChange = (index: number, val: string) => {
    const cleaned = val.replace(/\D/g, '');
    if (!cleaned) {
      const copy = [...otp];
      copy[index] = '';
      setOtp(copy);
      return;
    }
    const chars = cleaned.split('');
    const copy = [...otp];
    copy[index] = chars[0];
    setOtp(copy);

    if (chars.length > 1) {
      for (let i = 0; i < chars.length && index + i < 6; i++) {
        copy[index + i] = chars[i];
      }
      setOtp([...copy]);
      const nextFocus = Math.min(index + chars.length, 5);
      inputRefs.current[nextFocus]?.focus();
    } else if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleManualCheckLink = async () => {
    setCheckingLink(true);
    setLocalError(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await hydrateAuthenticatedUser(session);
        onVerified();
        return;
      }
    } catch (_e) {}
    setCheckingLink(false);
    setLocalError("We haven't detected your email confirmation yet. Please check your inbox and click the confirmation link, then try again.");
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setLocalError(null);
    setSuccessMsg(null);
    const ok = await resendVerificationEmail(email);
    if (ok) {
      setCountdown(60);
      setSuccessMsg('A fresh verification link & code was sent to ' + email);
    } else {
      setLocalError('Failed to resend confirmation email. Please wait a moment and try again.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = otp.join('').trim();
    if (code.length < 6) {
      setLocalError('Please enter the full 6-digit confirmation code from your email.');
      return;
    }
    setLocalError(null);
    setSuccessMsg(null);
    setLoading(true);

    const ok = await verifyEmailOtp(email, code);
    setLoading(false);
    if (ok) {
      onVerified();
    } else {
      setLocalError('Invalid or expired confirmation code. Please check your email or request a new code.');
    }
  };

  const isGmail = email.toLowerCase().includes('gmail.com');

  return (
    <>
      <AuthTopBar onBack={onBack} onClose={onClose} />

      {/* Center Envelope Badge with Pulse Indicator */}
      <div className="auth-otp-badge relative" aria-hidden="true">
        <EnvelopeIcon />
        <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-indigo-600"></span>
        </span>
      </div>

      {/* Heading */}
      <div className="auth-heading-block" style={{ textAlign: 'center', marginBottom: 16 }}>
        <h1 className="auth-heading" style={{ fontSize: 26, textAlign: 'center' }}>
          Confirm your email
        </h1>
        <p className="auth-subheading">
          We've sent a confirmation message to<br />
          <strong style={{ color: '#111111', fontWeight: 600 }}>{email || 'you@example.com'}</strong>
        </p>
      </div>

      {localError && <ErrorBox message={localError} />}
      {successMsg && (
        <div style={{ background: '#ecfdf5', color: '#065f46', border: '1px solid #a7f3d0', borderRadius: 8, padding: '10px 14px', fontSize: 13, marginBottom: 16, textAlign: 'center' }}>
          {successMsg}
        </div>
      )}

      {/* Primary Action: Direct One-Click Email Link Banner */}
      <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 12, padding: '14px 16px', marginBottom: 18, textAlign: 'center' }}>
        <p style={{ fontSize: 13, color: '#334155', margin: '0 0 10px 0', fontWeight: 500 }}>
          📩 Click <strong>"Confirm email address"</strong> in your inbox
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 4 }}>
          {isGmail && (
            <a
              href="https://mail.google.com"
              target="_blank"
              rel="noopener noreferrer"
              className="auth-btn-skeuo-light"
            >
              <span>Open Gmail</span>
              <span style={{ fontSize: 13, lineHeight: 1 }}>↗</span>
            </a>
          )}
          <button
            type="button"
            onClick={handleManualCheckLink}
            disabled={checkingLink}
            className="auth-btn-skeuo-dark"
          >
            {checkingLink ? (
              <>
                <span className="auth-spinner" style={{ width: 14, height: 14, borderWidth: 1.5 }} />
                <span>Checking...</span>
              </>
            ) : (
              <>
                <span>I've clicked the link</span>
                <span style={{ fontSize: 13, lineHeight: 1, color: '#4ade80' }}>✓</span>
              </>
            )}
          </button>
        </div>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '8px 0 14px 0' }}>
          <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
          <span style={{ fontSize: 11, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', fontWeight: 600 }}>Or enter 6-digit code</span>
          <div style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
        </div>

        {/* 6 OTP Input Boxes */}
        <div className="auth-otp-group">
          {otp.map((digit, idx) => (
            <input
              key={idx}
              ref={(el) => { inputRefs.current[idx] = el; }}
              type="text"
              inputMode="numeric"
              maxLength={idx === 0 ? 6 : 1}
              className="auth-otp-box"
              value={digit}
              onChange={(e) => handleOtpChange(idx, e.target.value)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
              placeholder="•"
            />
          ))}
        </div>

        {/* Resend Link */}
        <p className="auth-switch-row" style={{ marginBottom: 18 }}>
          Didn't receive the email?{' '}
          <button
            type="button"
            className="auth-switch-link"
            onClick={handleResend}
            style={{ fontWeight: 600, color: '#111111' }}
          >
            {countdown > 0 ? `Resend in ${countdown}s` : 'Resend confirmation'}
          </button>
        </p>

        {/* Submit */}
        <button type="submit" className="auth-btn-primary" disabled={loading || checkingLink}>
          {loading || checkingLink
            ? <span className="auth-spinner" />
            : <><span>Confirm Code & Continue</span><span className="auth-btn-arrow">→</span></>
          }
        </button>
      </form>
    </>
  );
};

// ─── Agree to Terms & Conditions View (1:1 Reference Match) ───────────────────

const TermsConditionsView: React.FC<{
  onBack: () => void;
  onClose: () => void;
  onAccept: () => void;
}> = ({ onBack, onClose, onAccept }) => {
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [agreePrivacy, setAgreePrivacy] = useState(true);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!agreeTerms || !agreePrivacy) return;
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onAccept();
    }, 450);
  };

  return (
    <>
      <AuthTopBar onBack={onBack} onClose={onClose} />

      {/* Step Badge & Heading */}
      <div className="auth-heading-block">
        <span className="auth-terms-badge">STEP 3 OF 3</span>
        <h1 className="auth-heading" style={{ fontSize: 26, lineHeight: 1.14 }}>
          Agree to our<br />terms and conditions
        </h1>
        <p className="auth-subheading">
          Please review and accept our terms to complete your account setup.
        </p>
      </div>

      <form className="auth-form" onSubmit={handleSubmit} noValidate>
        {/* Interactive Terms Cards */}
        <div className="auth-terms-list">
          <div className="auth-terms-card">
            <div className="auth-terms-card-left">
              <div className="auth-terms-icon" aria-hidden="true">
                <DocumentSVG />
              </div>
              <div>
                <h4 className="auth-terms-title">Terms and Conditions</h4>
                <p className="auth-terms-desc">Read our terms for using NTAX and the services we provide.</p>
              </div>
            </div>
            <span className="auth-terms-chevron" aria-hidden="true">›</span>
          </div>

          <div className="auth-terms-card">
            <div className="auth-terms-card-left">
              <div className="auth-terms-icon" aria-hidden="true">
                <DocumentSVG />
              </div>
              <div>
                <h4 className="auth-terms-title">Privacy Policy</h4>
                <p className="auth-terms-desc">Learn how we collect, use, and protect your personal information.</p>
              </div>
            </div>
            <span className="auth-terms-chevron" aria-hidden="true">›</span>
          </div>
        </div>

        {/* Checkboxes */}
        <div className="auth-check-group">
          <label className="auth-checkbox-label">
            <div
              className={`auth-checkbox-box${agreeTerms ? ' auth-checkbox-box--checked' : ''}`}
              onClick={() => setAgreeTerms(!agreeTerms)}
            >
              {agreeTerms && <CheckSVG />}
            </div>
            <span>
              I agree to the <span style={{ textDecoration: 'underline', color: '#111111', fontWeight: 600 }}>Terms and Conditions</span>
            </span>
          </label>

          <label className="auth-checkbox-label">
            <div
              className={`auth-checkbox-box${agreePrivacy ? ' auth-checkbox-box--checked' : ''}`}
              onClick={() => setAgreePrivacy(!agreePrivacy)}
            >
              {agreePrivacy && <CheckSVG />}
            </div>
            <span>
              I agree to the <span style={{ textDecoration: 'underline', color: '#111111', fontWeight: 600 }}>Privacy Policy</span>
            </span>
          </label>

          <label className="auth-checkbox-label">
            <div
              className={`auth-checkbox-box${marketingOptIn ? ' auth-checkbox-box--checked' : ''}`}
              onClick={() => setMarketingOptIn(!marketingOptIn)}
            >
              {marketingOptIn && <CheckSVG />}
            </div>
            <span style={{ color: '#7b8190' }}>
              I would like to receive product updates, tax tips, and important announcements (optional)
            </span>
          </label>
        </div>

        {/* Submit */}
        <button
          type="submit"
          className="auth-btn-primary"
          disabled={!agreeTerms || !agreePrivacy || loading}
        >
          {loading
            ? <span className="auth-spinner" />
            : <><span>Create Account</span><span className="auth-btn-arrow">→</span></>
          }
        </button>
      </form>
    </>
  );
};

const SidebarStepper: React.FC<{
  currentStep: 2 | 3 | 4 | 5;
  onNavigateStep?: (step: 'terms' | 'tax_profile' | 'import_tax_info' | 'review_confirm' | 'all_set') => void;
  whyTitle?: string;
  whyDesc?: string;
}> = ({
  currentStep,
  onNavigateStep,
  whyTitle = 'Why we need this',
  whyDesc = 'This information helps us give you accurate tax insights, reminders and personalized guidance based on your unique situation.'
}) => (
  <aside className="tp-sidebar">
    <div className="tp-stepper">
      {/* Step 1: Account Created */}
      <button
        type="button"
        className="tp-step-item"
        onClick={() => onNavigateStep?.('terms')}
        title="Go to Account Terms"
      >
        <div className="tp-step-circle tp-step-circle--done" aria-hidden="true">
          <CheckSVG />
        </div>
        <div className="tp-step-text">
          <span className="tp-step-title">Account</span>
          <span className="tp-step-sub">Created</span>
        </div>
      </button>

      <div className="tp-step-line" aria-hidden="true" />

      {/* Step 2: Tax Profile */}
      <button
        type="button"
        className="tp-step-item"
        onClick={() => onNavigateStep?.('tax_profile')}
        title="Go to Tax Profile"
      >
        <div
          className={`tp-step-circle ${
            currentStep > 2
              ? 'tp-step-circle--done'
              : currentStep === 2
              ? 'tp-step-circle--active'
              : 'tp-step-circle--pending'
          }`}
          aria-hidden="true"
        >
          {currentStep > 2 ? <CheckSVG /> : '2'}
        </div>
        <div className="tp-step-text">
          <span className={`tp-step-title ${currentStep === 2 ? 'tp-step-title--active' : ''}`}>
            Tax Profile
          </span>
          <span className={`tp-step-sub ${currentStep === 2 ? 'tp-step-sub--active' : ''}`}>
            {currentStep > 2 ? 'Completed' : currentStep === 2 ? 'Current Step' : ''}
          </span>
        </div>
      </button>

      <div className="tp-step-line" aria-hidden="true" />

      {/* Step 3: Connect / Import Info */}
      <button
        type="button"
        className="tp-step-item"
        onClick={() => onNavigateStep?.('import_tax_info')}
        title="Go to Import Tax Info"
      >
        <div
          className={`tp-step-circle ${
            currentStep > 3
              ? 'tp-step-circle--done'
              : currentStep === 3
              ? 'tp-step-circle--active'
              : 'tp-step-circle--pending'
          }`}
          aria-hidden="true"
        >
          {currentStep > 3 ? <CheckSVG /> : '3'}
        </div>
        <div className="tp-step-text">
          <span className={`tp-step-title ${currentStep === 3 ? 'tp-step-title--active' : ''}`}>
            Import Info
          </span>
          <span className={`tp-step-sub ${currentStep === 3 ? 'tp-step-sub--active' : ''}`}>
            {currentStep > 3 ? 'Completed' : currentStep === 3 ? 'Current Step' : '(Optional)'}
          </span>
        </div>
      </button>

      <div className="tp-step-line" aria-hidden="true" />

      {/* Step 4: Review & Confirm */}
      <button
        type="button"
        className="tp-step-item"
        onClick={() => onNavigateStep?.('review_confirm')}
        title="Go to Review and Confirm"
      >
        <div
          className={`tp-step-circle ${
            currentStep > 4
              ? 'tp-step-circle--done'
              : currentStep === 4
              ? 'tp-step-circle--active'
              : 'tp-step-circle--pending'
          }`}
          aria-hidden="true"
        >
          {currentStep > 4 ? <CheckSVG /> : '4'}
        </div>
        <div className="tp-step-text">
          <span className={`tp-step-title ${currentStep === 4 ? 'tp-step-title--active' : ''}`}>
            Review & Confirm
          </span>
          <span className={`tp-step-sub ${currentStep === 4 ? 'tp-step-sub--active' : ''}`}>
            {currentStep > 4 ? 'Completed' : currentStep === 4 ? 'Current Step' : ''}
          </span>
        </div>
      </button>
    </div>

    <div className="tp-sidebar-divider" />

    <div className="tp-why-card">
      <div className="tp-why-icon" aria-hidden="true">
        <SparklePinSVG />
      </div>
      <h4 className="tp-why-title">{whyTitle}</h4>
      <p className="tp-why-desc">{whyDesc}</p>
    </div>
  </aside>
);


type UploadedFileItem = {
  id: string;
  name: string;
  size: number;
  type: string;
  previewUrl?: string;
  progress: number;
  completed: boolean;
  parsedSummary?: {
    count: number;
    totalCredit: number;
    totalDebit: number;
  };
};

const formatBytes = (bytes: number) => {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
};

const MapPinSVG = PinSVG;

const NIGERIAN_BANKS_LIST = [
  { name: 'Moniepoint MFB', short: 'MP', color: '#0052FF', bg: '#eff4ff', desc: 'Business & Merchant Feed' },
  { name: 'OPay Digital Services', short: 'OP', color: '#00B875', bg: '#ecfdf5', desc: 'Merchant & Inflows' },
  { name: 'GTBank (Guaranty Trust)', short: 'GT', color: '#DD4F05', bg: '#fff7ed', desc: 'Corporate & Current Account' },
  { name: 'Access Bank', short: 'AC', color: '#002B49', bg: '#f0f9ff', desc: 'Diamond & Commercial Accounts' },
  { name: 'Zenith Bank', short: 'ZB', color: '#990000', bg: '#fef2f2', desc: 'Corporate & SME Banking' },
  { name: 'First Bank of Nigeria', short: 'FB', color: '#003366', bg: '#f8fafc', desc: 'FirstCurrent & FirstDirect' },
  { name: 'Kuda Microfinance Bank', short: 'KB', color: '#40196D', bg: '#faf5ff', desc: 'Kuda Business & Overdrafts' },
  { name: 'United Bank for Africa (UBA)', short: 'UB', color: '#D6001C', bg: '#fff1f2', desc: 'UBA Leo & Corporate Net' },
];

const TaxProfileView: React.FC<{
  email: string;
  name: string;
  businessType: string;
  initialData: any;
  onChangeData: (data: any) => void;
  onBack: () => void;
  onClose: () => void;
  onNavigateStep: (step: 'terms' | 'tax_profile' | 'import_tax_info' | 'review_confirm' | 'all_set') => void;
  onNext: (data: any) => void;
}> = ({
  email: _email,
  name,
  businessType,
  initialData,
  onChangeData,
  onBack,
  onClose,
  onNavigateStep,
  onNext,
}) => {
  // Current business type entity switch
  const [currentBusinessType, setCurrentBusinessType] = useState<string>(
    initialData?.businessType || businessType || 'Individual'
  );

  // Common personal details
  const [legalName, setLegalName] = useState(initialData?.legalName || name || '');
  const [dob, setDob] = useState(initialData?.dob || '');
  const [phone, setPhone] = useState(initialData?.phone || '');
  const [address, setAddress] = useState(initialData?.address || '');
  const [stateOfResidence, setStateOfResidence] = useState(initialData?.stateOfResidence || '');
  const [tin, setTin] = useState(initialData?.tin || '');

  // 1. Individual fields
  const [employmentStatus, setEmploymentStatus] = useState(initialData?.employmentStatus || '');
  const [incomeSource, setIncomeSource] = useState(initialData?.incomeSource || '');
  const [annualIncome, setAnnualIncome] = useState(initialData?.annualIncome || '');
  const [annualRent, setAnnualRent] = useState(initialData?.annualRent || '');
  const [rsaPension, setRsaPension] = useState<boolean | null>(initialData?.rsaPension ?? null);
  const [hasOtherIncome, setHasOtherIncome] = useState<boolean | null>(initialData?.hasOtherIncome ?? null);
  const [otherIncomeCategories, setOtherIncomeCategories] = useState<string[]>(initialData?.otherIncomeCategories || []);
  const [otherIncomeDescription, setOtherIncomeDescription] = useState(initialData?.otherIncomeDescription || '');
  const [otherIncomeAmount, setOtherIncomeAmount] = useState(initialData?.otherIncomeAmount || '');
  const [otherIncomeRegistered, setOtherIncomeRegistered] = useState(initialData?.otherIncomeRegistered || '');

  // 2. Sole Trader fields
  const [soleTraderTradeName, setSoleTraderTradeName] = useState(initialData?.soleTraderTradeName || '');
  const [soleTraderCacStatus, setSoleTraderCacStatus] = useState(initialData?.soleTraderCacStatus || 'Registered with CAC (Business Name / RC Number)');
  const [soleTraderCacBn, setSoleTraderCacBn] = useState(initialData?.soleTraderCacBn || '');
  const [soleTraderIndustry, setSoleTraderIndustry] = useState(initialData?.soleTraderIndustry || '');
  const [soleTraderTurnover, setSoleTraderTurnover] = useState(initialData?.soleTraderTurnover || '');
  const [soleTraderExpenses, setSoleTraderExpenses] = useState(initialData?.soleTraderExpenses || '');
  const [soleTraderHasPayroll, setSoleTraderHasPayroll] = useState<boolean | null>(initialData?.soleTraderHasPayroll ?? null);

  // 3. Limited Company fields
  const [ltdCompanyName, setLtdCompanyName] = useState(initialData?.ltdCompanyName || initialData?.legalName || name || '');
  const [ltdCacRc, setLtdCacRc] = useState(initialData?.ltdCacRc || '');
  const [ltdTurnoverTier, setLtdTurnoverTier] = useState(initialData?.ltdTurnoverTier || LTD_TURNOVER_TIERS[0]);
  const [ltdAssetTier, setLtdAssetTier] = useState(initialData?.ltdAssetTier || LTD_ASSET_TIERS[0]);
  const [ltdDirectorsCount, setLtdDirectorsCount] = useState(initialData?.ltdDirectorsCount || '2');
  const [ltdIsProfessionalServices, setLtdIsProfessionalServices] = useState<boolean | null>(initialData?.ltdIsProfessionalServices ?? false);

  // 4. Partnership fields
  const [partnershipFirmName, setPartnershipFirmName] = useState(initialData?.partnershipFirmName || '');
  const [partnershipStatus, setPartnershipStatus] = useState(initialData?.partnershipStatus || PARTNERSHIP_STATUS_OPTIONS[0]);
  const [partnershipPartnerCount, setPartnershipPartnerCount] = useState(initialData?.partnershipPartnerCount || '2');
  const [partnershipProfitShare, setPartnershipProfitShare] = useState(initialData?.partnershipProfitShare || PARTNERSHIP_SHARE_OPTIONS[0]);
  const [partnershipGrossTurnover, setPartnershipGrossTurnover] = useState(initialData?.partnershipGrossTurnover || '');
  const [partnershipHasDrawings, setPartnershipHasDrawings] = useState<boolean | null>(initialData?.partnershipHasDrawings ?? null);

  const [loading, setLoading] = useState(false);

  const updateField = (key: string, value: any) => {
    onChangeData({ [key]: value });
  };

  const [errors, setErrors] = useState<{ [key: string]: string }>({});

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const newErrors: { [key: string]: string } = {};

    // Validate Personal / Contact Information
    if (!legalName || !legalName.trim()) {
      newErrors.legalName = 'Full legal name is required';
    }
    if (!dob || !dob.trim()) {
      newErrors.dob = 'Date of birth is required';
    }
    if (!phone || !phone.trim()) {
      newErrors.phone = 'Phone number is required';
    }
    if (!stateOfResidence || !stateOfResidence.trim()) {
      newErrors.stateOfResidence = 'State of residence is required';
    }
    if (!address || !address.trim()) {
      newErrors.address = 'Physical address is required';
    }

    // Strict requirement: Sole Proprietorship & Enterprise Details
    if (currentBusinessType === 'Sole Trader') {
      if (!soleTraderTradeName || !soleTraderTradeName.trim()) {
        newErrors.soleTraderTradeName = 'Trading / Business Name is required';
      }
      if (!soleTraderIndustry || !soleTraderIndustry.trim()) {
        newErrors.soleTraderIndustry = 'Industry / Business Sector is required';
      }
      if (!soleTraderCacStatus || !soleTraderCacStatus.trim()) {
        newErrors.soleTraderCacStatus = 'CAC Registration Status is required';
      }
      if (soleTraderCacStatus && soleTraderCacStatus.toLowerCase().includes('registered') && (!soleTraderCacBn || !soleTraderCacBn.trim())) {
        newErrors.soleTraderCacBn = 'CAC Business Name Number is required for registered businesses';
      }
      if (!soleTraderTurnover || !soleTraderTurnover.trim()) {
        newErrors.soleTraderTurnover = 'Annual Gross Revenue / Turnover is required';
      }
      if (!soleTraderExpenses || !soleTraderExpenses.trim()) {
        newErrors.soleTraderExpenses = 'Est. Annual Allowable Operating Expenses is required';
      }
      if (soleTraderHasPayroll === null || soleTraderHasPayroll === undefined) {
        newErrors.soleTraderHasPayroll = 'Please specify whether you have staff/employees on salary';
      }
    }

    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      // Focus or scroll to the first invalid field
      const firstKey = Object.keys(newErrors)[0];
      const targetId =
        firstKey === 'legalName' ? 'tp-name' :
        firstKey === 'dob' ? 'tp-dob' :
        firstKey === 'phone' ? 'tp-phone' :
        firstKey === 'address' ? 'tp-address' :
        firstKey === 'soleTraderTradeName' ? 'tp-st-tradename' :
        firstKey === 'soleTraderIndustry' ? 'tp-st-industry' :
        firstKey === 'soleTraderCacStatus' ? 'tp-st-cacstatus' :
        firstKey === 'soleTraderCacBn' ? 'tp-st-cacbn' :
        firstKey === 'soleTraderTurnover' ? 'tp-st-turnover' :
        firstKey === 'soleTraderExpenses' ? 'tp-st-expenses' : '';
      if (targetId) {
        const el = document.getElementById(targetId);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          (el as HTMLElement).focus?.();
        }
      }
      return;
    }

    setErrors({});
    setLoading(true);
    const data = {
      businessType: currentBusinessType,
      legalName: legalName || name,
      dob,
      phone,
      address,
      stateOfResidence,
      tin,
      // Individual
      employmentStatus,
      incomeSource,
      annualIncome,
      annualRent,
      rsaPension,
      hasOtherIncome,
      otherIncomeCategories,
      otherIncomeDescription,
      otherIncomeAmount,
      otherIncomeRegistered,
      // Sole Trader
      soleTraderTradeName,
      soleTraderCacStatus,
      soleTraderCacBn,
      soleTraderIndustry,
      soleTraderTurnover,
      soleTraderExpenses,
      soleTraderHasPayroll,
      // Limited Company
      ltdCompanyName,
      ltdCacRc,
      ltdTurnoverTier,
      ltdAssetTier,
      ltdDirectorsCount,
      ltdIsProfessionalServices,
      // Partnership
      partnershipFirmName,
      partnershipStatus,
      partnershipPartnerCount,
      partnershipProfitShare,
      partnershipGrossTurnover,
      partnershipHasDrawings,
    };
    onChangeData(data);
    setTimeout(() => {
      setLoading(false);
      onNext(data);
    }, 250);
  };

  return (
    <div className="tp-container">
      {/* Left Sidebar with interactive stepper */}
      <div>
        <button
          type="button"
          className="auth-back-btn"
          onClick={onBack}
          style={{ marginBottom: 26 }}
        >
          <span className="auth-back-arrow">←</span>
          Back
        </button>

        <SidebarStepper
          currentStep={2}
          onNavigateStep={onNavigateStep}
          whyTitle="Why we need this"
          whyDesc="This information helps us calibrate accurate NTA 2025 deductions, tax exemptions, and statutory compliance for your entity."
        />
      </div>

      {/* Right Main Content Area */}
      <main className="tp-main">
        <div className="tp-topbar">
          <span className="tp-step-badge">STEP 2 OF 4</span>
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="tp-header">
          <h1 className="tp-title">Entity & Tax Setup</h1>
          <p className="tp-subtitle">
            Configure your tax profile according to the <strong>Nigeria Tax Act 2025 (NTA 2025)</strong> guidelines.
          </p>
        </div>

        {/* Business Type Entity Switcher Tab Bar */}
        <div style={{
          marginBottom: 14,
          padding: '8px 12px',
          background: '#f8fafc',
          borderRadius: '12px',
          border: '1.5px solid #e2e8f0',
          boxShadow: '0 1px 4px rgba(0,0,0,0.02)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <label style={{ fontSize: '11px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Taxpayer Business Entity Type
            </label>
            
          </div>
          <div className="tp-entity-switcher-grid">
            {BUSINESS_TYPES.map((bt) => {
              const isSelected = currentBusinessType === bt.value;
              return (
                <button
                  key={bt.value}
                  type="button"
                  onClick={() => {
                    setCurrentBusinessType(bt.value);
                    updateField('businessType', bt.value);
                  }}
                  className={`tp-entity-skeuo-btn${isSelected ? ' tp-entity-skeuo-btn--active' : ''}`}
                >
                  <span className="tp-entity-skeuo-bullet">
                    {isSelected && <span className="tp-entity-skeuo-dot" />}
                  </span>
                  <span style={{ fontSize: '12px', fontWeight: isSelected ? 700 : 500 }}>
                    {bt.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          {/* Section 1: Personal or Primary Representative Information */}
          <div className="tp-section">
            <div className="tp-section-header">
              <h2 className="tp-section-title">
                {currentBusinessType === 'Limited Company' ? 'Primary Director / Authorized Representative' : 'Personal & Contact Information'}
              </h2>
              <p className="tp-section-subtitle">
                Official contact details for tax communications and FIRS correspondence.
              </p>
            </div>

            <div className="tp-grid">
              {/* Full Legal Name */}
              <div className="tp-field">
                <label className="tp-label" htmlFor="tp-name">
                  {currentBusinessType === 'Limited Company' ? 'Managing Director / Representative Name' : 'Full legal name (as on National ID)'} <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="tp-input-wrap">
                  <span className="tp-input-icon"><UserIcon /></span>
                  <input
                    id="tp-name"
                    type="text"
                    className={`tp-input${errors.legalName ? ' tp-input--error' : ''}`}
                    placeholder="e.g. Israel Steven"
                    value={legalName}
                    onChange={(e) => {
                      setLegalName(e.target.value);
                      updateField('legalName', e.target.value);
                      if (errors.legalName) setErrors(prev => ({ ...prev, legalName: '' }));
                    }}
                  />
                </div>
                {errors.legalName && <span className="tp-error-msg">{errors.legalName}</span>}
              </div>

              {/* Date of Birth Picker */}
              <div className="tp-field">
                <label className="tp-label" htmlFor="tp-dob">
                  Date of birth <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div
                  className="tp-input-wrap"
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    try { (document.getElementById('tp-dob') as HTMLInputElement)?.showPicker?.(); } catch (_) {}
                  }}
                >
                  <span className="tp-input-icon"><CalendarSVG /></span>
                  <input
                    id="tp-dob"
                    max={new Date().toISOString().split('T')[0]}
                    onClick={(e) => {
                      try { e.currentTarget.showPicker?.(); } catch (_) {}
                    }}
                    type="date"
                    className={`tp-input${errors.dob ? ' tp-input--error' : ''}`}
                    value={dob}
                    onChange={(e) => {
                      setDob(e.target.value);
                      updateField('dob', e.target.value);
                      if (errors.dob) setErrors(prev => ({ ...prev, dob: '' }));
                    }}
                  />
                </div>
                {errors.dob && <span className="tp-error-msg">{errors.dob}</span>}
              </div>

              {/* Phone Number */}
              <div className="tp-field">
                <label className="tp-label" htmlFor="tp-phone">
                  Phone number <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="tp-input-wrap">
                  <span className="tp-input-prefix tp-input-prefix--phone">
                    +234<span className="tp-input-prefix-divider" />
                  </span>
                  <input
                    id="tp-phone"
                    type="tel"
                    className={`tp-input tp-input--has-phone${errors.phone ? ' tp-input--error' : ''}`}
                    placeholder="801 234 5678"
                    value={phone}
                    onChange={(e) => {
                      setPhone(e.target.value);
                      updateField('phone', e.target.value);
                      if (errors.phone) setErrors(prev => ({ ...prev, phone: '' }));
                    }}
                  />
                </div>
                {errors.phone && <span className="tp-error-msg">{errors.phone}</span>}
              </div>

              {/* State of Residence */}
              <div className="tp-field">
                <label className="tp-label" htmlFor="tp-state">
                  State of residence / operation <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="tp-input-wrap">
                  <span className="tp-input-icon"><MapPinSVG /></span>
                  <select
                    id="tp-state"
                    className={`tp-select${errors.stateOfResidence ? ' tp-input--error' : ''}`}
                    value={stateOfResidence}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStateOfResidence(val);
                      updateField('stateOfResidence', val);
                      if (val) {
                        try {
                          localStorage.setItem('ntax_user_state', val);
                          const prof = JSON.parse(localStorage.getItem('ntax_user_tax_profile') || '{}');
                          prof.stateOfResidence = val;
                          prof.state = val;
                          localStorage.setItem('ntax_user_tax_profile', JSON.stringify(prof));
                        } catch (_) {}
                      }
                      if (errors.stateOfResidence) setErrors(prev => ({ ...prev, stateOfResidence: '' }));
                    }}
                  >
                    <option value="">Select state *</option>
                    {NIGERIAN_STATES.map((st) => (
                      <option key={st} value={st}>{st}</option>
                    ))}
                  </select>
                  <span className="tp-select-chevron"><ChevronDownSVG /></span>
                </div>
                {errors.stateOfResidence && <span className="tp-error-msg">{errors.stateOfResidence}</span>}
              </div>

              {/* Address */}
              <div className="tp-field tp-field--full">
                <label className="tp-label" htmlFor="tp-address">
                  Physical address <span style={{ color: '#ef4444' }}>*</span>
                </label>
                <div className="tp-input-wrap">
                  <span className="tp-input-icon"><MapPinSVG /></span>
                  <input
                    id="tp-address"
                    type="text"
                    className={`tp-input${errors.address ? ' tp-input--error' : ''}`}
                    placeholder="Street address, city"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      updateField('address', e.target.value);
                      if (errors.address) setErrors(prev => ({ ...prev, address: '' }));
                    }}
                  />
                </div>
                {errors.address && <span className="tp-error-msg">{errors.address}</span>}
              </div>

              {/* TIN (Optional) */}
              <div className="tp-field tp-field--full">
                <label className="tp-label" htmlFor="tp-tin">
                  Tax Identification Number (TIN / JTB TIN) <span className="tp-optional">Optional</span>
                </label>
                <div className="tp-input-wrap">
                  <span className="tp-input-icon"><DocumentSVG /></span>
                  <input
                    id="tp-tin"
                    type="text"
                    className="tp-input"
                    placeholder="e.g. 23091829-0001 (auto-generates if blank)"
                    value={tin}
                    onChange={(e) => {
                      setTin(e.target.value);
                      updateField('tin', e.target.value);
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="tp-divider" />

          {/* ═════════════════════════════════════════════════════════════════════ */}
          {/* Section 2: DYNAMICALLY TAILORED FOR EACH OF THE 4 BUSINESS TYPES     */}
          {/* ═════════════════════════════════════════════════════════════════════ */}

          {/* TYPE A: JUST ME (INDIVIDUAL) */}
          {currentBusinessType === 'Individual' && (
            <div className="tp-section">
              <div className="tp-section-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h2 className="tp-section-title">Employment, Reliefs & Income</h2>
                  
                </div>
                <p className="tp-section-subtitle">
                  We use your salary and rent data to calculate statutory Consolidated Relief Allowance (CRA) and the new 20% Rent Relief (capped at ₦500k).
                </p>
              </div>

              <div className="tp-grid">
                {/* Employment Status */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-emp-status">
                    Employment status
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><BriefcaseSVG /></span>
                    <select
                      id="tp-emp-status"
                      className="tp-select"
                      value={employmentStatus}
                      onChange={(e) => {
                        setEmploymentStatus(e.target.value);
                        updateField('employmentStatus', e.target.value);
                      }}
                    >
                      <option value="" disabled>Select an option</option>
                      {EMPLOYMENT_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Primary Source of Income */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-income-source">
                    Primary source of income
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><CoinsSVG /></span>
                    <select
                      id="tp-income-source"
                      className="tp-select"
                      value={incomeSource}
                      onChange={(e) => {
                        setIncomeSource(e.target.value);
                        updateField('incomeSource', e.target.value);
                      }}
                    >
                      <option value="" disabled>Select an option</option>
                      {INCOME_SOURCE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Approx Annual Income */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-approx-income">
                    Approx. annual income (₦)
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><ChartBarSVG /></span>
                    <select
                      id="tp-approx-income"
                      className="tp-select"
                      value={annualIncome}
                      onChange={(e) => {
                        setAnnualIncome(e.target.value);
                        updateField('annualIncome', e.target.value);
                      }}
                    >
                      <option value="" disabled>Select range</option>
                      {INCOME_RANGE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Annual Rent Paid (NTA 2025 Rent Relief) */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-rent-paid">
                    Annual rent paid (₦) <span style={{ fontSize: '10.5px', color: '#059669', fontWeight: 600 }}>[20% Rent Relief - NTA 2025]</span>
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-prefix tp-input-prefix--naira">₦</span>
                    <input
                      id="tp-rent-paid"
                      type="number"
                      className="tp-input tp-input--has-naira"
                      placeholder="e.g. 1,500,000 (qualifies up to ₦500k deduction)"
                      value={annualRent}
                      onChange={(e) => {
                        setAnnualRent(e.target.value);
                        updateField('annualRent', e.target.value);
                      }}
                    />
                  </div>
                </div>

                {/* Pension Contributor (RSA) */}
                <div className="tp-field">
                  <label className="tp-label">
                    RSA Pension Contributor? (PRA 2014 deduction)
                  </label>
                  <div className="tp-toggle-group">
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${rsaPension === true ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setRsaPension(true);
                        updateField('rsaPension', true);
                      }}
                    >
                      Yes (8% / 10%)
                    </button>
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${rsaPension === false ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setRsaPension(false);
                        updateField('rsaPension', false);
                      }}
                    >
                      No
                    </button>
                  </div>
                </div>

                {/* Other Sources of Income */}
                <div className="tp-field">
                  <label className="tp-label">
                    Do you have other secondary sources of income?
                  </label>
                  <div className="tp-toggle-group">
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${hasOtherIncome === true ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setHasOtherIncome(true);
                        updateField('hasOtherIncome', true);
                      }}
                    >
                      Yes
                    </button>
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${hasOtherIncome === false ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setHasOtherIncome(false);
                        updateField('hasOtherIncome', false);
                      }}
                    >
                      No
                    </button>
                  </div>
                </div>

                {/* Conditional Secondary Income Details */}
                {hasOtherIncome === true && (
                  <div
                    className="tp-other-income-card"
                    style={{
                      gridColumn: '1 / -1',
                      background: '#f8fafc',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '12px',
                      padding: '16px 18px',
                      marginTop: '4px',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.04)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '14px' }}>
                      <div style={{
                        width: 28,
                        height: 28,
                        borderRadius: 8,
                        background: '#111827',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0
                      }}>
                        <BriefcaseSVG />
                      </div>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                          Secondary Business & Additional Income Streams
                        </h4>
                        <p style={{ margin: 0, fontSize: '11px', color: '#64748b' }}>
                          Select all sources that apply to calibrate reliefs and avoid tax overpayment.
                        </p>
                      </div>
                    </div>

                    {/* Category chips */}
                    <div style={{ marginBottom: '14px' }}>
                      <label className="tp-label" style={{ marginBottom: '6px' }}>
                        Additional sources / side businesses
                      </label>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                        {OTHER_INCOME_CATEGORY_OPTIONS.map((cat) => {
                          const isSelected = otherIncomeCategories.includes(cat);
                          return (
                            <button
                              key={cat}
                              type="button"
                              onClick={() => {
                                const next = isSelected
                                  ? otherIncomeCategories.filter((c) => c !== cat)
                                  : [...otherIncomeCategories, cat];
                                setOtherIncomeCategories(next);
                                updateField('otherIncomeCategories', next);
                              }}
                              style={{
                                padding: '6px 11px',
                                borderRadius: '16px',
                                fontSize: '11.5px',
                                fontWeight: 500,
                                cursor: 'pointer',
                                border: isSelected ? '1.5px solid #0f172a' : '1px solid #cbd5e1',
                                background: isSelected ? '#0f172a' : '#ffffff',
                                color: isSelected ? '#ffffff' : '#334155',
                                transition: 'all 140ms ease',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '5px',
                              }}
                            >
                              {isSelected && <span style={{ fontSize: '10px' }}>✓</span>}
                              <span>{cat}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px' }}>
                      <div className="tp-field">
                        <label className="tp-label" htmlFor="tp-other-desc">Activity / side-hustle description</label>
                        <div className="tp-input-wrap">
                          <span className="tp-input-icon"><DocumentSVG /></span>
                          <input
                            id="tp-other-desc"
                            type="text"
                            className="tp-input"
                            placeholder="e.g. Design consulting, E-commerce, Uber driving"
                            value={otherIncomeDescription}
                            onChange={(e) => {
                              setOtherIncomeDescription(e.target.value);
                              updateField('otherIncomeDescription', e.target.value);
                            }}
                          />
                        </div>
                      </div>
                      <div className="tp-field">
                        <label className="tp-label" htmlFor="tp-other-amount">Est. additional annual revenue (₦)</label>
                        <div className="tp-input-wrap">
                          <span className="tp-input-icon"><CoinsSVG /></span>
                          <select
                            id="tp-other-amount"
                            className="tp-select"
                            value={otherIncomeAmount}
                            onChange={(e) => {
                              setOtherIncomeAmount(e.target.value);
                              updateField('otherIncomeAmount', e.target.value);
                            }}
                          >
                            <option value="" disabled>Select range</option>
                            {OTHER_INCOME_RANGE_OPTIONS.map((rng) => (
                              <option key={rng} value={rng}>{rng}</option>
                            ))}
                          </select>
                          <span className="tp-select-chevron"><ChevronDownSVG /></span>
                        </div>
                      </div>
                      <div className="tp-field" style={{ gridColumn: '1 / -1' }}>
                        <label className="tp-label" htmlFor="tp-cac-status">CAC status for side activity</label>
                        <div className="tp-input-wrap">
                          <span className="tp-input-icon"><BuildingOffice2Icon style={{ width: 15, height: 15 }} /></span>
                          <select
                            id="tp-cac-status"
                            className="tp-select"
                            value={otherIncomeRegistered}
                            onChange={(e) => {
                              setOtherIncomeRegistered(e.target.value);
                              updateField('otherIncomeRegistered', e.target.value);
                            }}
                          >
                            <option value="" disabled>Select CAC status</option>
                            {CAC_STATUS_OPTIONS.map((status) => (
                              <option key={status} value={status}>{status}</option>
                            ))}
                          </select>
                          <span className="tp-select-chevron"><ChevronDownSVG /></span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TYPE B: MY OWN BUSINESS (SOLE TRADER) */}
          {currentBusinessType === 'Sole Trader' && (
            <div className="tp-section">
              <div className="tp-section-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h2 className="tp-section-title">Sole Proprietorship & Enterprise Details</h2>
                  
                </div>
                <p className="tp-section-subtitle">
                  Sole traders are taxed under the Personal Income Tax Act (PITA / NTA 2025) via the State Internal Revenue Service (e.g. LIRS).
                </p>
              </div>

              <div className="tp-grid">
                {/* Business / Trade Name */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-st-tradename">
                    Trading / Business Name <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><BuildingOffice2Icon style={{ width: 15, height: 15 }} /></span>
                    <input
                      id="tp-st-tradename"
                      type="text"
                      className={`tp-input${errors.soleTraderTradeName ? ' tp-input--error' : ''}`}
                      placeholder="e.g. Israel Steven Digital Ventures"
                      value={soleTraderTradeName}
                      onChange={(e) => {
                        setSoleTraderTradeName(e.target.value);
                        updateField('soleTraderTradeName', e.target.value);
                        if (errors.soleTraderTradeName) setErrors(prev => ({ ...prev, soleTraderTradeName: '' }));
                      }}
                    />
                  </div>
                  {errors.soleTraderTradeName && <span className="tp-error-msg">{errors.soleTraderTradeName}</span>}
                </div>

                {/* Industry Sector */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-st-industry">
                    Industry / Business Sector <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><BriefcaseSVG /></span>
                    <select
                      id="tp-st-industry"
                      className={`tp-select${errors.soleTraderIndustry ? ' tp-select--error' : ''}`}
                      value={soleTraderIndustry}
                      onChange={(e) => {
                        setSoleTraderIndustry(e.target.value);
                        updateField('soleTraderIndustry', e.target.value);
                        if (errors.soleTraderIndustry) setErrors(prev => ({ ...prev, soleTraderIndustry: '' }));
                      }}
                    >
                      <option value="" disabled>Select industry sector</option>
                      {SOLE_TRADER_INDUSTRIES.map((ind) => (
                        <option key={ind} value={ind}>{ind}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                  {errors.soleTraderIndustry && <span className="tp-error-msg">{errors.soleTraderIndustry}</span>}
                </div>

                {/* CAC BN Status */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-st-cacstatus">
                    CAC Registration Status <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><DocumentSVG /></span>
                    <select
                      id="tp-st-cacstatus"
                      className={`tp-select${errors.soleTraderCacStatus ? ' tp-select--error' : ''}`}
                      value={soleTraderCacStatus}
                      onChange={(e) => {
                        setSoleTraderCacStatus(e.target.value);
                        updateField('soleTraderCacStatus', e.target.value);
                        if (errors.soleTraderCacStatus) setErrors(prev => ({ ...prev, soleTraderCacStatus: '' }));
                      }}
                    >
                      {CAC_STATUS_OPTIONS.map((status) => (
                        <option key={status} value={status}>{status}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                  {errors.soleTraderCacStatus && <span className="tp-error-msg">{errors.soleTraderCacStatus}</span>}
                </div>

                {/* CAC BN Number */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-st-cacbn">
                    CAC Business Name Number {soleTraderCacStatus?.toLowerCase().includes('registered') ? <span style={{ color: '#ef4444' }}>*</span> : <span className="tp-optional">Optional</span>}
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><DocumentSVG /></span>
                    <input
                      id="tp-st-cacbn"
                      type="text"
                      className={`tp-input${errors.soleTraderCacBn ? ' tp-input--error' : ''}`}
                      placeholder="e.g. BN 3948201"
                      value={soleTraderCacBn}
                      onChange={(e) => {
                        setSoleTraderCacBn(e.target.value);
                        updateField('soleTraderCacBn', e.target.value);
                        if (errors.soleTraderCacBn) setErrors(prev => ({ ...prev, soleTraderCacBn: '' }));
                      }}
                    />
                  </div>
                  {errors.soleTraderCacBn && <span className="tp-error-msg">{errors.soleTraderCacBn}</span>}
                </div>

                {/* Annual Gross Turnover */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-st-turnover">
                    Annual Gross Revenue / Turnover (₦) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><ChartBarSVG /></span>
                    <select
                      id="tp-st-turnover"
                      className={`tp-select${errors.soleTraderTurnover ? ' tp-select--error' : ''}`}
                      value={soleTraderTurnover}
                      onChange={(e) => {
                        setSoleTraderTurnover(e.target.value);
                        updateField('soleTraderTurnover', e.target.value);
                        if (errors.soleTraderTurnover) setErrors(prev => ({ ...prev, soleTraderTurnover: '' }));
                      }}
                    >
                      <option value="" disabled>Select turnover bracket</option>
                      {SOLE_TRADER_TURNOVER_OPTIONS.map((rng) => (
                        <option key={rng} value={rng}>{rng}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                  {errors.soleTraderTurnover && <span className="tp-error-msg">{errors.soleTraderTurnover}</span>}
                </div>

                {/* Operating Expenses */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-st-expenses">
                    Est. Annual Allowable Operating Expenses (₦) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-prefix tp-input-prefix--naira">₦</span>
                    <input
                      id="tp-st-expenses"
                      type="number"
                      className={`tp-input tp-input--has-naira${errors.soleTraderExpenses ? ' tp-input--error' : ''}`}
                      placeholder="e.g. 2,500,000 (rent, power, inventory, transport)"
                      value={soleTraderExpenses}
                      onChange={(e) => {
                        setSoleTraderExpenses(e.target.value);
                        updateField('soleTraderExpenses', e.target.value);
                        if (errors.soleTraderExpenses) setErrors(prev => ({ ...prev, soleTraderExpenses: '' }));
                      }}
                    />
                  </div>
                  {errors.soleTraderExpenses && <span className="tp-error-msg">{errors.soleTraderExpenses}</span>}
                </div>

                {/* Has Employees / Payroll */}
                <div className="tp-field tp-field--full">
                  <label className="tp-label">
                    Do you have staff/employees on salary? (Requires PAYE tax deduction remittance) <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <div className="tp-toggle-group">
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${soleTraderHasPayroll === true ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setSoleTraderHasPayroll(true);
                        updateField('soleTraderHasPayroll', true);
                        if (errors.soleTraderHasPayroll) setErrors(prev => ({ ...prev, soleTraderHasPayroll: '' }));
                      }}
                    >
                      Yes (We pay salaries)
                    </button>
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${soleTraderHasPayroll === false ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setSoleTraderHasPayroll(false);
                        updateField('soleTraderHasPayroll', false);
                        if (errors.soleTraderHasPayroll) setErrors(prev => ({ ...prev, soleTraderHasPayroll: '' }));
                      }}
                    >
                      No (Sole operator)
                    </button>
                  </div>
                  {errors.soleTraderHasPayroll && <span className="tp-error-msg">{errors.soleTraderHasPayroll}</span>}
                </div>
              </div>
            </div>
          )}

          {/* TYPE C: REGISTERED COMPANY (LTD) */}
          {currentBusinessType === 'Limited Company' && (
            <div className="tp-section">
              <div className="tp-section-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h2 className="tp-section-title">Corporate Registration & CIT Tiers</h2>
                  <span style={{ fontSize: '11px', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                    FIRS Companies Income Tax (CIT)
                  </span>
                </div>
                <p className="tp-section-subtitle">
                  Under <strong>NTA 2025</strong>, Nigerian small companies with turnover ≤₦50M and fixed assets ≤₦250M enjoy <strong>0% CIT Exemption</strong> and VAT exemption.
                </p>
              </div>

              <div className="tp-grid">
                {/* Registered Corporate Name */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-ltd-name">
                    Registered Company Legal Name
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><BuildingOffice2Icon style={{ width: 15, height: 15 }} /></span>
                    <input
                      id="tp-ltd-name"
                      type="text"
                      className="tp-input"
                      placeholder="e.g. Apex Tech Solutions Limited"
                      value={ltdCompanyName}
                      onChange={(e) => {
                        setLtdCompanyName(e.target.value);
                        updateField('ltdCompanyName', e.target.value);
                      }}
                    />
                  </div>
                </div>

                {/* CAC RC Number */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-ltd-rc">
                    CAC RC / Incorporation Number
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><DocumentSVG /></span>
                    <input
                      id="tp-ltd-rc"
                      type="text"
                      className="tp-input"
                      placeholder="e.g. RC 1948201"
                      value={ltdCacRc}
                      onChange={(e) => {
                        setLtdCacRc(e.target.value);
                        updateField('ltdCacRc', e.target.value);
                      }}
                    />
                  </div>
                </div>

                {/* Annual Turnover Tier */}
                <div className="tp-field tp-field--full">
                  <label className="tp-label" htmlFor="tp-ltd-turnover">
                    Annual Turnover Tier <span style={{ fontSize: '11px', color: '#059669', fontWeight: 700 }}>[NTA 2025 CIT Scale]</span>
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><ChartBarSVG /></span>
                    <select
                      id="tp-ltd-turnover"
                      className="tp-select"
                      value={ltdTurnoverTier}
                      onChange={(e) => {
                        setLtdTurnoverTier(e.target.value);
                        updateField('ltdTurnoverTier', e.target.value);
                      }}
                    >
                      {LTD_TURNOVER_TIERS.map((tier) => (
                        <option key={tier} value={tier}>{tier}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Fixed Assets Tier */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-ltd-assets">
                    Fixed Assets Valuation (excl. land)
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><CoinsSVG /></span>
                    <select
                      id="tp-ltd-assets"
                      className="tp-select"
                      value={ltdAssetTier}
                      onChange={(e) => {
                        setLtdAssetTier(e.target.value);
                        updateField('ltdAssetTier', e.target.value);
                      }}
                    >
                      {LTD_ASSET_TIERS.map((ast) => (
                        <option key={ast} value={ast}>{ast}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Number of Directors */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-ltd-directors">
                    Number of Active Directors
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><UserIcon /></span>
                    <select
                      id="tp-ltd-directors"
                      className="tp-select"
                      value={ltdDirectorsCount}
                      onChange={(e) => {
                        setLtdDirectorsCount(e.target.value);
                        updateField('ltdDirectorsCount', e.target.value);
                      }}
                    >
                      <option value="1">1 Director (Sole Director Ltd)</option>
                      <option value="2">2 Directors</option>
                      <option value="3">3 Directors</option>
                      <option value="4">4 Directors</option>
                      <option value="5+">5+ Directors</option>
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Professional Services Flag */}
                <div className="tp-field tp-field--full">
                  <label className="tp-label">
                    Is this a professional service company? (e.g. Legal, Accounting, Engineering, Medical)
                  </label>
                  <div className="tp-toggle-group">
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${ltdIsProfessionalServices === true ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setLtdIsProfessionalServices(true);
                        updateField('ltdIsProfessionalServices', true);
                      }}
                    >
                      Yes (Professional Practice)
                    </button>
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${ltdIsProfessionalServices === false ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setLtdIsProfessionalServices(false);
                        updateField('ltdIsProfessionalServices', false);
                      }}
                    >
                      No (General Commerce / Tech / Trade)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TYPE D: BUSINESS WITH PARTNERS (PARTNERSHIP) */}
          {currentBusinessType === 'Partnership' && (
            <div className="tp-section">
              <div className="tp-section-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <h2 className="tp-section-title">Partnership Structure & Profit Share</h2>
                  <span style={{ fontSize: '11px', background: '#ffedd5', color: '#9a3412', padding: '2px 8px', borderRadius: '12px', fontWeight: 600 }}>
                    Partnership Pass-Through Tax
                  </span>
                </div>
                <p className="tp-section-subtitle">
                  Partnership profits flow through to each partner's personal tax return according to agreed profit-sharing ratios.
                </p>
              </div>

              <div className="tp-grid">
                {/* Firm Name */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-part-name">
                    Partnership Firm Name
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><BuildingOffice2Icon style={{ width: 15, height: 15 }} /></span>
                    <input
                      id="tp-part-name"
                      type="text"
                      className="tp-input"
                      placeholder="e.g. Steven & Balogun Partners"
                      value={partnershipFirmName}
                      onChange={(e) => {
                        setPartnershipFirmName(e.target.value);
                        updateField('partnershipFirmName', e.target.value);
                      }}
                    />
                  </div>
                </div>

                {/* Legal / Deed Status */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-part-status">
                    Partnership Agreement Status
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><DocumentSVG /></span>
                    <select
                      id="tp-part-status"
                      className="tp-select"
                      value={partnershipStatus}
                      onChange={(e) => {
                        setPartnershipStatus(e.target.value);
                        updateField('partnershipStatus', e.target.value);
                      }}
                    >
                      {PARTNERSHIP_STATUS_OPTIONS.map((st) => (
                        <option key={st} value={st}>{st}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Number of Partners */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-part-count">
                    Number of Active Partners
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><UserIcon /></span>
                    <select
                      id="tp-part-count"
                      className="tp-select"
                      value={partnershipPartnerCount}
                      onChange={(e) => {
                        setPartnershipPartnerCount(e.target.value);
                        updateField('partnershipPartnerCount', e.target.value);
                      }}
                    >
                      <option value="2">2 Partners</option>
                      <option value="3">3 Partners</option>
                      <option value="4">4 Partners</option>
                      <option value="5+">5+ Partners</option>
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Agreed Profit Share */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-part-share">
                    Your Agreed Profit Share (%)
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><CoinsSVG /></span>
                    <select
                      id="tp-part-share"
                      className="tp-select"
                      value={partnershipProfitShare}
                      onChange={(e) => {
                        setPartnershipProfitShare(e.target.value);
                        updateField('partnershipProfitShare', e.target.value);
                      }}
                    >
                      {PARTNERSHIP_SHARE_OPTIONS.map((sh) => (
                        <option key={sh} value={sh}>{sh}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Firm Gross Turnover */}
                <div className="tp-field">
                  <label className="tp-label" htmlFor="tp-part-turnover">
                    Firm Annual Gross Turnover (₦)
                  </label>
                  <div className="tp-input-wrap">
                    <span className="tp-input-icon"><ChartBarSVG /></span>
                    <select
                      id="tp-part-turnover"
                      className="tp-select"
                      value={partnershipGrossTurnover}
                      onChange={(e) => {
                        setPartnershipGrossTurnover(e.target.value);
                        updateField('partnershipGrossTurnover', e.target.value);
                      }}
                    >
                      <option value="" disabled>Select turnover bracket</option>
                      {INCOME_RANGE_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                    <span className="tp-select-chevron"><ChevronDownSVG /></span>
                  </div>
                </div>

                {/* Partner Drawings */}
                <div className="tp-field">
                  <label className="tp-label">
                    Do partners receive monthly drawings / salary?
                  </label>
                  <div className="tp-toggle-group">
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${partnershipHasDrawings === true ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setPartnershipHasDrawings(true);
                        updateField('partnershipHasDrawings', true);
                      }}
                    >
                      Yes (Monthly drawings)
                    </button>
                    <button
                      type="button"
                      className={`skeuo-toggle-btn${partnershipHasDrawings === false ? ' skeuo-toggle-btn--active' : ''}`}
                      onClick={() => {
                        setPartnershipHasDrawings(false);
                        updateField('partnershipHasDrawings', false);
                      }}
                    >
                      No (Annual profit split)
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Form error warning alert */}
          {Object.keys(errors).length > 0 && (
            <div style={{
              background: '#fef2f2',
              border: '1.5px solid #fecaca',
              borderRadius: '12px',
              padding: '12px 16px',
              marginTop: '16px',
              marginBottom: '10px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              color: '#b91c1c',
              fontSize: '12.5px',
              fontWeight: 600
            }}>
              <span style={{ fontSize: '16px' }}>⚠️</span>
              <span>Please fill in all required fields marked with * before proceeding.</span>
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            className="auth-btn-primary tp-submit-btn"
            disabled={loading}
          >
            {loading ? (
              <span className="auth-spinner" />
            ) : (
              <>
                <span>Continue</span>
                <span className="auth-btn-arrow">→</span>
              </>
            )}
          </button>
        </form>
      </main>
    </div>
  );
};


const ImportTaxInfoView: React.FC<{
  email: string;
  name: string;
  businessType: string;
  initialData?: any;
  onChangeData?: (patch: any) => void;
  onBack: () => void;
  onClose: () => void;
  onNavigateStep: (step: 'terms' | 'tax_profile' | 'import_tax_info' | 'review_confirm' | 'all_set') => void;
  onNext: (data?: any) => void;
}> = ({
  email: _email,
  name: _name,
  businessType: _businessType,
  initialData,
  onChangeData,
  onBack,
  onClose,
  onNavigateStep,
  onNext,
}) => {
  const [bankConnected, setBankConnected] = useState<boolean>(initialData?.bankConnected || false);
  const [connectedBankName, setConnectedBankName] = useState<string>(initialData?.connectedBankName || '');
  const [files, setFiles] = useState<UploadedFileItem[]>(initialData?.uploadedDocs || []);
  const [dragging, setDragging] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [connectedClouds, setConnectedClouds] = useState<string[]>(initialData?.connectedClouds || []);
  const [cloudToast, setCloudToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [showBankModal, setShowBankModal] = useState(false);
  const [connectingBank, setConnectingBank] = useState<string | null>(null);

  const openMonoConnect = () => {
    tryLaunchMonoWidget();
  };

  const handleSelectBank = async (bankName: string) => {
    setConnectingBank(null);
    setCloudToast(`Select ${bankName} inside Mono Connect to authorise the account. Choosing a bank here alone cannot retrieve transactions.`);
    setTimeout(() => setCloudToast(null), 5000);
  };

  const tryLaunchMonoWidget = () => {
    try {
      const monoInstance = new Connect({
        key: import.meta.env.VITE_MONO_PUBLIC_KEY || 'test_pk_kdmswxznpmyht19zomtn',
        onSuccess: async ({ code }: { code: string }) => {
          try {
            setCloudToast('Connecting to Mono and streaming transactions...');
            const res = await syncMonoWithCode(code);
            setBankConnected(true);
            const bName = `${res.bankName || 'Guaranty Trust Bank'} (Mono Connected)`;
            setConnectedBankName(bName);
            try { localStorage.setItem('ntax_connected_bank', bName); } catch (_) {}
            onChangeData?.({ bankConnected: true, connectedBankName: bName, importedTransactions: res.transactions });
            setCloudToast(`Connected ${res.bankName}! Synced ${res.count} transactions.`);
            setTimeout(() => setCloudToast(null), 4500);
          } catch (err) {
            console.warn('Mono sync error:', err);
            setBankConnected(false);
            setCloudToast(err instanceof Error ? err.message : 'Mono could not sync this account. Please try again.');
            setTimeout(() => setCloudToast(null), 4500);
          }
          setShowBankModal(false);
        },
        onClose: () => {
          console.log('Mono widget closed');
        },
      });
      monoInstance.setup();
      monoInstance.open();
    } catch (err) {
      console.warn('Mono Connect widget error:', err);
      setCloudToast('Mono CDN unreachable. Please select your bank directly from the list.');
    }
  };

  const handleFilesSelected = (incomingFiles: FileList | File[]) => {
    const fileArray = Array.from(incomingFiles);
    if (!fileArray.length) return;

    const newItems: UploadedFileItem[] = fileArray.map((file, idx) => {
      const isImg = file.type.startsWith('image/');
      return {
        id: `${Date.now()}-${idx}-${file.name}`,
        name: file.name,
        size: file.size,
        type: file.type,
        previewUrl: isImg ? URL.createObjectURL(file) : undefined,
        progress: 0,
        completed: false,
      };
    });

    setFiles(prev => {
      const updated = [...prev, ...newItems];
      onChangeData?.({ uploadedDocs: updated });
      return updated;
    });

    // Animate upload progress smoothly and run real statement parser
    newItems.forEach(item => {
      let prog = 0;
      const interval = setInterval(() => {
        prog += 25;
        setFiles(current => {
          const updated = current.map(f => {
            if (f.id === item.id) {
              const nextProg = Math.min(prog, 100);
              return { ...f, progress: nextProg, completed: nextProg >= 100 };
            }
            return f;
          });
          onChangeData?.({ uploadedDocs: updated });
          return updated;
        });
        if (prog >= 100) clearInterval(interval);
      }, 100);
    });

    // Execute real dynamic statement parsing on the raw file buffer
    fileArray.forEach(async (file) => {
      try {
        const lower = file.name.toLowerCase();
        const isExcel = lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv');
        const isPdf = lower.endsWith('.pdf');
        let parseRes = null;

        if (isExcel) {
          parseRes = await parseSpreadsheetStatement(file);
        } else if (isPdf) {
          parseRes = await parsePdfStatement(file);
          if (parseRes && parseRes.needsPassword) {
            const entered = window.prompt(`"${file.name}" is password-protected by your bank. Please enter your statement password to unlock it:`);
            if (entered) {
              setCloudToast(`Unlocking ${file.name}...`);
              parseRes = await parsePdfStatement(file, entered);
            }
          }
        }

        if (parseRes && parseRes.count > 0) {
          persistParsedTransactionsToDB(parseRes.transactions);
          setFiles(current => {
            const updated = current.map(f => {
              if (f.name === file.name) {
                return {
                  ...f,
                  completed: true,
                  progress: 100,
                  parsedSummary: {
                    count: parseRes.count,
                    totalCredit: parseRes.totalCredit,
                    totalDebit: parseRes.totalDebit,
                  }
                };
              }
              return f;
            });
            onChangeData?.({ uploadedDocs: updated });
            return updated;
          });
          setCloudToast(`Successfully parsed ${parseRes.count} transactions from ${file.name}!`);
          setTimeout(() => setCloudToast(null), 4000);
        } else if (parseRes) {
          setCloudToast(parseRes.warnings?.[0] || `No transactions could be extracted from ${file.name}.`);
          setTimeout(() => setCloudToast(null), 5000);
        }

        // Save file entry to ntax_files so it appears in file-manager.html
        try {
          const now = new Date();
          const dateStr = now.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
          const timeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
          const sizeStr = file.size > 1024 * 1024 ? (file.size / (1024 * 1024)).toFixed(1) + ' MB' : Math.round(file.size / 1024) + ' KB';
          const ext = file.name.split('.').pop()?.toLowerCase() || 'pdf';

          const docItem = {
            id: 'doc-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
            name: file.name,
            subtitle: file.name.replace(/\.[^/.]+$/, ''),
            format: isPdf ? 'pdf' : (isExcel ? 'xlsx' : ext),
            type: (isExcel || isPdf) ? 'Bank statement' : 'Invoice',
            category: (isExcel || isPdf) ? 'statements' : 'invoices',
            period: 'FY ' + now.getFullYear(),
            uploadedTime: 'Just now',
            uploadedDate: dateStr,
            status: 'Reviewed',
            size: sizeStr,
            source: 'Uploaded statement',
            uploadedFull: dateStr + ' at ' + timeStr,
            extractedTransactions: parseRes ? parseRes.count : 0,
            linkedAccount: 'Verified Account'
          };

          const currentFiles = JSON.parse(localStorage.getItem('ntax_files') || '[]');
          if (!currentFiles.some((f: any) => f.name === file.name)) {
            currentFiles.unshift(docItem);
            localStorage.setItem('ntax_files', JSON.stringify(currentFiles));
          }
        } catch (_) {}
      } catch (err) {
        console.warn('Error during statement parsing:', err);
      }
    });
  };

  const handleRemoveFile = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFiles(prev => {
      const updated = prev.filter(f => f.id !== id);
      onChangeData?.({ uploadedDocs: updated });
      return updated;
    });
  };

  const handleConnectCloud = (provider: string) => {
    if (connectedClouds.includes(provider)) {
      setConnectedClouds(prev => {
        const next = prev.filter(p => p !== provider);
        onChangeData?.({ connectedClouds: next });
        return next;
      });
      setCloudToast(`Disconnected ${provider}`);
    } else {
      setConnectedClouds(prev => {
        const next = [...prev, provider];
        onChangeData?.({ connectedClouds: next });
        return next;
      });
      setCloudToast(`Connected ${provider} successfully!`);
    }
    setTimeout(() => setCloudToast(null), 2400);
  };

  const handleContinue = () => {
    setLoading(true);
    onChangeData?.({
      bankConnected,
      connectedBankName: connectedBankName || (bankConnected ? 'Bank account (Mono Linked)' : ''),
      uploadedDocs: files,
      connectedClouds,
    });
    setTimeout(() => {
      setLoading(false);
      onNext({
        bankConnected,
        connectedBankName: connectedBankName || (bankConnected ? 'Bank account (Mono Linked)' : ''),
        uploadedDocs: files,
        connectedClouds,
      });
    }, 250);
  };

  return (
    <div className="tp-container">
      {/* Left Sidebar with interactive stepper */}
      <div>
        <button
          type="button"
          className="auth-back-btn"
          onClick={onBack}
          style={{ marginBottom: 26 }}
        >
          <span className="auth-back-arrow">←</span>
          Back
        </button>

        <SidebarStepper
          currentStep={3}
          onNavigateStep={onNavigateStep}
          whyTitle="Why we need this"
          whyDesc="Importing your information helps us give you accurate tax insights, reminders, and personalized guidance — so you spend less time on paperwork and more time on what matters."
        />
      </div>

      {/* Right Main Content Area */}
      <main className="tp-main">
        <div className="tp-topbar">
          <span className="tp-step-badge">STEP 3 OF 4</span>
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="tp-header" style={{ marginBottom: 12 }}>
          <h1 className="tp-title" style={{ fontFamily: 'var(--auth-font)', fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em', margin: '0 0 3px' }}>
            Import your tax information
          </h1>
          <p className="tp-subtitle" style={{ fontSize: 11.5, color: '#64748b', margin: 0 }}>
            Connect accounts or upload documents to auto-populate your records.
          </p>
        </div>

        {/* Section 1: Quick connect */}
        <div style={{ marginBottom: 6 }}>
          <h2 className="tp-section-title" style={{ fontSize: 11, fontWeight: 700, margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b' }}>Quick connect</h2>
        </div>

        {/* 2 Quick connect cards side-by-side */}
        <div className="import-quick-grid">
          {/* Card 1: Bank accounts */}
          <button
            type="button"
            className={`import-bank-card${bankConnected ? ' import-bank-card--connected' : ''}`}
            onClick={openMonoConnect}
            aria-label="Connect Bank Accounts via Mono"
          >
            <div className="import-card-left">
              <div className="import-logo-box" style={{ background: '#0f172a' }}>
                <BankBuildingSVG />
              </div>
              <div className="import-card-info">
                <h4 className="import-card-title">Bank accounts</h4>
                <p className="import-card-desc">
                  {bankConnected
                    ? connectedBankName || 'Connected'
                    : 'Moniepoint, OPay & more'}
                </p>
              </div>
            </div>
            {bankConnected ? (
              <span className="rc-badge-status" style={{ padding: '2px 6px', fontSize: 10 }}>
                <CheckSVG />
              </span>
            ) : (
              <span className="import-card-chevron">›</span>
            )}
          </button>

          {/* Card 2: QuickBooks */}
          <button
            type="button"
            className={`import-bank-card${connectedClouds.includes('QuickBooks') ? ' import-bank-card--connected' : ''}`}
            onClick={() => handleConnectCloud('QuickBooks')}
            aria-label="Connect QuickBooks"
          >
            <div className="import-card-left">
              <div className="import-logo-box" style={{ background: '#ffffff', border: '1px solid #e2e8f0', padding: 2 }}>
                <img src="/quickbooks.png" alt="QuickBooks" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              </div>
              <div className="import-card-info">
                <h4 className="import-card-title">QuickBooks</h4>
                <p className="import-card-desc">
                  {connectedClouds.includes('QuickBooks') ? 'Connected' : 'Invoices & sync'}
                </p>
              </div>
            </div>
            {connectedClouds.includes('QuickBooks') ? (
              <span className="rc-badge-status" style={{ padding: '2px 6px', fontSize: 10 }}>
                <CheckSVG />
              </span>
            ) : (
              <span className="import-card-chevron">›</span>
            )}
          </button>
        </div>

        {/* Section 2: BEUI-style Document Upload */}
        <div style={{ marginBottom: 6 }}>
          <h2 className="tp-section-title" style={{ fontSize: 11, fontWeight: 700, margin: 0, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#64748b' }}>Upload files</h2>
        </div>

        <div className="beui-upload-container">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.png,.jpg,.jpeg,.csv,.xlsx,.xls"
            tabIndex={-1}
            style={{ display: 'none' }}
            onChange={(e) => {
              if (e.target.files) handleFilesSelected(e.target.files);
              e.target.value = '';
            }}
          />

          <div
            className="beui-dropzone"
            data-dragging={dragging}
            onClick={() => fileInputRef.current?.click()}
            onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setDragging(true); }}
            onDragLeave={(e) => { e.preventDefault(); setDragging(false); }}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              if (e.dataTransfer.files) handleFilesSelected(e.dataTransfer.files);
            }}
            role="button"
            tabIndex={0}
            aria-label="Upload attachments dropzone"
          >
            <div className="beui-dropzone-icon">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
              <span className="beui-dropzone-title">Drop documents or browse files</span>
              <span className="beui-dropzone-desc">PDF, Excel (.xlsx, .xls), CSV, or Images (max 50MB)</span>
            </div>
          </div>

          {/* Uploaded files list */}
          {files.length > 0 && (
            <ul className="beui-file-list">
              <AnimatePresence>
                {files.map((file) => (
                  <motion.li
                    key={file.id}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    transition={{ duration: 0.2 }}
                    className="beui-file-row"
                  >
                    {/* Animated upload progress backdrop */}
                    {!file.completed && (
                      <motion.div
                        className="beui-file-progress"
                        initial={{ width: 0 }}
                        animate={{ width: `${file.progress}%` }}
                        transition={{ ease: 'easeOut', duration: 0.2 }}
                      />
                    )}

                    <div className="beui-file-left">
                      <div className="beui-file-icon">
                        {file.previewUrl ? (
                          <img
                            src={file.previewUrl}
                            alt=""
                            style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 4, cursor: 'pointer' }}
                            onClick={(e) => { e.stopPropagation(); setPreviewImage(file.previewUrl || null); }}
                          />
                        ) : (
                          <DocumentSVG />
                        )}
                      </div>
                      <div className="beui-file-info">
                        <p className="beui-file-name">{file.name}</p>
                        <p className="beui-file-size">{formatBytes(file.size)}</p>
                        {file.parsedSummary && (
                          <p style={{ margin: '2px 0 0', fontSize: '10.5px', color: '#059669', fontWeight: 600 }}>
                            ✓ Parsed {file.parsedSummary.count} transactions (₦{Math.round(file.parsedSummary.totalCredit).toLocaleString()} credits, ₦{Math.round(file.parsedSummary.totalDebit).toLocaleString()} debits)
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="beui-file-actions">
                      {file.completed ? (
                        <span className="beui-status-badge">
                          <CheckSVG />
                          Ready
                        </span>
                      ) : (
                        <span style={{ fontSize: 10, color: '#059669', fontWeight: 600 }}>
                          {file.progress}%
                        </span>
                      )}

                      <button
                        type="button"
                        className="beui-remove-btn"
                        onClick={(e) => handleRemoveFile(file.id, e)}
                        aria-label={`Remove ${file.name}`}
                        title="Remove file"
                      >
                        ×
                      </button>
                    </div>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </div>

        {/* Subtle Divider: or import from */}
        <div className="import-cloud-divider">
          <div className="import-cloud-line" />
          <span className="import-cloud-title">or import from</span>
        </div>

        {/* Cloud Import Pills: Google Drive & Dropbox */}
        <div className="import-cloud-row">
          <button
            type="button"
            className="import-cloud-pill"
            style={connectedClouds.includes('Google Drive') ? { borderColor: '#111111', background: '#f1f5f9' } : {}}
            onClick={() => handleConnectCloud('Google Drive')}
          >
            <GoogleDriveSVG />
            <span>Google Drive</span>
            {connectedClouds.includes('Google Drive') && <CheckSVG />}
          </button>

          <button
            type="button"
            className="import-cloud-pill"
            style={connectedClouds.includes('Dropbox') ? { borderColor: '#111111', background: '#f1f5f9' } : {}}
            onClick={() => handleConnectCloud('Dropbox')}
          >
            <DropboxSVG />
            <span>Dropbox</span>
            {connectedClouds.includes('Dropbox') && <CheckSVG />}
          </button>
        </div>

        <div className="import-security-pill" style={{ margin: '6px auto 12px', justifyContent: 'center', fontSize: 10.5, color: '#64748b' }}>
          <ShieldLockSVG />
          <span>256-bit encryption · Read-only access</span>
        </div>

        {/* Cloud Toast Notification */}
        {cloudToast && (
          <div style={{
            background: '#111111',
            color: '#ffffff',
            fontSize: 11,
            fontWeight: 600,
            padding: '6px 14px',
            borderRadius: 8,
            textAlign: 'center',
            marginBottom: 10,
          }}>
            {cloudToast}
          </div>
        )}

                {/* Image Preview Modal */}
        {previewImage && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 99999,
              background: 'rgba(0,0,0,0.7)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 24,
            }}
            onClick={() => setPreviewImage(null)}
          >
            <div style={{ position: 'relative', maxWidth: '90vw', maxHeight: '90vh' }}>
              <img
                src={previewImage}
                alt="Document Preview"
                style={{ maxWidth: '100%', maxHeight: '85vh', borderRadius: 12, boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}
              />
              <button
                type="button"
                onClick={() => setPreviewImage(null)}
                style={{
                  position: 'absolute',
                  top: -12,
                  right: -12,
                  width: 32,
                  height: 32,
                  borderRadius: '50%',
                  background: '#ffffff',
                  color: '#111111',
                  border: 'none',
                  fontSize: 18,
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
                }}
              >
                ×
              </button>
            </div>
          </div>
        )}

        {/* Actions */}
        <button
          type="button"
          className="auth-btn-primary"
          style={{ height: 44 }}
          onClick={handleContinue}
          disabled={loading}
        >
          {loading ? (
            <span className="auth-spinner" />
          ) : (
            <>
              <span>Continue</span>
              <span className="auth-btn-arrow">→</span>
            </>
          )}
        </button>

        <button
          type="button"
          className="import-skip-btn"
          onClick={handleContinue}
        >
          Skip for now
        </button>
      </main>
    </div>
  );
};

const formatDobDisplay = (rawDob: string) => {
  if (!rawDob || !rawDob.trim()) return 'Not provided';
  if (rawDob.includes('-')) {
    const parts = rawDob.split('-');
    if (parts.length === 3) {
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
      }
    }
  }
  return rawDob;
};

const ReviewConfirmView: React.FC<{
  email: string;
  name: string;
  businessType: string;
  taxData: any;
  onBack: () => void;
  onClose: () => void;
  onNavigateStep: (step: 'terms' | 'tax_profile' | 'import_tax_info' | 'review_confirm' | 'all_set') => void;
  onEditProfile: () => void;
  onEditImport: () => void;
  onNext: () => void;
}> = ({
  email: _email,
  name,
  businessType: _businessType,
  taxData,
  onBack,
  onClose,
  onNavigateStep,
  onEditProfile,
  onEditImport,
  onNext,
}) => {
  const [loading, setLoading] = useState(false);

  const effectiveBizType = taxData?.businessType || _businessType || 'Individual';
  const fullName = taxData?.legalName || name || '';
  const dob = formatDobDisplay(taxData?.dob);
  const phone = taxData?.phone ? (taxData.phone.startsWith('+234') ? taxData.phone : `+234 ${taxData.phone}`) : 'Not provided';
  const address = taxData?.address || 'Not provided';
  const state = taxData?.stateOfResidence || 'Not selected';
  const tin = taxData?.tin || 'Auto-generated on completion';

  const handleCompleteSetup = () => {
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      onNext();
    }, 300);
  };

  return (
    <div className="rc-container">
      {/* Left Sidebar with interactive stepper */}
      <div>
        <button
          type="button"
          className="auth-back-btn"
          onClick={onBack}
          style={{ marginBottom: 26 }}
        >
          <span className="auth-back-arrow">←</span>
          Back
        </button>

        <SidebarStepper
          currentStep={4}
          onNavigateStep={onNavigateStep}
          whyTitle="Almost there!"
          whyDesc="Review your details to make sure everything is calibrated accurately under NTA 2025 before completing your tax profile."
        />
      </div>

      {/* Center Main Content Area */}
      <main className="rc-main">
        <div className="tp-topbar" style={{ marginBottom: 4 }}>
          <span className="tp-step-badge">STEP 4 OF 4</span>
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="tp-header" style={{ marginBottom: 12 }}>
          <h1 className="tp-title" style={{ fontFamily: 'var(--auth-display-font)', fontSize: 26, letterSpacing: '-0.01em', margin: '0 0 4px' }}>
            Review and confirm
          </h1>
          <p className="tp-subtitle">
            Take a moment to review your configuration. You can edit any section before finalizing your profile.
          </p>
        </div>

        {/* Card 1: Personal & Representative Information */}
        <div className="rc-card">
          <div className="rc-card-top">
            <div className="rc-card-title-group">
              <div className="rc-card-icon">
                <UserIcon />
              </div>
              <h3 className="rc-card-title">
                {effectiveBizType === 'Limited Company' ? 'Authorized Representative' : 'Personal Information'}
              </h3>
            </div>
            <button
              type="button"
              className="rc-edit-btn"
              onClick={onEditProfile}
              aria-label="Edit Personal Information"
            >
              <PencilSVG />
              <span>Edit</span>
              <span style={{ fontSize: 13, lineHeight: 1 }}>›</span>
            </button>
          </div>

          <div className="rc-kv-grid">
            <span className="rc-kv-key">Full legal name</span>
            <span className="rc-kv-val">{fullName}</span>

            <span className="rc-kv-key">Date of birth</span>
            <span className="rc-kv-val">{dob}</span>

            <span className="rc-kv-key">Phone number</span>
            <span className="rc-kv-val">{phone}</span>

            <span className="rc-kv-key">Residential / Office address</span>
            <span className="rc-kv-val">{address}</span>

            <span className="rc-kv-key">State of jurisdiction</span>
            <span className="rc-kv-val">{state}</span>

            <span className="rc-kv-key">Tax Identification Number</span>
            <span className="rc-kv-val">{tin}</span>
          </div>
        </div>

        {/* Card 2: TAILORED BUSINESS ENTITY DETAILS ACCORDING TO TYPE */}
        <div className="rc-card">
          <div className="rc-card-top">
            <div className="rc-card-title-group">
              <div className="rc-card-icon">
                <BriefcaseSVG />
              </div>
              <h3 className="rc-card-title">
                {effectiveBizType === 'Individual' && 'Employment, Reliefs & Income'}
                {effectiveBizType === 'Sole Trader' && 'Sole Proprietorship & Enterprise Details'}
                {effectiveBizType === 'Limited Company' && 'Corporate Entity & CIT Profile'}
                {effectiveBizType === 'Partnership' && 'Partnership Structure & Allocation'}
              </h3>
            </div>
            <button
              type="button"
              className="rc-edit-btn"
              onClick={onEditProfile}
              aria-label="Edit Business Profile"
            >
              <PencilSVG />
              <span>Edit</span>
              <span style={{ fontSize: 13, lineHeight: 1 }}>›</span>
            </button>
          </div>

          <div className="rc-kv-grid">
            <span className="rc-kv-key">Entity classification</span>
            <span className="rc-kv-val" style={{ fontWeight: 700, color: '#0f172a' }}>
              {effectiveBizType === 'Individual' && 'Just me (Individual)'}
              {effectiveBizType === 'Sole Trader' && 'My own business (Sole Trader)'}
              {effectiveBizType === 'Limited Company' && 'Registered company (Ltd)'}
              {effectiveBizType === 'Partnership' && 'Business with partners (Partnership)'}
            </span>

            {/* A. Individual fields */}
            {effectiveBizType === 'Individual' && (
              <>
                <span className="rc-kv-key">Employment status</span>
                <span className="rc-kv-val">{taxData?.employmentStatus || 'Not specified'}</span>

                <span className="rc-kv-key">Primary income source</span>
                <span className="rc-kv-val">{taxData?.incomeSource || 'Not specified'}</span>

                <span className="rc-kv-key">Approx. annual income</span>
                <span className="rc-kv-val">{taxData?.annualIncome || 'Not specified'}</span>

                <span className="rc-kv-key">Annual rent paid</span>
                <span className="rc-kv-val">
                  {taxData?.annualRent ? (
                    <>
                      ₦{Number(taxData.annualRent).toLocaleString()}
                      <span style={{ display: 'block', fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                        ✓ 20% Rent Relief: ₦{Math.min(Number(taxData.annualRent) * 0.2, 500000).toLocaleString()} statutory deduction under NTA 2025
                      </span>
                    </>
                  ) : 'None declared'}
                </span>

                <span className="rc-kv-key">RSA Pension contributor</span>
                <span className="rc-kv-val">{taxData?.rsaPension === true ? 'Yes (Tax Deductible)' : taxData?.rsaPension === false ? 'No' : 'Not specified'}</span>

                <span className="rc-kv-key">Other sources of income</span>
                <span className="rc-kv-val">{taxData?.hasOtherIncome === true ? 'Yes' : 'None'}</span>

                {taxData?.hasOtherIncome && taxData?.otherIncomeCategories?.length > 0 && (
                  <>
                    <span className="rc-kv-key">Secondary streams</span>
                    <span className="rc-kv-val">{taxData.otherIncomeCategories.join(', ')}</span>
                  </>
                )}

                {taxData?.hasOtherIncome && taxData?.otherIncomeDescription && (
                  <>
                    <span className="rc-kv-key">Secondary trade description</span>
                    <span className="rc-kv-val">{taxData.otherIncomeDescription}</span>
                  </>
                )}
              </>
            )}

            {/* B. Sole Trader fields */}
            {effectiveBizType === 'Sole Trader' && (
              <>
                <span className="rc-kv-key">Trading / Business Name</span>
                <span className="rc-kv-val">{taxData?.soleTraderTradeName || fullName}</span>

                <span className="rc-kv-key">Industry Sector</span>
                <span className="rc-kv-val">{taxData?.soleTraderIndustry || 'General Trading'}</span>

                <span className="rc-kv-key">CAC Registration</span>
                <span className="rc-kv-val">{taxData?.soleTraderCacStatus || 'Registered'}</span>

                <span className="rc-kv-key">CAC BN Number</span>
                <span className="rc-kv-val">{taxData?.soleTraderCacBn || 'Pending / Optional'}</span>

                <span className="rc-kv-key">Annual Gross Turnover</span>
                <span className="rc-kv-val">{taxData?.soleTraderTurnover || 'Not specified'}</span>

                <span className="rc-kv-key">Est. Operating Expenses</span>
                <span className="rc-kv-val">
                  {taxData?.soleTraderExpenses ? `₦${Number(taxData.soleTraderExpenses).toLocaleString()}` : 'Not specified'}
                </span>

                <span className="rc-kv-key">Staff / PAYE Payroll</span>
                <span className="rc-kv-val">{taxData?.soleTraderHasPayroll === true ? 'Yes (Salaried staff)' : 'No (Solo operator)'}</span>
              </>
            )}

            {/* C. Limited Company fields */}
            {effectiveBizType === 'Limited Company' && (
              <>
                <span className="rc-kv-key">Corporate Legal Name</span>
                <span className="rc-kv-val">{taxData?.ltdCompanyName || fullName}</span>

                <span className="rc-kv-key">CAC RC Number</span>
                <span className="rc-kv-val">{taxData?.ltdCacRc || 'Pending Registration'}</span>

                <span className="rc-kv-key">Turnover Tier</span>
                <span className="rc-kv-val">
                  {taxData?.ltdTurnoverTier || 'Under ₦50,000,000'}
                  {taxData?.ltdTurnoverTier?.includes('50,000,000') && (
                    <span style={{ display: 'block', fontSize: '11px', color: '#059669', fontWeight: 600 }}>
                      ✓ 0% Companies Income Tax (CIT) Exempt under NTA 2025
                    </span>
                  )}
                </span>

                <span className="rc-kv-key">Fixed Assets Tier</span>
                <span className="rc-kv-val">{taxData?.ltdAssetTier || 'Under ₦100,000,000'}</span>

                <span className="rc-kv-key">Active Directors</span>
                <span className="rc-kv-val">{taxData?.ltdDirectorsCount || '2'}</span>

                <span className="rc-kv-key">Professional Services</span>
                <span className="rc-kv-val">{taxData?.ltdIsProfessionalServices === true ? 'Yes' : 'No'}</span>
              </>
            )}

            {/* D. Partnership fields */}
            {effectiveBizType === 'Partnership' && (
              <>
                <span className="rc-kv-key">Partnership Firm Name</span>
                <span className="rc-kv-val">{taxData?.partnershipFirmName || fullName}</span>

                <span className="rc-kv-key">Deed / CAC Status</span>
                <span className="rc-kv-val">{taxData?.partnershipStatus || 'Formal Executed Partnership Deed'}</span>

                <span className="rc-kv-key">Number of Partners</span>
                <span className="rc-kv-val">{taxData?.partnershipPartnerCount || '2'}</span>

                <span className="rc-kv-key">Agreed Profit Share</span>
                <span className="rc-kv-val">{taxData?.partnershipProfitShare || '50% Equal Partner'}</span>

                <span className="rc-kv-key">Firm Annual Gross Turnover</span>
                <span className="rc-kv-val">{taxData?.partnershipGrossTurnover || 'Not specified'}</span>

                <span className="rc-kv-key">Partner Monthly Drawings</span>
                <span className="rc-kv-val">{taxData?.partnershipHasDrawings === true ? 'Yes' : 'No (Annual distribution)'}</span>
              </>
            )}
          </div>
        </div>

        {/* Card 3: Connected accounts */}
        <div className="rc-card">
          <div className="rc-card-top">
            <div className="rc-card-title-group">
              <div className="rc-card-icon">
                <BankBuildingSVG />
              </div>
              <h3 className="rc-card-title">Connected accounts</h3>
            </div>
            <button
              type="button"
              className="rc-edit-btn"
              onClick={onEditImport}
              aria-label="Edit Connected Accounts"
            >
              <PencilSVG />
              <span>Edit</span>
              <span style={{ fontSize: 13, lineHeight: 1 }}>›</span>
            </button>
          </div>

          {taxData?.bankConnected ? (
            <div className="rc-item-row">
              <div className="rc-item-left">
                <div className="rc-item-logo" style={{ background: '#ecfdf5' }}>
                  <BankBuildingSVG />
                </div>
                <div>
                  <p className="rc-item-title">{taxData.connectedBankName || 'Mono Linked Bank'}</p>
                  <p className="rc-item-sub">Direct Open Banking Feed • Automated Inflow Classification</p>
                </div>
              </div>
              <span className="rc-badge-status">
                <CheckSVG />
                Connected
              </span>
            </div>
          ) : (
            <div className="rc-item-row">
              <div className="rc-item-left">
                <div className="rc-item-logo" style={{ background: '#f4f4f6' }}>
                  <BankBuildingSVG />
                </div>
                <div>
                  <p className="rc-item-title">Bank accounts</p>
                  <p className="rc-item-sub">None connected (optional)</p>
                </div>
              </div>
              <span style={{ fontSize: 10, color: '#94a3b8', fontStyle: 'italic' }}>
                Optional
              </span>
            </div>
          )}

          {taxData?.connectedClouds && taxData.connectedClouds.length > 0 && taxData.connectedClouds.map((cloud: string) => (
            <div key={cloud} className="rc-item-row">
              <div className="rc-item-left">
                <div className="rc-item-logo" style={{ background: '#f4f4f6' }}>
                  {cloud === 'Google Drive' ? <GoogleDriveSVG /> : cloud === 'Dropbox' ? <DropboxSVG /> : cloud === 'QuickBooks' ? <QuickBooksMiniSVG /> : <SageMiniSVG />}
                </div>
                <div>
                  <p className="rc-item-title">{cloud}</p>
                  <p className="rc-item-sub">Cloud source linked</p>
                </div>
              </div>
              <span className="rc-badge-status">
                <CheckSVG />
                Connected
              </span>
            </div>
          ))}
        </div>

        {/* Card 4: Uploaded documents */}
        <div className="rc-card">
          <div className="rc-card-top">
            <div className="rc-card-title-group">
              <div className="rc-card-icon">
                <DocumentSVG />
              </div>
              <h3 className="rc-card-title">Uploaded documents</h3>
            </div>
            <button
              type="button"
              className="rc-edit-btn"
              onClick={onEditImport}
              aria-label="Edit Uploaded Documents"
            >
              <PencilSVG />
              <span>Edit</span>
              <span style={{ fontSize: 13, lineHeight: 1 }}>›</span>
            </button>
          </div>

          {(Boolean(taxData?.uploadedDocs?.length || taxData?.uploadedFiles?.length)) ? (
            ((taxData?.uploadedDocs?.length ? taxData.uploadedDocs : taxData?.uploadedFiles) || []).map((doc: any) => {
              const lowerName = (doc.name || '').toLowerCase();
              const isExcel = lowerName.endsWith('.xlsx') || lowerName.endsWith('.xls') || lowerName.endsWith('.csv');
              const isPdf = lowerName.endsWith('.pdf');
              return (
              <div key={doc.id || doc.name} className="rc-item-row">
                <div className="rc-item-left">
                  <div className="rc-item-logo" style={{ background: isExcel ? '#ecfdf5' : isPdf ? '#fef2f2' : '#f4f4f6' }}>
                    {isExcel ? <ExcelFileSVG /> : isPdf ? <PdfFileSVG /> : <DocumentSVG />}
                  </div>
                  <div>
                    <p className="rc-item-title">{doc.name}</p>
                    <p className="rc-item-sub">{formatBytes(doc.size || 1024 * 1024 * 1.5)} • Ready for filing</p>
                  </div>
                </div>
                <span className="rc-badge-status">
                  <CheckSVG />
                  Uploaded
                </span>
              </div>
                );
              })
          ) : (
            <div className="rc-item-row">
              <div className="rc-item-left">
                <div className="rc-item-logo" style={{ background: '#f4f4f6' }}>
                  <DocumentSVG />
                </div>
                <div>
                  <p className="rc-item-title">Tax returns & statements</p>
                  <p className="rc-item-sub">No files attached yet (optional)</p>
                </div>
              </div>
              <span style={{ fontSize: 10, color: '#94a3b8', fontStyle: 'italic' }}>
                Optional
              </span>
            </div>
          )}
        </div>

        {/* Complete Setup */}
        <button
          type="button"
          className="auth-btn-primary rc-submit-btn"
          onClick={handleCompleteSetup}
          disabled={loading}
        >
          {loading ? (
            <span className="auth-spinner" />
          ) : (
            <>
              <span>Complete Setup</span>
              <span className="auth-btn-arrow">✓</span>
            </>
          )}
        </button>
      </main>
    </div>
  );
};


const AllSetView: React.FC<{
  email: string;
  name: string;
  businessType: string;
  taxData: any;
  onBack: () => void;
  onClose: () => void;
  onNavigateStep: (step: 'terms' | 'tax_profile' | 'import_tax_info' | 'review_confirm' | 'all_set') => void;
  onGoToDashboard: () => void;
}> = ({
  email,
  name,
  businessType,
  taxData,
  onBack,
  onClose,
  onNavigateStep,
  onGoToDashboard,
}) => {
  const { updateOnboarding, completeOnboarding } = useAuth();
  const [loading, setLoading] = useState(false);

  const fullName = taxData?.legalName || name || 'User';

  const handleDashboard = () => {
    setLoading(true);
    const numeric = (value: unknown) => {
      const parsed = Number(String(value ?? '').replace(/[^0-9.-]/g, ''));
      return Number.isFinite(parsed) ? parsed : 0;
    };
    const effectiveType = taxData?.businessType || businessType || 'Individual';
    const normalizedTaxProfile = {
      ...(taxData || {}),
      taxpayerType: effectiveType,
      entityType: effectiveType,
      state: taxData?.stateOfResidence || '',
      turnover: numeric(taxData?.annualIncome || taxData?.soleTraderTurnover || taxData?.partnershipGrossTurnover),
      expenses: numeric(taxData?.soleTraderExpenses) || 0,
      annualRent: numeric(taxData?.annualRent),
      pensionContribution: numeric(taxData?.pensionContribution),
    };
    try {
      localStorage.setItem('ntax_user_tax_profile', JSON.stringify(normalizedTaxProfile));
      if (taxData?.bankConnected) {
        localStorage.setItem('ntax_connected_bank', taxData.connectedBankName || 'Mono Linked Bank');
      }
      if (taxData?.uploadedDocs?.length > 0) {
        localStorage.setItem('ntax_uploaded_docs', JSON.stringify(taxData.uploadedDocs));
      }
    } catch (_) {}
    const profileUpdate: Partial<UserProfile> = {
      name: fullName,
      email: email || undefined,
      taxpayerType: effectiveType as UserProfile['taxpayerType'],
      state: taxData?.stateOfResidence || '',
      businessName: taxData?.soleTraderTradeName || taxData?.ltdCompanyName || taxData?.partnershipFirmName || fullName,
      industry: taxData?.soleTraderIndustry || taxData?.industry || undefined,
      cacStatus: taxData?.soleTraderCacStatus?.toLowerCase().includes('registered') ? 'Registered' : 'Unregistered',
      isProfessionalServices: Boolean(taxData?.ltdIsProfessionalServices),
      annualRent: numeric(taxData?.annualRent),
      turnover: numeric(taxData?.annualIncome || taxData?.soleTraderTurnover || taxData?.partnershipGrossTurnover),
      monthlyExpenses: numeric(taxData?.soleTraderExpenses) / 12,
      employeesCount: taxData?.soleTraderHasPayroll === true ? 1 : 0,
      isPensionContributor: Boolean(taxData?.rsaPension),
    };
    void updateOnboarding(profileUpdate);
    void completeOnboarding();
    setTimeout(() => {
      setLoading(false);
      onGoToDashboard();
    }, 350);
  };

  return (
    <div className="allset-container">
      {/* Left Sidebar with interactive stepper */}
      <div>
        <button
          type="button"
          className="auth-back-btn"
          onClick={onBack}
          style={{ marginBottom: 26 }}
        >
          <span className="auth-back-arrow">←</span>
          Back
        </button>

        <SidebarStepper
          currentStep={5}
          onNavigateStep={onNavigateStep}
          whyTitle="You're all set!"
          whyDesc="Your tax profile is ready. You can always update your information or connect more accounts from your dashboard."
        />
      </div>

      {/* Main Center Content */}
      <main className="allset-main">
        <div className="allset-topbar">
          <button
            type="button"
            className="auth-close-btn"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {/* Celebration hero badge using the exact 3D artwork */}
        <div className="allset-hero-wrap">
          <img
            src="/all_set_main.png"
            alt="All set illustration"
            className="allset-hero-img"
          />
        </div>

        {/* Heading & Subtitle */}
        <h1 className="allset-title">You’re all set!</h1>
        <p className="allset-subtitle">
          Your tax profile is complete and your information is secure.<br />
          You can now access your personalized tax dashboard.
        </p>

        {/* 3 Action Item Buttons in single card with black icons */}
        <div className="allset-list-card">
          {/* Item 1: View your tax insights */}
          <button
            type="button"
            className="allset-item-btn"
            onClick={handleDashboard}
          >
            <div className="allset-item-left">
              <div className="allset-item-icon">
                <ChartBarSVG />
              </div>
              <div>
                <h4 className="allset-item-title">View your tax insights</h4>
                <p className="allset-item-desc">See what you owe, potential savings, and recommendations based on your information.</p>
              </div>
            </div>
            <span className="allset-item-chevron">›</span>
          </button>

          {/* Item 2: Manage your information */}
          <button
            type="button"
            className="allset-item-btn"
            onClick={handleDashboard}
          >
            <div className="allset-item-left">
              <div className="allset-item-icon">
                <DocumentSVG />
              </div>
              <div>
                <h4 className="allset-item-title">Manage your information</h4>
                <p className="allset-item-desc">Update your details, connection or documents anytime from settings.</p>
              </div>
            </div>
            <span className="allset-item-chevron">›</span>
          </button>

          {/* Item 3: Explore features */}
          <button
            type="button"
            className="allset-item-btn"
            onClick={handleDashboard}
          >
            <div className="allset-item-left">
              <div className="allset-item-icon">
                <CogSVG />
              </div>
              <div>
                <h4 className="allset-item-title">Explore features</h4>
                <p className="allset-item-desc">Set reminders, track filing deadlines, and more from your dashboard.</p>
              </div>
            </div>
            <span className="allset-item-chevron">›</span>
          </button>
        </div>

        {/* Bottom Actions Row */}
        <div className="allset-actions-row">
          <button
            type="button"
            className="skeuo-btn"
            style={{ height: 48, fontSize: 15 }}
            onClick={handleDashboard}
            disabled={loading}
          >
            {loading ? (
              <span className="auth-spinner" />
            ) : (
              <>
                <span>Go to Dashboard</span>
                <span style={{ fontSize: 16, marginLeft: 4 }}>→</span>
              </>
            )}
          </button>
        </div>
      </main>
    </div>
  );
};

// ─── Forgot View ──────────────────────────────────────────────────────────────

const ForgotView: React.FC<{
  onBack: () => void;
  onClose: () => void;
}> = ({ onBack, onClose }) => {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    setTimeout(() => { setLoading(false); setSent(true); }, 900);
  };

  return (
    <>
      <AuthTopBar onBack={onBack} onClose={onClose} />

      <div className="auth-heading-block">
        <h1 className="auth-heading">Forgot password?</h1>
        <p className="auth-subheading">No problem — we'll send you a reset link.</p>
      </div>

      {sent ? (
        <div className="auth-error-box" style={{ background: '#ecfdf5', borderColor: '#a7f3d0', color: '#065f46' }}>
          <span>✓</span>
          <p style={{ margin: 0 }}>If that email is registered, we've sent a reset link. Check your inbox!</p>
        </div>
      ) : (
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label className="auth-label" htmlFor="forgot-email">Email address</label>
            <div className="auth-input-wrap">
              <span className="auth-input-icon"><EnvelopeIcon /></span>
              <input
                id="forgot-email"
                type="email"
                className="auth-input"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
          </div>

          <button type="submit" className="auth-btn-primary" disabled={loading} style={{ marginTop: 6 }}>
            {loading
              ? <span className="auth-spinner" />
              : <><span>Send Reset Link</span><span className="auth-btn-arrow">→</span></>
            }
          </button>
        </form>
      )}
    </>
  );
};

// ─── Main Auth Component ───────────────────────────────────────────────────────

interface AuthProps {
  initialView?: AuthView;
}

const Auth: React.FC<AuthProps> = ({ initialView = 'welcome' }) => {
  const { user, isAuthenticated, isOnboarded, completeOnboarding } = useAuth();
  const computedInitialView: AuthView =
    initialView !== 'welcome'
      ? initialView
      : (isAuthenticated && !isOnboarded ? 'terms' : 'welcome');

  const [view, setView] = useState<AuthView>(computedInitialView);
  const [regData, setRegData] = useState<{ email: string; name: string; bizType: string }>({
    email: user?.email || '',
    name: user?.name || '',
    bizType: user?.taxpayerType || 'Individual',
  });

  useEffect(() => {
    if (user) {
      setRegData(prev => ({
        email: user.email || prev.email,
        name: user.name || prev.name,
        bizType: user.taxpayerType || prev.bizType || 'Individual',
      }));
    }
  }, [user]);

  useEffect(() => {
    if (initialView && initialView !== 'welcome') {
      setView(initialView);
    } else if (isAuthenticated && !isOnboarded && view === 'welcome') {
      setView('terms');
    }
  }, [initialView, isAuthenticated, isOnboarded]);

  const [taxProfileData, setTaxProfileData] = useState<any>({
    legalName: user?.name || '',
    dob: '',
    phone: user?.phone || '',
    address: '',
    stateOfResidence: user?.state || '',
    tin: '',
    employmentStatus: '',
    incomeSource: '',
    annualIncome: '',
    hasOtherIncome: null,
    otherIncomeCategories: [],
    otherIncomeDescription: '',
    otherIncomeAmount: '',
    otherIncomeRegistered: '',
    bankConnected: false,
    connectedBankName: '',
    uploadedDocs: [],
    connectedClouds: [],
  });

  const handleClose = () => setView('welcome');

  const updateTaxProfileData = (patch: any) => {
    setTaxProfileData((prev: any) => ({ ...prev, ...patch }));
  };

  return (
    <>
      <style>{AUTH_CSS}</style>

      {/* Landing page lives here, always rendered */}
      <div style={{ position: 'relative' }}>
        <LandingPage onOpenAuth={(mode) => setView(mode || 'login')} />
      </div>

      {/* Auth modal screen */}
      {view !== 'welcome' && (
        <AuthCardShell
          onClose={handleClose}
          wide={view === 'register'}
          extraWide={view === 'tax_profile' || view === 'import_tax_info' || view === 'review_confirm' || view === 'all_set'}
        >
          {view === 'login' ? (
            <LoginView
              onBack={handleClose}
              onClose={handleClose}
              onForgot={() => setView('forgot')}
              onRegister={() => setView('register')}
            />
          ) : view === 'register' ? (
            <RegisterView
              onBack={handleClose}
              onClose={handleClose}
              onLogin={() => setView('login')}
              onSuccess={(email, name, bizType, requiresVerification) => {
                setRegData({ email, name, bizType });
                if (requiresVerification) {
                  setView('verify_email');
                } else {
                  setView('terms');
                }
              }}
            />
          ) : view === 'verify_email' ? (
            <VerifyEmailView
              email={regData.email}
              onBack={() => setView('register')}
              onClose={handleClose}
              onVerified={() => setView('terms')}
            />
          ) : view === 'terms' ? (
            <TermsConditionsView
              onBack={() => setView('verify_email')}
              onClose={handleClose}
              onAccept={() => setView('tax_profile')}
            />
          ) : view === 'tax_profile' ? (
            <TaxProfileView
              email={regData.email}
              name={regData.name}
              businessType={regData.bizType}
              initialData={taxProfileData}
              onChangeData={updateTaxProfileData}
              onBack={() => setView('terms')}
              onClose={handleClose}
              onNavigateStep={(step) => setView(step)}
              onNext={(data) => {
                if (data.legalName) setRegData(prev => ({ ...prev, name: data.legalName }));
                updateTaxProfileData(data);
                setView('import_tax_info');
              }}
            />
          ) : view === 'import_tax_info' ? (
            <ImportTaxInfoView
              email={regData.email}
              name={regData.name}
              businessType={regData.bizType}
              initialData={taxProfileData}
              onChangeData={updateTaxProfileData}
              onBack={() => setView('tax_profile')}
              onClose={handleClose}
              onNavigateStep={(step) => setView(step)}
              onNext={(data) => {
                if (data) updateTaxProfileData(data);
                setView('review_confirm');
              }}
            />
          ) : view === 'review_confirm' ? (
            <ReviewConfirmView
              email={regData.email}
              name={regData.name}
              businessType={regData.bizType}
              taxData={taxProfileData}
              onBack={() => setView('import_tax_info')}
              onClose={handleClose}
              onNavigateStep={(step) => setView(step)}
              onEditProfile={() => setView('tax_profile')}
              onEditImport={() => setView('import_tax_info')}
              onNext={() => setView('all_set')}
            />
          ) : view === 'all_set' ? (
            <AllSetView
              email={regData.email}
              name={regData.name}
              businessType={regData.bizType}
              taxData={taxProfileData}
              onBack={() => setView('review_confirm')}
              onClose={handleClose}
              onNavigateStep={(step) => setView(step)}
              onGoToDashboard={async () => { await completeOnboarding(); handleClose(); }}
            />
          ) : view === 'forgot' ? (
            <ForgotView onBack={() => setView('login')} onClose={handleClose} />
          ) : null}
        </AuthCardShell>
      )}
    </>
  );
};

export default Auth;
