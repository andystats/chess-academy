import { isRealtimeConfigured } from '../lib/supabase.js';

/**
 * Determine which multiplayer backend to use:
 * - Explicit `VITE_ONLINE_BACKEND=vercel` or `supabase` always wins.
 * - Otherwise, if Supabase env vars (`VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY`) are present,
 *   keep the legacy Supabase transport active so existing deployments/tests behave identically.
 * - When Supabase env vars are absent (the zero-config default on Vercel), use `/api/online`.
 */
export function getOnlineBackendMode() {
  const env = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
  if (env.VITE_ONLINE_BACKEND === 'vercel') return 'vercel';
  if (env.VITE_ONLINE_BACKEND === 'supabase') return 'supabase';
  return isRealtimeConfigured ? 'supabase' : 'vercel';
}

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      httpOk: false,
      status: response.status,
      nonJson: true,
      data: null,
    };
  }
  const data = await response.json();
  return {
    httpOk: response.ok,
    status: response.status,
    nonJson: false,
    data,
  };
}

export async function fetchVercelLobby() {
  try {
    const { httpOk, nonJson, data } = await requestJson('/api/online?action=lobby', {
      method: 'GET',
    });
    if (nonJson || !data) {
      return { available: false, configured: false, games: [], error: null };
    }
    if (!httpOk || data.ok === false) {
      return {
        available: true,
        configured: true,
        games: [],
        error: data.error || 'Could not load open matches.',
      };
    }
    return {
      available: true,
      configured: Boolean(data.configured),
      games: Array.isArray(data.games) ? data.games : [],
      error: null,
    };
  } catch (err) {
    return {
      available: false,
      configured: false,
      games: [],
      error: err?.message || 'Network error contacting /api/online.',
    };
  }
}

export async function createVercelMatch({
  playerId,
  username,
  variant,
  hostColor,
  variantOptions,
  gameId,
  listed = true,
  noPublicJoin = false,
  allowSpectators = true,
}) {
  const { httpOk, nonJson, data } = await requestJson('/api/online', {
    method: 'POST',
    body: JSON.stringify({
      action: 'create',
      playerId,
      username,
      variant,
      hostColor,
      variantOptions,
      gameId,
      listed,
      noPublicJoin,
      allowSpectators,
    }),
  });
  if (nonJson || !httpOk || !data?.ok) {
    throw new Error(data?.error || 'Could not create match on Vercel.');
  }
  return data.game;
}

export async function joinVercelMatch({ gameId, playerId, username, inviteKey = '' }) {
  const { nonJson, status, data } = await requestJson('/api/online', {
    method: 'POST',
    body: JSON.stringify({
      action: 'join',
      gameId,
      playerId,
      username,
      inviteKey,
    }),
  });
  if (nonJson) {
    return { configured: false, found: false, game: null };
  }
  if (status === 404) {
    return { configured: true, found: false, game: null };
  }
  return {
    configured: data?.configured !== false,
    found: Boolean(data?.game),
    ok: Boolean(data?.ok),
    seatTaken: Boolean(data?.seatTaken),
    inviteRequired: Boolean(data?.inviteRequired),
    forbidden: status === 403,
    role: data?.role || null,
    game: data?.game || null,
    error: data?.error || null,
  };
}

export async function cancelVercelMatch({ gameId, playerId }) {
  const { httpOk, data } = await requestJson('/api/online', {
    method: 'POST',
    body: JSON.stringify({
      action: 'cancel',
      gameId,
      playerId,
    }),
  });
  if (!httpOk || !data?.ok) {
    throw new Error(data?.error || 'Could not cancel match.');
  }
  return data.game;
}

export async function fetchVercelGameState({
  gameId,
  playerId,
  isHost,
  isSpectator = false,
}) {
  const params = new URLSearchParams({
    action: 'state',
    gameId,
    playerId: playerId || '',
    isHost: isHost ? '1' : '0',
    watch: isSpectator ? '1' : '0',
  });
  const { httpOk, status, nonJson, data } = await requestJson(`/api/online?${params.toString()}`, {
    method: 'GET',
  });
  if (nonJson || !data) {
    return { configured: false, found: false };
  }
  if (status === 403) {
    return {
      configured: true,
      found: false,
      forbidden: true,
      error: data.error || 'This match is private and does not allow spectators.',
    };
  }
  if (!httpOk || data.ok === false) {
    throw new Error(data.error || 'Failed to sync game state.');
  }
  return data;
}

export async function postVercelMove({ gameId, playerId, intent }) {
  const { httpOk, data } = await requestJson('/api/online', {
    method: 'POST',
    body: JSON.stringify({
      action: 'move',
      gameId,
      playerId,
      intent,
    }),
  });
  if (!httpOk || !data?.ok) {
    throw new Error(data?.error || 'Move request failed.');
  }
  return data;
}

export async function postVercelResign({ gameId, playerId }) {
  const { httpOk, data } = await requestJson('/api/online', {
    method: 'POST',
    body: JSON.stringify({
      action: 'resign',
      gameId,
      playerId,
    }),
  });
  if (!httpOk || !data?.ok) {
    throw new Error(data?.error || 'Resign request failed.');
  }
  return data.game;
}

export async function postVercelNewGame({ gameId, playerId }) {
  const { httpOk, data } = await requestJson('/api/online', {
    method: 'POST',
    body: JSON.stringify({
      action: 'new-game',
      gameId,
      playerId,
    }),
  });
  if (!httpOk || !data?.ok) {
    throw new Error(data?.error || 'New game request failed.');
  }
  return data.game;
}

export async function postVercelChat({ gameId, playerId, by, text, messageId }) {
  const { httpOk, data } = await requestJson('/api/online', {
    method: 'POST',
    body: JSON.stringify({
      action: 'chat',
      gameId,
      playerId,
      by,
      text,
      messageId,
    }),
  });
  if (!httpOk || !data?.ok) {
    throw new Error(data?.error || 'Chat send failed.');
  }
  return data.message;
}
