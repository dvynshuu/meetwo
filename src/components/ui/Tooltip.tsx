import React, { useState, useRef, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  content: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  children: React.ReactElement;
  shortcut?: string;
  className?: string;
  style?: React.CSSProperties;
}

export const Tooltip: React.FC<TooltipProps> = ({
  content,
  position = 'top',
  delay = 160,
  children,
  shortcut,
  className,
  style,
}) => {
  const [isVisible, setIsVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; transform: string }>({
    top: 0,
    left: 0,
    transform: 'translate(-50%, -100%)',
  });
  const wrapperRef = useRef<HTMLDivElement>(null);
  const timeoutRef = useRef<number | null>(null);

  const computePosition = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const gap = 8;
    const pad = 8;

    let top = 0;
    let left = 0;
    let transform = 'translate(-50%, -100%)';

    if (position === 'top') {
      top = Math.max(pad, rect.top - gap);
      left = Math.min(window.innerWidth - pad, Math.max(pad, rect.left + rect.width / 2));
      transform = 'translate(-50%, -100%)';
    } else if (position === 'bottom') {
      top = Math.min(window.innerHeight - pad, rect.bottom + gap);
      left = Math.min(window.innerWidth - pad, Math.max(pad, rect.left + rect.width / 2));
      transform = 'translate(-50%, 0)';
    } else if (position === 'right') {
      top = Math.min(window.innerHeight - pad, Math.max(pad, rect.top + rect.height / 2));
      left = Math.min(window.innerWidth - pad, rect.right + gap);
      transform = 'translate(0, -50%)';
    } else {
      top = Math.min(window.innerHeight - pad, Math.max(pad, rect.top + rect.height / 2));
      left = Math.max(pad, rect.left - gap);
      transform = 'translate(-100%, -50%)';
    }

    setCoords({ top, left, transform });
  }, [position]);

  const show = () => {
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    timeoutRef.current = window.setTimeout(() => {
      computePosition();
      setIsVisible(true);
    }, delay);
  };

  const hide = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
    setIsVisible(false);
  };

  useEffect(() => {
    if (!isVisible) return;
    const onScrollOrResize = () => hide();
    window.addEventListener('scroll', onScrollOrResize, true);
    window.addEventListener('resize', onScrollOrResize);
    return () => {
      window.removeEventListener('scroll', onScrollOrResize, true);
      window.removeEventListener('resize', onScrollOrResize);
    };
  }, [isVisible]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const bubble = isVisible ? (
    <div
      className={`tooltip-bubble tooltip-portal tooltip-${position}`}
      role="tooltip"
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        transform: coords.transform,
      }}
    >
      <span>{content}</span>
      {shortcut && <kbd className="tooltip-shortcut">{shortcut}</kbd>}
    </div>
  ) : null;

  return (
    <div
      ref={wrapperRef}
      className={`tooltip-wrapper ${className || ''}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      style={{ display: 'inline-flex', position: 'relative', ...style }}
    >
      {children}
      {typeof document !== 'undefined' && bubble ? createPortal(bubble, document.body) : null}
    </div>
  );
};
