import { ContactLink, links } from '../lib/contacts';
import { PhoneIcon, TelegramIcon } from './Icons';

/** Always visible at the bottom: the red "Call to book" button and a Telegram button. */
export function StickyBar() {
  return (
    <div className="bar">
      <div className="bar__in">
        <ContactLink href={links.call} className="call">
          <PhoneIcon size={20} />
          Call to book
        </ContactLink>
        <ContactLink href={links.telegram} className="tg" label="Message us on Telegram">
          <TelegramIcon size={20} />
        </ContactLink>
      </div>
    </div>
  );
}
