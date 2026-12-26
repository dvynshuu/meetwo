import React, { useState, useRef, useEffect } from 'react';
import {
  Menu,
  Hash,
  Volume2,
  Video,
  Radio,
  MessagesSquare,
  Megaphone,
  Users,
  Search,
  Bookmark,
  Shield,
  UserPlus,
  MoreHorizontal,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Bell,
  MessageSquare,
  Sparkles,
  Pin,
} from 'lucide-react';
import { useServer } from '../../app/providers/ServerContext';
import { useMedia } from '../../app/providers/MediaContext';
import { useNavigation } from '../../app/providers/NavigationContext';
import { useInbox } from '../../app/providers/InboxContext';
import { useDM } from '../../app/providers/DMContext';
import { useAuth } from '../../app/providers/AuthContext';
import { Tooltip } from '../ui/Tooltip';
import { HomeTab } from './HomeSidebar';
import { PinnedMessagesModal } from '../chat/PinnedMessagesModal';

interface TopAppBarProps {
  viewMode: 'home' | 'server';
  homeTab?: HomeTab;
  onToggleMobileNav: () => void;
  showMemberList: boolean;
  onToggleMemberList: () => void;
  onOpenQuickSwitcher: () => void;
  onOpenCommandPalette: () => void;
  onOpenSearch: () => void;
  onOpenInvite: () => void;
  onOpenSavedMessages: () => void;
  onOpenAuditLogs: () => void;
  onSelectHomeTab?: (tab: HomeTab) => void;
  onNavigateHistory?: (entry: any) => void;
}

