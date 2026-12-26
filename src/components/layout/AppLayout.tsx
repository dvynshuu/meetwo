import React, { useState, useEffect, Suspense, lazy } from 'react';
import { ServerSidebar } from './ServerSidebar';
import { ChannelSidebar } from './ChannelSidebar';
import { HomeSidebar, HomeTab } from './HomeSidebar';
import { TopAppBar } from './TopAppBar';
import { MemberList } from './MemberList';
import { ChatContainer } from '../chat/ChatContainer';
import { HomeView } from '../home/HomeView';
import { useServer } from '../../app/providers/ServerContext';
import { useMedia } from '../../app/providers/MediaContext';
import { useNavigation } from '../../app/providers/NavigationContext';
import { useDM } from '../../app/providers/DMContext';
import { useAuth } from '../../app/providers/AuthContext';
import { AuthScreen } from '../../features/auth/AuthScreen';
import { NavigationEntry } from '../../types';
import { useViewport } from '../../lib/hooks/useViewport';
import { MobileBottomNav, MobileTab } from './MobileBottomNav';
import { MobileHeader } from './MobileHeader';
import { MiniCallBar } from './MiniCallBar';
import { MobileDMList } from '../home/MobileDMList';
import { DMConversationView } from '../home/DMConversationView';
import { BottomSheet } from '../ui/BottomSheet';

// Code-split dynamic views and modals via lazy loading to optimize initial payload and TTI
const VideoRoom = lazy(() => import('../video/VideoRoom').then((m) => ({ default: m.VideoRoom })));
const StageRoom = lazy(() => import('../video/StageRoom').then((m) => ({ default: m.StageRoom })));
const ForumContainer = lazy(() => import('../forum/ForumContainer').then((m) => ({ default: m.ForumContainer })));
const SavedMessagesDrawer = lazy(() => import('../chat/SavedMessagesDrawer').then((m) => ({ default: m.SavedMessagesDrawer })));
const CreateServerModal = lazy(() => import('../servers/CreateServerModal').then((m) => ({ default: m.CreateServerModal })));
const CreateChannelModal = lazy(() => import('../servers/CreateChannelModal').then((m) => ({ default: m.CreateChannelModal })));
const SettingsModal = lazy(() => import('../settings/SettingsModal').then((m) => ({ default: m.SettingsModal })));
const CommandPalette = lazy(() => import('../navigation/CommandPalette').then((m) => ({ default: m.CommandPalette })));
const QuickSwitcher = lazy(() => import('../navigation/QuickSwitcher').then((m) => ({ default: m.QuickSwitcher })));
const GlobalSearchModal = lazy(() => import('../navigation/GlobalSearchModal').then((m) => ({ default: m.GlobalSearchModal })));
const ServerInviteModal = lazy(() => import('../servers/ServerInviteModal').then((m) => ({ default: m.ServerInviteModal })));
const InviteAcceptModal = lazy(() => import('../servers/InviteAcceptModal').then((m) => ({ default: m.InviteAcceptModal })));
const AuditLogModal = lazy(() => import('../servers/AuditLogModal').then((m) => ({ default: m.AuditLogModal })));
const ChannelBrowserModal = lazy(() => import('../servers/ChannelBrowserModal').then((m) => ({ default: m.ChannelBrowserModal })));
const ServerOnboardingModal = lazy(() => import('../servers/ServerOnboardingModal').then((m) => ({ default: m.ServerOnboardingModal })));
const WorkspaceSheet = lazy(() => import('../navigation/WorkspaceSheet').then((m) => ({ default: m.WorkspaceSheet })));
const ChannelSheet = lazy(() => import('../navigation/ChannelSheet').then((m) => ({ default: m.ChannelSheet })));
const MobileSettingsSheet = lazy(() => import('../settings/MobileSettingsSheet').then((m) => ({ default: m.MobileSettingsSheet })));
const MobileSearchView = lazy(() => import('../navigation/MobileSearchView').then((m) => ({ default: m.MobileSearchView })));

