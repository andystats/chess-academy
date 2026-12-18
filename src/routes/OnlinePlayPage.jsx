import { useMemo, useState, useEffect } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import BackLink from '../components/ui/BackLink.jsx';
import EngineGameView from '../components/EngineGameView.jsx';
import OnlineGamePanel from '../components/OnlineGamePanel.jsx';
import RealtimeNotConfigured from '../components/RealtimeNotConfigured.jsx';
import { useOnlineGame } from '../online/useOnlineGame.js';
import { useVercelOnlineGame } from '../online/useVercelOnlineGame.js';
import { loadHostConfig, selfId } from '../online/localSnapshot.js';
import { ensureSessionAndProfile, loadDisplayName } from '../online/lobbyApi.js';
import { VARIANTS, variantOptionsFromSerialized } from '../online/rules.js';
import { isRealtimeConfigured, supabase } from '../lib/supabase.js';
import { getOnlineBackendMode, joinVercelMatch } from '../online/vercelOnlineApi.js';

function readDuckDecayOptions(searchParams) {
  const defaults = VARIANTS['duck-decay'].defaults;
  const numberParam = (name, fallback) => {
    const value = Number(searchParams.get(name));
    return Number.isSafeInteger(value) && value >= 1 && value <= 9 ? value : fallback;
  };
  return {
    decayTurns: numberParam('decay', defaults.decayTurns),
    breakHits: numberParam('break', defaults.breakHits),
    prime: searchParams.get('prime') === '1',
    charges: numberParam('charges', defaults.charges),
  };
}

export default function OnlinePlayPage() {
  const { gameId } = useParams();
  const [searchParams] = useSearchParams();
  const backendMode = getOnlineBackendMode();
  const isVercelBackend = backendMode === 'vercel';

  const [dbConfig, setDbConfig] = useState(null);
  const [vercelUnconfigured, setVercelUnconfigured] = useState(false);
  const [loading, setLoading] = useState(isVercelBackend ? true : isRealtimeConfigured);

  // --- Vercel + Upstash Redis Match Join / Load ---
  useEffect(() => {
    if (!isVercelBackend) return;

    let cancelled = false;
    async function initVercelPlay() {
      const pid = selfId();
      try {
        const joined = await joinVercelMatch({
          gameId,
          playerId: pid,
          username: loadDisplayName() || 'Player',
        });
        if (cancelled) return;

        if (!joined.configured) {
          setVercelUnconfigured(true);
          setLoading(false);
          return;
        }

        if (joined.found && joined.game) {
          const g = joined.game;
          const isHost = g.host_id === pid;
          let variantOptions = g.variantOptions || {};
          if (!Object.keys(variantOptions).length) {
            try {
              variantOptions = variantOptionsFromSerialized(g.variant, g.state);
            } catch {
              variantOptions = g.variant === 'duck-decay' ? readDuckDecayOptions(searchParams) : {};
            }
          }
          setDbConfig({
            variant: g.variant,
            hostColor: g.host_color,
            isHost,
            variantOptions,
            initialServerGame: g,
            initialSeatTaken: Boolean(joined.seatTaken),
          });
        }
      } catch (err) {
        console.error('Vercel match lookup error:', err);
      }
      if (!cancelled) setLoading(false);
    }

    initVercelPlay();
    return () => {
      cancelled = true;
    };
  }, [isVercelBackend, gameId, searchParams]);

  // --- Legacy Supabase Match Join / Load ---
  useEffect(() => {
    if (isVercelBackend || !isRealtimeConfigured) return;

    async function initPlay() {
      const { user, error: sessionError } = await ensureSessionAndProfile();
      if (sessionError) console.error('Play session error:', sessionError);

      const { data, error } = await supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .single();

      if (!error && data) {
        const isHost = data.host_id === user?.id;
        let variantOptions = {};
        try {
          variantOptions = variantOptionsFromSerialized(data.variant, data.state);
        } catch {
          variantOptions = data.variant === 'duck-decay' ? readDuckDecayOptions(searchParams) : {};
        }
        setDbConfig({
          variant: data.variant,
          hostColor: data.host_color,
          isHost,
          variantOptions,
        });

        if (!isHost && data.status === 'waiting' && !data.joiner_id && user) {
          const { error: joinError } = await supabase
            .from('games')
            .update({
              joiner_id: user.id,
              status: 'active',
            })
            .eq('id', gameId)
            .eq('status', 'waiting');
          if (joinError) console.error('Auto-join error:', joinError);
        }
      } else if (error) {
        console.error('Game lookup error:', error);
      }
      setLoading(false);
    }

    initPlay();
  }, [isVercelBackend, gameId, searchParams]);

  const config = useMemo(() => {
    if (dbConfig) return dbConfig;

    const hostConfig = loadHostConfig(gameId);
    if (hostConfig && Object.hasOwn(VARIANTS, hostConfig.variant)) return { ...hostConfig, isHost: true };

    const variant = searchParams.get('v');
    const hostSideChar = searchParams.get('host');
    if (!variant || !hostSideChar) return null;
    if (!Object.hasOwn(VARIANTS, variant)) return null;

    const hostColor = hostSideChar === 'w' ? 'white' : 'black';
    const variantOptions = variant === 'duck-decay' ? readDuckDecayOptions(searchParams) : {};
    return { variant, hostColor, isHost: false, variantOptions };
  }, [gameId, searchParams, dbConfig]);

  if (loading) {
    return (
      <div className="flex h-96 flex-col items-center justify-center gap-4 text-gray-500">
        <Loader2 className="animate-spin" size={32} />
        <p className="font-mono text-xs font-bold uppercase tracking-widest">Joining match…</p>
      </div>
    );
  }

  if (vercelUnconfigured && isVercelBackend) {
    return (
      <div>
        <BackLink to="/arena" label="Practice Arena" />
        <div className="mx-auto max-w-2xl px-4 py-12">
          <RealtimeNotConfigured mode="vercel" />
        </div>
      </div>
    );
  }

  if (!config) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <h1 className="font-display text-2xl font-bold uppercase tracking-tight text-foreground">
          Invalid invite link
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          This link looks broken or expired. Ask your friend to send a new one.
        </p>
        <div className="mt-8">
          <BackLink to="/arena" label="Return to Arena" />
        </div>
      </div>
    );
  }

  const selfColor = config.isHost ? config.hostColor : (config.hostColor === 'white' ? 'black' : 'white');
  const fullConfig = { ...config, selfColor, selfId: selfId() };

  return isVercelBackend ? (
    <VercelOnlineGameWrapper gameId={gameId} config={fullConfig} />
  ) : (
    <SupabaseOnlineGameWrapper gameId={gameId} config={fullConfig} />
  );
}

function VercelOnlineGameWrapper({ gameId, config }) {
  const game = useVercelOnlineGame({ gameId, ...config });
  return (
    <div>
      <BackLink to="/arena" label="Practice Arena" />
      <EngineGameView game={game} panel={<OnlineGamePanel game={game} />} />
    </div>
  );
}

function SupabaseOnlineGameWrapper({ gameId, config }) {
  const game = useOnlineGame({ gameId, ...config });
  return (
    <div>
      <BackLink to="/arena" label="Practice Arena" />
      <EngineGameView game={game} panel={<OnlineGamePanel game={game} />} />
    </div>
  );
}
