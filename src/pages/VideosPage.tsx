import { EyeOff, Plus, Video } from 'lucide-react';
import { PageArt } from '../components/art/CardArt';
import { BackButton } from '../components/BackButton';
import { EmptyState } from '../components/EmptyState';
import { TabHeader } from '../components/TabHeader';
import { VideoCarousel } from '../components/videos/VideoCarousel';
import { MuscleTile } from '../components/workout/MuscleTile';
import { useVideoDesk } from '../components/videos/useVideoDesk';
import { MUSCLE_GROUPS, MUSCLE_GROUPS_BY_ID, getMuscleRegion, isMuscleGroupId } from '../constants/muscleGroups';
import type { MuscleGroup, MuscleRegion, Route, VideoPlace } from '../types/gym';
import { countVideos, groupVideos, videoCategories } from '../utils/videoPlaces';

interface VideosPageProps {
  /** The videos of this muscle group, or of one of its regions. Without it, the muscle groups to choose from. */
  muscleId?: string;
  regionId?: string;
  navigate: (route: Route) => void;
}

/** The Videos tab: first the muscle groups, then the videos of one group by category. */
export function VideosPage({ muscleId, regionId, navigate }: VideosPageProps) {
  // An unknown address shows the muscle groups.
  const group = muscleId && isMuscleGroupId(muscleId) ? MUSCLE_GROUPS_BY_ID[muscleId] : undefined;
  const wanted = regionId ? getMuscleRegion(regionId) : undefined;
  const region = wanted && wanted.muscleGroupId === group?.id ? wanted : undefined;
  if (!group) return <MuscleChoice onChoose={(chosen) => navigate({ name: 'videos', muscleId: chosen.id })} />;
  return (
    <GroupVideos
      key={`${group.id}:${region?.id}`}
      group={group}
      region={region}
      back={region ? { label: group.name, go: () => navigate({ name: 'videos', muscleId: group.id }) } : { label: 'Videos', go: () => navigate({ name: 'videos' }) }}
    />
  );
}

/** "Hidden" and "Add video", at the right of the title. */
function HeaderButtons({ desk, canAdd }: { desk: ReturnType<typeof useVideoDesk>; canAdd: boolean }) {
  return (
    <span className="videos-page__buttons">
      {desk.hidden.length > 0 && (
        <button type="button" className="button button--ghost button--compact" onClick={desk.openHidden} data-testid="videos-hidden">
          <EyeOff size={16} aria-hidden="true" /> Hidden
        </button>
      )}
      {canAdd && <AddButton onClick={desk.openAdd} />}
    </span>
  );
}

function AddButton({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="button button--primary button--compact" onClick={onClick} data-testid="video-add">
      <Plus size={16} aria-hidden="true" /> Add video
    </button>
  );
}

function MuscleChoice({ onChoose }: { onChoose: (group: MuscleGroup) => void }) {
  const desk = useVideoDesk();
  const counts = countVideos(desk.videos);
  return (
    <div className="page videos-page gym-floor" data-testid="videos-page">
      <TabHeader title="Videos">
        <HeaderButtons desk={desk} canAdd />
      </TabHeader>
      <ul className="muscle-tiles" aria-label="Muscle groups">
        {MUSCLE_GROUPS.map((group) => {
          const count = counts.get(group.id) ?? 0;
          return (
            <li key={group.id}>
              <MuscleTile
                group={group}
                details={[count === 0 ? 'No videos yet' : `${count} ${count === 1 ? 'video' : 'videos'}`]}
                onSelect={() => onChoose(group)}
                testId={`video-muscle-${group.id}`}
              />
            </li>
          );
        })}
      </ul>
      {desk.dialogs}
    </div>
  );
}

function GroupVideos({ group, region, back }: { group: MuscleGroup; region?: MuscleRegion; back: { label: string; go: () => void } }) {
  const place: VideoPlace = region ? { kind: 'region', id: region.id } : { kind: 'muscle', id: group.id };
  const desk = useVideoDesk({ startAt: place });
  const [found] = groupVideos(desk.videos, { muscleId: group.id, regionId: region?.id });
  const categories = found ? videoCategories(found) : [];
  return (
    <div className="page videos-page gym-floor" data-testid="videos-page">
      <nav className="top-bar" aria-label="Page navigation">
        <BackButton label={back.label} onClick={back.go} />
      </nav>
      <TabHeader title={region?.name ?? group.name}>
        <HeaderButtons desk={desk} canAdd={categories.length > 0} />
      </TabHeader>
      {categories.length === 0 ? (
        <>
          <span className="videos-page__empty-art">
            <PageArt kind="phone" />
          </span>
          <EmptyState icon={<Video size={28} aria-hidden="true" />} title="No videos yet" action={<AddButton onClick={desk.openAdd} />} />
        </>
      ) : (
        categories.map(({ id, name, videos }) => (
          <section key={id} className="videos-page__group" aria-labelledby={`videos-${id}`} data-testid={`videos-${id}`}>
            <h2 id={`videos-${id}`} className="section__title">
              {name} <span className="video-section__count">{videos.length}</span>
            </h2>
            <VideoCarousel label={`Videos for ${name}`} videos={videos} actionsFor={desk.actionsFor} showExercise />
          </section>
        ))
      )}
      {desk.dialogs}
    </div>
  );
}
