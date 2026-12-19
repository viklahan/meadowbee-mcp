import React, { useEffect, useState } from 'react';
import { Cloud, Lock, Mail, WifiOff } from 'lucide-react';
import { useFamily } from '../context/FamilyContext';
import { emailSignUpProblem, familyGatePhase, isValidParentPin } from '../context/familySetup';
import { CHILD_AVATARS } from '../data/badgesAndRanks';
import { loadOfficialListFor } from '../data/officialListRemote';
import { isWordBankSettled } from '../data/wordBank';
import { useWordBank } from '../hooks/useWordBank';
import type { BeeTier } from '../types';
import { LandingPage } from './LandingPage';
import { MeadowBeeLogo } from './MeadowBeeLogo';

/**
 * Sign-in-required gate. Nothing of MeadowBee renders until an account (Google, or a verified
 * email + password) is signed in
 * and has at least one child; a brand-new account sets its own Parent PIN and adds its
 * first child here (no pre-made child, no default PIN).
 */
export const FamilyGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { authReady, user, emailVerified, familyLoadStatus, hasParentProfile, childrenList } = useFamily();
  const phase = familyGatePhase({
    authReady,
    signedIn: Boolean(user),
    emailVerified,
    loadStatus: familyLoadStatus,
    hasParentProfile,
    childCount: childrenList.length,
  });
  const words = useWordBank();

  // The official list is cached locally in IndexedDB once downloaded (0 Firestore reads on repeat opens).
  // Keyed on uid + verification so a token refresh doesn't re-download mid-game.
  const uid = user?.uid ?? null;
  useEffect(() => {
    void loadOfficialListFor(user, emailVerified);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, emailVerified]);

  // If a brand-new phone launch hit a cellular hiccup and landed on the 90-word offline fallback,
  // automatically download the 4,075-word list the moment connectivity returns or the app resumes.
  useEffect(() => {
    if (!user || !emailVerified || words.status !== 'offline') return;
    const retryIfOnline = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void loadOfficialListFor(user, emailVerified, { forceRefresh: true });
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') retryIfOnline();
    };
    window.addEventListener('online', retryIfOnline);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('online', retryIfOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, emailVerified, words.status]);

  if (
    import.meta.env.DEV &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('demo_screenshot') === '1'
  ) {
    return <>{children}</>;
  }

  // Practice views build today's list from the bank, so they wait until the official list
  // has settled (loaded, not invited, or offline): no progress is recorded against the
  // hand-written stand-in while an invited account's list is still on its way.
  if (phase === 'ready' && isWordBankSettled(words.status)) return <>{children}</>;
  if (phase === 'signed-out') {
    return (
      <LandingPage>
        <SignInPanel />
      </LandingPage>
    );
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#FBFDF7] dark:bg-[#111A14] px-4 py-10 transition-colors duration-200">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#18251C] border border-[#DCE5D5] dark:border-[#2D4234] shadow-sm p-6 sm:p-8">
        <div className="flex justify-center mb-6">
          <MeadowBeeLogo variant="header" as="h1" />
        </div>
        {phase === 'loading' && <p className="text-center text-sm text-[#516354] dark:text-[#A9BBA8]">Loading your family…</p>}
        {phase === 'ready' && <p className="text-center text-sm text-[#516354] dark:text-[#A9BBA8]">Loading the word list…</p>}
        {phase === 'verify-email' && <VerifyEmailPanel />}
        {phase === 'offline' && <OfflinePanel />}
        {phase === 'setup' && <SetupPanel needsPin={!hasParentProfile} />}
      </div>
    </div>
  );
};

const inputCls =
  'w-full px-3 py-2.5 rounded-xl bg-white dark:bg-[#111A14] border border-[#DCE5D5] dark:border-[#2D4234] text-sm text-[#1C2B1E] dark:text-[#F2F7F0]';
const labelCls = 'block text-xs font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] mb-1';
const primaryBtn =
  'inline-flex items-center justify-center gap-2 w-full px-4 py-3 min-h-[48px] rounded-xl bg-[#1C2B1E] text-white dark:bg-[#F5B82E] dark:text-[#1C2B1E] text-sm font-semibold hover:bg-[#2E4632] dark:hover:bg-[#FBBF24] disabled:opacity-60 cursor-pointer transition-colors';
const linkBtn = 'text-xs text-[#516354] dark:text-[#A9BBA8] underline hover:text-[#1C2B1E] dark:hover:text-[#F2F7F0] cursor-pointer';

