import React, { createContext, useContext, useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { TypingUser, UserStatus } from '../../types';
import { supabase, isSupabaseConfigured } from '../../lib/supabase/client';
import { mockStore } from '../../lib/supabase/mockStore';
import { useAuth } from './AuthContext';

interface PresenceContextType {
  typingUsers: TypingUser[];
  sendTyping: (channelId: string) => void;
  getUserStatus: (userId: string) => UserStatus;
  onlineUserIds: Set<string>;
}

const PresenceContext = createContext<PresenceContextType | undefined>(undefined);

export const PresenceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const [typingMap, setTypingMap] = useState<Map<string, TypingUser>>(new Map());
  const [userStatuses, setUserStatuses] = useState<Map<string, UserStatus>>(new Map());
  const presenceChannelRef = useRef<any>(null);

  const isProduction =
    (import.meta as any).env?.VITE_APP_ENV === 'production' ||
    (import.meta as any).env?.PROD;

  // Clean up typing indicators older than 3 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTypingMap((prev) => {
        let changed = false;
        const next = new Map(prev);
        for (const [key, user] of next.entries()) {
          if (now - user.timestamp > 3000) {
            next.delete(key);
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Listen to typing & presence events using a single persistent channel
  useEffect(() => {
    if (isSupabaseConfigured && supabase) {
      const presenceChannel = supabase.channel('global_presence', {
        config: { presence: { key: currentUser?.id || 'anon' } },
      });
      presenceChannelRef.current = presenceChannel;

      presenceChannel
        .on('presence', { event: 'sync' }, () => {
          const state = presenceChannel.presenceState();
          const newStatuses = new Map<string, UserStatus>();
          for (const key of Object.keys(state)) {
            const presence = state[key]?.[0] as any;
            if (presence?.userId) {
              newStatuses.set(presence.userId, presence.status || 'online');
            }
          }
          setUserStatuses(newStatuses);
        })
        .on('broadcast', { event: 'user_typing' }, ({ payload }) => {
          if (payload.userId !== currentUser?.id) {
            setTypingMap((prev) => {
              const next = new Map(prev);
              next.set(`${payload.channelId}:${payload.userId}`, {
                userId: payload.userId,
                username: payload.username,
                channelId: payload.channelId,
                timestamp: Date.now(),
              });
              return next;
            });
          }
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED' && currentUser) {
            await presenceChannel.track({
              userId: currentUser.id,
              username: currentUser.username,
              status: currentUser.status,
            });
          }
        });

      return () => {
        presenceChannelRef.current = null;
        if (supabase) {
          supabase.removeChannel(presenceChannel);
        }
      };
    } else if (!isProduction) {
      // Local/Demo cross-tab listener
      const unsubs = [
        mockStore.subscribe('USER_TYPING', (payload: any) => {
          if (payload.userId !== currentUser?.id) {
            setTypingMap((prev) => {
              const next = new Map(prev);
              next.set(`${payload.channelId}:${payload.userId}`, {
                userId: payload.userId,
                username: payload.username,
                channelId: payload.channelId,
                timestamp: Date.now(),
              });
              return next;
            });
          }
        }),
      ];

      return () => unsubs.forEach((u) => u());
    }
  }, [currentUser?.id, currentUser?.status, isProduction]);

  const sendTyping = useCallback(
    (channelId: string) => {
      if (!currentUser) return;

      const payload = {
        userId: currentUser.id,
        username: currentUser.displayName || currentUser.username,
        channelId,
      };

      if (isSupabaseConfigured && presenceChannelRef.current) {
        presenceChannelRef.current.send({
          type: 'broadcast',
          event: 'user_typing',
          payload,
        });
      } else if (!isProduction) {
        mockStore.emit('USER_TYPING', payload);
      }
    },
    [currentUser, isProduction]
  );

  const getUserStatus = useCallback(
    (userId: string): UserStatus => {
      if (userId === currentUser?.id) {
        return currentUser.status || 'online';
      }
      if (!isSupabaseConfigured) {
        // Local/demo mode does not run live presence heartbeats
        return userStatuses.get(userId) || 'online';
      }
      return userStatuses.get(userId) || 'offline';
    },
    [currentUser, userStatuses]
  );

  const typingUsers = useMemo(() => Array.from(typingMap.values()), [typingMap]);
  const onlineUserIds = useMemo(() => new Set(userStatuses.keys()), [userStatuses]);

  const presenceContextValue = useMemo(
    () => ({
      typingUsers,
      sendTyping,
      getUserStatus,
      onlineUserIds,
    }),
    [typingUsers, sendTyping, getUserStatus, onlineUserIds]
  );

  return (
    <PresenceContext.Provider value={presenceContextValue}>
      {children}
    </PresenceContext.Provider>
  );
};

export const usePresence = () => {
  const context = useContext(PresenceContext);
  if (!context) throw new Error('usePresence must be used within a PresenceProvider');
  return context;
};
