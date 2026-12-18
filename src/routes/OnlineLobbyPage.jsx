import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, Users, Loader2 } from 'lucide-react';
import BackLink from '../components/ui/BackLink.jsx';
import RealtimeNotConfigured from '../components/RealtimeNotConfigured.jsx';
import SegmentedControl from '../components/ui/SegmentedControl.jsx';
import { isRealtimeConfigured, supabase } from '../lib/supabase.js';
import { useProfile } from '../profile/ProfileContext.jsx';
import { ensureSessionAndProfile, loadDisplayName, saveDisplayName } from '../online/lobbyApi.js';
import { newGameId, saveHostConfig, selfId } from '../online/localSnapshot.js';
import { VARIANTS, createVariantGame } from '../online/rules.js';
import {
  cancelVercelMatch,
  createVercelMatch,
  fetchVercelLobby,
  getOnlineBackendMode,
  joinVercelMatch,
} from '../online/vercelOnlineApi.js';

const VARIANT_OPTIONS = Object.entries(VARIANTS).map(([value, { pickerLabel, sublabel }]) => ({
  value,
  label: pickerLabel,
  sublabel,
}));

const COLOR_OPTIONS = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
];

const WAITING_SHELF_LIFE_MS = 60 * 60 * 1000; // open matches show for 1 hour
const VERCEL_LOBBY_POLL_MS = 5000;

function isMissingVariantEnum(error) {
  return error?.code === '22P02' && error?.message?.includes('chess_variant');
}

function clampDecaySetting(value) {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) return 1;
  return Math.min(9, Math.max(1, number));
}

