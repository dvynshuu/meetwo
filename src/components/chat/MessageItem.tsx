import React, { useState, useRef, useEffect } from 'react';
import { Message, Poll } from '../../types';
import { Avatar } from '../ui/Avatar';
import { useAuth } from '../../app/providers/AuthContext';
import { useChat } from '../../app/providers/ChatContext';
import { BookmarkService } from '../../lib/services/bookmarkService';
import {
  Smile,
  Reply,
  Edit2,
  Trash2,
  Copy,
  Check,
  CornerDownRight,
  FileText,
  Download,
  Star,
  MessageSquare,
  MoreHorizontal,
  Pin,
  Link2,
} from 'lucide-react';
import { PollMessage } from './PollMessage';
import { Tooltip } from '../ui/Tooltip';
import { ServerInviteEmbed } from './ServerInviteEmbed';
import { MessageActionSheet } from './MessageActionSheet';
import { MarkdownContent } from './MarkdownContent';
import { UserProfilePopover } from '../users/UserProfilePopover';
import { X } from 'lucide-react';

interface MessageItemProps {
  message: Message;
  isGrouped: boolean;
  channelName?: string;
  serverId?: string;
  onOpenThread?: (message: Message) => void;
}

const formatTime = (isoString: string) => {
  try {
    const date = new Date(isoString);
    const now = new Date();
    const isToday =
      date.getDate() === now.getDate() &&
      date.getMonth() === now.getMonth() &&
      date.getFullYear() === now.getFullYear();

    const timeStr = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return isToday ? `Today at ${timeStr}` : `${date.toLocaleDateString()} ${timeStr}`;
  } catch {
    return '';
  }
};

