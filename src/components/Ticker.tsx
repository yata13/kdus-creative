// A moving band of the kinds of work. Only decoration: the same words are in the closing text.
const WORDS = [
  { text: 'Wedding' },
  { text: 'ሽምግልና', lang: 'am' },
  { text: 'ክርስትና', lang: 'am' },
  { text: 'ምርቃት', lang: 'am' },
  { text: 'School days' },
  { text: 'Events' },
];

// The words are written twice in a row, so one row is always wider than the band.
const row = [...WORDS, ...WORDS];

export function Ticker() {
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker__box">
        {/* two equal rows: when the first one has left, the second is exactly in its place */}
        <div className="ticker__track">
          {[0, 1].map((half) => (
            <div key={half} className="ticker__row">
              {row.map((w, i) => (
                <span key={i} className="ticker__word" lang={w.lang}>
                  {w.text}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
