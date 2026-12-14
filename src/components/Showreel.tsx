import { useState } from 'react';
import type { MediaItem } from '../types';
import { PlayIcon } from './Icons';

/** 16:9 camera-viewfinder box. Tap to play the showreel (with sound). Nothing loads until the tap. */
export function Showreel({ item }: { item: MediaItem }) {
  const [playing, setPlaying] = useState(false);
  return (
    <section className="showreel" aria-label="Showreel">
      <div className="showreel__box">
        {playing ? (
          <video
            src={item.src}
            controls
            autoPlay
            playsInline
            preload="none"
            onEnded={() => setPlaying(false)}
            aria-label="Showreel video"
          />
        ) : (
          <button type="button" className="showreel__btn" onClick={() => setPlaying(true)} aria-label="Play showreel">
            <span className="bracket bracket--tl" aria-hidden="true" />
            <span className="bracket bracket--tr" aria-hidden="true" />
            <span className="bracket bracket--bl" aria-hidden="true" />
            <span className="bracket bracket--br" aria-hidden="true" />
            <span className="showreel__tag">
              <span className="dot" aria-hidden="true" />
              SHOWREEL
            </span>
            <span className="showreel__play">
              <PlayIcon size={24} />
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
