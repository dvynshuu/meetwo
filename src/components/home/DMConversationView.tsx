import React, { useState, useRef, useEffect } from 'react';
import { Send, Phone, PhoneCall, User as UserIcon } from 'lucide-react';
import { useDM } from '../../app/providers/DMContext';
import { useAuth } from '../../app/providers/AuthContext';
import { useMedia } from '../../app/providers/MediaContext';
import { Avatar } from '../ui/Avatar';
import { Tooltip } from '../ui/Tooltip';
import { User } from '../../types';
import { useViewport } from '../../lib/hooks/useViewport';
import { MarkdownContent } from '../chat/MarkdownContent';
import { UserProfilePopover } from '../users/UserProfilePopover';

interface DMConversationViewProps {
  conversationId: string;
}

const formatDMDate = (isoString: string) => {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const msgDay = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    const diffDays = Math.round((today - msgDay) / 86400000);
    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    return date.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
  } catch {
    return '';
  }
};

const getDMDayKey = (isoString: string) => {
  const d = new Date(isoString);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

export const DMConversationView: React.FC<DMConversationViewProps> = ({ conversationId }) => {
  const { currentUser } = useAuth();
  const { conversations, dmMessages, sendDM } = useDM();
  const { activeRoomId, joinVoiceRoom, leaveVoiceRoom } = useMedia();
  const { isMobile, isKeyboardOpen } = useViewport();
  const [inputText, setInputText] = useState('');
  const [showProfilePopover, setShowProfilePopover] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isCallActive = activeRoomId === `dm-${conversationId}`;

  const handleToggleCall = () => {
    if (isCallActive) {
      leaveVoiceRoom();
    } else {
      joinVoiceRoom(`dm-${conversationId}`, false, true);
    }
  };

  const conversation = conversations.find((c) => c.id === conversationId);
  const otherUser: User | undefined =
    conversation?.participants.find((p) => p.id !== currentUser?.id) || conversation?.participants[0];

  const messages = dmMessages[conversationId] || [];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages.length, conversationId]);

  useEffect(() => {
    if (isKeyboardOpen) {
      const timer = setTimeout(() => {
        scrollToBottom();
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [isKeyboardOpen]);

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim()) return;
    sendDM(conversationId, inputText);
    setInputText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!conversation || !otherUser) {
    return (
      <div className="dm-empty-state">
        <p>Select a direct message to start chatting</p>
      </div>
    );
  }

  return (
    <div className="dm-chat-container">
      {/* DM Top Header */}
      <header className="dm-chat-header">
        <div className="dm-header-user-info">
          <Avatar
            src={otherUser.avatarUrl}
            name={otherUser.displayName || otherUser.username}
            size={34}
            status={otherUser.status}
            showStatus={true}
          />
          <div className="dm-header-meta">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span className="dm-header-name">{otherUser.displayName || otherUser.username}</span>
              <span className="dm-header-handle">@{otherUser.username}</span>
            </div>
            {otherUser.customStatus?.text && (
              <span className="dm-header-status-text">
                {otherUser.customStatus.emoji} {otherUser.customStatus.text}
              </span>
            )}
          </div>
        </div>

        <div className="dm-header-actions">
          <Tooltip content={isCallActive ? 'Leave Direct Call' : 'Start Direct Voice & Video Call'}>
            <button
              className={`icon-btn ${isCallActive ? 'active-call-btn' : ''}`}
              onClick={handleToggleCall}
              aria-label={isCallActive ? 'Leave Call' : 'Start Voice Call'}
              style={isCallActive ? { color: 'var(--status-online)', background: 'var(--accent-soft)' } : undefined}
            >
              {isCallActive ? <PhoneCall size={16} /> : <Phone size={16} />}
            </button>
          </Tooltip>
          <Tooltip content="Profile details">
            <button
              className="icon-btn"
              aria-label="View profile"
              onClick={() => setShowProfilePopover(true)}
            >
              <UserIcon size={16} />
            </button>
          </Tooltip>
        </div>
      </header>

      {/* Messages Scroll Area */}
      <div className="dm-messages-scroll">
        {/* Beginning of conversation banner */}
        <div className="dm-start-banner">
          <Avatar
            src={otherUser.avatarUrl}
            name={otherUser.displayName || otherUser.username}
            size={68}
            status={otherUser.status}
            showStatus={true}
          />
          <h2 className="dm-start-title">{otherUser.displayName || otherUser.username}</h2>
          <p className="dm-start-sub">
            This is the start of your direct message history with <strong>@{otherUser.username}</strong>.
          </p>
        </div>

        <div className="dm-messages-list">
          {messages.map((msg, idx) => {
            const prev = messages[idx - 1];
            const isNewDay = !prev || getDMDayKey(prev.createdAt) !== getDMDayKey(msg.createdAt);
            const isGrouped = Boolean(
              !isNewDay &&
                prev &&
                prev.authorId === msg.authorId &&
                Math.abs(new Date(msg.createdAt).getTime() - new Date(prev.createdAt).getTime()) < 300000
            );
            const isMe = msg.authorId === currentUser?.id;
            const author = msg.author || (isMe ? currentUser : otherUser);
            const timeStr = new Date(msg.createdAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            });

            return (
              <React.Fragment key={msg.id}>
                {isNewDay && (
                  <div className="message-date-divider" role="separator">
                    <span>{formatDMDate(msg.createdAt)}</span>
                  </div>
                )}
                <div className={`dm-message-row ${isGrouped ? 'grouped' : ''}`}>
                  {!isGrouped ? (
                    <Avatar
                      src={author?.avatarUrl}
                      name={author?.displayName || author?.username || 'User'}
                      size={36}
                      status={author?.status}
                      showStatus={false}
                    />
                  ) : (
                    <span className="dm-message-grouped-time">{timeStr}</span>
                  )}
                  <div className="dm-message-content">
                    {!isGrouped && (
                      <div className="dm-message-meta">
                        <span className="dm-message-author">{author?.displayName || author?.username}</span>
                        <span className="dm-message-time">{timeStr}</span>
                      </div>
                    )}
                    <div className="dm-message-body">
                      <MarkdownContent content={msg.content} />
                    </div>
                  </div>
                </div>
              </React.Fragment>
            );
          })}
          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Message Composer Footer */}
      <footer className="dm-composer-footer">
        <form onSubmit={handleSend} className="dm-composer-form">
          <textarea
            ref={textareaRef}
            className="dm-composer-input"
            rows={1}
            placeholder={`Message @${otherUser.displayName || otherUser.username}`}
            value={inputText}
            onChange={(e) => {
              setInputText(e.target.value);
              e.target.style.height = 'auto';
              e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
            }}
            onKeyDown={handleKeyDown}
            autoFocus={!isMobile}
          />
          <button
            type="submit"
            className="dm-send-btn"
            disabled={!inputText.trim()}
            title="Send Message (Enter)"
            aria-label="Send Message"
          >
            <Send size={16} />
          </button>
        </form>
      </footer>

      {showProfilePopover && (
        <UserProfilePopover
          user={otherUser}
          onClose={() => setShowProfilePopover(false)}
          onMention={(username) => {
            setInputText((prev) => `${prev}@${username} `);
            textareaRef.current?.focus();
          }}
        />
      )}
    </div>
  );
};
