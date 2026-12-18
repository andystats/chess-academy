import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Loader2, Lock, EyeOff } from 'lucide-react';
import BackLink from '../components/ui/BackLink.jsx';
import ChessSalonRoom from '../components/ChessSalonRoom.jsx';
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

const WAITING_SHELF_LIFE_MS = 60 * 60 * 1000; // salon tables show for 1 hour of activity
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
  const [noPublicJoin, setNoPublicJoin] = useState(false);
  const [hideFromSalon, setHideFromSalon] = useState(false);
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
      setError({ context: 'Could not load salon tables', message: res.error });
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
      .in('status', ['waiting', 'active'])
      .gte('created_at', new Date(Date.now() - WAITING_SHELF_LIFE_MS).toISOString())
      .order('created_at', { ascending: false });

    if (listError) {
      console.error('Lobby list error:', listError);
      setError({
        context: 'Could not load salon tables',
        message: listError.message,
        hint: listError.hint,
      });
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

  const inviteParamsFor = (selectedVariant, selectedColor, options, inviteKey = '') => {
    const params = new URLSearchParams({ v: selectedVariant, host: selectedColor[0] });
    if (selectedVariant === 'duck-decay') {
      params.set('decay', String(options.decayTurns));
      params.set('break', String(options.breakHits));
      if (options.prime) {
        params.set('prime', '1');
        params.set('charges', String(options.charges));
      }
    }
    if (inviteKey) {
      params.set('invite', inviteKey);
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
          noPublicJoin,
          allowSpectators: !hideFromSalon,
        });
        saveHostConfig(created.id, {
          variant,
          hostColor,
          variantOptions,
          noPublicJoin: Boolean(created.noPublicJoin),
          allowSpectators: created.allowSpectators !== false,
          inviteKey: created.inviteKey || '',
        });
        navigate(
          `/play/${created.id}?${inviteParamsFor(variant, hostColor, variantOptions, created.inviteKey)}`,
        );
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
      saveHostConfig(id, { variant, hostColor, variantOptions, noPublicJoin: true });
      navigate(`/play/${id}?${inviteParamsFor(variant, hostColor, variantOptions)}`);
    };

    if (noPublicJoin || hideFromSalon) {
      openInviteOnlyGame();
      return;
    }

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
      setError({
        context: 'Create match failed',
        message: createError.message,
        hint: createError.hint,
      });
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
          setError({ context: 'Join match failed', message: 'That table is no longer open.' });
          loadVercelGames();
          return;
        }
        if (joined.inviteRequired) {
          setError({
            context: 'Invite-only seat',
            message: 'That player locked their opponent seat to an invite link — click Watch to spectate instead.',
          });
          loadVercelGames();
          return;
        }
        if (joined.seatTaken) {
          setError({
            context: 'Join match failed',
            message: 'That seat was just taken. You can click Watch Live to spectate!',
          });
          loadVercelGames();
          return;
        }
        navigate(`/play/${game.id}?v=${game.variant}&host=${game.host_color[0]}`);
      } catch (err) {
        setError({
          context: 'Join match failed',
          message: err?.message || 'Could not join match.',
        });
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
      setError({
        context: 'Join match failed',
        message: 'That seat was just taken. Pick another table.',
      });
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
      setError({
        context: 'Cancel failed',
        message: cancelError.message,
        hint: cancelError.hint,
      });
    } else {
      fetchSupabaseGames();
    }
  };

  const focusHostForm = () => {
    const input = document.getElementById('lobby-display-name');
    if (input) {
      input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.focus();
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <BackLink to="/arena" label="Practice Arena" />

      <section className="mx-auto max-w-6xl px-4 py-8 md:py-10">
        <div className="max-w-2xl text-left">
          <p className="font-mono text-xs font-bold uppercase tracking-wide text-brand-600">
            Online multiplayer & live spectating
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tight text-foreground sm:text-5xl">
            Chess <span className="font-book italic font-semibold normal-case tracking-normal text-brand-500">Salon</span>
          </h1>
          <div className="gradient-divider mt-4 w-20" />
          <p className="mt-4 text-base leading-7 text-gray-600">
            Join an open chair, watch ongoing boards live, or sit down with the Coach or Stockfish
            Robot anytime.
          </p>
        </div>

        {loading ? (
          <div className="mt-24 flex flex-col items-center justify-center gap-4 text-gray-400">
            <Loader2 className="animate-spin" size={32} />
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em]">
              Loading Salon…
            </p>
          </div>
        ) : !backendConfigured ? (
          <div className="mt-10">
            <RealtimeNotConfigured mode={isVercelBackend ? 'vercel' : 'supabase'} />
          </div>
        ) : (
          <>
            {error && (
              <div className="mt-6 border-2 border-red-300 bg-white p-4 text-left">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-red-600">
                  {error.context}
                </p>
                <p className="mt-1 text-sm font-semibold text-red-700">{error.message}</p>
                {error.hint && <p className="mt-1 text-xs text-red-600/80">{error.hint}</p>}
              </div>
            )}

            <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
              {/* Illustrated White Chess Salon Floorplan */}
              <div className="lg:col-span-8">
                <ChessSalonRoom
                  games={games}
                  currentUserId={user?.id}
                  onJoin={joinGame}
                  onCancel={cancelGame}
                  onFocusHostForm={focusHostForm}
                />
              </div>

              {/* Clean White Host Table Panel */}
              <div id="create-game-form" className="lg:col-span-4">
                <div className="sticky top-6 border-3 border-foreground bg-white p-5 sm:p-6">
                  <h2 className="font-display text-xl font-bold uppercase tracking-tight text-foreground">
                    Host a Table
                  </h2>
                  <p className="mt-1 text-xs leading-5 text-gray-500">
                    Choose rules and table privacy, then share your link or wait in the salon.
                  </p>

                  <div className="mt-6 flex flex-col gap-5 text-left">
                    <div>
                      <label
                        htmlFor="lobby-display-name"
                        className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500"
                      >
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
                        className="w-full border-2 border-gray-300 bg-white px-3.5 py-2.5 font-display text-sm font-bold uppercase tracking-tight text-foreground placeholder:text-gray-300 focus:border-foreground focus:outline-none"
                      />
                    </div>

                    <div>
                      <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500">
                        Variant
                      </span>
                      <SegmentedControl
                        options={VARIANT_OPTIONS}
                        value={variant}
                        onChange={setVariant}
                        className="grid grid-cols-1 gap-2"
                        buttonClassName="w-full items-start px-3.5 py-2.5 text-left"
                      />
                    </div>

                    {variant === 'duck-decay' && (
                      <div className="border-2 border-gray-200 bg-white p-3.5">
                        <div className="grid grid-cols-2 gap-3">
                          <label className="block">
                            <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">
                              Decay Lasts
                            </span>
                            <input
                              type="number"
                              min="1"
                              max="9"
                              value={decaySettings.decayTurns}
                              onChange={(event) =>
                                setDecaySettings((current) => ({
                                  ...current,
                                  decayTurns: clampDecaySetting(event.target.value),
                                }))
                              }
                              className="w-full border-2 border-gray-300 bg-white px-3 py-1.5 font-display text-base font-bold text-foreground focus:border-foreground focus:outline-none"
                            />
                          </label>
                          <label className="block">
                            <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">
                              Breaks At
                            </span>
                            <input
                              type="number"
                              min="1"
                              max="9"
                              value={decaySettings.breakHits}
                              onChange={(event) =>
                                setDecaySettings((current) => ({
                                  ...current,
                                  breakHits: clampDecaySetting(event.target.value),
                                }))
                              }
                              className="w-full border-2 border-gray-300 bg-white px-3 py-1.5 font-display text-base font-bold text-foreground focus:border-foreground focus:outline-none"
                            />
                          </label>
                        </div>

                        <label className="mt-3 flex items-center justify-between gap-3 border-t border-gray-200 pt-3">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-gray-600">
                            Prime charges (lift / repair)
                          </span>
                          <input
                            type="checkbox"
                            checked={decaySettings.prime}
                            onChange={(event) =>
                              setDecaySettings((current) => ({
                                ...current,
                                prime: event.target.checked,
                              }))
                            }
                            className="h-4 w-4 border-2 border-foreground accent-foreground"
                          />
                        </label>
                        {decaySettings.prime && (
                          <label className="mt-3 block">
                            <span className="mb-1.5 block font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">
                              Charges Each
                            </span>
                            <input
                              type="number"
                              min="1"
                              max="9"
                              value={decaySettings.charges}
                              onChange={(event) =>
                                setDecaySettings((current) => ({
                                  ...current,
                                  charges: clampDecaySetting(event.target.value),
                                }))
                              }
                              className="w-full border-2 border-gray-300 bg-white px-3 py-1.5 font-display text-base font-bold text-foreground focus:border-foreground focus:outline-none"
                            />
                          </label>
                        )}
                      </div>
                    )}

                    <div>
                      <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500">
                        Play Side
                      </span>
                      <SegmentedControl
                        options={COLOR_OPTIONS}
                        value={hostColor}
                        onChange={setHostColor}
                        buttonClassName="flex-1"
                      />
                    </div>

                    {/* Clean White Table Privacy Opt-Outs */}
                    <fieldset className="border-t border-gray-200 pt-4">
                      <legend className="sr-only">Table Privacy Options</legend>
                      <p className="mb-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500">
                        Privacy (Opt-Out)
                      </p>

                      <div className="space-y-2.5">
                        <label
                          htmlFor="opt-out-public-join"
                          className="flex cursor-pointer items-start gap-2.5"
                        >
                          <input
                            id="opt-out-public-join"
                            type="checkbox"
                            checked={noPublicJoin}
                            onChange={(event) => setNoPublicJoin(event.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 border-2 border-foreground accent-foreground"
                          />
                          <span className="text-xs leading-4 text-foreground">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <Lock size={11} className="text-gray-500" />
                              Invite-only seat
                            </span>
                            <span className="mt-0.5 block text-[11px] text-gray-500">
                              Opt out of public joining (link required to play).
                            </span>
                          </span>
                        </label>

                        <label
                          htmlFor="opt-out-spectators"
                          className="flex cursor-pointer items-start gap-2.5"
                        >
                          <input
                            id="opt-out-spectators"
                            type="checkbox"
                            checked={hideFromSalon}
                            onChange={(event) => setHideFromSalon(event.target.checked)}
                            className="mt-0.5 h-4 w-4 shrink-0 border-2 border-foreground accent-foreground"
                          />
                          <span className="text-xs leading-4 text-foreground">
                            <span className="inline-flex items-center gap-1 font-semibold">
                              <EyeOff size={11} className="text-gray-500" />
                              Hide from spectators
                            </span>
                            <span className="mt-0.5 block text-[11px] text-gray-500">
                              Keep this table off the public floorplan.
                            </span>
                          </span>
                        </label>
                      </div>
                    </fieldset>

                    <button
                      type="button"
                      onClick={createGame}
                      disabled={creating || !user}
                      className="tao-btn-primary w-full font-display text-sm uppercase tracking-wider disabled:opacity-50"
                    >
                      {creating ? <Loader2 className="animate-spin" size={18} /> : <Plus size={18} />}
                      <span>{creating ? 'Preparing Table…' : 'Open Table'}</span>
                    </button>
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
