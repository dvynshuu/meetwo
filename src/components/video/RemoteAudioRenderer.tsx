import React, { useEffect, useRef } from 'react';
import { Participant } from '../../types';

interface RemoteAudioTrackProps {
  id: string;
  stream: MediaStream;
  isDeafened: boolean;
  sinkId?: string;
  volume?: number; // 0 to 200, default 100
}

const RemoteAudioTrack: React.FC<RemoteAudioTrackProps> = ({
  id,
  stream,
  isDeafened,
  sinkId,
  volume = 100,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const audioEl = audioRef.current;
    if (!audioEl) return;

    if (audioEl.srcObject !== stream) {
      audioEl.srcObject = stream;
    }
    audioEl.muted = isDeafened;

    // Apply per-participant volume level (clamped 0.0 to 1.0 on standard HTMLAudioElement)
    audioEl.volume = Math.max(0, Math.min(1, volume / 100));

    if (sinkId && typeof (audioEl as any).setSinkId === 'function') {
      (audioEl as any).setSinkId(sinkId).catch((err: any) => {
        console.warn(`[RemoteAudioTrack] setSinkId failed for ${id}:`, err);
      });
    }

    let isDisposed = false;
    let resumeHandler: (() => void) | null = null;

    const cleanupResumeListeners = () => {
      if (resumeHandler) {
        window.removeEventListener('click', resumeHandler);
        window.removeEventListener('keydown', resumeHandler);
        resumeHandler = null;
      }
    };

    const attemptPlay = () => {
      const playPromise = audioEl.play();
      if (playPromise !== undefined) {
        playPromise.catch((err) => {
          if (isDisposed || err.name === 'AbortError') return;
          console.warn(`[RemoteAudioTrack] Audio play suspended for ${id}:`, err.name);
          cleanupResumeListeners();
          resumeHandler = () => {
            if (!isDisposed) {
              audioEl.play().catch(() => {});
            }
            cleanupResumeListeners();
          };
          window.addEventListener('click', resumeHandler, { once: true });
          window.addEventListener('keydown', resumeHandler, { once: true });
        });
      }
    };

    attemptPlay();

    return () => {
      isDisposed = true;
      cleanupResumeListeners();
    };
  }, [id, stream, isDeafened, sinkId, volume]);

  // Detach srcObject on unmount to release remote track references
  useEffect(() => {
    const audioEl = audioRef.current;
    return () => {
      if (audioEl) {
        audioEl.srcObject = null;
      }
    };
  }, []);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      controls={false}
      style={{
        position: 'fixed',
        top: -9999,
        left: -9999,
        width: 1,
        height: 1,
        opacity: 0,
        pointerEvents: 'none',
      }}
    />
  );
};

interface RemoteAudioRendererProps {
  participants: Participant[];
  currentUserId?: string;
  isDeafened: boolean;
  sinkId?: string;
  userVolumes?: Record<string, number>;
}

export const RemoteAudioRenderer: React.FC<RemoteAudioRendererProps> = ({
  participants,
  currentUserId,
  isDeafened,
  sinkId,
  userVolumes,
}) => {
  const remoteParticipants = participants.filter((p) => p.userId !== currentUserId);

  return (
    <div
      style={{
        position: 'fixed',
        top: -9999,
        left: -9999,
        width: 1,
        height: 1,
        opacity: 0,
        pointerEvents: 'none',
      }}
      aria-hidden="true"
    >
      {remoteParticipants.map((p) => {
        const hasAudioTrack =
          Boolean(p.stream) && p.stream!.getAudioTracks().length > 0;
        const hasScreenAudioTrack =
          Boolean(p.screenStream) && p.screenStream!.getAudioTracks().length > 0;
        const vol = userVolumes?.[p.userId] ?? p.userVolume ?? 100;

        return (
          <React.Fragment key={`remote-audio-group-${p.id}`}>
            {hasAudioTrack && p.stream && (
              <RemoteAudioTrack
                id={`mic-${p.id}`}
                stream={p.stream}
                isDeafened={isDeafened}
                sinkId={sinkId}
                volume={vol}
              />
            )}
            {hasScreenAudioTrack && p.screenStream && (
              <RemoteAudioTrack
                id={`screen-${p.id}`}
                stream={p.screenStream}
                isDeafened={isDeafened}
                sinkId={sinkId}
                volume={vol}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};