export const TopAppBar: React.FC<TopAppBarProps> = ({
  viewMode,
  homeTab = 'dms',
  onToggleMobileNav,
  showMemberList,
  onToggleMemberList,
  onOpenQuickSwitcher,
  onOpenCommandPalette,
  onOpenSearch,
  onOpenInvite,
  onOpenSavedMessages,
  onOpenAuditLogs,
  onSelectHomeTab,
  onNavigateHistory,
}) => {
  const { activeChannel } = useServer();
  const { connectionState, connectionStats } = useMedia();
  const { canGoBack, canGoForward, goBack, goForward } = useNavigation();
  const { unreadMentionCount } = useInbox();
  const { activeConversation } = useDM();
  const { currentUser } = useAuth();

  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform);
  const shortcutLabel = isMac ? '⌘K' : 'Ctrl K';
  const dmOtherUser = activeConversation?.participants.find((p) => p.id !== currentUser?.id) || activeConversation?.participants[0];

  const [showStatusPopover, setShowStatusPopover] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showPinnedMessages, setShowPinnedMessages] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  const handleJumpToMessage = (messageId: string) => {
    const el = document.getElementById(`message-${messageId}`) || document.getElementById(`msg-${messageId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.classList.add('highlight-pulse');
      setTimeout(() => el.classList.remove('highlight-pulse'), 2500);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) {
        setShowStatusPopover(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleBack = () => {
    const dest = goBack();
    if (dest && onNavigateHistory) {
      onNavigateHistory(dest);
    }
  };

  const handleForward = () => {
    const dest = goForward();
    if (dest && onNavigateHistory) {
      onNavigateHistory(dest);
    }
  };

  const renderChannelIcon = () => {
    if (!activeChannel) return null;
    switch (activeChannel.type) {
      case 'stage':
        return <Radio size={16} className="channel-icon" />;
      case 'forum':
        return <MessagesSquare size={16} className="channel-icon" />;
      case 'announcement':
        return <Megaphone size={16} className="channel-icon" />;
      case 'voice':
        return activeChannel.name.toLowerCase().includes('video') ? (
          <Video size={16} className="channel-icon" />
        ) : (
          <Volume2 size={16} className="channel-icon" />
        );
      case 'text':
      default:
        return <Hash size={16} className="channel-icon" />;
    }
  };

  const isConnected = connectionState === 'connected';
  const isReconnecting = connectionState === 'reconnecting';
  const isDegraded = connectionState === 'degraded';
  const isFailed = connectionState === 'failed';
  const connectionLabel = isReconnecting
    ? 'Reconnecting'
    : isFailed
    ? 'Disconnected'
    : isDegraded
    ? 'Degraded'
    : isConnected
    ? connectionStats.rtt !== undefined
      ? `${Math.round(connectionStats.rtt)}ms`
      : 'Connected'
    : 'Online';

  return (
    <header className="top-app-bar">
      {/* Left: Navigation history + Channel/Home title */}
      <div className="top-app-bar-left">
        <button
          className="icon-btn mobile-nav-toggle"
          onClick={onToggleMobileNav}
          aria-label="Toggle navigation drawer"
        >
          <Menu size={18} />
        </button>

        {/* Browser-style Back / Forward Buttons */}
        <div className="history-nav-controls">
          <Tooltip content="Go Back (Alt+Left)">
            <button
              className="icon-btn history-btn"
              onClick={handleBack}
              disabled={!canGoBack}
              aria-label="Go Back"
            >
              <ChevronLeft size={16} />
            </button>
          </Tooltip>

          <Tooltip content="Go Forward (Alt+Right)">
            <button
              className="icon-btn history-btn"
              onClick={handleForward}
              disabled={!canGoForward}
              aria-label="Go Forward"
            >
              <ChevronRight size={16} />
            </button>
          </Tooltip>
        </div>

        <div className="top-bar-divider" />

        {/* Title Content: Dynamic between Home mode and Server mode */}
        {viewMode === 'home' ? (
          <div className="top-app-bar-home-title">
            {homeTab === 'friends' ? (
              <>
                <Users size={16} style={{ color: 'var(--text-muted)' }} />
                <span className="top-app-bar-channel-name">Friends</span>
              </>
            ) : homeTab === 'inbox' ? (
              <>
                <Bell size={16} style={{ color: 'var(--text-muted)' }} />
                <span className="top-app-bar-channel-name">Inbox & Mentions</span>
              </>
            ) : homeTab === 'saved' ? (
              <>
                <Bookmark size={16} style={{ color: 'var(--text-muted)' }} />
                <span className="top-app-bar-channel-name">Saved Messages</span>
              </>
            ) : activeConversation ? (
              <>
                <MessageSquare size={16} style={{ color: 'var(--accent)' }} />
                <span className="top-app-bar-channel-name">
                  {dmOtherUser?.displayName || dmOtherUser?.username || 'Direct Message'}
                </span>
              </>
            ) : (
              <>
                <Sparkles size={16} style={{ color: 'var(--accent)' }} />
                <span className="top-app-bar-channel-name">Home</span>
              </>
            )}
          </div>
        ) : (
          activeChannel && (
            <>
              {renderChannelIcon()}
              <h1 className="top-app-bar-channel-name truncate">
                {activeChannel.name}
              </h1>
              {activeChannel.topic && (
                <span className="top-app-bar-topic truncate" title={activeChannel.topic}>
                  {activeChannel.topic}
                </span>
              )}
            </>
          )
        )}
      </div>

      {/* Right: Authentic Discord Channel Toolbar + Inline Search Box */}
      <div className="top-app-bar-actions">
        {/* Pinned Messages Trigger */}
        {viewMode === 'server' && (
          <Tooltip content="Pinned Messages" position="bottom">
            <button
              className={`icon-btn ${showPinnedMessages ? 'active' : ''}`}
              onClick={() => setShowPinnedMessages(!showPinnedMessages)}
              aria-label="Pinned Messages"
              aria-expanded={showPinnedMessages}
            >
              <Pin size={18} style={{ transform: 'rotate(45deg)' }} />
            </button>
          </Tooltip>
        )}

        {/* Toggle Member List (shown only in server view mode) */}
        {viewMode === 'server' && (
          <Tooltip content={showMemberList ? 'Hide Member List' : 'Show Member List'} position="bottom">
            <button
              className={`icon-btn ${showMemberList ? 'active' : ''}`}
              onClick={onToggleMemberList}
              aria-label="Toggle Member List"
            >
              <Users size={18} />
            </button>
          </Tooltip>
        )}

        {/* Discord-style Compact Search Input Well */}
        <button
          type="button"
          className="discord-header-search"
          onClick={onOpenSearch}
          title="Search messages"
          aria-label="Search messages"
        >
          <span>Search</span>
          <Search size={14} />
        </button>

        {/* Inbox Quick Trigger */}
        <Tooltip content="Inbox" position="bottom">
          <button
            className="icon-btn"
            onClick={() => {
              if (onSelectHomeTab) onSelectHomeTab('inbox');
            }}
            aria-label="Inbox"
            style={{ position: 'relative' }}
          >
            <Bell size={18} />
            {unreadMentionCount > 0 && (
              <span className="topbar-badge-dot" />
            )}
          </button>
        </Tooltip>

        {/* Connection & Quick Switcher tucked neatly into More Options */}
        <div style={{ position: 'relative' }} ref={statusRef}>
          <Tooltip content={`Quick Switcher (${shortcutLabel})`} position="bottom">
            <button
              type="button"
              className="icon-btn"
              onClick={onOpenQuickSwitcher}
              aria-label={`Quick Switcher (${shortcutLabel})`}
            >
              <Sparkles size={17} />
            </button>
          </Tooltip>

          {showStatusPopover && (
            <div className="connection-popover" role="dialog" aria-label="System Health">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <CheckCircle2 size={14} style={{ color: 'var(--status-online)' }} />
                <span style={{ fontSize: 13, fontWeight: 600 }}>Voice & Media Health</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Media State:</span>
                  <span
                    style={{
                      color: isFailed
                        ? 'var(--danger)'
                        : isReconnecting || isDegraded
                        ? 'var(--warning)'
                        : isConnected
                        ? 'var(--status-online)'
                        : 'var(--text-secondary)',
                      fontWeight: 500,
                      textTransform: 'capitalize',
                    }}
                  >
                    {connectionState}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Quality:</span>
                  <span style={{ color: 'var(--text-secondary)', textTransform: 'capitalize' }}>
                    {connectionStats.quality === 'unknown' ? 'Measuring...' : connectionStats.quality}
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Round Trip:</span>
                  <span
                    className="tabular-nums"
                    style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: 11 }}
                  >
                    {connectionStats.rtt !== undefined ? `${Math.round(connectionStats.rtt)}ms` : '—'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Secondary Context Menu */}
        <div style={{ position: 'relative' }} ref={moreMenuRef}>
          <button
            className="icon-btn"
            onClick={() => setShowMoreMenu(!showMoreMenu)}
            title="More Options"
            aria-label="More options"
            aria-expanded={showMoreMenu}
            aria-haspopup="true"
          >
            <MoreHorizontal size={18} />
          </button>

          {showMoreMenu && (
            <div className="top-app-bar-menu" role="menu">
              <button
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenQuickSwitcher();
                }}
                className="dropdown-item"
                role="menuitem"
              >
                <Search size={14} />
                <span>Quick Switcher ({shortcutLabel})</span>
              </button>

              <button
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenSavedMessages();
                }}
                className="dropdown-item"
                role="menuitem"
              >
                <Bookmark size={14} />
                <span>Saved Messages</span>
              </button>

              <button
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenInvite();
                }}
                className="dropdown-item"
                role="menuitem"
              >
                <UserPlus size={14} />
                <span>Invite People</span>
              </button>

              <button
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenAuditLogs();
                }}
                className="dropdown-item"
                role="menuitem"
              >
                <Shield size={14} />
                <span>Audit Logs</span>
              </button>

              <div className="menu-divider" />

              <button
                onClick={() => {
                  setShowMoreMenu(false);
                  setShowStatusPopover(true);
                }}
                className="dropdown-item"
                role="menuitem"
              >
                <span className={`status-indicator-dot ${isReconnecting ? 'reconnecting' : isFailed ? 'disconnected' : ''}`} />
                <span>Connection: {connectionLabel}</span>
              </button>

              <button
                onClick={() => {
                  setShowMoreMenu(false);
                  onOpenCommandPalette();
                }}
                className="dropdown-item"
                role="menuitem"
              >
                <Sparkles size={14} />
                <span>Action Palette</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Pinned Messages Popover Flyout (server channels only) */}
      {viewMode === 'server' && (
        <PinnedMessagesModal
          isOpen={showPinnedMessages}
          onClose={() => setShowPinnedMessages(false)}
          onJumpToMessage={handleJumpToMessage}
        />
      )}
    </header>
  );
};
