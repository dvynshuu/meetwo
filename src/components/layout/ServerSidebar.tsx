import React, { useState } from 'react';
import { Plus, Compass } from 'lucide-react';
import { useServer } from '../../app/providers/ServerContext';
import { useDM } from '../../app/providers/DMContext';
import { useInbox } from '../../app/providers/InboxContext';
import { Tooltip } from '../ui/Tooltip';
import { ServerContextMenu } from '../navigation/ServerContextMenu';
import { Server } from '../../types';

interface ServerSidebarProps {
  viewMode: 'home' | 'server';
  onSelectHome: () => void;
  onSelectServer?: (serverId: string) => void;
  onOpenCreateServer: () => void;
  onOpenInvite?: () => void;
  onOpenCreateChannel?: () => void;
  onOpenSettings?: () => void;
  onOpenChannelBrowser?: () => void;
}

export const ServerSidebar: React.FC<ServerSidebarProps> = ({
  viewMode,
  onSelectHome,
  onSelectServer,
  onOpenCreateServer,
  onOpenInvite = () => {},
  onOpenCreateChannel = () => {},
  onOpenSettings = () => {},
  onOpenChannelBrowser,
}) => {
  const { servers, activeServer, allChannels, selectServer } = useServer();
  const { totalUnreadDMs } = useDM();
  const { unreadMentionCount, unreadByChannel, markAllRead } = useInbox();

  const [contextMenuState, setContextMenuState] = useState<{
    server: Server;
    x: number;
    y: number;
  } | null>(null);

  const isHomeActive = viewMode === 'home';

  const handleServerContextMenu = (e: React.MouseEvent, server: Server) => {
    e.preventDefault();
    setContextMenuState({
      server,
      x: e.clientX,
      y: e.clientY,
    });
  };

  // Compute unread and mention status scoped accurately to each workspace
  const getServerUnreadStats = (serverId: string) => {
    let hasUnread = false;
    let mentionCount = 0;

    for (const [channelId, state] of Object.entries(unreadByChannel)) {
      if (!state || state.count <= 0) continue;
      const chan = allChannels.find((c) => c.id === channelId);
      if (chan && chan.serverId === serverId) {
        hasUnread = true;
        if (state.hasMention) {
          mentionCount += state.count;
        }
      }
    }

    return { hasUnread, mentionCount };
  };

  return (
    <aside className="server-sidebar" aria-label="Workspaces">
      {/* Brand Anchor: Meetwo Home */}
      <Tooltip content="Home & Direct Messages" position="right">
        <button
          className={`brand-anchor ${isHomeActive ? 'active' : ''}`}
          onClick={onSelectHome}
          aria-label="Meetwo Home"
        >
          <div className="server-indicator" />
          <img
            src="/favicon.svg"
            alt="meetwo"
            style={{ width: 24, height: 24, borderRadius: 'var(--radius-xs)' }}
          />

          {/* Unread mention / DM badges */}
          {unreadMentionCount > 0 ? (
            <span className="server-badge-mention" title={`${unreadMentionCount} unread mentions`}>
              {unreadMentionCount}
            </span>
          ) : totalUnreadDMs > 0 ? (
            <span className="server-badge-dm" title={`${totalUnreadDMs} unread direct messages`} />
          ) : null}
        </button>
      </Tooltip>

      <div className="server-divider" />

      {/* Workspace items */}
      {servers.map((server) => {
        const isActive = viewMode === 'server' && activeServer?.id === server.id;
        const { hasUnread, mentionCount } = getServerUnreadStats(server.id);
        const hasUnreads = !isActive && hasUnread;
        const initials = server.name
          .split(' ')
          .map((n) => n[0])
          .slice(0, 2)
          .join('')
          .toUpperCase();

        return (
          <Tooltip key={server.id} content={server.name} position="right">
            <button
              className={`server-item ${isActive ? 'active' : ''} ${hasUnreads ? 'has-unread' : ''}`}
              onClick={() => {
                if (onSelectServer) {
                  onSelectServer(server.id);
                } else {
                  selectServer(server.id);
                }
              }}
              onContextMenu={(e) => handleServerContextMenu(e, server)}
              aria-label={server.name}
              aria-current={isActive ? 'true' : undefined}
            >
              <div className="server-indicator" />
              {server.iconUrl ? (
                <img
                  src={server.iconUrl}
                  alt={server.name}
                  style={{ width: '100%', height: '100%', borderRadius: 'inherit', objectFit: 'cover' }}
                />
              ) : (
                <span>{initials}</span>
              )}
              {mentionCount > 0 && (
                <span className="server-badge-mention" aria-label={`${mentionCount} mentions`}>
                  {mentionCount > 99 ? '99+' : mentionCount}
                </span>
              )}
            </button>
          </Tooltip>
        );
      })}

      {/* Create Workspace Button */}
      <Tooltip content="Add a Server" position="right">
        <button
          className="create-server-btn"
          onClick={onOpenCreateServer}
          aria-label="Add a Server"
        >
          <Plus size={18} />
        </button>
      </Tooltip>

      {/* Explore / Channel Browser Button */}
      {onOpenChannelBrowser && (
        <Tooltip content="Discover Channels" position="right">
          <button
            className="explore-server-btn"
            onClick={onOpenChannelBrowser}
            aria-label="Discover Channels"
          >
            <Compass size={18} />
          </button>
        </Tooltip>
      )}

      {/* Server Right-Click Context Menu */}
      {contextMenuState && (
        <ServerContextMenu
          server={contextMenuState.server}
          x={contextMenuState.x}
          y={contextMenuState.y}
          onClose={() => setContextMenuState(null)}
          onMarkAllRead={markAllRead}
          onOpenInvite={onOpenInvite}
          onOpenCreateChannel={onOpenCreateChannel}
          onOpenSettings={onOpenSettings}
        />
      )}
    </aside>
  );
};
