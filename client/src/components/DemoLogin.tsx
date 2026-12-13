/**
 * One-click sign-in with the seeded accounts, for trying the app out. Vite replaces the flags below
 * at build time, so a normal production build contains neither the buttons nor the credentials.
 */
export function DemoLogin({ onPick, busy }: { onPick: (email: string, password: string) => void; busy: boolean }) {
  if (!(import.meta.env.DEV || import.meta.env.VITE_DEMO_LOGIN === 'true')) return null;

  // Must match server/src/scripts/seedData.ts.
  const accounts = [
    { label: 'Try as user', email: 'priya.user@nearbuzz.test' },
    { label: 'Try as organizer', email: 'maya.organizer@nearbuzz.test' },
  ];

  return (
    <div className="demo-login" role="group" aria-label="Demo accounts">
      <p className="muted">Just exploring? Use a demo account.</p>
      {accounts.map(({ label, email }) => (
        <button key={email} type="button" className="btn btn-secondary" disabled={busy} onClick={() => onPick(email, 'nearbuzz123')}>
          {label}
        </button>
      ))}
    </div>
  );
}
