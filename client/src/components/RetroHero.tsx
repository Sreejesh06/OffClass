import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './RetroHero.css';

const TEXTS = [
  'CRYPTID OS ...',
  'ACCESS TERMINAL',
  'DEPT. OF CYBERSEC',
  'INITIALIZING...',
];

export const RetroHero: React.FC = () => {
  const navigate = useNavigate();
  const [textIndex, setTextIndex] = useState(0);
  const [displayText, setDisplayText] = useState(TEXTS[0]);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setDisplayText(TEXTS[0]);
      return;
    }

    const currentText = TEXTS[textIndex];
    let timeout: ReturnType<typeof setTimeout>;

    if (isDeleting) {
      timeout = setTimeout(() => {
        setDisplayText(currentText.substring(0, displayText.length - 1));
      }, 50);
    } else {
      timeout = setTimeout(() => {
        setDisplayText(currentText.substring(0, displayText.length + 1));
      }, 100);
    }

    if (!isDeleting && displayText === currentText) {
      timeout = setTimeout(() => setIsDeleting(true), 2000);
    } else if (isDeleting && displayText === '') {
      setIsDeleting(false);
      setTextIndex((prev) => (prev + 1) % TEXTS.length);
    }

    return () => clearTimeout(timeout);
  }, [displayText, isDeleting, textIndex]);

  return (
    <div className="retro-container">
      {/* Background Dots */}
      <div className="connector-dot dot-1" aria-hidden="true" />
      <div className="connector-dot dot-2" aria-hidden="true" />
      <div className="connector-dot dot-3" aria-hidden="true" />
      <div className="connector-dot dot-4" aria-hidden="true" />
      <div className="connector-dot dot-5" aria-hidden="true" />
      <div className="connector-dot dot-6" aria-hidden="true" />
      <div className="connector-dot dot-7" aria-hidden="true" />

      <div className="label-line" aria-hidden="true" />

      {/* Top Left: Hourglass (Navigates to Opportunities / Events) */}
      <button
        type="button"
        className="retro-shape float-hourglass"
        onClick={() => navigate('/opportunities')}
        aria-label="Open Opportunities HQ"
        title="Opportunities HQ"
      >
        <svg width="40" height="50" viewBox="0 0 24 30" fill="none" stroke="black" strokeWidth="3" aria-hidden="true">
          <path d="M2 2H22L12 15L2 2Z" fill="black" />
          <path d="M2 28H22L12 15L2 28Z" fill="transparent" />
        </svg>
      </button>

      {/* Top Center: Decorative Diamond */}
      <div className="float-diamond" aria-hidden="true" />

      {/* Top Right: Globe (Navigates to Hall of Fame) */}
      <button
        type="button"
        className="float-globe"
        onClick={() => navigate('/hall-of-fame')}
        aria-label="Open Hall of Fame"
        title="Hall of Fame"
      >
        <div className="globe-grid" aria-hidden="true" />
      </button>

      {/* Right Middle: Window (Navigates to Profile) */}
      <button
        type="button"
        className="retro-shape float-window"
        onClick={() => navigate('/profile')}
        aria-label="Open My Dossier"
        title="My Dossier"
      >
        <div className="window-header" aria-hidden="true">
          <div className="window-dot" />
          <div className="window-dot" />
          <div className="window-dot" />
        </div>
        <div className="window-body" aria-hidden="true">
          <div className="window-x-line1" />
          <div className="window-x-line2" />
        </div>
      </button>

      {/* Left Middle: Warning Triangle (Navigates to Anonymous Complaints) */}
      <button
        type="button"
        className="float-triangle"
        onClick={() => navigate('/complaints')}
        aria-label="Open Anonymous Speak Up"
        title="Anonymous Speak Up"
      />

      {/* Bottom Left: Speech Bubble (Navigates to Redeem / Points) */}
      <button
        type="button"
        className="retro-shape float-speech"
        onClick={() => navigate('/redeem')}
        aria-label="Open Perks and Points"
        title="Perks and Points"
      >
        <div className="barcode" aria-hidden="true">
          <div className="bar bar-1" />
          <div className="bar bar-2" />
          <div className="bar bar-3" />
          <div className="bar bar-1" />
          <div className="bar bar-4" />
          <div className="bar bar-2" />
        </div>
        <div className="lock-icon" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
        </div>
        <div className="speech-tail" aria-hidden="true" />
      </button>

      {/* Bottom Right: Cursor (Navigates to Leaderboard) */}
      <button
        type="button"
        className="float-cursor"
        onClick={() => navigate('/leaderboard')}
        aria-label="Open Leaderboard"
        title="Leaderboard"
      >
        <div className="cursor-tail" aria-hidden="true" />
      </button>

      {/* Central Computer */}
      <div className="computer-wrapper">
        <div className="computer-monitor">
          <div className="monitor-vents" aria-hidden="true">
            <div className="monitor-vent" />
            <div className="monitor-vent" />
          </div>
          <div className="computer-screen">
            <div className="screen-text-line">
              <span style={{ color: '#ffcc00' }}>&lt;</span>
              &nbsp;{displayText}
              <span className="blinking-cursor" aria-hidden="true" />
            </div>
            {displayText.length > 0 && !isDeleting && (
              <div className="screen-text-line" style={{ marginTop: '8px', color: '#00cc66' }}>
                &gt; READY
              </div>
            )}
          </div>
        </div>
        <div className="computer-base">
          <div className="base-left" aria-hidden="true">
            <div className="base-port"><div className="base-port-inner" /></div>
            <div className="base-port"><div className="base-port-inner" /></div>
          </div>
          <div className="base-right" aria-hidden="true">
            <div className="base-vents">
              <div className="base-vent" />
              <div className="base-vent" />
              <div className="base-vent" />
              <div className="base-vent" />
            </div>
            <div className="base-slot" />
          </div>
        </div>

        <div className="keyboard" aria-hidden="true">
          <div className="keyboard-row">
            {Array(10).fill(0).map((_, i) => <div key={i} className="key" />)}
          </div>
          <div className="keyboard-row">
            {Array(9).fill(0).map((_, i) => <div key={i} className="key" />)}
          </div>
          <div className="keyboard-row">
            {Array(11).fill(0).map((_, i) => <div key={i} className="key" />)}
          </div>
        </div>

        <div className="mouse" aria-hidden="true">
          <div className="mouse-wire" />
        </div>
      </div>

      {/* Bottom Text */}
      <div className="bottom-label">
        CYBERSECURITY DEPARTMENT
      </div>
    </div>
  );
};
