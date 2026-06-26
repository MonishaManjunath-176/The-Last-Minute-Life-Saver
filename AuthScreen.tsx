import React, { useState } from 'react';
import { 
  auth, 
  db,
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  sendPasswordResetEmail 
} from '../firebase';
import { doc, setDoc } from 'firebase/firestore';
import { ShieldAlert, Mail, Lock, Sparkles, RefreshCw, AlertCircle, CheckCircle2 } from 'lucide-react';

interface AuthScreenProps {
  onAuthSuccess: () => void;
}

type AuthMode = 'login' | 'register' | 'forgot-password';

export default function AuthScreen({ onAuthSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [aggressiveness, setAggressiveness] = useState<'passive-aggressive' | 'drill-sergeant' | 'existential-threat'>('drill-sergeant');
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
        onAuthSuccess();
      } else if (mode === 'register') {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match');
        }
        if (password.length < 6) {
          throw new Error('Password must be at least 6 characters long');
        }

        const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        const user = userCredential.user;

        // Create default user profile document in firestore
        await setDoc(doc(db, 'users', user.uid), {
          uid: user.uid,
          aggressiveness: aggressiveness
        });

        onAuthSuccess();
      } else if (mode === 'forgot-password') {
        await sendPasswordResetEmail(auth, email.trim());
        setMessage('A password reset link has been dispatched to your email inbox.');
        setMode('login');
      }
    } catch (err: any) {
      console.error(err);
      let friendlyMessage = err.message;
      if (err.code === 'auth/invalid-credential' || err.code === 'auth/wrong-password' || err.code === 'auth/user-not-found') {
        friendlyMessage = 'Authentication credentials invalid. Check your email or password.';
      } else if (err.code === 'auth/email-already-in-use') {
        friendlyMessage = 'This email address is already registered in our telemetry.';
      } else if (err.code === 'auth/invalid-email') {
        friendlyMessage = 'The provided email address format is invalid.';
      } else if (err.code === 'auth/weak-password') {
        friendlyMessage = 'Password is too fragile. Minimum 6 characters required.';
      }
      setError(friendlyMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center px-4 py-12 selection:bg-red-500/30 selection:text-white">
      <div className="w-full max-w-md bg-slate-900/50 border border-white/10 p-8 shadow-2xl relative">
        {/* Red accent line */}
        <div className="absolute top-0 left-0 w-full h-1 bg-red-500 shadow-[0_0_12px_rgba(239,68,68,0.5)]" />

        {/* Logo and Header */}
        <div className="text-center mb-8 space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-none bg-red-500/10 border border-red-500/30 text-red-500 mb-2">
            <ShieldAlert className="w-6 h-6 animate-pulse" />
          </div>
          <h1 className="font-serif italic text-3xl tracking-wide text-white">The Last-Minute Life Saver</h1>
          <p className="text-[9px] uppercase tracking-widest text-slate-500 font-mono">
            Sensing Engine Secure Gateway
          </p>
        </div>

        {/* Status Banners */}
        {error && (
          <div className="mb-6 bg-red-500/10 border border-red-500/30 p-4 flex items-start gap-2.5 text-red-400 text-xs font-mono uppercase tracking-wide leading-relaxed">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {message && (
          <div className="mb-6 bg-emerald-500/10 border border-emerald-500/30 p-4 flex items-start gap-2.5 text-emerald-400 text-xs font-mono uppercase tracking-wide leading-relaxed">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{message}</span>
          </div>
        )}

        {/* Form Container */}
        <form onSubmit={handleAuth} className="space-y-6">
          {/* Email field */}
          <div>
            <label htmlFor="auth-email" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold mb-2">
              Email Address
            </label>
            <div className="relative">
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="commander@telemetry.com"
                className="w-full bg-slate-950 border border-white/5 focus:border-red-500 focus:ring-0 rounded-none pl-10 pr-4 py-2.5 text-slate-100 text-sm placeholder:text-slate-700 transition-all outline-none font-sans"
              />
              <Mail className="w-4 h-4 text-slate-600 absolute left-3.5 top-3" />
            </div>
          </div>

          {/* Password field (if not in forgot password mode) */}
          {mode !== 'forgot-password' && (
            <div>
              <div className="flex justify-between items-center mb-2">
                <label htmlFor="auth-password" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold">
                  Secret Key Phrase
                </label>
                {mode === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot-password');
                      setError(null);
                      setMessage(null);
                    }}
                    className="text-[9px] uppercase tracking-widest text-slate-500 hover:text-red-400 font-mono transition-colors cursor-pointer"
                  >
                    Forgot Key?
                  </button>
                )}
              </div>
              <div className="relative">
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full bg-slate-950 border border-white/5 focus:border-red-500 focus:ring-0 rounded-none pl-10 pr-4 py-2.5 text-slate-100 text-sm placeholder:text-slate-700 transition-all outline-none font-sans"
                />
                <Lock className="w-4 h-4 text-slate-600 absolute left-3.5 top-3" />
              </div>
            </div>
          )}

          {/* Password Confirmation & Initial Preferences (only in Register mode) */}
          {mode === 'register' && (
            <>
              <div>
                <label htmlFor="auth-confirm-password" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold mb-2">
                  Confirm Key Phrase
                </label>
                <div className="relative">
                  <input
                    id="auth-confirm-password"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full bg-slate-950 border border-white/5 focus:border-red-500 focus:ring-0 rounded-none pl-10 pr-4 py-2.5 text-slate-100 text-sm placeholder:text-slate-700 transition-all outline-none font-sans"
                  />
                  <Lock className="w-4 h-4 text-slate-600 absolute left-3.5 top-3" />
                </div>
              </div>

              <div>
                <label htmlFor="auth-aggressiveness" className="block text-[10px] uppercase tracking-[0.2em] text-slate-400 font-bold mb-2">
                  Companion Tone Calibration
                </label>
                <select
                  id="auth-aggressiveness"
                  value={aggressiveness}
                  onChange={(e) => setAggressiveness(e.target.value as any)}
                  className="w-full bg-slate-950 border border-white/5 focus:border-red-500 focus:ring-0 rounded-none px-4 py-2.5 text-slate-200 text-xs font-mono outline-none transition-all cursor-pointer"
                >
                  <option value="passive-aggressive">Passive-Aggressive (Sarcastic)</option>
                  <option value="drill-sergeant">Drill Sergeant (Intense Motivation)</option>
                  <option value="existential-threat">Existential Threat (Highly Severe)</option>
                </select>
              </div>
            </>
          )}

          {/* Action Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-red-500 hover:bg-red-400 active:bg-red-600 disabled:opacity-50 text-slate-950 font-black py-3 rounded-none text-xs uppercase tracking-[0.3em] transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-red-500/10 mt-2"
          >
            {loading ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : mode === 'login' ? (
              'Initiate System Link'
            ) : mode === 'register' ? (
              'Register & Deploy Profile'
            ) : (
              'Dispatch Reset Telemetry'
            )}
          </button>
        </form>

        {/* Mode Switcher Footer */}
        <div className="mt-8 pt-6 border-t border-white/5 text-center">
          {mode === 'login' ? (
            <p className="text-xs text-slate-500">
              New to the system?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                  setMessage(null);
                }}
                className="text-red-400 font-bold uppercase tracking-wider text-[10px] font-mono hover:underline cursor-pointer"
              >
                Create Account
              </button>
            </p>
          ) : mode === 'register' ? (
            <p className="text-xs text-slate-500">
              Already registered?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setMessage(null);
                }}
                className="text-red-400 font-bold uppercase tracking-wider text-[10px] font-mono hover:underline cursor-pointer"
              >
                Sign In
              </button>
            </p>
          ) : (
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
                setMessage(null);
              }}
              className="text-xs text-slate-400 hover:text-slate-200 uppercase tracking-widest text-[9px] font-mono cursor-pointer"
            >
              ◀ Return to Login Portal
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
