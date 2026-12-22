import { useEffect, useState } from 'react';

// Browsers fire this once, early, so it is caught here rather than when the hint first renders.
let pendingPrompt = null;
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    pendingPrompt = event;
    window.dispatchEvent(new Event('install-ready'));
  });
}

// One line on the home page offering to install the app. Chrome and Edge give us a button; iPhones
// only allow it from the Share menu, so there we say how. Shows nothing once installed.
export default function InstallHint() {
  const [prompt, setPrompt] = useState(pendingPrompt);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const update = () => setPrompt(pendingPrompt);
    window.addEventListener('install-ready', update);
    return () => window.removeEventListener('install-ready', update);
  }, []);

  if (prompt) {
    const install = async () => {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      setInstalled(outcome === 'accepted');
      pendingPrompt = null;
      setPrompt(null);
    };
    return (
      <button type="button" onClick={install} className="mt-6 min-h-[3.5rem] w-full bg-foreground px-4 text-base font-bold text-white hover:bg-accent-yellow hover:text-foreground">
        Install the app
      </button>
    );
  }
  // The browser withdraws the button after installing, so say why it went away.
  if (installed) {
    return <p role="status" className="mt-6 text-sm font-bold leading-6">Installed. You&apos;ll find it with your other apps.</p>;
  }
  // `standalone` exists only on iPhone and iPad, and is false in the browser there.
  if (window.navigator.standalone === false) {
    return <p className="mt-6 text-sm font-bold leading-6">To install: tap Share, then Add to Home Screen.</p>;
  }
  return null;
}
