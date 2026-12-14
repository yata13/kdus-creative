import type { ReactNode } from 'react';
import { contacts } from '../config';

const isTodo = (v: string) => !v.trim() || /^todo/i.test(v.trim());
const handle = (v: string) => v.trim().replace(/^@/, '');

export const links = {
  call: isTodo(contacts.phone) ? undefined : `tel:${contacts.phone.replace(/[^\d+]/g, '')}`,
  telegram: isTodo(contacts.telegram) ? undefined : `https://t.me/${handle(contacts.telegram)}`,
  tiktok: isTodo(contacts.tiktok) ? undefined : `https://www.tiktok.com/@${handle(contacts.tiktok)}`,
  instagram: isTodo(contacts.instagram) ? undefined : `https://www.instagram.com/${handle(contacts.instagram)}`,
};

/** Names of contacts in src/config.ts that still say TODO */
export const todoList = Object.entries(contacts)
  .filter(([, v]) => isTodo(v))
  .map(([k]) => k);

interface LinkProps {
  href: string | undefined;
  className?: string;
  label?: string;
  children: ReactNode;
}

/** A real <a>. Opens in a new tab for web links. Does nothing while the contact is still TODO. */
export function ContactLink({ href, className, label, children }: LinkProps) {
  const web = href?.startsWith('http');
  return (
    <a
      className={className}
      href={href ?? '#'}
      aria-label={label}
      aria-disabled={href ? undefined : true}
      onClick={href ? undefined : (e) => e.preventDefault()}
      {...(web ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}
