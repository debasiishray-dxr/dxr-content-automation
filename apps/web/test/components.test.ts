import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { SocialAccountDto } from '@dxr/shared';
import { PlatformCard } from '../src/components/platform-card';
import { EmptyState } from '../src/components/ui/empty-state';
import { Badge } from '../src/components/ui/badge';

describe('UI component rendering', () => {
  it('renders PlatformCard with accurate Not Connected state and disabled Connect control', () => {
    const account: SocialAccountDto = {
      id: 'acc-1',
      platform: 'YOUTUBE',
      displayLabel: 'YouTube',
      description: 'Videos, Shorts, titles, and descriptions via YouTube Data API v3.',
      integrationNote: 'OAuth integration scheduled for Phase 2.',
      status: 'NOT_CONNECTED',
      externalHandle: null,
      externalAccountName: null,
      scopes: [],
      tokenExpiresAt: null,
      lastSyncedAt: null,
      lastError: null,
      updatedAt: '2026-12-30T10:00:00.000Z',
    };

    const html = renderToStaticMarkup(createElement(PlatformCard, { account, detailed: true }));
    expect(html).toContain('YouTube');
    expect(html).toContain('Not Connected');
    expect(html).toContain('AES-256-GCM Ready');
    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-disabled="true"');
  });

  it('renders EmptyState and Badge with accessible semantics', () => {
    const emptyHtml = renderToStaticMarkup(
      createElement(EmptyState, {
        icon: createElement('span', null, 'icon'),
        title: 'No drafts yet',
        description: 'Draft storage is not active.',
      }),
    );
    expect(emptyHtml).toContain('No drafts yet');
    expect(emptyHtml).toContain('Draft storage is not active.');

    const badgeHtml = renderToStaticMarkup(
      createElement(Badge, { tone: 'success', children: 'Healthy' }),
    );
    expect(badgeHtml).toContain('Healthy');
  });
});