export const AppLayout: React.FC = () => {
  const { activeServer, activeChannel, channels, selectServer, selectChannel } = useServer();
  const { activeRoomId, toggleAudio, toggleVideo } = useMedia();
  const { currentUser, isLoading: isAuthLoading, isDemoMode } = useAuth();
  const { pushNavigation, goBack, goForward } = useNavigation();
  const { selectConversation, activeConversationId } = useDM();

  // Primary view mode: 'home' (DMs, friends, inbox) or 'server' (workspaces & channels)
  const [viewMode, setViewMode] = useState<'home' | 'server'>('home');
  const [homeTab, setHomeTab] = useState<HomeTab>('dms');

  // Mobile layout state
  const { isMobile, isKeyboardOpen } = useViewport();
  const [mobileTab, setMobileTab] = useState<MobileTab>('home');
  const [workspaceSheetOpen, setWorkspaceSheetOpen] = useState(false);
  const [channelSheetOpen, setChannelSheetOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSettingsOpen, setMobileSettingsOpen] = useState(false);
  const [mobileMemberListOpen, setMobileMemberListOpen] = useState(false);

  const [showMemberList, setShowMemberList] = useState(true);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [channelSidebarCollapsed, setChannelSidebarCollapsed] = useState(false);

  // Modals & Drawers state
  const [quickSwitcherOpen, setQuickSwitcherOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [createServerOpen, setCreateServerOpen] = useState(false);
  const [createChannelOpen, setCreateChannelOpen] = useState(false);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | undefined>(undefined);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [globalSearchOpen, setGlobalSearchOpen] = useState(false);
  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [savedMessagesOpen, setSavedMessagesOpen] = useState(false);
  const [auditLogOpen, setAuditLogOpen] = useState(false);
  const [channelBrowserOpen, setChannelBrowserOpen] = useState(false);
  const [serverOnboardingOpen, setServerOnboardingOpen] = useState(false);
  const [pendingInvite, setPendingInvite] = useState<{ code: string; encodedData?: string | null } | null>(null);

  // URL Routing detection for invites, channels (/channels/:serverId/:channelId), and DMs (/dm/:conversationId)
  useEffect(() => {
    const handleUrlRoute = () => {
      const pathname = window.location.pathname;
      const searchParams = new URLSearchParams(window.location.search);
      const hash = window.location.hash;

      // 1. Check for invite link
      let inviteCode: string | null = null;
      let encodedData = searchParams.get('d') || searchParams.get('data');

      const pathMatch = pathname.match(/\/invite\/([a-zA-Z0-9_-]+)/i);
      if (pathMatch && pathMatch[1]) {
        inviteCode = pathMatch[1];
      } else if (searchParams.get('invite')) {
        inviteCode = searchParams.get('invite');
      } else if (hash.includes('/invite/')) {
        const hashMatch = hash.match(/\/invite\/([a-zA-Z0-9_-]+)/i);
        if (hashMatch && hashMatch[1]) {
          inviteCode = hashMatch[1];
        }
      }

      if (inviteCode) {
        setPendingInvite({ code: inviteCode, encodedData });
        return;
      }

      // 2. Check for DM link: /dm/:conversationId or #/dm/:conversationId
      const dmMatch = pathname.match(/\/dm\/([a-zA-Z0-9_-]+)/i) || hash.match(/#\/dm\/([a-zA-Z0-9_-]+)/i);
      if (dmMatch && dmMatch[1]) {
        const convoId = dmMatch[1];
        setViewMode('home');
        setHomeTab('dms');
        selectConversation(convoId);
        return;
      }

      // 3. Check for channel link: /channels/:serverId/:channelId or /channels/:serverId/:channelId/:messageId
      const chanMatch =
        pathname.match(/\/channels\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)(?:\/([a-zA-Z0-9_-]+))?/i) ||
        hash.match(/#\/channels\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_-]+)(?:\/([a-zA-Z0-9_-]+))?/i);
      if (chanMatch && chanMatch[1] && chanMatch[2]) {
        const sId = chanMatch[1];
        const cId = chanMatch[2];
        const mId = chanMatch[3];
        selectServer(sId);
        selectChannel(cId);
        setViewMode('server');

        if (mId) {
          setTimeout(() => {
            const el = document.getElementById(`message-${mId}`) || document.getElementById(`msg-${mId}`);
            if (el) {
              el.scrollIntoView({ behavior: 'smooth', block: 'center' });
              el.style.transition = 'background-color 0.4s ease';
              el.style.backgroundColor = 'var(--accent-soft)';
              setTimeout(() => {
                el.style.backgroundColor = '';
              }, 3000);
            }
          }, 800);
        }
        return;
      }

      // 4. Check for forum post link: /forum/:postId or #/forum/:postId
      const forumMatch = pathname.match(/\/forum\/([a-zA-Z0-9_-]+)/i) || hash.match(/#\/forum\/([a-zA-Z0-9_-]+)/i);
      if (forumMatch && forumMatch[1]) {
        const postId = forumMatch[1];
        window.dispatchEvent(new CustomEvent('meetwo:open-forum-post', { detail: { postId } }));
      }
    };

    handleUrlRoute();

    window.addEventListener('popstate', handleUrlRoute);
    window.addEventListener('hashchange', handleUrlRoute);

    // Custom in-app event to trigger invite acceptance modal
    const handleCustomInvite = (e: any) => {
      if (e.detail?.code) {
        setPendingInvite({ code: e.detail.code, encodedData: e.detail.encodedData });
      }
    };
    window.addEventListener('meetwo:open-invite', handleCustomInvite);

    return () => {
      window.removeEventListener('popstate', handleUrlRoute);
      window.removeEventListener('hashchange', handleUrlRoute);
      window.removeEventListener('meetwo:open-invite', handleCustomInvite);
    };
  }, []);

  // Push navigation entry and synchronize URL on channel selection
  useEffect(() => {
    if (activeChannel && viewMode === 'server') {
      pushNavigation({
        id: activeChannel.id,
        type: 'channel',
        name: activeChannel.name,
        serverId: activeChannel.serverId,
        channelId: activeChannel.id,
      });

      try {
        const targetPath = `/channels/${activeChannel.serverId}/${activeChannel.id}`;
        if (window.location.pathname !== targetPath && !window.location.pathname.startsWith('/invite')) {
          window.history.replaceState({}, '', targetPath);
        }
      } catch {}
    }
  }, [activeChannel?.id, viewMode]);

  // Synchronize URL on DM selection
  useEffect(() => {
    if (viewMode === 'home' && homeTab === 'dms' && activeConversationId) {
      try {
        const targetPath = `/dm/${activeConversationId}`;
        if (window.location.pathname !== targetPath && !window.location.pathname.startsWith('/invite')) {
          window.history.replaceState({}, '', targetPath);
        }
      } catch {}
    }
  }, [viewMode, homeTab, activeConversationId]);

  // Only show onboarding if the user explicitly joined a brand-new server (not on auto-switch)
  useEffect(() => {
    if (activeServer && activeServer.id && activeServer.ownerId === currentUser?.id) {
      try {
        localStorage.setItem(`mw:onboarded:${activeServer.id}`, '1');
      } catch {}
    }
  }, [activeServer?.id, activeServer?.ownerId, currentUser?.id]);

  // Hydrate persisted Appearance preferences (theme & density)
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('mw:theme') || 'dark';
      const savedDensity = localStorage.getItem('mw:density') || 'comfortable';
      document.documentElement.setAttribute('data-theme', savedTheme);
      document.documentElement.setAttribute('data-density', savedDensity);
    } catch {}
  }, []);

  // Global Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Shift+K: Command Palette (Actions)
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
        return;
      }

      // Ctrl+K / Cmd+K: Quick Switcher (Navigation)
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setQuickSwitcherOpen((prev) => !prev);
        return;
      }

      // Ctrl+D: Toggle mic
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'd' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        toggleAudio();
        return;
      }

      // Ctrl+E: Toggle camera
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'e' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault();
        toggleVideo();
        return;
      }

      // Ctrl+, / Cmd+,: Open Settings
      if ((e.ctrlKey || e.metaKey) && e.key === ',') {
        e.preventDefault();
        if (isMobile) setMobileSettingsOpen((prev) => !prev);
        else setSettingsOpen((prev) => !prev);
        return;
      }

      // Alt+Left: History Back
      if (e.altKey && e.key === 'ArrowLeft') {
        e.preventDefault();
        const dest = goBack();
        if (dest) handleNavigateHistory(dest);
        return;
      }

      // Alt+Right: History Forward
      if (e.altKey && e.key === 'ArrowRight') {
        e.preventDefault();
        const dest = goForward();
        if (dest) handleNavigateHistory(dest);
        return;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [toggleAudio, toggleVideo, goBack, goForward]);

  const handleNavigateHistory = (entry: NavigationEntry) => {
    if (entry.type === 'dm' && entry.conversationId) {
      setViewMode('home');
      setHomeTab('dms');
      selectConversation(entry.conversationId);
    } else if (entry.type === 'channel' && entry.channelId) {
      if (entry.serverId) selectServer(entry.serverId);
      selectChannel(entry.channelId);
      setViewMode('server');
    } else if (entry.type === 'server' && entry.serverId) {
      selectServer(entry.serverId);
      setViewMode('server');
    }
  };

  const handleOpenCreateChannel = (categoryId?: string) => {
    setSelectedCategoryId(categoryId);
    setCreateChannelOpen(true);
  };

  const isStageView = viewMode === 'server' && activeChannel?.type === 'stage';
  const isForumView = viewMode === 'server' && activeChannel?.type === 'forum';
  const isDmCallActive = Boolean(
    viewMode === 'home' &&
      homeTab === 'dms' &&
      activeConversationId &&
      activeRoomId === `dm-${activeConversationId}`
  );
  const isVoiceView =
    (viewMode === 'server' &&
      (activeChannel?.type === 'voice' ||
        Boolean(activeRoomId && activeChannel && activeRoomId === activeChannel.id))) ||
    isDmCallActive;

  if (isAuthLoading) {
    return (
      <div
        style={{
          display: 'flex',
          minHeight: '100vh',
          width: '100vw',
          background: 'var(--bg-app)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 16 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent-subtle)',
              border: '1px solid var(--border-accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <img src="/favicon.svg" alt="Meetwo" style={{ width: 30, height: 30 }} />
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-muted)', letterSpacing: '0.04em' }}>
            Starting Meetwo...
          </span>
        </div>
      </div>
    );
  }

  if (!currentUser && !isDemoMode) {
    return <AuthScreen />;
  }

  // ====================================================================
  // MOBILE-FIRST APPLICATION VIEWPORT (< 768px)
  // ====================================================================
  if (isMobile) {
    return (
      <div className={`app-container mobile-layout-root ${isKeyboardOpen ? 'keyboard-open' : ''}`}>
        {/* Mobile Header (Hidden in Fullscreen Voice/Stage views) */}
        {!isVoiceView && !isStageView && (
          <MobileHeader
            mobileTab={mobileTab}
            viewMode={viewMode}
            onOpenChannelSheet={() => setChannelSheetOpen(true)}
            onOpenWorkspaceSheet={() => setWorkspaceSheetOpen(true)}
            onOpenSearch={() => setMobileSearchOpen(true)}
            onOpenMemberList={() => setMobileMemberListOpen(true)}
            onBackFromDM={() => selectConversation(null)}
            onOpenSettings={() => setMobileSettingsOpen(true)}
          />
        )}

        {/* Mobile Main Body */}
        <main className={`mobile-main-body ${isVoiceView || isStageView ? 'mobile-fullscreen-view' : ''}`}>
          {mobileTab === 'home' ? (
            <HomeView
              activeTab={homeTab}
              onSelectTab={setHomeTab}
              onNavigateToChannel={(serverId, channelId) => {
                selectServer(serverId);
                selectChannel(channelId);
                setViewMode('server');
                setMobileTab('spaces');
              }}
              onSelectServer={(serverId) => {
                selectServer(serverId);
                setViewMode('server');
                setMobileTab('spaces');
              }}
              onOpenCreateServer={() => setCreateServerOpen(true)}
              onNavigateToDestination={(dest) => {
                handleNavigateHistory(dest);
                if (dest.type === 'dm') setMobileTab('dms');
                else setMobileTab('spaces');
              }}
              onOpenQuickSwitcher={() => setMobileSearchOpen(true)}
              onOpenSavedMessages={() => setSavedMessagesOpen(true)}
            />
          ) : mobileTab === 'dms' ? (
            isDmCallActive ? (
              <Suspense fallback={<div className="loading-state-screen" style={{ minHeight: 200 }} />}>
                <VideoRoom onOpenSettings={() => setMobileSettingsOpen(true)} />
              </Suspense>
            ) : activeConversationId ? (
              <DMConversationView conversationId={activeConversationId} />
            ) : (
              <MobileDMList onStartNewDM={() => setMobileSearchOpen(true)} />
            )
          ) : mobileTab === 'inbox' ? (
            <div className="mobile-tab-view">
              <HomeView
                activeTab="inbox"
                onSelectTab={setHomeTab}
                onNavigateToChannel={(serverId, channelId) => {
                  selectServer(serverId);
                  selectChannel(channelId);
                  setViewMode('server');
                  setMobileTab('spaces');
                }}
                onSelectServer={(serverId) => {
                  selectServer(serverId);
                  setViewMode('server');
                  setMobileTab('spaces');
                }}
                onOpenCreateServer={() => setCreateServerOpen(true)}
                onNavigateToDestination={handleNavigateHistory}
                onOpenQuickSwitcher={() => setMobileSearchOpen(true)}
                onOpenSavedMessages={() => setSavedMessagesOpen(true)}
              />
            </div>
          ) : (
            /* mobileTab === 'spaces' or channel view */
            <Suspense fallback={<div className="loading-state-screen" style={{ minHeight: 200 }} />}>
              {isStageView ? (
                <StageRoom onOpenSettings={() => setMobileSettingsOpen(true)} />
              ) : isForumView ? (
                <ForumContainer />
              ) : isVoiceView ? (
                <VideoRoom onOpenSettings={() => setMobileSettingsOpen(true)} />
              ) : (
                <ChatContainer />
              )}
            </Suspense>
          )}
        </main>

        {/* Persistent Mini Call Bar (hidden while typing to maximize viewport) */}
        {!isKeyboardOpen && (
          <MiniCallBar
            onReturnToCall={() => {
              if (activeRoomId?.startsWith('dm-')) {
                setViewMode('home');
                setHomeTab('dms');
                setMobileTab('dms');
                selectConversation(activeRoomId.slice(3));
              } else {
                setViewMode('server');
                setMobileTab('spaces');
              }
            }}
            isFullCallViewActive={isVoiceView || isStageView}
          />
        )}

        {/* Bottom Navigation Bar (hidden during active virtual keyboard to give full height to chat) */}
        {!isKeyboardOpen && (
          <MobileBottomNav
            activeTab={mobileTab}
            onSelectTab={(tab) => {
              if (tab === 'profile') {
                setMobileSettingsOpen(true);
              } else {
                setMobileTab(tab);
                if (tab === 'home') {
                  setViewMode('home');
                } else if (tab === 'dms') {
                  setViewMode('home');
                  setHomeTab('dms');
                } else if (tab === 'spaces') {
                  setViewMode('server');
                } else if (tab === 'inbox') {
                  setViewMode('home');
                  setHomeTab('inbox');
                }
              }
            }}
          />
        )}

        {/* Mobile Modals & Sheets (Lazy Loaded) */}
        <Suspense fallback={null}>
          <WorkspaceSheet
            isOpen={workspaceSheetOpen}
            onClose={() => setWorkspaceSheetOpen(false)}
            viewMode={viewMode}
            onSelectHome={() => {
              setViewMode('home');
              setMobileTab('home');
            }}
            onSelectServer={(sId) => {
              selectServer(sId);
              setViewMode('server');
              setMobileTab('spaces');
            }}
            onOpenCreateServer={() => setCreateServerOpen(true)}
          />

          <ChannelSheet
            isOpen={channelSheetOpen}
            onClose={() => setChannelSheetOpen(false)}
            onOpenCreateChannel={() => handleOpenCreateChannel()}
            onOpenWorkspaceSheet={() => {
              setChannelSheetOpen(false);
              setWorkspaceSheetOpen(true);
            }}
          />

          <MobileSearchView
            isOpen={mobileSearchOpen}
            onClose={() => setMobileSearchOpen(false)}
            onNavigateToDM={(convoId) => {
              setViewMode('home');
              setMobileTab('dms');
              selectConversation(convoId);
            }}
            onNavigateToServerChannel={(sId, cId) => {
              selectServer(sId);
              selectChannel(cId);
              setViewMode('server');
              setMobileTab('spaces');
            }}
            onNavigateToServer={(sId) => {
              selectServer(sId);
              setViewMode('server');
              setMobileTab('spaces');
            }}
          />

          <BottomSheet
            isOpen={mobileMemberListOpen}
            onClose={() => setMobileMemberListOpen(false)}
            title="Members"
            maxHeight="80vh"
          >
            <div className="mobile-member-sheet-wrap">
              <MemberList />
            </div>
          </BottomSheet>

          <MobileSettingsSheet
            isOpen={mobileSettingsOpen}
            onClose={() => setMobileSettingsOpen(false)}
          />

          <CreateServerModal
            isOpen={createServerOpen}
            onClose={() => setCreateServerOpen(false)}
            onCreated={(newServer) => {
              selectServer(newServer.id);
              setViewMode('server');
              setMobileTab('spaces');
            }}
          />

          <CreateChannelModal
            isOpen={createChannelOpen}
            onClose={() => {
              setCreateChannelOpen(false);
              setSelectedCategoryId(undefined);
            }}
            defaultCategoryId={selectedCategoryId}
          />

          <InviteAcceptModal
            isOpen={Boolean(pendingInvite)}
            inviteCode={pendingInvite?.code || ''}
            encodedData={pendingInvite?.encodedData}
            onClose={() => {
              setPendingInvite(null);
              if (window.location.pathname.startsWith('/invite/')) {
                window.history.replaceState({}, '', '/');
              }
            }}
            onSuccess={(server, channelId) => {
              setPendingInvite(null);
              setViewMode('server');
              setMobileTab('spaces');
              selectServer(server.id, server);
              if (channelId) {
                selectChannel(channelId);
              }
              if (window.location.pathname.startsWith('/invite/')) {
                window.history.replaceState({}, '', '/');
              }
            }}
          />

          <SavedMessagesDrawer
            isOpen={savedMessagesOpen}
            onClose={() => setSavedMessagesOpen(false)}
          />
        </Suspense>
      </div>
    );
  }

  // ====================================================================
  // DESKTOP APPLICATION VIEWPORT (>= 768px)
  // ====================================================================
  return (
    <div className={`app-container ${mobileNavOpen ? 'sidebar-open' : ''}`}>
      {/* Mobile Backdrop */}
      <div className="mobile-overlay" onClick={() => setMobileNavOpen(false)} />

      {/* 1. Server Sidebar Rail */}
      <ServerSidebar
        viewMode={viewMode}
        onSelectHome={() => {
          setViewMode('home');
          setMobileNavOpen(false);
        }}
        onSelectServer={(serverId) => {
          selectServer(serverId);
          setViewMode('server');
          setMobileNavOpen(false);
        }}
        onOpenCreateServer={() => setCreateServerOpen(true)}
        onOpenInvite={() => setInviteModalOpen(true)}
        onOpenCreateChannel={() => handleOpenCreateChannel()}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenChannelBrowser={() => setChannelBrowserOpen(true)}
      />

      {/* 2. Channel Sidebar Rail or Home Sidebar Rail */}
      {viewMode === 'home' ? (
        <HomeSidebar
          activeTab={homeTab}
          onSelectTab={(tab) => {
            setHomeTab(tab);
            setMobileNavOpen(false);
          }}
          onOpenSettings={() => setSettingsOpen(true)}
          onReturnToCall={() => {
            if (activeRoomId?.startsWith('dm-')) {
              setViewMode('home');
              setHomeTab('dms');
              selectConversation(activeRoomId.slice(3));
            } else {
              setViewMode('server');
            }
          }}
          onStartNewDM={() => setQuickSwitcherOpen(true)}
        />
      ) : (
        <ChannelSidebar
          onOpenCreateChannel={handleOpenCreateChannel}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenInvite={() => setInviteModalOpen(true)}
          onOpenChannelBrowser={() => setChannelBrowserOpen(true)}
          onReturnToCall={() => {
            if (activeRoomId?.startsWith('dm-')) {
              setViewMode('home');
              setHomeTab('dms');
              selectConversation(activeRoomId.slice(3));
            } else {
              setViewMode('server');
            }
          }}
          isCollapsed={channelSidebarCollapsed}
          onToggleCollapse={() => setChannelSidebarCollapsed(!channelSidebarCollapsed)}
        />
      )}

      {/* 3. Main Center Pane */}
      <main className="main-content">
        {/* Hide the top bar entirely during voice/stage calls — Discord-style full viewport */}
        {!isVoiceView && !isStageView && (
          <TopAppBar
            viewMode={viewMode}
            homeTab={homeTab}
            onToggleMobileNav={() => setMobileNavOpen(!mobileNavOpen)}
            showMemberList={showMemberList}
            onToggleMemberList={() => setShowMemberList(!showMemberList)}
            onOpenQuickSwitcher={() => setQuickSwitcherOpen(true)}
            onOpenCommandPalette={() => setCommandPaletteOpen(true)}
            onOpenSearch={() => setGlobalSearchOpen(true)}
            onOpenInvite={() => setInviteModalOpen(true)}
            onOpenSavedMessages={() => setSavedMessagesOpen(true)}
            onOpenAuditLogs={() => setAuditLogOpen(true)}
            onSelectHomeTab={(tab) => {
              setViewMode('home');
              setHomeTab(tab);
            }}
            onNavigateHistory={handleNavigateHistory}
          />
        )}

        <div className={`content-body${isVoiceView || isStageView ? ' content-body--fullscreen' : ''}`}>
          {viewMode === 'home' ? (
            isDmCallActive ? (
              <Suspense fallback={<div className="loading-state-screen" style={{ minHeight: 200 }} />}>
                <VideoRoom onOpenSettings={() => setSettingsOpen(true)} />
              </Suspense>
            ) : (
              <HomeView
                activeTab={homeTab}
                onSelectTab={setHomeTab}
                onNavigateToChannel={(serverId, channelId) => {
                  selectServer(serverId);
                  selectChannel(channelId);
                  setViewMode('server');
                }}
                onSelectServer={(serverId) => {
                  selectServer(serverId);
                  setViewMode('server');
                }}
                onOpenCreateServer={() => setCreateServerOpen(true)}
                onNavigateToDestination={handleNavigateHistory}
                onOpenQuickSwitcher={() => setQuickSwitcherOpen(true)}
                onOpenSavedMessages={() => setSavedMessagesOpen(true)}
              />
            )
          ) : (
            <Suspense fallback={<div className="loading-state-screen" style={{ minHeight: 200 }} />}>
              {isStageView ? (
                <StageRoom onOpenSettings={() => setSettingsOpen(true)} />
              ) : isForumView ? (
                <ForumContainer />
              ) : isVoiceView ? (
                <VideoRoom onOpenSettings={() => setSettingsOpen(true)} />
              ) : (
                <ChatContainer />
              )}
            </Suspense>
          )}

          {/* Member List (shown in text/forum server chat views) */}
          {viewMode === 'server' && !isVoiceView && !isStageView && showMemberList && <MemberList />}

          {/* Saved Messages Drawer (slide-over from right) */}
          <Suspense fallback={null}>
            <SavedMessagesDrawer
              isOpen={savedMessagesOpen}
              onClose={() => setSavedMessagesOpen(false)}
            />
          </Suspense>
        </div>
      </main>

      {/* Desktop Modals & Overlays (Lazy Loaded) */}
      <Suspense fallback={null}>
        {/* Quick Switcher (Ctrl+K Navigation) */}
        <QuickSwitcher
          isOpen={quickSwitcherOpen}
          onClose={() => setQuickSwitcherOpen(false)}
          onNavigateToDM={(convoId) => {
            setViewMode('home');
            setHomeTab('dms');
            selectConversation(convoId);
          }}
          onNavigateToServerChannel={(serverId, channelId) => {
            selectServer(serverId);
            selectChannel(channelId);
            setViewMode('server');
          }}
          onNavigateToServer={(serverId) => {
            selectServer(serverId);
            setViewMode('server');
          }}
        />

        {/* Command Palette (Ctrl+Shift+K Actions) */}
        <CommandPalette
          isOpen={commandPaletteOpen}
          onClose={() => setCommandPaletteOpen(false)}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenCreateServer={() => setCreateServerOpen(true)}
          onOpenCreateChannel={() => handleOpenCreateChannel()}
          onOpenInvite={() => setInviteModalOpen(true)}
          onOpenAuditLogs={() => setAuditLogOpen(true)}
          onToggleMemberList={() => setShowMemberList((prev) => !prev)}
        />

        {/* Channel Browser Modal */}
        <ChannelBrowserModal
          isOpen={channelBrowserOpen}
          onClose={() => setChannelBrowserOpen(false)}
          onOpenCreateChannel={() => handleOpenCreateChannel()}
        />

        {/* Server Onboarding Modal */}
        {activeServer && (
          <ServerOnboardingModal
            server={activeServer}
            channels={channels}
            isOpen={serverOnboardingOpen}
            onClose={() => setServerOnboardingOpen(false)}
            onSelectChannel={(cId) => selectChannel(cId)}
          />
        )}

        <CreateServerModal
          isOpen={createServerOpen}
          onClose={() => setCreateServerOpen(false)}
          onCreated={(newServer) => {
            selectServer(newServer.id);
            setViewMode('server');
          }}
        />

        <CreateChannelModal
          isOpen={createChannelOpen}
          onClose={() => {
            setCreateChannelOpen(false);
            setSelectedCategoryId(undefined);
          }}
          defaultCategoryId={selectedCategoryId}
        />

        <SettingsModal
          isOpen={settingsOpen}
          onClose={() => setSettingsOpen(false)}
        />

        <GlobalSearchModal
          isOpen={globalSearchOpen}
          onClose={() => setGlobalSearchOpen(false)}
        />

        <ServerInviteModal
          isOpen={inviteModalOpen}
          onClose={() => setInviteModalOpen(false)}
        />

        <InviteAcceptModal
          isOpen={Boolean(pendingInvite)}
          inviteCode={pendingInvite?.code || ''}
          encodedData={pendingInvite?.encodedData}
          onClose={() => {
            setPendingInvite(null);
            if (window.location.pathname.startsWith('/invite/')) {
              window.history.replaceState({}, '', '/');
            }
          }}
          onSuccess={(server, channelId) => {
            setPendingInvite(null);
            setViewMode('server');
            selectServer(server.id, server);
            if (channelId) {
              selectChannel(channelId);
            }
            if (window.location.pathname.startsWith('/invite/')) {
              window.history.replaceState({}, '', '/');
            }
          }}
        />

        <AuditLogModal
          isOpen={auditLogOpen}
          onClose={() => setAuditLogOpen(false)}
        />
      </Suspense>
    </div>
  );
};
