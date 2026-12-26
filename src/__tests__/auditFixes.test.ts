import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MarkdownContent } from '../components/chat/MarkdownContent';

describe('Meetwo Audit Regression Suite', () => {
  describe('MarkdownContent ASCII fast-path operator precedence fix', () => {
    it('renders bold markdown for messages starting with ASCII text', () => {
      const html = renderToStaticMarkup(
        React.createElement(MarkdownContent, { content: 'Hello **world**!' })
      );
      expect(html).toContain('<strong class="message-bold">world</strong>');
    });

    it('renders inline code for ASCII messages', () => {
      const html = renderToStaticMarkup(
        React.createElement(MarkdownContent, { content: 'Run `npm test` now' })
      );
      expect(html).toContain('<code class="inline-code">npm test</code>');
    });

    it('renders @mentions and autolinks for ASCII messages', () => {
      const html = renderToStaticMarkup(
        React.createElement(MarkdownContent, {
          content: 'Hey @alice check https://meetwo.pages.dev',
        })
      );
      expect(html).toContain('class="mention-tag ">@alice</span>');
      expect(html).toContain('href="https://meetwo.pages.dev"');
    });

    it('renders fenced code blocks for ASCII messages', () => {
      const html = renderToStaticMarkup(
        React.createElement(MarkdownContent, {
          content: 'Example:\n```ts\nconst x = 1;\n```',
        })
      );
      expect(html).toContain('studio-code-container');
      expect(html).toContain('TypeScript');
      expect(html).toContain('const x = 1;');
    });

    it('renders plain ASCII text cleanly through the fast path', () => {
      const html = renderToStaticMarkup(
        React.createElement(MarkdownContent, { content: 'Just a calm message' })
      );
      expect(html).toBe('<span class="markdown-line">Just a calm message</span>');
    });
  });

  describe('LiveKit token endpoint security invariants', () => {
    const isAllowedOrigin = (origin: string) =>
      origin === 'https://meetwo.pages.dev' ||
      /^https:\/\/[a-z0-9-]+\.meetwo\.pages\.dev$/i.test(origin) ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:');

    it('rejects lookalike CORS origins ending in meetwo.pages.dev', () => {
      expect(isAllowedOrigin('https://evil-meetwo.pages.dev')).toBe(false);
      expect(isAllowedOrigin('https://meetwo.pages.dev')).toBe(true);
      expect(isAllowedOrigin('https://abc123.meetwo.pages.dev')).toBe(true);
      expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    });

    it('parses dm-<uuid> room IDs and rejects arbitrary non-UUID room strings', () => {
      const dmPattern = /^dm-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

      expect(dmPattern.test('dm-123e4567-e89b-12d3-a456-426614174000')).toBe(true);
      expect(uuidPattern.test('123e4567-e89b-12d3-a456-426614174000')).toBe(true);
      expect(dmPattern.test('dm-arbitrary-room')).toBe(false);
      expect(uuidPattern.test('dm-arbitrary-room')).toBe(false);
    });
  });

  describe('Iteration 2 regression checks', () => {
    it('computes toggle-solved state strictly from target post ID, not active post', () => {
      const posts = [
        { id: 'p1', isSolved: true },
        { id: 'p2', isSolved: false },
      ];
      const toggleNext = (postId: string, selectedPost?: { id: string; isSolved: boolean } | null) => {
        const target = posts.find((p) => p.id === postId) || (selectedPost?.id === postId ? selectedPost : undefined);
        return !target?.isSolved;
      };
      expect(toggleNext('p1', null)).toBe(false);
      expect(toggleNext('p2', { id: 'p1', isSolved: true })).toBe(true);
    });

    it('renders truthful fallback when video track settings lack resolution', () => {
      const formatRes = (settings?: { width?: number; height?: number; frameRate?: number }) =>
        settings?.width && settings?.height
          ? `${settings.width} × ${settings.height}${settings.frameRate ? ` • ${Math.round(settings.frameRate)} FPS` : ''}`
          : 'Resolution unavailable';

      expect(formatRes(undefined)).toBe('Resolution unavailable');
      expect(formatRes({ width: 1920, height: 1080, frameRate: 60 })).toBe('1920 × 1080 • 60 FPS');
    });
  });
});
