import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  Headphones,
  HeadphoneOff,
  Video as VideoIcon,
  VideoOff,
  Monitor,
  Settings,
  PhoneOff,
  ChevronUp,
  Activity,
  Check,
  RefreshCw,
  Smile,
} from 'lucide-react';
import { useMedia } from '../../app/providers/MediaContext';
import { MediaSession } from '../../lib/webrtc/mediaSession';
import { DiagnosticsModal } from './DiagnosticsModal';
import { Tooltip } from '../ui/Tooltip';
import { useViewport } from '../../lib/hooks/useViewport';

interface VideoControlsProps {
  onOpenSettings: () => void;
}

export const VideoControls: React.FC<VideoControlsProps> = ({ onOpenSettings }) => {
  const {
    isAudioMuted,
    isDeafened,
    isVideoMuted,
    isScreenSharing,
    deviceSettings,
    isDiagnosticsOpen,
    closeDiagnostics,
    toggleDiagnostics,
    toggleAudio,
    toggleDeafen,
    toggleVideo,
    toggleScreenShare,
    switchCamera,
    switchMicrophone,
    leaveVoiceRoom,
    sendCallReaction,
  } = useMedia();

  const [showReactionMenu, setShowReactionMenu] = useState(false);
  const reactionMenuRef = useRef<HTMLDivElement>(null);

  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([]);
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([]);
  const [showAudioMenu, setShowAudioMenu] = useState(false);
  const [showVideoMenu, setShowVideoMenu] = useState(false);

  const audioMenuRef = useRef<HTMLDivElement>(null);
  const videoMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const refreshDevices = () => {
      MediaSession.getAvailableDevices().then((devs) => {
        setAudioInputs(devs.audioInputs);
        setVideoInputs(devs.videoInputs);
      });
    };
    refreshDevices();
    navigator.mediaDevices?.addEventListener?.('devicechange', refreshDevices);

    const handleClickOutside = (e: MouseEvent) => {
      if (audioMenuRef.current && !audioMenuRef.current.contains(e.target as Node)) {
        setShowAudioMenu(false);
      }
      if (videoMenuRef.current && !videoMenuRef.current.contains(e.target as Node)) {
        setShowVideoMenu(false);
      }
      if (reactionMenuRef.current && !reactionMenuRef.current.contains(e.target as Node)) {
        setShowReactionMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      navigator.mediaDevices?.removeEventListener?.('devicechange', refreshDevices);
    };
  }, []);

  const { isMobile } = useViewport();

  const handleFlipCamera = () => {
    if (videoInputs.length < 2) return;
    const currentIndex = videoInputs.findIndex((d) => d.deviceId === deviceSettings.videoInputId);
    const nextIndex = (currentIndex + 1) % videoInputs.length;
    switchCamera(videoInputs[nextIndex].deviceId);
  };

  const isAnyMenuOpen = showVideoMenu || showAudioMenu || isDiagnosticsOpen;

  return (
    <div
      className={`video-controls-dock ${isAnyMenuOpen ? 'dock-active' : ''} ${isMobile ? 'mobile-dock' : ''}`}
      id="video-controls"
      role="toolbar"
      aria-label="Call controls"
    >
      {/* 1. Camera Toggle */}
      <div className={`dock-split-wrapper ${showVideoMenu ? 'menu-open' : ''}`} ref={videoMenuRef}>
        <Tooltip content={isVideoMuted ? 'Turn on Camera' : 'Turn off Camera'} position="top">
          <button
            className={`dock-btn ${isVideoMuted ? 'dock-btn-off' : 'dock-btn-active'}`}
            onClick={toggleVideo}
            aria-label={isVideoMuted ? 'Turn on Camera' : 'Turn off Camera'}
          >
            {isVideoMuted ? <VideoOff size={19} /> : <VideoIcon size={19} />}
          </button>
        </Tooltip>
        {!isMobile && (
          <Tooltip content="Camera Settings" position="top" className="dock-arrow-tooltip">
            <button
              type="button"
              className="dock-arrow-btn"
              onClick={() => {
                setShowVideoMenu(!showVideoMenu);
                setShowAudioMenu(false);
              }}
              aria-label="Select camera"
            >
              <ChevronUp size={12} />
            </button>
          </Tooltip>
        )}

        {showVideoMenu && (
          <div className="control-quick-menu">
            <div className="control-quick-menu-header">SELECT CAMERA</div>
            {videoInputs.length === 0 ? (
              <div className="control-quick-menu-empty">No cameras detected</div>
            ) : (
              videoInputs.map((d) => (
                <button
                  key={d.deviceId}
                  className={`control-quick-menu-item ${
                    deviceSettings.videoInputId === d.deviceId ? 'selected' : ''
                  }`}
                  onClick={() => {
                    switchCamera(d.deviceId);
                    setShowVideoMenu(false);
                  }}
                >
                  <span className="truncate">{d.label || `Camera (${d.deviceId.slice(0, 6)})`}</span>
                  {deviceSettings.videoInputId === d.deviceId && <Check size={13} />}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* 1B. Mobile Front/Back Camera Flip */}
      {isMobile && videoInputs.length > 1 && (
        <button
          type="button"
          className="dock-btn dock-btn-active mobile-flip-btn"
          onClick={handleFlipCamera}
          aria-label="Flip Camera (Front/Back)"
          title="Flip Camera"
        >
          <RefreshCw size={18} />
        </button>
      )}

      {/* 2. Screen Sharing */}
      <Tooltip content={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'} position="top">
        <button
          className={`dock-btn ${isScreenSharing ? 'dock-btn-screenshare' : ''}`}
          onClick={toggleScreenShare}
          aria-label={isScreenSharing ? 'Stop Screen Share' : 'Share Screen'}
        >
          <Monitor size={19} />
        </button>
      </Tooltip>

      {/* 3. Microphone Toggle */}
      <div
        className={`dock-split-wrapper ${isAudioMuted ? 'dock-split-danger' : ''} ${showAudioMenu ? 'menu-open' : ''}`}
        ref={audioMenuRef}
      >
        <Tooltip content={isAudioMuted ? 'Unmute Mic' : 'Mute Mic'} position="top">
          <button
            className={`dock-btn ${isAudioMuted ? 'dock-btn-muted-danger' : 'dock-btn-active'}`}
            onClick={toggleAudio}
            aria-label={isAudioMuted ? 'Unmute Mic' : 'Mute Mic'}
          >
            {isAudioMuted ? <MicOff size={19} /> : <Mic size={19} />}
          </button>
        </Tooltip>
        {!isMobile && (
          <Tooltip content="Microphone Settings" position="top" className="dock-arrow-tooltip">
            <button
              type="button"
              className="dock-arrow-btn"
              onClick={() => {
                setShowAudioMenu(!showAudioMenu);
                setShowVideoMenu(false);
              }}
              aria-label="Select microphone"
            >
              <ChevronUp size={12} />
            </button>
          </Tooltip>
        )}

        {showAudioMenu && (
          <div className="control-quick-menu">
            <div className="control-quick-menu-header">SELECT MICROPHONE</div>
            {audioInputs.length === 0 ? (
              <div className="control-quick-menu-empty">No microphones detected</div>
            ) : (
              audioInputs.map((d) => (
                <button
                  key={d.deviceId}
                  className={`control-quick-menu-item ${
                    deviceSettings.audioInputId === d.deviceId ? 'selected' : ''
                  }`}
                  onClick={() => {
                    switchMicrophone(d.deviceId);
                    setShowAudioMenu(false);
                  }}
                >
                  <span className="truncate">{d.label || `Microphone (${d.deviceId.slice(0, 6)})`}</span>
                  {deviceSettings.audioInputId === d.deviceId && <Check size={13} />}
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* 3B. Deafen Toggle */}
      <Tooltip content={isDeafened ? 'Undeafen' : 'Deafen'} position="top">
        <button
          type="button"
          className={`dock-btn ${isDeafened ? 'dock-btn-deafened' : ''}`}
          onClick={toggleDeafen}
          aria-label={isDeafened ? 'Undeafen' : 'Deafen'}
        >
          {isDeafened ? <HeadphoneOff size={19} /> : <Headphones size={19} />}
        </button>
      </Tooltip>

      {/* Reactions Burst Trigger */}
      <div className={`dock-split-wrapper ${showReactionMenu ? 'menu-open' : ''}`} ref={reactionMenuRef}>
        <Tooltip content="Send Live Reaction" position="top">
          <button
            type="button"
            className={`dock-btn ${showReactionMenu ? 'dock-btn-active' : ''}`}
            onClick={() => setShowReactionMenu(!showReactionMenu)}
            aria-label="Send Reaction"
          >
            <Smile size={19} />
          </button>
        </Tooltip>

        {showReactionMenu && (
          <div className="control-quick-menu reaction-quick-menu">
            <div className="control-quick-menu-header">LIVE REACTIONS</div>
            <div className="dock-reaction-palette">
              {['🎉', '❤️', '🔥', '👏', '🚀', '😂', '💯', '👀'].map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  className="dock-reaction-item"
                  onClick={() => {
                    sendCallReaction(emoji);
                    setShowReactionMenu(false);
                  }}
                  title={`React ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 4. Telemetry & Diagnostics */}
      <Tooltip content="Stream Telemetry (Diagnostics)" position="top">
        <button
          type="button"
          className={`dock-btn ${isDiagnosticsOpen ? 'dock-btn-active' : ''}`}
          onClick={toggleDiagnostics}
          aria-label="Stream Diagnostics"
        >
          <Activity size={19} />
        </button>
      </Tooltip>

      {/* 5. Device Settings */}
      <Tooltip content="Voice & Video Settings" position="top">
        <button
          className="dock-btn"
          onClick={onOpenSettings}
          aria-label="Settings"
        >
          <Settings size={19} />
        </button>
      </Tooltip>

      {/* Subtle Separator */}
      <div className="dock-separator" />

      {/* 6. Disconnect Button (Discord Red Pill) */}
      <Tooltip content="Disconnect" position="top">
        <button
          className="dock-disconnect-btn"
          onClick={() => leaveVoiceRoom()}
          aria-label="Disconnect from call"
        >
          <PhoneOff size={18} />
          <span className="dock-disconnect-text">Disconnect</span>
        </button>
      </Tooltip>

      {/* Diagnostics Modal */}
      <DiagnosticsModal isOpen={isDiagnosticsOpen} onClose={closeDiagnostics} />
    </div>
  );
};