export const SignInPanel: React.FC = () => {
  const { signInWithGoogle, signInWithEmail, createAccountWithEmail, sendPasswordReset, authError } = useFamily();
  const [mode, setMode] = useState<'choose' | 'sign-in' | 'create' | 'reset'>('choose');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordAgain, setPasswordAgain] = useState('');
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [localError, setLocalError] = useState('');

  const go = (next: typeof mode) => {
    setMode(next);
    setNote('');
    setLocalError('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    setNote('');
    if (mode === 'create') {
      const problem = emailSignUpProblem(email, password, passwordAgain);
      if (problem) return setLocalError(problem);
    }
    setBusy(true);
    try {
      if (mode === 'sign-in') await signInWithEmail(email, password);
      else if (mode === 'create') await createAccountWithEmail(email, password);
      else if (mode === 'reset') {
        await sendPasswordReset(email);
        setNote('If that email has an account, a reset link is on its way.');
      }
    } catch {
      // authError is already set by the context
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (busy) return;
    setLocalError('');
    setNote('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  const error = localError || authError;
  if (mode === 'choose') {
    return (
      <div className="space-y-3 text-center">
        <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">Sign in to practise with your family.</p>
        <button type="button" disabled={busy} onClick={() => void handleGoogleSignIn()} className={primaryBtn}>
          <Cloud className="w-4 h-4 text-[#F5B82E] dark:text-[#1C2B1E]" />
          <span>{busy ? 'Signing in…' : 'Sign in with Google'}</span>
        </button>
        <button type="button" disabled={busy} onClick={() => go('sign-in')}
          className="inline-flex items-center justify-center gap-2 w-full px-4 py-3 min-h-[48px] rounded-xl bg-white dark:bg-[#203025] border border-[#DCE5D5] dark:border-[#2D4234] text-sm font-semibold text-[#1C2B1E] dark:text-[#F2F7F0] hover:bg-[#FBFDF7] dark:hover:bg-[#293D2F] disabled:opacity-60 cursor-pointer transition-colors">
          <Mail className="w-4 h-4 text-[#2A7D4F] dark:text-[#4ADE80]" />
          <span>Use email and password</span>
        </button>
        {error && <p className="text-xs text-[#B4432E] dark:text-[#FCA5A5]">{error}</p>}
      </div>
    );
  }
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-3 text-left">
      <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
        {mode === 'sign-in' && 'Sign in with your email and password.'}
        {mode === 'create' && 'Create a MeadowBee account. We\u2019ll email you a link to confirm it.'}
        {mode === 'reset' && 'We\u2019ll email you a link to choose a new password.'}
      </p>
      <div>
        <label className={labelCls} htmlFor="auth-email">Email</label>
        <input id="auth-email" className={inputCls} type="email" autoComplete="email" value={email}
          onChange={(e) => setEmail(e.target.value)} required />
      </div>
      {mode !== 'reset' && (
        <div>
          <label className={labelCls} htmlFor="auth-password">Password</label>
          <input id="auth-password" className={inputCls} type="password" value={password} required
            autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
            onChange={(e) => setPassword(e.target.value)} />
        </div>
      )}
      {mode === 'create' && (
        <div>
          <label className={labelCls} htmlFor="auth-password-again">Repeat password</label>
          <input id="auth-password-again" className={inputCls} type="password" autoComplete="new-password" required
            value={passwordAgain} onChange={(e) => setPasswordAgain(e.target.value)} />
        </div>
      )}
      {error && <p className="text-xs text-[#B4432E] dark:text-[#FCA5A5]">{error}</p>}
      {note && <p className="text-xs text-[#2A7D4F] dark:text-[#4ADE80]">{note}</p>}
      <button type="submit" disabled={busy} className={primaryBtn}>
        {busy ? 'One moment…' : mode === 'sign-in' ? 'Sign in' : mode === 'create' ? 'Create account' : 'Send reset link'}
      </button>
      <div className="flex flex-wrap justify-center gap-x-4 gap-y-1">
        {mode !== 'sign-in' && <button type="button" className={linkBtn} onClick={() => go('sign-in')}>I have an account</button>}
        {mode !== 'create' && <button type="button" className={linkBtn} onClick={() => go('create')}>Create an account</button>}
        {mode !== 'reset' && <button type="button" className={linkBtn} onClick={() => go('reset')}>Forgot password?</button>}
        <button type="button" className={linkBtn} onClick={() => go('choose')}>Back</button>
      </div>
    </form>
  );
};

const VerifyEmailPanel: React.FC = () => {
  const { user, resendVerificationEmail, recheckEmailVerified, signOutParent, authError } = useFamily();
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');

  const check = async () => {
    setBusy(true);
    setNote('');
    try {
      const ok = await recheckEmailVerified();
      if (!ok) setNote('Not confirmed yet. Click the link in the email, then try again.');
    } finally {
      setBusy(false);
    }
  };
  const resend = async () => {
    setNote('');
    try {
      await resendVerificationEmail();
      setNote('Sent again. Check spam if it isn\u2019t there in a minute.');
    } catch {
      // authError shown below
    }
  };

  return (
    <div className="space-y-3 text-center">
      <Mail className="w-6 h-6 mx-auto text-[#2A7D4F] dark:text-[#4ADE80]" />
      <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
        We sent a confirmation link to <strong className="text-[#1C2B1E] dark:text-[#F2F7F0]">{user?.email}</strong>. Click it, then come back
        here.
      </p>
      <button type="button" onClick={() => void check()} disabled={busy} className={primaryBtn}>
        {busy ? 'Checking…' : 'I\u2019ve confirmed my email'}
      </button>
      {note && <p className="text-xs text-[#516354] dark:text-[#A9BBA8]">{note}</p>}
      {authError && <p className="text-xs text-[#B4432E] dark:text-[#FCA5A5]">{authError}</p>}
      <div className="flex justify-center gap-4">
        <button type="button" className={linkBtn} onClick={() => void resend()}>Send the link again</button>
        <button type="button" className={linkBtn} onClick={() => void signOutParent()}>Sign out</button>
      </div>
    </div>
  );
};

const OfflinePanel: React.FC = () => {
  const { signOutParent } = useFamily();
  return (
    <div className="space-y-4 text-center">
      <WifiOff className="w-6 h-6 mx-auto text-[#516354] dark:text-[#A9BBA8]" />
      <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
        MeadowBee can&apos;t reach your family right now and nothing is saved on this device yet. Connect to the
        internet and reload.
      </p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className={primaryBtn}
      >
        Try again
      </button>
      <button type="button" onClick={() => void signOutParent()} className={linkBtn}>
        Sign out
      </button>
    </div>
  );
};

const SetupPanel: React.FC<{ needsPin: boolean }> = ({ needsPin }) => {
  const { completeFirstSetup, signOutParent, user } = useFamily();
  const [pin, setPin] = useState('');
  const [pinAgain, setPinAgain] = useState('');
  const [name, setName] = useState('');
  const [age, setAge] = useState(8);
  const [avatarId, setAvatarId] = useState<string>(CHILD_AVATARS[0]?.id ?? 'zinnia');
  const [tier, setTier] = useState<BeeTier>('one_bee');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (needsPin && !isValidParentPin(pin)) return setError('Choose a 4-digit Parent PIN.');
    if (needsPin && pin !== pinAgain) return setError('The two PINs don\u2019t match.');
    if (!name.trim()) return setError('Enter your child\u2019s name.');
    setBusy(true);
    try {
      await completeFirstSetup({
        ...(needsPin ? { parentPin: pin } : {}),
        child: { name, age, avatarId, activeTier: tier, dailyGoal: 10 },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Setup failed. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const input = inputCls;
  const label = labelCls;
  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <p className="text-sm text-[#516354] dark:text-[#A9BBA8]">
        Welcome{user?.displayName ? `, ${user.displayName}` : ''}! Set up your family to start practising.
      </p>
      {needsPin && (
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={label} htmlFor="setup-pin">
              <Lock className="inline w-3 h-3 mr-1" />
              Parent PIN
            </label>
            <input id="setup-pin" className={`${input} font-mono`} type="password" inputMode="numeric" maxLength={4}
              value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} autoComplete="new-password" />
          </div>
          <div>
            <label className={label} htmlFor="setup-pin-again">Repeat PIN</label>
            <input id="setup-pin-again" className={`${input} font-mono`} type="password" inputMode="numeric" maxLength={4}
              value={pinAgain} onChange={(e) => setPinAgain(e.target.value.replace(/\D/g, ''))} autoComplete="new-password" />
          </div>
          <p className="col-span-2 text-[11px] text-[#516354] dark:text-[#A9BBA8]">Keeps the Parent Hub locked from little hands. Don&apos;t share it with your child.</p>
        </div>
      )}
      <div>
        <label className={label} htmlFor="setup-name">Child&apos;s name</label>
        <input id="setup-name" className={input} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className={label} htmlFor="setup-age">Age</label>
          <input id="setup-age" className={`${input} font-mono`} type="number" min={3} max={18} value={age}
            onChange={(e) => setAge(Number(e.target.value))} />
        </div>
        <div>
          <label className={label} htmlFor="setup-avatar">Avatar</label>
          <select id="setup-avatar" className={input} value={avatarId} onChange={(e) => setAvatarId(e.target.value)}>
            {CHILD_AVATARS.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={label} htmlFor="setup-tier">Bee tier</label>
          <select id="setup-tier" className={input} value={tier} onChange={(e) => setTier(e.target.value as BeeTier)}>
            <option value="one_bee">One Bee</option>
            <option value="two_bee">Two Bee</option>
            <option value="three_bee">Three Bee</option>
          </select>
        </div>
      </div>
      {error && <p className="text-xs text-[#B4432E] dark:text-[#FCA5A5]">{error}</p>}
      <button type="submit" disabled={busy} className={primaryBtn}>
        {busy ? 'Setting up…' : 'Start practising'}
      </button>
      <button type="button" onClick={() => void signOutParent()} className={`block mx-auto ${linkBtn}`}>
        Not you? Sign out
      </button>
    </form>
  );
};
