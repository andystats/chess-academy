// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  loadDisplayName,
  loadHostConfig,
  loadSnapshot,
  newGameId,
  saveDisplayName,
  saveHostConfig,
  saveSnapshot,
  selfId,
} from './localSnapshot.js';

describe('localSnapshot storage helpers', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('persists a stable per-tab selfId across calls and generates 16-char URL-safe game IDs', () => {
    const first = selfId();
    expect(first).toBeTruthy();
    expect(selfId()).toBe(first);

    const gid = newGameId();
    expect(gid).toHaveLength(16);
    expect(gid).toMatch(/^[a-zA-Z0-9]+$/);
  });

  it('round-trips display name, host config (including inviteKey), and game snapshots', () => {
    expect(loadDisplayName()).toBe('');
    saveDisplayName('Nimzowitsch');
    expect(loadDisplayName()).toBe('Nimzowitsch');

    saveHostConfig('g123', {
      variant: 'duck',
      hostColor: 'black',
      noPublicJoin: true,
      inviteKey: 'abc123invite',
    });
    expect(loadHostConfig('g123')).toEqual({
      variant: 'duck',
      hostColor: 'black',
      noPublicJoin: true,
      inviteKey: 'abc123invite',
    });

    saveSnapshot('g123', { seq: 4, state: 'start' });
    expect(loadSnapshot('g123')).toEqual({ seq: 4, state: 'start' });
  });
});
