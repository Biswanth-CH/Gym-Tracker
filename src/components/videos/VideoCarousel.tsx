import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import type { ExerciseFormVideo } from '../../types/gym';
import { fillsUpright, videoLinkFor, youtubeVideoId } from '../../utils/formVideoLinks';
import { namesOf, placeOf } from '../../utils/videoPlaces';
import { MuscleArt } from '../art/MuscleArt';
import { ActionMenu, type MenuAction } from '../ui/ActionMenu';
import { PLATFORM_ICON, PLATFORM_LABEL } from './platforms';

interface VideoCarouselProps {
  label: string;
  videos: readonly ExerciseFormVideo[];
  actionsFor: (video: ExerciseFormVideo) => MenuAction[];
  /** Says under the name which variation a video is about. */
  showExercise?: boolean;
}

/** Videos of one place in a row that slides sideways and stops at a card. The next one looks in at the edge. */
export function VideoCarousel({ label, videos, actionsFor, showExercise = false }: VideoCarouselProps) {
  const trackRef = useRef<HTMLUListElement>(null);
  const frame = useRef(0);
  const [index, setIndex] = useState(0);
  const shown = Math.min(index, videos.length - 1);

  useEffect(() => () => window.cancelAnimationFrame(frame.current), []);

  const onScroll = () => {
    window.cancelAnimationFrame(frame.current);
    frame.current = window.requestAnimationFrame(() => {
      const track = trackRef.current;
      if (!track) return;
      const cards = [...track.children] as HTMLElement[];
      const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
      const step = cards.length > 1 ? cards[1].offsetLeft - cards[0].offsetLeft : 1;
      setIndex(atEnd ? cards.length - 1 : Math.round(track.scrollLeft / step));
    });
  };

  return (
    <div className="video-carousel" data-testid="video-carousel">
      <ul ref={trackRef} className="video-carousel__track" aria-label={label} onScroll={onScroll}>
        {videos.map((video) => (
          <li key={video.id} className="video-carousel__item">
            <VideoCard video={video} exercise={showExercise ? exerciseOf(video) : undefined} actions={actionsFor(video)} />
          </li>
        ))}
      </ul>
      {videos.length > 1 && (
        <div className="video-carousel__dots" aria-hidden="true">
          {videos.map((video, at) => (
            <span key={video.id} className={at === shown ? 'is-active' : undefined} />
          ))}
        </div>
      )}
    </div>
  );
}

const exerciseOf = (video: ExerciseFormVideo) => {
  const place = placeOf(video);
  return place ? namesOf(place)?.exercise?.name : undefined;
};

/** A phone with the video on it. A tap opens the video in its own app, or its website where the app isn't installed. */
function VideoCard({ video, exercise, actions }: { video: ExerciseFormVideo; exercise?: string; actions: MenuAction[] }) {
  const Icon = PLATFORM_ICON[video.platform];
  const label = video.platform === 'OTHER' ? `Open ${video.videoName}` : `Play ${video.videoName} in ${PLATFORM_LABEL[video.platform]}`;
  return (
    <article className="video-card thing" data-platform={video.platform} data-testid="video-card">
      <div className="video-card__phone">
        <div className="video-card__screen">
          <VideoStill video={video} />
          {/* A plain link, so the phone itself hands it to the app straight from the tap. */}
          <a className="video-card__play" href={videoLinkFor(video.videoUrl)} target="_blank" rel="noopener noreferrer nofollow" aria-label={label} data-no-press data-testid="video-play">
            <span>{video.platform === 'OTHER' ? <ExternalLink size={24} aria-hidden="true" /> : <Play size={24} fill="currentColor" aria-hidden="true" />}</span>
          </a>
        </div>
      </div>
      <div className="video-card__foot">
        <Icon size={20} className="video-card__platform" aria-label={PLATFORM_LABEL[video.platform]} />
        <div className="video-card__text">
          <h4 className="video-card__name">{video.videoName}</h4>
          {exercise && <p className="video-card__exercise">{exercise}</p>}
        </div>
        <ActionMenu label={`More for ${video.videoName}`} actions={actions} testId="video-menu" />
      </div>
    </article>
  );
}

/** YouTube's own small picture. Where there is none, a drawing with the muscle the video is about. */
function VideoStill({ video }: { video: ExerciseFormVideo }) {
  const [failed, setFailed] = useState(false);
  const youtubeId = video.platform === 'YOUTUBE' ? youtubeVideoId(video.videoUrl) : null;
  if (youtubeId && !failed) {
    return (
      <img
        src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`}
        // YouTube puts black bars above and below a wide video. Zoomed in, they are out of sight.
        className={fillsUpright(video.videoUrl) ? undefined : 'is-wide'}
        alt=""
        width={480}
        height={360}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        // YouTube answers a deleted video with a tiny grey picture instead of an error.
        onLoad={(event) => event.currentTarget.naturalWidth === 120 && setFailed(true)}
      />
    );
  }
  const place = placeOf(video);
  const names = place && namesOf(place);
  const Icon = PLATFORM_ICON[video.platform];
  return (
    <span className="video-still" aria-hidden="true" data-testid="video-still">
      {names && <MuscleArt groupId={names.group.id} regionId={names.region?.id} />}
      <Icon size={20} className="video-still__icon" />
    </span>
  );
}
