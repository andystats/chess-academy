import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Loader2, Lock, EyeOff } from 'lucide-react';
import clsx from 'clsx';
import ChessSalonRoom from '../components/ChessSalonRoom.jsx';
import RealtimeNotConfigured from '../components/RealtimeNotConfigured.jsx';
import { useProfile } from '../profile/ProfileContext.jsx';
import {
  loadDisplayName,
  saveDisplayName,
  saveHostConfig,
  selfId,
} from '../online/localSnapshot.js';
import { VARIANTS } from '../online/rules.js';
import {
  cancelVercelMatch,
  createVercelMatch,
  fetchVercelLobby,
  joinVercelMatch,
} from '../online/vercelOnlineApi.js';

const VARIANT_OPTIONS = Object.entries(VARIANTS).map(([value, { pickerLabel }]) => ({
  value,
  label: pickerLabel,
}));

const COLOR_OPTIONS = [
  { value: 'white', label: 'White' },
  { value: 'black', label: 'Black' },
];

const VERCEL_LOBBY_POLL_MS = 5000;

function clampDecaySetting(value) {
  const number = Number(value);
  if (!Number.isSafeInteger(number)) return 1;
  return Math.min(9, Math.max(1, number));
}

export default function OnlineLobbyPage() {
  const navigate = useNavigate();
  const { activeProfile } = useProfile();

  const [variant, setVariant] = useState('standard');
  const [decaySettings, setDecaySettings] = useState(VARIANTS['duck-decay'].defaults);
  const [hostColor, setHostColor] = useState('white');
  const [displayName, setDisplayName] = useState(loadDisplayName);
  const [noPublicJoin, setNoPublicJoin] = useState(false);
  const [hideFromSalon, setHideFromSalon] = useState(false);
  const [games, setGames] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendConfigured, setBackendConfigured] = useState(true);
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

  useEffect(() => {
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
  }, [activeProfile, loadVercelGames]);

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
  };

  const joinGame = async (game) => {
    if (!user) return;
    setError(null);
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
          message:
            'That player locked their opponent seat to an invite link — click Watch to spectate instead.',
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
  };

  const cancelGame = async (game) => {
    if (!user) return;
    setError(null);

    try {
      await cancelVercelMatch({ gameId: game.id, playerId: user.id });
      loadVercelGames();
    } catch (err) {
      setError({ context: 'Cancel failed', message: err?.message || 'Could not cancel match.' });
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
      <section className="mx-auto max-w-6xl px-4 py-8 md:py-10">
        {/* Clean un-boxed title row */}
        <div className="flex flex-col gap-1 pb-6 sm:flex-row sm:items-baseline sm:justify-between">
          <h1 className="font-display text-3xl font-extrabold uppercase tracking-tight text-foreground sm:text-4xl">
            Chess Salon
          </h1>
          <p className="text-xs text-gray-500 sm:text-sm">
            Take an open chair, watch live boards, or open a table for a friend.
          </p>
        </div>

        {loading ? (
          <div className="mt-20 flex flex-col items-center justify-center gap-4 text-gray-400">
            <Loader2 className="animate-spin" size={28} />
            <p className="font-mono text-[10px] font-bold uppercase tracking-[0.25em]">
              Loading Salon…
            </p>
          </div>
        ) : !backendConfigured ? (
          <div className="mt-8">
            <RealtimeNotConfigured />
          </div>
        ) : (
          <>
            {error && (
              <div className="mb-8 border-l-3 border-red-600 pl-4 text-left">
                <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-red-600">
                  {error.context}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-red-700">{error.message}</p>
              </div>
            )}

            <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
              {/* Open Salon Floorplan (zero outer box) */}
              <div className="lg:col-span-8">
                <ChessSalonRoom
                  games={games}
                  currentUserId={user?.id}
                  onJoin={joinGame}
                  onCancel={cancelGame}
                  onFocusHostForm={focusHostForm}
                />
              </div>

              {/* Open Un-Boxed Host Controls separated only by a thin hairline */}
              <div
                id="create-game-form"
                className="border-t border-gray-200 pt-8 lg:col-span-4 lg:sticky lg:top-20 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0"
              >
                <h2 className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-gray-400">
                  Host a Table
                </h2>

                <div className="mt-6 flex flex-col gap-6 text-left">
                  {/* Underline input instead of a 4-sided box */}
                  <div>
                    <label
                      htmlFor="lobby-display-name"
                      className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500"
                    >
                      Your Name
                    </label>
                    <input
                      id="lobby-display-name"
                      type="text"
                      value={displayName}
                      maxLength={20}
                      placeholder="Player"
                      onChange={(event) => setDisplayName(event.target.value)}
                      onBlur={() => saveDisplayName(displayName.trim())}
                      className="mt-1 w-full border-b-2 border-foreground bg-transparent py-2 font-display text-base font-bold uppercase tracking-tight text-foreground placeholder:text-gray-300 focus:border-brand-600 focus:outline-none"
                    />
                  </div>

                  {/* Clean typographic underline tabs for Variant (no stacked boxes) */}
                  <div>
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500">
                      Rules
                    </span>
                    <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
                      {VARIANT_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setVariant(opt.value)}
                          aria-pressed={variant === opt.value}
                          className={clsx(
                            'border-b-2 pb-1 font-display text-sm font-bold uppercase tracking-tight transition-colors',
                            variant === opt.value
                              ? 'border-foreground text-foreground'
                              : 'border-transparent text-gray-400 hover:text-foreground',
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {variant === 'duck-decay' && (
                    <div className="space-y-3 border-l-2 border-gray-200 pl-4">
                      <div className="flex items-center gap-6">
                        <label className="block">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-gray-500">
                            Decay turns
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
                            className="mt-1 w-14 border-b-2 border-foreground bg-transparent py-1 font-display text-base font-bold text-foreground focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-gray-500">
                            Breaks at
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
                            className="mt-1 w-14 border-b-2 border-foreground bg-transparent py-1 font-display text-base font-bold text-foreground focus:outline-none"
                          />
                        </label>
                      </div>

                      <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs text-gray-700">
                        <input
                          type="checkbox"
                          checked={decaySettings.prime}
                          onChange={(event) =>
                            setDecaySettings((current) => ({
                              ...current,
                              prime: event.target.checked,
                            }))
                          }
                          className="h-4 w-4 accent-foreground"
                        />
                        <span>Prime charges (lift / repair)</span>
                      </label>
                      {decaySettings.prime && (
                        <label className="block">
                          <span className="block font-mono text-[10px] uppercase tracking-wider text-gray-500">
                            Charges each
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
                            className="mt-1 w-14 border-b-2 border-foreground bg-transparent py-1 font-display text-base font-bold text-foreground focus:outline-none"
                          />
                        </label>
                      )}
                    </div>
                  )}

                  {/* Clean typographic underline selector for Color */}
                  <div>
                    <span className="block font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500">
                      Your Side
                    </span>
                    <div className="mt-2 flex gap-6">
                      {COLOR_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setHostColor(opt.value)}
                          aria-pressed={hostColor === opt.value}
                          className={clsx(
                            'inline-flex items-center gap-2 border-b-2 pb-1 font-display text-sm font-bold uppercase tracking-tight transition-colors',
                            hostColor === opt.value
                              ? 'border-foreground text-foreground'
                              : 'border-transparent text-gray-400 hover:text-foreground',
                          )}
                        >
                          <span
                            className={clsx(
                              'h-2.5 w-2.5 rounded-full border border-foreground',
                              opt.value === 'white' ? 'bg-white' : 'bg-foreground',
                            )}
                          />
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Un-boxed Privacy Opt-Outs */}
                  <fieldset className="space-y-2.5 pt-1">
                    <legend className="mb-2 font-mono text-[10px] font-bold uppercase tracking-[0.18em] text-gray-500">
                      Privacy
                    </legend>

                    <label
                      htmlFor="opt-out-public-join"
                      className="flex cursor-pointer items-start gap-2.5 text-xs text-gray-700"
                    >
                      <input
                        id="opt-out-public-join"
                        type="checkbox"
                        checked={noPublicJoin}
                        onChange={(event) => setNoPublicJoin(event.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
                      />
                      <span>
                        <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                          <Lock size={11} className="text-gray-400" />
                          Invite-only seat
                        </span>
                        <span className="block text-[11px] text-gray-500">
                          Link required to take the opposite chair.
                        </span>
                      </span>
                    </label>

                    <label
                      htmlFor="opt-out-spectators"
                      className="flex cursor-pointer items-start gap-2.5 text-xs text-gray-700"
                    >
                      <input
                        id="opt-out-spectators"
                        type="checkbox"
                        checked={hideFromSalon}
                        onChange={(event) => setHideFromSalon(event.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-foreground"
                      />
                      <span>
                        <span className="inline-flex items-center gap-1 font-semibold text-foreground">
                          <EyeOff size={11} className="text-gray-400" />
                          Hide from spectators
                        </span>
                        <span className="block text-[11px] text-gray-500">
                          Unlisted board (off the public floor).
                        </span>
                      </span>
                    </label>
                  </fieldset>

                  <button
                    type="button"
                    onClick={createGame}
                    disabled={creating || !user}
                    className="mt-2 inline-flex min-h-11 w-full items-center justify-center gap-2 bg-foreground px-5 font-display text-xs font-bold uppercase tracking-widest text-white transition-colors hover:bg-brand-600 disabled:opacity-50"
                  >
                    {creating ? (
                      <Loader2 className="animate-spin" size={16} />
                    ) : (
                      <ArrowRight size={15} />
                    )}
                    <span>{creating ? 'Opening Table…' : 'Open Table'}</span>
                  </button>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
