import { useId } from 'react';
import { ChevronRight, EyeOff, Plus } from 'lucide-react';
import type { Profile, VideoPlace } from '../../types/gym';
import { namesOf, placeName } from '../../utils/videoPlaces';
import { VideoCarousel } from './VideoCarousel';
import { useVideoDesk } from './useVideoDesk';

interface VideoSectionProps {
  place: VideoPlace;
  /** The open profile. It can hide a video for itself. */
  profile?: Profile;
  /** Opens this place in the Videos tab. */
  onSeeAll?: () => void;
}

/** The videos of a muscle group, region or variation, and a way to add one. Without videos only the button. */
export function VideoSection({ place, profile, onSeeAll }: VideoSectionProps) {
  const { ready, videos, hidden, actionsFor, openAdd, openHidden, dialogs } = useVideoDesk({ place, profile });
  const headingId = useId();
  const names = namesOf(place);
  const has = videos.length > 0;
  if (!names) return null;

  return (
    <section className="video-section" aria-labelledby={has ? headingId : undefined} aria-label={has ? undefined : 'Videos'} data-testid="video-section">
      {has && (
        <div className="video-section__head">
          <h2 id={headingId} className="section__title">
            Videos <span className="video-section__count">{videos.length}</span>
          </h2>
          {onSeeAll && (
            <button type="button" className="link-button" onClick={onSeeAll} data-testid="videos-see-all">
              See all <ChevronRight size={16} aria-hidden="true" />
            </button>
          )}
        </div>
      )}
      {has && <VideoCarousel label={`Videos for ${placeName(names)}`} videos={videos} actionsFor={actionsFor} />}
      <div className="video-section__buttons">
        <button type="button" className="button button--ghost" onClick={openAdd} disabled={!ready} data-testid="video-add">
          <Plus size={16} aria-hidden="true" /> Add video
        </button>
        {hidden.length > 0 && (
          <button type="button" className="button button--ghost button--compact" onClick={openHidden} data-testid="videos-hidden">
            <EyeOff size={16} aria-hidden="true" /> Hidden
          </button>
        )}
      </div>
      {dialogs}
    </section>
  );
}
