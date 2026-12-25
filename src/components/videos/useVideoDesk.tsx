import { useState, type ReactNode } from 'react';
import { ArchiveRestore, Copy, ExternalLink, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { useToast } from '../../hooks/useToast';
import { useVideos } from '../../hooks/useVideos';
import { errorMessage } from '../../services/cloud/cloudErrors';
import { formVideoService } from '../../services/cloud/formVideoService';
import type { ExerciseFormVideo, Profile, VideoPlace } from '../../types/gym';
import { copyToClipboard } from '../../utils/clipboard';
import { videoLinkFor } from '../../utils/formVideoLinks';
import { DELETE_SHARED_VIDEO_WARNING } from '../../utils/formVideoVisibility';
import { namesOf, placeName, placeOf } from '../../utils/videoPlaces';
import { ConfirmDialog } from '../ConfirmDialog';
import { EmptyState } from '../EmptyState';
import { Modal } from '../Modal';
import { Toast } from '../Toast';
import type { MenuAction } from '../ui/ActionMenu';
import { AddVideo, EditVideo } from './AddVideo';
import { PLATFORM_ICON } from './platforms';

/**
 * Everything one can do with the videos on a page: the menu of each card, adding, editing, deleting
 * and bringing back hidden ones. `dialogs` goes at the end of the page. With a profile, a video can
 * also be hidden for that profile only. `place` limits the videos, `startAt` only skips the first steps
 * of adding one.
 */
export function useVideoDesk({ place, startAt = place, profile }: { place?: VideoPlace; startAt?: VideoPlace; profile?: Profile } = {}) {
  const { bringBack, ...videos } = useVideos({ place, profileId: profile?.id });
  const { toast, showToast } = useToast();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<ExerciseFormVideo | null>(null);
  const [deleting, setDeleting] = useState<ExerciseFormVideo | null>(null);
  const [showHidden, setShowHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Runs one change at a time and says how it went. */
  const change = async (run: () => Promise<void>, done: string, failed: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await run();
      showToast(done, 'info');
    } catch (error) {
      showToast(errorMessage(error, failed), 'error');
    } finally {
      setBusy(false);
    }
  };

  const actionsFor = (video: ExerciseFormVideo): MenuAction[] => [
    { id: 'open', label: 'Open', icon: <ExternalLink size={20} aria-hidden="true" />, href: videoLinkFor(video.videoUrl) },
    { id: 'copy', label: 'Copy link', icon: <Copy size={20} aria-hidden="true" />, onSelect: () => void change(() => copyToClipboard(video.videoUrl), 'Link copied', 'Could not copy the link.') },
    {
      id: 'hide',
      label: 'Hide',
      icon: <EyeOff size={20} aria-hidden="true" />,
      onSelect: () => void change(() => formVideoService.hideForAccount(video.id), 'Hidden for you', 'Could not hide the video.'),
    },
    ...(profile
      ? [
          {
            id: 'hide-profile',
            label: 'Hide for this profile',
            icon: <EyeOff size={20} aria-hidden="true" />,
            onSelect: () => void change(() => formVideoService.hide(profile.id, video.id), `Hidden for ${profile.name}`, 'Could not hide the video.'),
          },
        ]
      : []),
    ...(videos.canModify(video)
      ? [
          { id: 'edit', label: 'Edit', icon: <Pencil size={20} aria-hidden="true" />, onSelect: () => setEditing(video) },
          { id: 'delete', label: 'Delete', icon: <Trash2 size={20} aria-hidden="true" />, tone: 'danger' as const, onSelect: () => setDeleting(video) },
        ]
      : []),
  ];

  const dialogs: ReactNode = (
    <>
      <AddVideo
        isOpen={adding}
        start={startAt ?? null}
        supportsGroups={videos.supportsGroups}
        onClose={() => setAdding(false)}
        onAdd={(at, input) => formVideoService.add(at, input)}
        onAdded={() => {
          setAdding(false);
          showToast('Video added');
        }}
      />
      <EditVideo
        video={editing}
        onClose={() => setEditing(null)}
        onSave={(video, input) => formVideoService.update(video, input)}
        onSaved={() => {
          setEditing(null);
          showToast('Video saved');
        }}
      />
      <ConfirmDialog
        isOpen={deleting !== null}
        title="Delete video?"
        description={DELETE_SHARED_VIDEO_WARNING}
        confirmLabel={busy ? 'Deleting…' : 'Delete'}
        icon={<Trash2 size={24} aria-hidden="true" />}
        destructive
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) void change(() => formVideoService.remove(deleting.id), 'Video deleted', 'Could not delete the video.').then(() => setDeleting(null));
        }}
      />
      <Modal isOpen={showHidden} onClose={() => setShowHidden(false)} title="Hidden videos" placement="top">
        {videos.hidden.length === 0 ? (
          <EmptyState size="line" icon={<EyeOff size={16} />} title="No hidden videos" />
        ) : (
          <ul className="hidden-video-list" data-testid="form-video-hidden-list">
            {videos.hidden.map((video) => {
              const Icon = PLATFORM_ICON[video.platform];
              const at = placeOf(video);
              const names = at && namesOf(at);
              return (
                <li key={video.id} className="hidden-video">
                  <Icon size={20} aria-hidden="true" />
                  <span className="hidden-video__name">
                    {video.videoName}
                    {names && <small>{placeName(names)}</small>}
                  </span>
                  <button
                    type="button"
                    className="button button--ghost button--compact"
                    onClick={() => void change(() => bringBack(video.id), 'Video is back', 'Could not bring the video back.')}
                    disabled={busy}
                    aria-label={`Show ${video.videoName} again`}
                    data-testid="form-video-unhide"
                  >
                    <ArchiveRestore size={16} aria-hidden="true" /> Show
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </Modal>
      <Toast toast={toast} />
    </>
  );

  return { ...videos, actionsFor, openAdd: () => setAdding(true), openHidden: () => setShowHidden(true), dialogs };
}