export default function OnlineLobbyPage() {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();
  const backendMode = getOnlineBackendMode();
  const isVercelBackend = backendMode === 'vercel';

  const [variant, setVariant] = useState('standard');
  const [decaySettings, setDecaySettings] = useState(VARIANTS['duck-decay'].defaults);
  const [hostColor, setHostColor] = useState('white');
  const [displayName, setDisplayName] = useState(loadDisplayName);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(isVercelBackend ? true : isRealtimeConfigured);
  const [backendConfigured, setBackendConfigured] = useState(
    isVercelBackend ? true : isRealtimeConfigured,
  );
  const [creating, setCreating] = useState(false);
  const [user, setUser] = useState(null);
  const [error, setError] = useState(null);

  const loadVercelGames = useCallback(async () => {
    const res = await fetchVercelLobby();
    setBackendConfigured(res.configured);
    if (res.error && res.available) {
      setError({ context: 'Could not load open matches', message: res.error });
    } else {
      setGames(res.games);
    }
    setLoading(false);
    return res.configured;
  }, []);

  // --- Vercel + Upstash Redis Lobby Lifecycle ---
  useEffect(() => {
    if (!isVercelBackend) return undefined;

    let cancelled = false;
    let timerId = null;
    const playerId = selfId();
    setUser({ id: playerId });
    setDisplayName((current) => current || activeProfile?.name || '');

    async function poll() {
      const configured = await loadVercelGames();
      if (cancelled || !configured) return;
      timerId = setTimeout(() => {
        if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
          poll();
        } else {
          timerId = setTimeout(poll, VERCEL_LOBBY_POLL_MS);
        }
      }, VERCEL_LOBBY_POLL_MS);
    }

    poll();
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
    };
  }, [isVercelBackend, activeProfile, loadVercelGames]);

  // --- Legacy Supabase Lobby Lifecycle (preserved during parallel staging) ---
  const fetchSupabaseGames = useCallback(async () => {
    const { data, error: listError } = await supabase
      .from('games')
      .select('*, host:host_id(username, avatar_url)')
      .eq('status', 'waiting')
      .gte('created_at', new Date(Date.now() - WAITING_SHELF_LIFE_MS).toISOString())
      .order('created_at', { ascending: false });

    if (listError) {
      console.error('Lobby list error:', listError);
      setError({ context: 'Could not load open matches', message: listError.message, hint: listError.hint });
    } else {
      setGames(data || []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isVercelBackend || !isRealtimeConfigured) return undefined;

    async function initLobby() {
      const { user: sessionUser, error: sessionError } = await ensureSessionAndProfile({
        username: loadDisplayName() || activeProfile?.name,
        avatar: activeProfile?.avatar,
      });
      setUser(sessionUser);
      setDisplayName((current) => current || activeProfile?.name || '');
      if (sessionError) {
        console.error('Lobby sign-in error:', sessionError);
        setError({ context: 'Lobby sign-in failed', ...sessionError });
        if (!sessionUser) {
          setLoading(false);
          return;
        }
      }

      fetchSupabaseGames();
    }

    initLobby();

    const subscription = supabase
      .channel('lobby-games')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'games' }, fetchSupabaseGames)
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [isVercelBackend, activeProfile, fetchSupabaseGames]);

  const syncDisplayName = async () => {
    saveDisplayName(displayName.trim());
    if (isVercelBackend) return null;
    const { error: nameError } = await ensureSessionAndProfile({
      username: displayName,
      avatar: activeProfile?.avatar,
    });
    return nameError;
  };

  const inviteParamsFor = (selectedVariant, selectedColor, options) => {
    const params = new URLSearchParams({ v: selectedVariant, host: selectedColor[0] });
    if (selectedVariant === 'duck-decay') {
      params.set('decay', String(options.decayTurns));
      params.set('break', String(options.breakHits));
      if (options.prime) {
        params.set('prime', '1');
        params.set('charges', String(options.charges));
      }
    }
    return params.toString();
  };

  const createGame = async () => {
    if (!user) return;
    setCreating(true);
    setError(null);

    const variantOptions = variant === 'duck-decay' ? decaySettings : {};

    if (isVercelBackend) {
      saveDisplayName(displayName.trim());
      try {
        const created = await createVercelMatch({
          playerId: user.id,
          username: displayName.trim() || activeProfile?.name || 'Player',
          variant,
          hostColor,
          variantOptions,
        });
        saveHostConfig(created.id, { variant, hostColor, variantOptions });
        navigate(`/play/${created.id}?${inviteParamsFor(variant, hostColor, variantOptions)}`);
      } catch (err) {
        setError({
          context: 'Create match failed',
          message: err?.message || 'Could not create match.',
        });
        setCreating(false);
      }
      return;
    }

    const nameError = await syncDisplayName();
    if (nameError) {
      setError({ context: 'Create match failed', ...nameError });
      setCreating(false);
      return;
    }

    const initialState = createVariantGame(variant, undefined, variantOptions).serialize();
    const openInviteOnlyGame = () => {
      const id = newGameId();
      saveHostConfig(id, { variant, hostColor, variantOptions });
      navigate(`/play/${id}?${inviteParamsFor(variant, hostColor, variantOptions)}`);
    };

    const { data, error: createError } = await supabase
      .from('games')
      .insert({
        variant,
        host_id: user.id,
        host_color: hostColor,
        status: 'waiting',
        state: initialState,
        epoch: Date.now(),
      })
      .select()
      .single();

    if (createError) {
      if (variant === 'duck-decay' && isMissingVariantEnum(createError)) {
        openInviteOnlyGame();
        return;
      }
      console.error('Create match error:', createError);
      setError({ context: 'Create match failed', message: createError.message, hint: createError.hint });
      setCreating(false);
    } else {
      saveHostConfig(data.id, { variant, hostColor, variantOptions });
      navigate(`/play/${data.id}?${inviteParamsFor(variant, hostColor, variantOptions)}`);
    }
  };

  const joinGame = async (game) => {
    if (!user) return;
    setError(null);

    if (isVercelBackend) {
      saveDisplayName(displayName.trim());
      try {
        const joined = await joinVercelMatch({
          gameId: game.id,
          playerId: user.id,
          username: displayName.trim() || activeProfile?.name || 'Player',
        });
        if (!joined.found) {
          setError({ context: 'Join match failed', message: 'That match is no longer open.' });
          loadVercelGames();
          return;
        }
        if (joined.seatTaken) {
          setError({ context: 'Join match failed', message: 'That seat was just taken. Pick another match.' });
          loadVercelGames();
          return;
        }
        navigate(`/play/${game.id}?v=${game.variant}&host=${game.host_color[0]}`);
      } catch (err) {
        setError({ context: 'Join match failed', message: err?.message || 'Could not join match.' });
      }
      return;
    }

    const nameError = await syncDisplayName();
    if (nameError) {
      setError({ context: 'Join match failed', ...nameError });
      return;
    }

    const { data, error: joinError } = await supabase
      .from('games')
      .update({
        joiner_id: user.id,
        status: 'active',
      })
      .eq('id', game.id)
      .eq('status', 'waiting')
      .select();

    if (joinError) {
      console.error('Join match error:', joinError);
      setError({ context: 'Join match failed', message: joinError.message, hint: joinError.hint });
    } else if (!data?.length) {
      setError({ context: 'Join match failed', message: 'That seat was just taken. Pick another match.' });
      fetchSupabaseGames();
    } else {
      navigate(`/play/${game.id}?v=${game.variant}&host=${game.host_color[0]}`);
    }
  };

  const cancelGame = async (game) => {
    if (!user) return;
    setError(null);

    if (isVercelBackend) {
      try {
        await cancelVercelMatch({ gameId: game.id, playerId: user.id });
        loadVercelGames();
      } catch (err) {
        setError({ context: 'Cancel failed', message: err?.message || 'Could not cancel match.' });
      }
      return;
    }

    const { error: cancelError } = await supabase
      .from('games')
      .update({ status: 'completed' })
      .eq('id', game.id)
      .eq('host_id', user.id)
      .eq('status', 'waiting');

    if (cancelError) {
      console.error('Cancel match error:', cancelError);
      setError({ context: 'Cancel failed', message: cancelError.message, hint: cancelError.hint });
    } else {
      fetchSupabaseGames();
    }
  };

  return (
    <div className="min-h-screen bg-gray-50/50">
      <BackLink to="/arena" label="Practice Arena" />

      <section className="mx-auto max-w-5xl px-4 py-16">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl text-left">
            <div className="inline-flex items-center gap-2 rounded-full bg-brand-100 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-brand-700 ring-1 ring-inset ring-brand-700/10">
              <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-brand-600" />
              Live Matchmaking
            </div>
            <h1 className="mt-4 font-display text-5xl font-bold uppercase tracking-tight text-foreground sm:text-6xl">
              Online <span className="text-brand-600">Arena</span>
            </h1>
            <p className="mt-4 text-base leading-7 text-gray-600">
              Battle friends over a direct invite link or join an open match in the lobby — supporting
              Standard Chess, Duck Chess, and Duck Decay.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-32 flex flex-col items-center justify-center gap-6 text-gray-400">
            <Loader2 className="animate-spin" size={40} />
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.3em]">Entering Lobby Room…</p>
          </div>
        ) : !backendConfigured ? (
          <div className="mt-12">
            <RealtimeNotConfigured mode={isVercelBackend ? 'vercel' : 'supabase'} />
          </div>
        ) : (
          <>
            {error && (
              <div className="mt-10 rounded-2xl border-2 border-red-200 bg-red-50 p-5 text-left">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-red-600">
                  {error.context}
                </p>
                <p className="mt-2 text-sm font-bold text-red-700">{error.message}</p>
                {error.hint && <p className="mt-1 text-sm text-red-600/80">{error.hint}</p>}
              </div>
            )}
            <div className="mt-16 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
              {/* Game List */}
              <div className="lg:col-span-8">
                <div className="mb-8 flex items-center justify-between border-b-2 border-gray-200 pb-4">
                  <h2 className="flex items-center gap-3 font-display text-2xl font-bold uppercase tracking-tight">
                    <Users className="text-brand-600" size={24} />
                    Open Matches
                  </h2>
                  <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400">
                    <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
                    {games.length} available
                  </div>
                </div>

                {games.length === 0 ? (
                  <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-gray-200 bg-white/50 p-16 text-center shadow-inner">
                    <div className="mb-4 rounded-full bg-gray-100 p-4">
                      <Plus className="text-gray-300" size={32} />
                    </div>
                    <p className="font-display text-lg font-bold uppercase tracking-tight text-gray-400">No open games</p>
                    <p className="mt-1 text-sm text-gray-500">Create a match on the right and share the invite link with a friend!</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {games.map((game) => (
                      <div
                        key={game.id}
                        className="group flex flex-col justify-between rounded-2xl border-2 border-gray-200 bg-white p-5 transition-all hover:-translate-y-1 hover:border-brand-600 hover:shadow-xl hover:shadow-brand-900/5"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gray-50 text-3xl transition-transform group-hover:scale-110">
                            {VARIANTS[game.variant]?.icon ?? '♔'}
                          </div>
                          <div className="text-right">
                            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400">
                              {VARIANTS[game.variant]?.pickerLabel ?? game.variant}
                            </p>
                            <div className="mt-1 flex items-center justify-end gap-1.5">
                              <div className={`h-2 w-2 rounded-full ${game.host_color === 'white' ? 'border border-gray-300 bg-white' : 'bg-gray-900'}`} />
                              <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">{game.host_color}</span>
                            </div>
                          </div>
                        </div>

                        <div className="mt-6 border-t border-gray-100 pt-5">
                          <p className="text-xs text-gray-500">Host</p>
                          <p className="truncate font-display text-lg font-bold uppercase tracking-tight text-foreground">
                            {game.host?.username || 'Anonymous'}
                          </p>
                        </div>

                        {game.host_id === user?.id ? (
                          <button
                            type="button"
                            onClick={() => cancelGame(game)}
                            className="mt-6 w-full rounded-xl border-2 border-red-200 py-2.5 text-sm font-bold uppercase tracking-widest text-red-600 transition-colors hover:bg-red-50"
                          >
                            Cancel Match
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => joinGame(game)}
                            className="tao-btn-primary mt-6 w-full justify-center py-2.5 text-sm"
                          >
                            Join Match
                            <ArrowRight className="ml-2" size={16} />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Create Panel */}
              <div id="create-game-form" className="lg:col-span-4">
                <div className="sticky top-8 overflow-hidden rounded-3xl border-2 border-gray-900 bg-gray-900 p-1 shadow-2xl">
                  <div className="rounded-[22px] bg-white p-6 sm:p-8">
                    <h2 className="font-display text-2xl font-bold uppercase tracking-tight text-gray-900">
                      Host Match
                    </h2>
                    <p className="mt-2 text-sm text-gray-500">Configure your rules and invite a challenger.</p>

                    <div className="mt-10 flex flex-col gap-8 text-left">
                      <div>
                        <label htmlFor="lobby-display-name" className="mb-3 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                          Playing As
                        </label>
                        <input
                          id="lobby-display-name"
                          type="text"
                          value={displayName}
                          maxLength={20}
                          placeholder="Player"
                          onChange={(event) => setDisplayName(event.target.value)}
                          onBlur={() => saveDisplayName(displayName.trim())}
                          className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 font-display text-sm font-bold uppercase tracking-tight text-foreground placeholder:text-gray-300 focus:border-brand-600 focus:outline-none"
                        />
                        <p className="mt-2 text-[11px] leading-4 text-gray-400">
                          Shown to opponents when you host or join. No account needed.
                        </p>
                      </div>

                      <div>
                        <label className="mb-3 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                          Select Variant
                        </label>
                        <SegmentedControl
                          options={VARIANT_OPTIONS}
                          value={variant}
                          onChange={setVariant}
                          className="grid grid-cols-1 gap-2"
                          buttonClassName="w-full items-start px-4 py-3 text-left"
                        />
                      </div>

                      {variant === 'duck-decay' && (
                        <div className="rounded-xl border-2 border-amber-200 bg-amber-50 p-4">
                          <div className="grid grid-cols-2 gap-3">
                            <label className="block">
                              <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                                Decay Lasts
                              </span>
                              <input
                                type="number"
                                min="1"
                                max="9"
                                value={decaySettings.decayTurns}
                                onChange={(event) => setDecaySettings((current) => ({ ...current, decayTurns: clampDecaySetting(event.target.value) }))}
                                className="w-full rounded-lg border-2 border-amber-300 bg-white px-3 py-2 font-display text-lg font-bold text-gray-900 focus:border-amber-500 focus:outline-none"
                              />
                            </label>
                            <label className="block">
                              <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                                Breaks At
                              </span>
                              <input
                                type="number"
                                min="1"
                                max="9"
                                value={decaySettings.breakHits}
                                onChange={(event) => setDecaySettings((current) => ({ ...current, breakHits: clampDecaySetting(event.target.value) }))}
                                className="w-full rounded-lg border-2 border-amber-300 bg-white px-3 py-2 font-display text-lg font-bold text-gray-900 focus:border-amber-500 focus:outline-none"
                              />
                            </label>
                          </div>

                          <label className="mt-4 flex items-center justify-between gap-3 border-t-2 border-amber-200 pt-4">
                            <span className="font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                              Prime: lift / repair charges
                            </span>
                            <input
                              type="checkbox"
                              checked={decaySettings.prime}
                              onChange={(event) => setDecaySettings((current) => ({ ...current, prime: event.target.checked }))}
                              className="h-5 w-5 rounded border-2 border-amber-300 accent-amber-600 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                          </label>
                          {decaySettings.prime && (
                            <label className="mt-3 block">
                              <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-amber-700">
                                Charges Each
                              </span>
                              <input
                                type="number"
                                min="1"
                                max="9"
                                value={decaySettings.charges}
                                onChange={(event) => setDecaySettings((current) => ({ ...current, charges: clampDecaySetting(event.target.value) }))}
                                className="w-full rounded-lg border-2 border-amber-300 bg-white px-3 py-2 font-display text-lg font-bold text-gray-900 focus:border-amber-500 focus:outline-none"
                              />
                            </label>
                          )}
                        </div>
                      )}

                      <div>
                        <label className="mb-3 block font-mono text-[10px] font-bold uppercase tracking-[0.2em] text-gray-400">
                          Play Side
                        </label>
                        <SegmentedControl options={COLOR_OPTIONS} value={hostColor} onChange={setHostColor} buttonClassName="flex-1" />
                      </div>

                      <button
                        type="button"
                        onClick={createGame}
                        disabled={creating || !user}
                        className="group relative flex w-full items-center justify-center gap-3 overflow-hidden rounded-xl bg-gray-900 px-6 py-4 font-display text-sm font-bold uppercase tracking-widest text-white transition-all hover:bg-brand-600 disabled:opacity-50"
                      >
                        {creating ? <Loader2 className="animate-spin" size={20} /> : <Plus size={20} className="transition-transform group-hover:rotate-90" />}
                        <span>{creating ? 'Preparing Board…' : 'Create Match'}</span>
                      </button>
                    </div>

                    <div className="mt-8 rounded-xl bg-gray-50 p-4">
                      <p className="text-center text-[10px] font-bold uppercase leading-5 tracking-wider text-gray-400">
                        Public matches are visible to players in the lobby for 1 hour.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
