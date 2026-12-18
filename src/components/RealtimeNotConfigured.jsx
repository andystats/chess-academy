// Shown wherever online play needs backend store credentials this build doesn't have yet.
// Lessons, the Live Chess Coach, Free Play, and Two-Sided Sandbox all work without it.
export default function RealtimeNotConfigured() {
  return (
    <div className="border-3 border-foreground bg-white p-5 text-sm leading-6 text-gray-700">
      <p className="font-bold text-foreground">Online multiplayer store isn&rsquo;t connected yet.</p>
      <p className="mt-2">
        To enable live online matches and the Chess Salon on Vercel, open your Vercel project
        dashboard &rarr; <strong>Storage</strong> &rarr; connect a free <strong>Upstash Redis</strong>{' '}
        database (which automatically sets <code className="font-mono">UPSTASH_REDIS_REST_URL</code>{' '}
        / <code className="font-mono">KV_REST_API_URL</code>) and redeploy. Live Coach, lessons,
        practice positions, and Free Play all work right now without it.
      </p>
    </div>
  );
}
