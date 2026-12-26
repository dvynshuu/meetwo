import React, { useState, useEffect, useRef } from 'react';
import { useMedia } from '../../app/providers/MediaContext';
import { useServer } from '../../app/providers/ServerContext';
import { useDM } from '../../app/providers/DMContext';
import { useAuth } from '../../app/providers/AuthContext';
import { VideoGrid } from './VideoGrid';
import { VideoControls } from './VideoControls';
import { ChatContainer } from '../chat/ChatContainer';
import { Tooltip } from '../ui/Tooltip';
import { BottomSheet } from '../ui/BottomSheet';
import { useViewport } from '../../lib/hooks/useViewport';
import { ReactionBurstOverlay } from './ReactionBurstOverlay';
import {
  Users,
  ShieldCheck,
  AlertTriangle,
  RefreshCw,
  X,
  Volume2,
  Info,
  LayoutGrid,
  Maximize2,
  Minimize2,
  MessageSquare,
} from 'lucide-react';

interface VideoRoomProps {
  onOpenSettings: () => void;
}

export const VideoRoom: React.FC<VideoRoomProps> = ({ onOpenSettings }) => {
  const {
    participants,
    activeRoomId,
    joinVoiceRoom,
    connectionState,
    connectionStats,
    productionConfigError,
    reconnectMessage,
    deviceNotification,
    dismissDeviceNotification,
  } = useMedia();
  const { activeChannel } = useServer();
  const { conversations } = useDM();
  const { currentUser } = useAuth();
  const roomContainerRef = useRef<HTMLDivElement>(null);

  const isDmCall = Boolean(activeRoomId && activeRoomId.startsWith('dm-'));
  const dmConversationId = isDmCall ? activeRoomId!.slice(3) : null;
  const dmConversation = dmConversationId ? conversations.find((c) => c.id === dmConversationId) : null;
  const dmOtherUser = dmConversation?.participants.find((p) => p.id !== currentUser?.id) || dmConversation?.participants[0];
  const roomTitle = isDmCall
    ? dmOtherUser?.displayName || dmOtherUser?.username || 'Direct Call'
    : activeChannel?.name || 'Voice Room';

  const [isNoticeDismissed, setIsNoticeDismissed] = useState(() => {
    try {
      return Boolean(sessionStorage.getItem('meetwo_media_notice_dismissed'));
    } catch {
      return false;
    }
  });

  const { isMobile, isLandscape } = useViewport();
  const [viewLayout, setViewLayout] = useState<'grid' | 'focus'>('grid');
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [showStatsPopover, setShowStatsPopover] = useState(false);
  const [isRoomFullscreen, setIsRoomFullscreen] = useState(false);

  const effectiveLayout = isMobile && !isLandscape && viewLayout === 'grid' && participants.length > 1 ? 'focus' : viewLayout;

  const statsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleFullscreenChange = () => {
      setIsRoomFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (statsRef.current && !statsRef.current.contains(e.target as Node)) {
        setShowStatsPopover(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleRoomFullscreen = () => {
    const container = roomContainerRef.current;
    if (!document.fullscreenElement) {
      container?.requestFullscreen?.().catch(() => {
        document.documentElement.requestFullscreen?.().catch(() => {});
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleDismissNotice = () => {
    setIsNoticeDismissed(true);
    try {
      sessionStorage.setItem('meetwo_media_notice_dismissed', '1');
    } catch {}
  };

  const qualityColor =
    connectionStats.quality === 'unknown'
      ? 'var(--text-muted)'
      : connectionStats.quality === 'excellent'
      ? 'var(--status-online)'
      : connectionStats.quality === 'good'
      ? 'var(--sky)'
      : connectionStats.quality === 'fair'
      ? 'var(--status-idle)'
      : 'var(--status-dnd)';

  // If user navigated to a voice channel but hasn't joined yet
  if (!activeRoomId && activeChannel) {
    return (
      <div className="video-room-container" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 16,
            maxWidth: 420,
            textAlign: 'center',
            padding: 32,
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-lg)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-soft)',
              border: '1px solid var(--accent-border)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: 'var(--accent)',
            }}
          >
            <Users size={28} />
          </div>

          <div>
            <h2 style={{ fontSize: 18, fontWeight: 700, margin: '0 0 6px 0', color: 'var(--text-primary)' }}>
              {activeChannel.name}
            </h2>
            <p style={{ color: 'var(--text-muted)', fontSize: 13, margin: 0, lineHeight: 1.5 }}>
              A calm space for voice, video, and screen sharing. Natural voice priority and high fidelity media.
            </p>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: 'var(--status-online)',
              fontWeight: 500,
            }}
          >
            <ShieldCheck size={15} />
            <span>Low-latency peer media ready</span>
          </div>

          <button
            className="btn btn-primary"
            style={{
              padding: '10px 24px',
              fontSize: 13,
              borderRadius: 'var(--radius-sm)',
              marginTop: 4,
            }}
            onClick={() => joinVoiceRoom(activeChannel.id, false, true)}
          >
            Join Room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={roomContainerRef} className={`video-room-container ${isChatOpen && !isDmCall ? 'with-chat' : ''}`}>
      {/* Real-time Call Emoji Reaction Bursts */}
      <ReactionBurstOverlay />

      {/* Device State Change Toast Notification */}
      {deviceNotification && (
        <div
          className="device-notification-toast"
          style={{
            position: 'absolute',
            top: 56,
            right: 20,
            zIndex: 'var(--z-toast)' as any,
            background: 'var(--bg-overlay)',
            border: '1px solid var(--border-medium)',
            borderRadius: 'var(--radius-md)',
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            boxShadow: 'var(--shadow-lg)',
            fontSize: 13,
          }}
        >
          <Volume2 size={15} style={{ color: 'var(--accent)' }} />
          <span>
            {deviceNotification.kind === 'audio' ? 'Microphone' : 'Camera'}{' '}
            {deviceNotification.action === 'disconnected'
              ? 'unplugged. Switched to fallback device.'
              : 'reconnected and active.'}
          </span>
          <button
            type="button"
            className="icon-btn"
            style={{ width: 20, height: 20, padding: 0 }}
            onClick={dismissDeviceNotification}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Network Reconnection Banner */}
      {reconnectMessage && (
        <div
          className="reconnection-banner"
          style={{
            background: connectionState === 'failed' ? 'var(--danger)' : 'var(--warning)',
            color: connectionState === 'failed' ? 'var(--on-primary)' : 'var(--warning-ink)',
            padding: '6px 14px',
            fontSize: 12,
            fontWeight: 600,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
          }}
        >
          <RefreshCw size={13} className={connectionState !== 'failed' ? 'spinning' : ''} />
          <span>{reconnectMessage}</span>
        </div>
      )}

      {/* Production Configuration / Media Mode Banner */}
      {productionConfigError && !isNoticeDismissed && (
        <div
          className={`production-config-error-banner ${
            productionConfigError.startsWith('Notice:') ? 'banner-notice' : 'banner-error'
          }`}
          style={{
            margin: '8px 12px 0 12px',
            padding: '8px 12px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border-subtle)',
            fontSize: 12,
            display: 'flex',
            alignItems: 'center',
            gap: 10,
          }}
        >
          {productionConfigError.startsWith('Notice:') ? (
            <Info size={16} style={{ color: 'var(--sky)', flexShrink: 0 }} />
          ) : (
            <AlertTriangle size={16} style={{ color: 'var(--danger)', flexShrink: 0 }} />
          )}
          <div style={{ flex: 1 }}>
            <span style={{ fontWeight: 600, marginRight: 6 }}>
              {productionConfigError.startsWith('Notice:')
                ? 'Direct WebRTC Engine:'
                : 'SFU Notice:'}
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>{productionConfigError}</span>
          </div>
          {productionConfigError.startsWith('Notice:') && (
            <button
              onClick={handleDismissNotice}
              className="icon-btn"
              style={{ width: 20, height: 20 }}
              title="Dismiss"
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {/* Discord-Style Call Header */}
      <header className="video-room-header">
        <div className="video-room-header-left">
          <div className="voice-channel-icon-badge">
            <Volume2 size={16} />
          </div>
          <span className="voice-channel-header-name truncate">
            {roomTitle}
          </span>
          <span className="voice-participant-chip">
            <Users size={12} />
            <span>{participants.length}</span>
          </span>
        </div>

        <div className="video-room-header-right">
          {/* View Mode Switcher (Grid vs Focus) */}
          <Tooltip content={viewLayout === 'grid' ? 'Speaker Focus View' : 'Grid View'} position="bottom">
            <button
              type="button"
              className={`video-header-btn ${viewLayout === 'focus' ? 'active' : ''}`}
              onClick={() => setViewLayout((prev) => (prev === 'grid' ? 'focus' : 'grid'))}
              aria-label="Toggle View Layout"
            >
              {viewLayout === 'grid' ? <LayoutGrid size={16} /> : <Maximize2 size={16} />}
            </button>
          </Tooltip>

          {/* In-Call Text Chat Toggle (Server voice channels) */}
          {!isDmCall && (
            <Tooltip content={isChatOpen ? 'Hide Text Chat' : 'Show Text Chat'} position="bottom">
              <button
                type="button"
                className={`video-header-btn ${isChatOpen ? 'active' : ''}`}
                onClick={() => setIsChatOpen((prev) => !prev)}
                aria-label="Toggle Text Chat"
              >
                <MessageSquare size={16} />
              </button>
            </Tooltip>
          )}

          {/* Connection Health Badge & Popover */}
          <div style={{ position: 'relative' }} ref={statsRef}>
            <Tooltip content="Connection Telemetry" position="bottom">
              <button
                type="button"
                className={`video-header-ping-badge ${connectionState}`}
                onClick={() => setShowStatsPopover(!showStatsPopover)}
                aria-label="Stream Connection Status"
              >
                <span className="ping-dot" style={{ backgroundColor: qualityColor }} />
                <span className="ping-label">
                  {connectionStats.rtt !== undefined
                    ? `${connectionStats.rtt}ms`
                    : connectionState === 'connected'
                    ? 'Connected'
                    : 'Connecting...'}
                </span>
              </button>
            </Tooltip>

            {showStatsPopover && (
              <div className="webrtc-telemetry-popover header-popover">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-secondary)', letterSpacing: '0.04em' }}>
                    VOICE & VIDEO TELEMETRY
                  </span>
                  <span
                    style={{
                      fontSize: 10,
                      padding: '2px 6px',
                      borderRadius: 'var(--radius-xs)',
                      background: 'var(--accent-soft)',
                      color: 'var(--accent)',
                      fontWeight: 700,
                    }}
                  >
                    {connectionStats.quality.toUpperCase()}
                  </span>
                </div>

                <div className="telemetry-grid">
                  <div className="telemetry-item">
                    <span className="label">ROUND-TRIP</span>
                    <span className="val tabular-nums" style={{ color: qualityColor }}>
                      {connectionStats.rtt !== undefined ? `${Math.round(connectionStats.rtt)} ms` : '—'}
                    </span>
                  </div>
                  <div className="telemetry-item">
                    <span className="label">PACKET LOSS</span>
                    <span className="val tabular-nums">
                      {connectionStats.packetLoss !== undefined ? `${connectionStats.packetLoss}%` : '—'}
                    </span>
                  </div>
                  <div className="telemetry-item">
                    <span className="label">JITTER</span>
                    <span className="val tabular-nums">
                      {connectionStats.jitter !== undefined ? `${connectionStats.jitter} ms` : '—'}
                    </span>
                  </div>
                  <div className="telemetry-item">
                    <span className="label">BITRATE</span>
                    <span className="val tabular-nums">
                      {connectionStats.bitrate !== undefined
                        ? connectionStats.bitrate >= 1000
                          ? `${(connectionStats.bitrate / 1000).toFixed(1)} Mbps`
                          : `${Math.round(connectionStats.bitrate)} kbps`
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Fullscreen Call Button */}
          <Tooltip content={isRoomFullscreen ? 'Exit Fullscreen' : 'Fullscreen Call'} position="bottom">
            <button
              type="button"
              className="video-header-btn"
              onClick={toggleRoomFullscreen}
              aria-label="Fullscreen"
            >
              {isRoomFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
            </button>
          </Tooltip>
        </div>
      </header>

      {/* Main Video Room Body (Stage + Collapsible In-Call Chat) */}
      <div className="video-room-body">
        <div className="video-room-stage">
          <VideoGrid
            participants={participants}
            viewLayout={effectiveLayout}
          />
          <VideoControls onOpenSettings={onOpenSettings} />
        </div>

        {/* In-Call Text Chat: Mobile BottomSheet or Desktop Side Drawer (server channels) */}
        {!isDmCall && (isMobile ? (
          <BottomSheet
            isOpen={isChatOpen}
            onClose={() => setIsChatOpen(false)}
            title="In-Call Text Chat"
            maxHeight="85vh"
          >
            <div style={{ height: '70vh', display: 'flex', flexDirection: 'column' }}>
              <ChatContainer />
            </div>
          </BottomSheet>
        ) : (
          isChatOpen && (
            <aside className="video-in-call-chat" aria-label="In-Call Text Chat">
              <div className="video-chat-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <MessageSquare size={14} style={{ color: 'var(--accent)' }} />
                  <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                    Text Chat
                  </span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setIsChatOpen(false)}
                  title="Close Text Chat"
                  style={{ width: 24, height: 24, padding: 0 }}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="video-chat-body">
                <ChatContainer />
              </div>
            </aside>
          )
        ))}
      </div>
    </div>
  );
};