const formatShortTime = (isoString: string) => {
  try {
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
};

export const MessageItem: React.FC<MessageItemProps> = React.memo(({
  message,
  isGrouped,
  channelName = 'general',
  serverId,
  onOpenThread,
}) => {
  const { currentUser } = useAuth();
  const { toggleReaction, editMessage, deleteMessage, setReplyingTo, togglePin } = useChat();

  const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const isMentioned = Boolean(
    currentUser &&
      message.content &&
      (new RegExp(`(^|\\s)@(everyone|here)(?=$|\\s|[.,!?:;])`).test(message.content) ||
        (currentUser.username &&
          new RegExp(`(^|\\s)@${escapeRegex(currentUser.username)}(?=$|\\s|[.,!?:;])`, 'i').test(message.content)) ||
        (currentUser.displayName &&
          new RegExp(`(^|\\s)@${escapeRegex(currentUser.displayName)}(?=$|\\s|[.,!?:;])`, 'i').test(message.content)))
  );

  const [isBookmarked, setIsBookmarked] = useState(() => {
    if (currentUser?.id && message.id) {
      return BookmarkService.isBookmarkedSync(currentUser.id, message.id) ?? false;
    }
    return false;
  });

  useEffect(() => {
    if (currentUser?.id && message.id) {
      const syncVal = BookmarkService.isBookmarkedSync(currentUser.id, message.id);
      if (syncVal !== undefined) {
        setIsBookmarked(syncVal);
      } else {
        BookmarkService.isBookmarked(currentUser.id, message.id).then(setIsBookmarked);
      }
    }
  }, [currentUser?.id, message.id]);

  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [copied, setCopied] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showActionSheet, setShowActionSheet] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<{ url: string; name: string } | null>(null);
  const [showAuthorProfile, setShowAuthorProfile] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const isAuthor = currentUser?.id === message.authorId;
  const authorName = message.author?.displayName || message.author?.username || 'User';

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartPosRef.current = { x: touch.clientX, y: touch.clientY };

    if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = setTimeout(() => {
      if (typeof navigator !== 'undefined' && navigator.vibrate) {
        try {
          navigator.vibrate(15);
        } catch {}
      }
      setShowActionSheet(true);
    }, 380);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    const deltaX = Math.abs(touch.clientX - touchStartPosRef.current.x);
    const deltaY = Math.abs(touch.clientY - touchStartPosRef.current.y);
    if (deltaX > 14 || deltaY > 14) {
      if (longPressTimerRef.current) {
        clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = null;
      }
    }
  };

  const handleTouchEnd = () => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  };

  useEffect(() => {
    if (!isAuthor) return;
    const handleEditEvent = (e: Event) => {
      const targetId = (e as CustomEvent<{ messageId?: string }>).detail?.messageId;
      if (targetId === message.id) {
        setEditContent(message.content);
        setIsEditing(true);
      }
    };
    window.addEventListener('meetwo:edit-message', handleEditEvent);
    return () => window.removeEventListener('meetwo:edit-message', handleEditEvent);
  }, [isAuthor, message.id, message.content]);

  useEffect(() => {
    if (!showMoreMenu) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(e.target as Node)) {
        setShowMoreMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showMoreMenu]);

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    setShowMoreMenu(false);
  };

  const handleCopyLink = () => {
    const path = serverId
      ? `/channels/${serverId}/${message.channelId}/${message.id}`
      : `/channels/${message.channelId}/${message.id}`;
    navigator.clipboard.writeText(`${window.location.origin}${path}`);
    setShowMoreMenu(false);
  };

  const handleDeleteClick = (e: React.MouseEvent) => {
    if (e.shiftKey || confirmDelete) {
      deleteMessage(message.id);
      setConfirmDelete(false);
      setShowMoreMenu(false);
    } else {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
    }
  };

  const handleToggleBookmark = async () => {
    if (!currentUser) return;
    const added = await BookmarkService.toggleBookmark(currentUser.id, message, channelName);
    setIsBookmarked(added);
    setShowMoreMenu(false);
  };

  const handleSaveEdit = async () => {
    if (!editContent.trim()) return;
    await editMessage(message.id, editContent.trim());
    setIsEditing(false);
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    setShowMoreMenu(true);
  };

  // Helper to detect if message is a valid Poll
  const isPollMessage = message.content.startsWith('[POLL]');
  let pollData: Poll | null = null;
  if (isPollMessage) {
    try {
      const parsed = JSON.parse(message.content.replace('[POLL]', '').trim());
      if (parsed && parsed.question && Array.isArray(parsed.options)) {
        pollData = parsed;
      }
    } catch {
      pollData = null;
    }
  }

  // Helper to render markdown and @mentions
  const renderFormattedContent = (content: string) => {
    if (isPollMessage && pollData) {
      return <PollMessage poll={pollData} />;
    }

    return <MarkdownContent content={content} />;
  };

  const commonEmojis = ['👍', '❤️', '🔥', '😂', '🎉', '🚀', '👀'];

  return (
    <div
      className={`message-item-container ${isGrouped ? 'grouped-msg' : ''} ${isMentioned ? 'is-mentioned' : ''}`}
      id={`message-${message.id}`}
      onContextMenu={handleContextMenu}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Discord-Grade Hover Toolbar */}
      <div className="message-hover-actions">
        {/* Quick Reactions */}
        <button
          className="action-pill-btn quick-emoji"
          onClick={() => toggleReaction(message.id, '👍')}
          title="Add 👍"
          aria-label="Add thumbs up"
        >
          👍
        </button>
        <button
          className="action-pill-btn quick-emoji"
          onClick={() => toggleReaction(message.id, '❤️')}
          title="Add ❤️"
          aria-label="Add heart"
        >
          ❤️
        </button>

        {/* 1. Add Reaction */}
        <Tooltip content="Add Reaction">
          <button
            className={`action-pill-btn ${showEmojiPicker ? 'active' : ''}`}
            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
            aria-label="Add Reaction"
          >
            <Smile size={15} />
          </button>
        </Tooltip>

        {/* 2. Reply */}
        <Tooltip content="Reply">
          <button
            className="action-pill-btn"
            onClick={() => setReplyingTo(message)}
            aria-label="Reply"
          >
            <Reply size={15} />
          </button>
        </Tooltip>

        {/* 3. Thread */}
        {onOpenThread && (
          <Tooltip content="Reply in Thread">
            <button
              className="action-pill-btn"
              onClick={() => onOpenThread(message)}
              aria-label="Reply in Thread"
            >
              <MessageSquare size={15} />
            </button>
          </Tooltip>
        )}

        {/* 4. Edit (if author) */}
        {isAuthor && (
          <Tooltip content="Edit Message">
            <button
              className="action-pill-btn"
              onClick={() => {
                setIsEditing(true);
                setEditContent(message.content);
              }}
              aria-label="Edit Message"
            >
              <Edit2 size={15} />
            </button>
          </Tooltip>
        )}

        {/* 5. More Options Menu */}
        <div style={{ position: 'relative' }} ref={moreMenuRef}>
          <Tooltip content="More">
            <button
              className={`action-pill-btn ${showMoreMenu ? 'active' : ''}`}
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              aria-label="More Options"
            >
              <MoreHorizontal size={15} />
            </button>
          </Tooltip>

          {showMoreMenu && (
            <div className="message-more-popover" role="menu">
              <button
                className="dropdown-item"
                onClick={() => {
                  togglePin(message.id);
                  setShowMoreMenu(false);
                }}
              >
                <Pin
                  size={14}
                  style={{
                    color: message.isPinned ? 'var(--warning)' : 'inherit',
                    transform: 'rotate(45deg)',
                  }}
                />
                <span>{message.isPinned ? 'Unpin Message' : 'Pin Message'}</span>
              </button>

              <button className="dropdown-item" onClick={handleToggleBookmark}>
                <Star
                  size={14}
                  style={{
                    color: isBookmarked ? 'var(--warning)' : 'inherit',
                    fill: isBookmarked ? 'var(--warning)' : 'none',
                  }}
                />
                <span>{isBookmarked ? 'Remove Bookmark' : 'Bookmark Message'}</span>
              </button>

              <button className="dropdown-item" onClick={handleCopy}>
                {copied ? <Check size={14} style={{ color: 'var(--accent)' }} /> : <Copy size={14} />}
                <span>{copied ? 'Copied!' : 'Copy Text'}</span>
              </button>

              <button className="dropdown-item" onClick={handleCopyLink}>
                <Link2 size={14} />
                <span>Copy Message Link</span>
              </button>

              {isAuthor && (
                <>
                  <div className="menu-divider" />
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      setIsEditing(true);
                      setEditContent(message.content);
                      setShowMoreMenu(false);
                    }}
                  >
                    <Edit2 size={14} />
                    <span>Edit Message</span>
                  </button>

                  <button
                    className="dropdown-item danger-item"
                    onClick={handleDeleteClick}
                  >
                    <Trash2 size={14} />
                    <span>{confirmDelete ? 'Click again to delete' : 'Delete Message'}</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Emoji Picker Popover */}
      {showEmojiPicker && (
        <div className="emoji-reaction-popover" onMouseLeave={() => setShowEmojiPicker(false)}>
          {commonEmojis.map((emoji) => (
            <button
              key={emoji}
              className="emoji-popover-item"
              onClick={() => {
                toggleReaction(message.id, emoji);
                setShowEmojiPicker(false);
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {/* Quoted Reply Reference Banner */}
      {message.replyTo && (
        <div className="reply-reference-banner">
          <CornerDownRight size={12} style={{ color: 'var(--text-muted)' }} />
          <span className="reply-author">@{message.replyTo.authorName}</span>
          <span className="reply-snippet truncate">{message.replyTo.content}</span>
        </div>
      )}

      <div className={`message-item ${isGrouped ? 'grouped' : ''}`}>
        {!isGrouped ? (
          <div className="message-avatar">
            <button
              type="button"
              className="message-avatar-btn"
              onClick={() => message.author && setShowAuthorProfile(true)}
              aria-label={`View profile of ${authorName}`}
            >
              <Avatar
                src={message.author?.avatarUrl}
                name={authorName}
                size={40}
                status={message.author?.status}
                showStatus={false}
              />
            </button>
          </div>
        ) : (
          <span className="grouped-timestamp">{formatShortTime(message.createdAt)}</span>
        )}

        <div className="message-content-wrap">
          {!isGrouped && (
            <div className="message-meta">
              <button
                type="button"
                className="message-author-btn"
                onClick={() => message.author && setShowAuthorProfile(true)}
              >
                <span className="message-author">{authorName}</span>
              </button>
              <span className="message-timestamp">{formatTime(message.createdAt)}</span>
              {message.isPinned && (
                <span style={{ fontSize: 10, fontWeight: 700, background: 'var(--warning-surface)', color: 'var(--warning)', padding: '1px 5px', borderRadius: 'var(--radius-xs)' }}>
                  PINNED
                </span>
              )}
              {isBookmarked && (
                <span title="Bookmarked" style={{ color: 'var(--warning)', display: 'inline-flex', alignItems: 'center' }}>
                  <Star size={11} fill="currentColor" />
                </span>
              )}
              {message.isEdited && <span className="message-edited-tag">(edited)</span>}
              {message.isOptimistic && (
                <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>(sending...)</span>
              )}
            </div>
          )}

          {/* Inline Edit Form or Formatted Message Body */}
          {isEditing ? (
            <div className="inline-edit-box">
              <textarea
                className="input-field"
                value={editContent}
                onChange={(e) => setEditContent(e.target.value)}
                rows={2}
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSaveEdit();
                  } else if (e.key === 'Escape') {
                    setIsEditing(false);
                  }
                }}
              />
              <div style={{ display: 'flex', gap: 8, marginTop: 6, fontSize: 11 }}>
                <span style={{ color: 'var(--text-muted)' }}>
                  escape to <button onClick={() => setIsEditing(false)} style={{ color: 'var(--accent)', textDecoration: 'underline' }}>cancel</button> • enter to <button onClick={handleSaveEdit} style={{ color: 'var(--accent)', textDecoration: 'underline' }}>save</button>
                </span>
              </div>
            </div>
          ) : (
            <div className="message-text">
              {renderFormattedContent(message.content)}
              {isGrouped && message.isEdited && (
                <span className="message-edited-tag" style={{ marginLeft: 6 }}>(edited)</span>
              )}
            </div>
          )}

          {/* Server Invite Link Embed */}
          {(() => {
            const inviteMatch = message.content?.match(/(?:https?:\/\/[^\s/]+)?\/invite\/([a-zA-Z0-9_-]+)(?:\?d=([^\s]+))?/i);
            if (inviteMatch && inviteMatch[1]) {
              return (
                <ServerInviteEmbed
                  inviteCode={inviteMatch[1]}
                  encodedData={inviteMatch[2] || null}
                />
              );
            }
            return null;
          })()}

          {/* Attachments rendering */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="message-attachments-container">
              {message.attachments.map((att) => (
                <div key={att.id} className="attachment-card">
                  {att.contentType.startsWith('image/') ? (
                    <img
                      src={att.fileUrl}
                      alt={att.fileName}
                      className="attachment-img-preview"
                      onClick={() => setLightboxImage({ url: att.fileUrl, name: att.fileName })}
                    />
                  ) : (
                    <div className="attachment-file-box">
                      <FileText size={24} style={{ color: 'var(--accent)' }} />
                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span className="truncate" style={{ fontSize: 13, fontWeight: 600 }}>{att.fileName}</span>
                        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                          {(att.fileSize / 1024).toFixed(1)} KB
                        </span>
                      </div>
                      <a
                        href={att.fileUrl}
                        download={att.fileName}
                        className="icon-btn"
                        title="Download"
                      >
                        <Download size={15} />
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Reactions Row */}
          {message.reactions && message.reactions.length > 0 && (
            <div className="message-reactions-row">
              {message.reactions.map((r) => {
                const userIds = Array.isArray(r.userIds) ? r.userIds : [];
                const hasReacted = currentUser
                  ? userIds.includes(currentUser.id) || (r as any).user_id === currentUser.id
                  : false;
                const count = r.count ?? userIds.length ?? 1;
                return (
                  <button
                    key={r.emoji}
                    className={`reaction-pill ${hasReacted ? 'user-reacted' : ''}`}
                    onClick={() => toggleReaction(message.id, r.emoji)}
                    title={`${count} reaction${count > 1 ? 's' : ''}`}
                  >
                    <span className="reaction-emoji">{r.emoji}</span>
                    <span className="reaction-count">{count}</span>
                  </button>
                );
              })}

              {/* Add Reaction Button at end of pills */}
              <button
                className="reaction-pill reaction-add-btn"
                onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                title="Add Reaction"
                aria-label="Add Reaction"
              >
                <Smile size={13} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Context Bottom Sheet */}
      <MessageActionSheet
        isOpen={showActionSheet}
        onClose={() => setShowActionSheet(false)}
        message={message}
        isAuthor={isAuthor}
        isBookmarked={isBookmarked}
        onReact={(emoji) => toggleReaction(message.id, emoji)}
        onReply={() => setReplyingTo(message)}
        onOpenThread={onOpenThread ? () => onOpenThread(message) : undefined}
        onCopy={handleCopy}
        onCopyLink={handleCopyLink}
        onToggleBookmark={handleToggleBookmark}
        onStartEdit={() => {
          setIsEditing(true);
          setEditContent(message.content);
        }}
        onDelete={() => deleteMessage(message.id)}
      />

      {/* Author Profile Popover */}
      {showAuthorProfile && message.author && (
        <UserProfilePopover
          user={message.author}
          onClose={() => setShowAuthorProfile(false)}
          onMention={(username) => {
            window.dispatchEvent(new CustomEvent('meetwo:insert-mention', { detail: { username } }));
          }}
        />
      )}

      {/* Inline Image Lightbox */}
      {lightboxImage && (
        <div
          className="image-lightbox-overlay"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Preview ${lightboxImage.name}`}
        >
          <div className="image-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <img src={lightboxImage.url} alt={lightboxImage.name} className="image-lightbox-img" />
            <div className="image-lightbox-toolbar">
              <span className="truncate" style={{ maxWidth: 260 }}>{lightboxImage.name}</span>
              <a
                href={lightboxImage.url}
                download={lightboxImage.name}
                rel="noopener noreferrer"
                className="icon-btn"
                title="Download"
              >
                <Download size={14} />
              </a>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setLightboxImage(null)}
                aria-label="Close preview"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
});
