import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import handler, {
  createMemoryOnlineStore,
  setOnlineStoreOverride,
} from './online.js';

function mockRes() {
  const res = {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, val) {
      this.headers[key] = val;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
    end() {
      return this;
    },
  };
  return res;
}

async function callApi({ method = 'GET', url = '/api/online', body = null }) {
  const res = mockRes();
  await handler({ method, url, body }, res);
  return { status: res.statusCode, data: res.body };
}

describe('api/online Vercel multiplayer serverless function', () => {
  beforeEach(() => {
    setOnlineStoreOverride(createMemoryOnlineStore());
  });

  afterEach(() => {
    setOnlineStoreOverride(null);
  });

  it('reports configured: false cleanly when no Redis store is attached yet', async () => {
    setOnlineStoreOverride(null);
    const prevUpstash = process.env.UPSTASH_REDIS_REST_URL;
    const prevKv = process.env.KV_REST_API_URL;
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.KV_REST_API_URL;

    try {
      const { status, data } = await callApi({
        method: 'GET',
        url: '/api/online?action=lobby',
      });
      expect(status).toBe(200);
      expect(data).toMatchObject({ ok: true, configured: false, games: [] });
    } finally {
      if (prevUpstash) process.env.UPSTASH_REDIS_REST_URL = prevUpstash;
      if (prevKv) process.env.KV_REST_API_URL = prevKv;
    }
  });

  it('runs a full server-authoritative Standard Chess lifecycle (create, lobby, join, moves, chat, resign, new-game)', async () => {
    // 1. Host creates a waiting match
    const created = await callApi({
      method: 'POST',
      body: {
        action: 'create',
        playerId: 'host_tab_1',
        username: 'Nimzo',
        variant: 'standard',
        hostColor: 'white',
      },
    });
    expect(created.status).toBe(200);
    expect(created.data.ok).toBe(true);
    const gameId = created.data.game.id;

    // 2. Match appears in open lobby
    const lobbyBefore = await callApi({
      method: 'GET',
      url: '/api/online?action=lobby',
    });
    expect(lobbyBefore.data.games.map((g) => g.id)).toContain(gameId);

    // 3. Friend joins as Black
    const joined = await callApi({
      method: 'POST',
      body: {
        action: 'join',
        gameId,
        playerId: 'friend_tab_2',
        username: 'Capablanca',
      },
    });
    expect(joined.status).toBe(200);
    expect(joined.data).toMatchObject({ ok: true, role: 'joiner', seatTaken: false });

    // Ongoing active match stays visible in the salon lobby so visitors can watch live
    const lobbyAfter = await callApi({
      method: 'GET',
      url: '/api/online?action=lobby',
    });
    const activeInLobby = lobbyAfter.data.games.find((g) => g.id === gameId);
    expect(activeInLobby).toBeTruthy();
    expect(activeInLobby.status).toBe('active');
    expect(activeInLobby.joiner).toEqual({ username: 'Capablanca' });

    // 4. Out-of-turn move by Black is rejected without mutating seq
    const wrongTurn = await callApi({
      method: 'POST',
      body: {
        action: 'move',
        gameId,
        playerId: 'friend_tab_2',
        intent: { pieceMove: { from: 'e7', to: 'e5' } },
      },
    });
    expect(wrongTurn.data.applied).toBe(false);
    expect(wrongTurn.data.game.seq).toBe(1);

    // 5. Legal move 1. e4 by White succeeds on server
    const move1 = await callApi({
      method: 'POST',
      body: {
        action: 'move',
        gameId,
        playerId: 'host_tab_1',
        intent: { pieceMove: { from: 'e2', to: 'e4' } },
      },
    });
    expect(move1.data.applied).toBe(true);
    expect(move1.data.game.seq).toBe(2);

    // 6. Legal reply 1...e5 by Black succeeds EVEN without host tab broadcasting
    const move2 = await callApi({
      method: 'POST',
      body: {
        action: 'move',
        gameId,
        playerId: 'friend_tab_2',
        intent: { pieceMove: { from: 'e7', to: 'e5' } },
      },
    });
    expect(move2.data.applied).toBe(true);
    expect(move2.data.game.seq).toBe(3);

    // 7. Chat & State sync return both board state, chat, and presence
    await callApi({
      method: 'POST',
      body: {
        action: 'chat',
        gameId,
        playerId: 'friend_tab_2',
        by: 'black',
        text: 'Good luck!',
      },
    });

    const statePoll = await callApi({
      method: 'GET',
      url: `/api/online?action=state&gameId=${gameId}&playerId=host_tab_1&isHost=1`,
    });
    expect(statePoll.data.found).toBe(true);
    expect(statePoll.data.game.seq).toBe(3);
    expect(statePoll.data.chat).toHaveLength(1);
    expect(statePoll.data.chat[0].text).toBe('Good luck!');
    expect(statePoll.data.activePlayerIds).toContain('host_tab_1');
    expect(statePoll.data.activePlayerIds).toContain('friend_tab_2');

    // 8. Resign removes finished game from salon; Host New Game re-lists it
    const resigned = await callApi({
      method: 'POST',
      body: { action: 'resign', gameId, playerId: 'friend_tab_2' },
    });
    expect(resigned.data.game.result).toEqual({ winner: 'white', reason: 'Resigned' });

    const lobbyAfterResign = await callApi({
      method: 'GET',
      url: '/api/online?action=lobby',
    });
    expect(lobbyAfterResign.data.games.map((g) => g.id)).not.toContain(gameId);

    const restarted = await callApi({
      method: 'POST',
      body: { action: 'new-game', gameId, playerId: 'host_tab_1' },
    });
    expect(restarted.data.game.result).toBeNull();
    expect(restarted.data.game.seq).toBe(1);
    expect(restarted.data.game.epoch).toBeGreaterThan(created.data.game.epoch);
  });

  it('supports invite-only join opt-out, spectator count tracking, and private hidden tables', async () => {
    // 1. Host creates a match opting out of public joining, while still allowing salon spectators
    const created = await callApi({
      method: 'POST',
      body: {
        action: 'create',
        playerId: 'host_invite',
        username: 'Botvinnik',
        variant: 'standard',
        hostColor: 'white',
        noPublicJoin: true,
        allowSpectators: true,
      },
    });
    expect(created.status).toBe(200);
    const { id: gameId, inviteKey } = created.data.game;
    expect(inviteKey).toBeTruthy();

    // Salon listing shows the table as noPublicJoin without leaking inviteKey
    const lobby = await callApi({ method: 'GET', url: '/api/online?action=lobby' });
    const listed = lobby.data.games.find((g) => g.id === gameId);
    expect(listed).toBeTruthy();
    expect(listed.noPublicJoin).toBe(true);
    expect(listed.inviteKey).toBeUndefined();

    // Stranger attempting to join without inviteKey is downgraded to spectator
    const strangerJoin = await callApi({
      method: 'POST',
      body: {
        action: 'join',
        gameId,
        playerId: 'random_visitor',
        username: 'Visitor',
      },
    });
    expect(strangerJoin.status).toBe(200);
    expect(strangerJoin.data).toMatchObject({
      ok: false,
      role: 'spectator',
      seatTaken: true,
      inviteRequired: true,
    });

    // Spectator watch poll increments spectatorCount (random_visitor + watcher_1 = 2) without counting as player peers
    const watchPoll = await callApi({
      method: 'GET',
      url: `/api/online?action=state&gameId=${gameId}&playerId=watcher_1&isHost=0&watch=1`,
    });
    expect(watchPoll.status).toBe(200);
    expect(watchPoll.data.spectatorCount).toBe(2);
    expect(watchPoll.data.activePlayerIds).toEqual(['host_invite']);

    // Invited friend with inviteKey claims the seat cleanly
    const invitedJoin = await callApi({
      method: 'POST',
      body: {
        action: 'join',
        gameId,
        playerId: 'invited_friend',
        username: 'Tal',
        inviteKey,
      },
    });
    expect(invitedJoin.status).toBe(200);
    expect(invitedJoin.data).toMatchObject({ ok: true, role: 'joiner', seatTaken: false });

    // 2. Host opting out of spectators (allowSpectators: false) hides table from salon & blocks watch=1
    const privateCreated = await callApi({
      method: 'POST',
      body: {
        action: 'create',
        playerId: 'private_host',
        username: 'Fischer',
        variant: 'standard',
        hostColor: 'black',
        noPublicJoin: true,
        allowSpectators: false,
      },
    });
    const privateId = privateCreated.data.game.id;

    const lobbyAfterPrivate = await callApi({ method: 'GET', url: '/api/online?action=lobby' });
    expect(lobbyAfterPrivate.data.games.map((g) => g.id)).not.toContain(privateId);

    const blockedWatch = await callApi({
      method: 'GET',
      url: `/api/online?action=state&gameId=${privateId}&playerId=watcher_1&watch=1`,
    });
    expect(blockedWatch.status).toBe(403);
  });

  it('enforces atomic piece + duck placement turns for Duck Chess variants', async () => {
    const created = await callApi({
      method: 'POST',
      body: {
        action: 'create',
        playerId: 'duck_host',
        username: 'Quack',
        variant: 'duck',
        hostColor: 'white',
      },
    });
    const gameId = created.data.game.id;

    // Missing duckSquare must be rejected cleanly without half-applying the piece move
    const halfTurn = await callApi({
      method: 'POST',
      body: {
        action: 'move',
        gameId,
        playerId: 'duck_host',
        intent: { pieceMove: { from: 'e2', to: 'e4' }, duckSquare: null },
      },
    });
    expect(halfTurn.data.applied).toBe(false);

    // Valid pieceMove + duckSquare succeeds atomically
    const fullTurn = await callApi({
      method: 'POST',
      body: {
        action: 'move',
        gameId,
        playerId: 'duck_host',
        intent: { pieceMove: { from: 'e2', to: 'e4' }, duckSquare: 'd6' },
      },
    });
    expect(fullTurn.data.applied).toBe(true);
    expect(fullTurn.data.game.seq).toBe(2);
  });
});
