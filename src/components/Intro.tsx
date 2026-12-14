import { useEffect, useState } from 'react';
import { logo } from '../data';
import { reducedMotion, startIntro } from '../lib/motion';

/**
 * A short camera opening: the viewfinder finds the logo, then the screen splits open.
 * About one second. Not shown to people who ask their phone for "less motion".
 */
export function Intro() {
  const [on, setOn] = useState(() => {
    if (reducedMotion()) return false;
    startIntro(); // the tiles wait until the screen is open
    return true;
  });

  useEffect(() => {
    if (!on) return;
    const timer = window.setTimeout(() => setOn(false), 1400);
    return () => window.clearTimeout(timer);
  }, [on]);

  if (!on) return null;

  return (
    <div className="intro" aria-hidden="true">
      <span className="intro__half intro__half--top" />
      <span className="intro__half intro__half--bottom" />
      <div className="intro__view">
        <span className="bracket bracket--tl" />
        <span className="bracket bracket--tr" />
        <span className="bracket bracket--bl" />
        <span className="bracket bracket--br" />
        {logo ? <img src={logo.src} width={120} height={Math.round((120 * logo.height) / logo.width)} alt="" /> : null}
        <span className="intro__rec">
          <span className="dot" />
          REC
        </span>
      </div>
    </div>
  );
}
