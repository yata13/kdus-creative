import type { CSSProperties, ReactNode } from 'react';
import { cover } from '../config';
import { logo } from '../data';
import { ContactLink, links } from '../lib/contacts';
import { InstagramIcon, PhoneIcon, PinIcon, TelegramIcon, TikTokIcon } from './Icons';

function Action({ href, label, primary, children }: { href?: string; label: string; primary?: boolean; children: ReactNode }) {
  return (
    <ContactLink href={href} className="action">
      <span className={primary ? 'action__icon action__icon--primary' : 'action__icon'}>{children}</span>
      {label}
    </ContactLink>
  );
}

export function Header() {
  const logoH = logo ? Math.round((60 * logo.height) / logo.width) : 0;
  return (
    <header className="header">
      {/* Cover: a photo behind the logo and the name (change it in src/config.ts) */}
      <div
        className="cover"
        style={cover.photo ? ({ '--cover-photo': `url("${cover.photo}")` } as CSSProperties) : undefined}
      >
        {cover.photo && (
          <img
            className="cover__photo"
            src={cover.photo}
            style={{ objectPosition: cover.focus }}
            alt=""
            fetchPriority="high"
          />
        )}

        <div className="logo" aria-hidden="true">
          {logo ? <img src={logo.src} width={60} height={logoH} alt="" /> : <span className="logo__dot" />}
        </div>

        <div className="names">
          <h1 lang="am" className="name-am">ቅዱስ ክሬቲቭ</h1>
          <p className="name-en">KIDUS CREATIVE</p>
        </div>
      </div>

      <p className="place">
        <PinIcon size={16} />
        Gondar, Ethiopia
      </p>
      <p className="tagline">Photo &amp; video for your special days.</p>

      <nav className="actions" aria-label="Contact">
        <Action href={links.call} label="Call" primary><PhoneIcon /></Action>
        <Action href={links.telegram} label="Telegram"><TelegramIcon /></Action>
        <Action href={links.tiktok} label="TikTok"><TikTokIcon /></Action>
        <Action href={links.instagram} label="Instagram"><InstagramIcon /></Action>
      </nav>
    </header>
  );
}
