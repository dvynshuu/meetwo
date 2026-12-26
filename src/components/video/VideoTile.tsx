import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  MicOff,
  Monitor,
  Pin,
  PinOff,
  Maximize2,
  Minimize2,
  PictureInPicture,
  StopCircle,
  Eye,
  EyeOff,
  Tv,
  RefreshCw,
  Volume2,
  VolumeX,
  Volume1,
} from 'lucide-react';
import { Participant } from '../../types';
import { Avatar } from '../ui/Avatar';
import { useMedia } from '../../app/providers/MediaContext';

interface VideoTileProps {
  participant: Participant;
  isLocal: boolean;
  isFeatured?: boolean;
  isScreenTile?: boolean;
}

export const VideoTile: React.FC<VideoTileProps> = React.memo(({
  participant,
  isLocal,
  isFeatured = false,
  isScreenTile = false,
}) => {
  const tileRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const snapshotCanvasRef = useRef<HTMLCanvasElement>(null);
  const volumePopoverRef = useRef<HTMLDivElement>(null);
  const { pinnedParticipantId, setPinnedParticipantId, deviceSettings, toggleScreenShare, userVolumes, setUserVolume } = useMedia();

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showVolumeSlider, setShowVolumeSlider] = useState(false);
  const [showLocalMiniPreview, setShowLocalMiniPreview] = useState(true);
  const [showFullLocalVideo, setShowFullLocalVideo] = useState(true);
  const [showFsBar, setShowFsBar] = useState(true);
  const fsBarTimeoutRef = useRef<any>(null);

  const currentVol = userVolumes?.[participant.userId] ?? participant.userVolume ?? 100;

  useEffect(() => {
    if (!showVolumeSlider) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (volumePopoverRef.current && !volumePopoverRef.current.contains(e.target as Node)) {
        setShowVolumeSlider(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showVolumeSlider]);

  // Track fullscreen changes safely and clear timer on unmount
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isFs = document.fullscreenElement === tileRef.current;
      setIsFullscreen(isFs);
      if (!isFs) {
        setShowFsBar(true);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      if (fsBarTimeoutRef.current) {
        clearTimeout(fsBarTimeoutRef.current);
        fsBarTimeoutRef.current = null;
      }
    };
  }, []);

  const handleMouseMove = () => {
    if (!isFullscreen) return;
    setShowFsBar(true);
    if (fsBarTimeoutRef.current) clearTimeout(fsBarTimeoutRef.current);
    fsBarTimeoutRef.current = setTimeout(() => {
      setShowFsBar(false);
    }, 2800);
  };

  // Attach stream to primary video element safely and efficiently
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (participant.stream) {
      if (video.srcObject !== participant.stream) {
        video.srcObject = participant.stream;
      }
      // Audio is handled globally by RemoteAudioRenderer; keep video muted to prevent double-audio echo and autoplay blocks
      video.muted = true;
      video.defaultMuted = true;
      video.playsInline = true;

      const attemptPlay = () => {
        const playPromise = video.play();
        if (playPromise !== undefined) {
          playPromise.catch((err) => {
            if (err.name !== 'AbortError') {
              console.warn('[VideoTile] Video play suspended:', err.name);
            }
          });
        }
      };

      video.addEventListener('loadedmetadata', attemptPlay, { once: true });
      attemptPlay();
    } else {
      video.srcObject = null;
    }
  }, [participant.stream]);

  // Audio sink routing for remote participants
  useEffect(() => {
    const videoEl = videoRef.current;
    if (videoEl && !isLocal && deviceSettings.audioOutputId && typeof (videoEl as any).setSinkId === 'function') {
      (videoEl as any).setSinkId(deviceSettings.audioOutputId).catch(() => {});
    }
  }, [deviceSettings.audioOutputId, isLocal]);

  // Capture clean, non-recursive snapshot onto canvas
  const captureSnapshot = useCallback(() => {
    const video = videoRef.current;
    const canvas = snapshotCanvasRef.current;
    if (video && canvas && video.videoWidth > 0 && video.videoHeight > 0) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      }
    }
  }, []);

  const isLocalScreenShare = isLocal && isScreenTile;
  const isPresenterCardActive = isLocalScreenShare && !showFullLocalVideo;

  // Initial and periodic safe snapshot capture
  useEffect(() => {
    if (!isLocalScreenShare || !participant.stream) return;
    const video = videoRef.current;
    if (!video) return;

    let snapTimeout: ReturnType<typeof setTimeout> | null = null;
    const onData = () => {
      if (snapTimeout) clearTimeout(snapTimeout);
      snapTimeout = setTimeout(captureSnapshot, 250);
    };

    video.addEventListener('loadeddata', onData);
    video.addEventListener('playing', onData);

    let interval: ReturnType<typeof setInterval> | null = null;
    if (showLocalMiniPreview) {
      interval = setInterval(captureSnapshot, 4000);
      captureSnapshot();
    }

    return () => {
      video.removeEventListener('loadeddata', onData);
      video.removeEventListener('playing', onData);
      if (snapTimeout) clearTimeout(snapTimeout);
      if (interval) clearInterval(interval);
    };
  }, [isLocalScreenShare, participant.stream, showLocalMiniPreview, captureSnapshot]);

  const hasVideoTrack = isScreenTile
    ? Boolean(participant.stream) &&
      participant.stream!.getVideoTracks().length > 0 &&
      participant.stream!.getVideoTracks()[0].enabled
    : Boolean(participant.stream) &&
      participant.stream!.getVideoTracks().length > 0 &&
      participant.stream!.getVideoTracks()[0].enabled &&
      !participant.isVideoMuted;

  const isPinned = pinnedParticipantId === participant.id;

  const togglePin = () => {
    setPinnedParticipantId(isPinned ? null : participant.id);
  };

  const handlePiP = async () => {
    const targetVideo = videoRef.current;
    if (targetVideo && document.pictureInPictureEnabled) {
      try {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
        } else {
          await targetVideo.requestPictureInPicture();
        }
      } catch (err) {
        console.warn('[VideoTile] PiP request failed:', err);
      }
    }
  };

  const handleFullscreen = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!tileRef.current) return;
    if (!document.fullscreenElement) {
      tileRef.current.requestFullscreen().catch((err) => {
        console.warn('[VideoTile] Fullscreen request failed:', err);
      });
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleTileDoubleClick = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
    handleFullscreen();
  };

  const qualityColor =
    participant.connectionQuality === 'unknown'
      ? 'var(--text-muted)'
      : participant.connectionQuality === 'excellent'
      ? 'var(--status-online)'
      : participant.connectionQuality === 'good'
      ? 'var(--sky)'
      : participant.connectionQuality === 'fair'
      ? 'var(--status-idle)'
      : 'var(--status-dnd)';

  const statsTooltip =
    participant.connectionQuality === 'unknown'
      ? 'Measuring connection…'
      : participant.stats
      ? `Quality: ${participant.connectionQuality?.toUpperCase() || 'GOOD'}${
          participant.stats.rtt !== undefined ? ` | RTT: ${participant.stats.rtt}ms` : ''
        }`
      : `Quality: ${participant.connectionQuality?.toUpperCase() || 'GOOD'}`;

  // Extract truthful screen stream track properties (no fabricated defaults)
  const videoTrack = participant.stream?.getVideoTracks()[0];
  const trackSettings = videoTrack?.getSettings?.();
  const screenResolution =
    trackSettings?.width && trackSettings?.height
      ? `${trackSettings.width} × ${trackSettings.height}${trackSettings.frameRate ? ` • ${Math.round(trackSettings.frameRate)} FPS` : ''}`
      : 'Resolution unavailable';

  const screenTitle = isLocalScreenShare
    ? 'Your Screen'
    : participant.displayName?.endsWith("'s Screen")
    ? participant.displayName
    : `${participant.displayName || participant.username}'s Screen`;

  return (
    <div
      ref={tileRef}
      className={`video-tile ${!isScreenTile && participant.isSpeaking ? 'is-speaking' : ''} ${
        isFeatured ? 'video-tile-featured' : ''
      } ${isScreenTile ? 'video-tile-screen-container' : ''}`}
      id={isScreenTile ? `video-tile-screen-${participant.id}` : `video-tile-${participant.id}`}
      onDoubleClick={handleTileDoubleClick}
      onMouseMove={handleMouseMove}
    >
      {/* Floating Fullscreen Controls Bar (Visible in Fullscreen Mode) */}
      {isFullscreen && (
        <div className={`fullscreen-top-bar ${!showFsBar ? 'faded' : ''}`}>
          <div className="fullscreen-title">
            <Monitor size={15} style={{ color: 'var(--accent)' }} />
            <span>{screenTitle}</span>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {isLocal && isScreenTile && (
              <>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={toggleScreenShare}
                >
                  <StopCircle size={14} />
                  <span>Stop Sharing</span>
                </button>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowFullLocalVideo(!showFullLocalVideo)}
                >
                  <Tv size={14} />
                  <span>{showFullLocalVideo ? 'Presenter Studio' : 'Live Mirror'}</span>
                </button>
              </>
            )}

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleFullscreen}
            >
              <Minimize2 size={14} />
              <span>Exit Fullscreen (Esc)</span>
            </button>
          </div>
        </div>
      )}

      {/* Quick Action Overlay Buttons */}
      {!isFullscreen && (
        <div className="video-tile-quick-actions">
          <button
            className={`action-pill-btn ${isPinned ? 'active-pin' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              togglePin();
            }}
            title={isPinned ? 'Unpin participant' : 'Pin to stage'}
          >
            {isPinned ? <PinOff size={13} /> : <Pin size={13} />}
          </button>

          {hasVideoTrack && document.pictureInPictureEnabled && (
            <button
              className="action-pill-btn"
              onClick={(e) => {
                e.stopPropagation();
                handlePiP();
              }}
              title="Picture-in-Picture"
            >
              <PictureInPicture size={13} />
            </button>
          )}

          <button
            className="action-pill-btn"
            onClick={(e) => {
              e.stopPropagation();
              handleFullscreen(e);
            }}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
          </button>
        </div>
      )}

      {/* Primary Video Element */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted={true}
        className={`video-element ${participant.isScreenSharing || isScreenTile ? 'video-tile-screen' : ''}`}
        style={
          isPresenterCardActive
            ? {
                position: 'absolute',
                opacity: 0,
                pointerEvents: 'none',
                width: 320,
                height: 180,
                zIndex: -10,
              }
            : { display: isScreenTile || hasVideoTrack ? 'block' : 'none' }
        }
      />

      {/* Local Screen Share Presenter Studio */}
      {isPresenterCardActive ? (
        <div className="local-screenshare-presenter-card">
          <div className="presenter-live-pill">
            <span className="presenter-live-dot" />
            <span>LIVE SCREEN BROADCAST • {screenResolution}</span>
          </div>

          <div className="presenter-icon-pulse">
            <Monitor size={32} />
          </div>

          <div className="presenter-text">
            <h3>You are sharing your screen</h3>
            <p>
              Your screen is visible in high quality to everyone in the room.
            </p>
          </div>

          <div className="presenter-actions">
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={toggleScreenShare}
            >
              <StopCircle size={15} />
              <span>Stop Sharing</span>
            </button>

            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                setShowLocalMiniPreview(!showLocalMiniPreview);
                if (!showLocalMiniPreview) {
                  setTimeout(captureSnapshot, 150);
                }
              }}
              title={showLocalMiniPreview ? 'Hide preview' : 'Preview snapshot'}
            >
              {showLocalMiniPreview ? <EyeOff size={14} /> : <Eye size={14} />}
              <span>{showLocalMiniPreview ? 'Hide Preview' : 'Preview'}</span>
            </button>

            {document.pictureInPictureEnabled && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handlePiP}
                title="Pop out into Picture-in-Picture window"
              >
                <PictureInPicture size={14} />
                <span>PiP</span>
              </button>
            )}

            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ fontSize: 12, color: 'var(--text-muted)' }}
              onClick={() => setShowFullLocalVideo(true)}
              title="View live stream"
            >
              <Tv size={13} />
              <span>Live Mirror</span>
            </button>
          </div>

          {/* Static Snapshot Preview */}
          {showLocalMiniPreview && (
            <div className="presenter-mini-preview-container">
              <canvas ref={snapshotCanvasRef} className="presenter-snapshot-canvas" />
              <div className="presenter-preview-overlay">
                <span className="preview-tag">PREVIEW</span>
                <button
                  type="button"
                  className="preview-refresh-btn"
                  onClick={captureSnapshot}
                  title="Refresh Screen Snapshot"
                >
                  <RefreshCw size={11} />
                  <span>Refresh</span>
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <>

          {/* Avatar Placeholder when video is off */}
          {!hasVideoTrack && !isScreenTile && (
            <div className="video-avatar-placeholder">
              <Avatar
                src={participant.avatarUrl}
                name={participant.displayName || participant.username}
                size={isFeatured ? 96 : 64}
                status={participant.isSpeaking ? 'online' : undefined}
                showStatus={false}
              />
              <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
                {participant.displayName || participant.username}
              </span>
            </div>
          )}

          {/* Connecting indicator for Screen Tile when track is arriving */}
          {!hasVideoTrack && isScreenTile && !isPresenterCardActive && (
            <div className="video-avatar-placeholder" style={{ gap: 12 }}>
              <div className="animate-spin" style={{ color: 'var(--accent)' }}>
                <RefreshCw size={36} />
              </div>
              <span style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>
                Connecting to {screenTitle}…
              </span>
            </div>
          )}
        </>
      )}

      {/* Tile Overlay: Discord-Style User Tag (Bottom-Left Glass Pill) */}
      <div className="video-tile-overlay">
        <div className="video-tile-user-tag" title={statsTooltip}>
          <span
            className="connection-quality-dot"
            style={{ backgroundColor: qualityColor }}
          />
          {participant.isAudioMuted && (
            <span className="user-tag-muted-icon" title="Microphone Muted">
              <MicOff size={12} />
            </span>
          )}
          {(participant.isScreenSharing || isScreenTile) && (
            <Monitor size={13} style={{ color: 'var(--accent)' }} />
          )}
          <span className="user-tag-name truncate">
            {isScreenTile ? screenTitle : (participant.displayName || participant.username)} {isLocal && !isScreenTile && '(You)'}
          </span>

          {/* Discord Per-User Volume Control Button */}
          {!isLocal && !isScreenTile && (
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }} ref={volumePopoverRef}>
              <button
                type="button"
                className="user-tag-volume-btn"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowVolumeSlider(!showVolumeSlider);
                }}
                title={`User Volume: ${currentVol}%`}
                aria-label={`Adjust volume for ${participant.displayName || participant.username}`}
              >
                {currentVol === 0 ? (
                  <VolumeX size={12} style={{ color: 'var(--danger)' }} />
                ) : currentVol < 70 ? (
                  <Volume1 size={12} />
                ) : (
                  <Volume2 size={12} />
                )}
                {currentVol !== 100 && <span style={{ fontSize: 10, marginLeft: 2, fontWeight: 700 }}>{currentVol}%</span>}
              </button>

              {/* Discord-Grade Floating Volume Popover */}
              {showVolumeSlider && (
                <div className="tile-volume-popover" onClick={(e) => e.stopPropagation()}>
                  <div className="tile-volume-header">
                    <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>USER VOLUME</span>
                    <span className="tile-volume-pct">{currentVol}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={200}
                    value={currentVol}
                    onChange={(e) => setUserVolume(participant.userId, Number(e.target.value))}
                    className="tile-volume-range"
                    aria-label="User volume slider"
                  />
                  <div className="tile-volume-actions">
                    <button
                      type="button"
                      className="tile-vol-preset-btn"
                      onClick={() => setUserVolume(participant.userId, currentVol === 0 ? 100 : 0)}
                    >
                      {currentVol === 0 ? 'Unmute' : 'Mute'}
                    </button>
                    <button
                      type="button"
                      className="tile-vol-preset-btn"
                      onClick={() => setUserVolume(participant.userId, 100)}
                    >
                      100%
                    </button>
                    <button
                      type="button"
                      className="tile-vol-preset-btn"
                      onClick={() => setUserVolume(participant.userId, 150)}
                    >
                      150%
                    </button>
                    <button
                      type="button"
                      className="tile-vol-preset-btn"
                      onClick={() => setUserVolume(participant.userId, 200)}
                    >
                      200%
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
});
