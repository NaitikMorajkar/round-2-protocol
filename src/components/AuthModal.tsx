import React, { useEffect, useState } from 'react';
import { Loader2, LogOut, UserCheck, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UserRole } from '../types';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
}

export function AuthModal({ open, onClose }: AuthModalProps) {
  const {
    db,
    currentUser,
    supabaseEnabled,
    isAuthenticated,
    switchUser,
    signIn,
    signOut,
    resendVerification,
    requestPasswordReset,
    passwordRecovery,
    updatePassword,
    registerUser,
  } = useApp();

  const [tab, setTab] = useState<'primary' | 'register'>('primary');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<UserRole>('passenger');
  const [vehicleModel, setVehicleModel] = useState('');
  const [vehiclePlate, setVehiclePlate] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showAuthHints, setShowAuthHints] = useState(false);
  const [showRateLimitHint, setShowRateLimitHint] = useState(false);
  const [emailCooldown, setEmailCooldown] = useState(0);

  useEffect(() => {
    if (emailCooldown <= 0) return;
    const timer = setTimeout(() => setEmailCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(timer);
  }, [emailCooldown]);

  if (!open) return null;

  const isRateLimitError = (msg: string) => {
    const lower = msg.toLowerCase();
    return lower.includes('rate limit') || lower.includes('over_email_send_rate_limit');
  };

  const resetForm = () => {
    setName('');
    setEmail('');
    setPassword('');
    setPhone('');
    setVehicleModel('');
    setVehiclePlate('');
    setError('');
    setNotice('');
    setShowAuthHints(false);
    setShowRateLimitHint(false);
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setShowAuthHints(false);
    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (!res.ok) {
      const msg = res.error || 'Could not sign in.';
      setError(msg);
      if (
        msg.toLowerCase().includes('invalid login credentials') ||
        msg.toLowerCase().includes('email not confirmed')
      ) {
        setShowAuthHints(true);
      }
      return;
    }
    resetForm();
    onClose();
  };

  const handleResendConfirmation = async () => {
    if (emailCooldown > 0) return;
    setError('');
    setNotice('');
    setShowRateLimitHint(false);
    setSubmitting(true);
    const res = await resendVerification(email);
    setSubmitting(false);
    if (!res.ok) {
      const msg = res.error || 'Could not resend confirmation email.';
      setError(msg);
      if (isRateLimitError(msg)) setShowRateLimitHint(true);
      return;
    }
    setEmailCooldown(60);
    setNotice(
      'Confirmation email sent. Check your inbox (and spam folder), click the link, then sign in.'
    );
    setShowAuthHints(false);
  };

  const handlePasswordReset = async () => {
    if (emailCooldown > 0) return;
    setError('');
    setNotice('');
    setShowRateLimitHint(false);
    setSubmitting(true);
    const res = await requestPasswordReset(email);
    setSubmitting(false);
    if (!res.ok) {
      const msg = res.error || 'Could not send password reset email.';
      setError(msg);
      if (isRateLimitError(msg)) setShowRateLimitHint(true);
      return;
    }
    setEmailCooldown(60);
    setNotice('Password reset link sent. Check your inbox and spam folder.');
    setShowAuthHints(false);
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const res = await updatePassword(password);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error || 'Could not update password.');
      return;
    }
    resetForm();
    onClose();
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setShowAuthHints(false);
    setShowRateLimitHint(false);
    setSubmitting(true);
    const res = await registerUser({
      name,
      email,
      password: supabaseEnabled ? password : undefined,
      phone,
      role: supabaseEnabled && role === 'admin' ? 'passenger' : role,
      vehicleModel,
      vehiclePlate,
    });
    setSubmitting(false);
    if (!res.ok) {
      const msg = res.error || 'Could not register.';
      setError(msg);
      if (isRateLimitError(msg)) setShowRateLimitHint(true);
      return;
    }
    if (res.requiresEmailConfirmation) {
      setTab('primary');
      setPassword('');
      setNotice(
        `Account created for ${email.trim().toLowerCase()}. Please verify your email from the link in your inbox (or turn off "Confirm email" in Supabase Authentication settings), then sign in.`
      );
      setShowAuthHints(true);
      return;
    }
    resetForm();
    onClose();
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    await signOut();
    setSubmitting(false);
    resetForm();
    onClose();
  };

  const showSignedInAccount = supabaseEnabled && isAuthenticated;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={supabaseEnabled ? 'Account sign in and registration' : 'Account and role switcher'}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl surface-card shadow-2xl overflow-hidden animate-enter"
      >
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-black/8 dark:border-white/8">
          <h2 className="font-display text-lg font-bold tracking-tight">
            {passwordRecovery
              ? 'Set New Password'
              : showSignedInAccount
                ? 'Your Account'
                : supabaseEnabled
                  ? 'Sign In or Create Account'
                  : 'Accounts & Demo Roles'}
          </h2>
          {!passwordRecovery && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {passwordRecovery ? (
          <form onSubmit={handleUpdatePassword} className="p-6 space-y-4">
            <p className="text-xs text-[#525B65] dark:text-[#98A2AE] leading-relaxed">
              Enter a new password (at least 6 characters) to finish resetting your RideSync account.
            </p>
            {error && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}
            <div>
              <label className="block text-xs font-medium mb-1.5">New password</label>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              Update Password
            </button>
          </form>
        ) : showSignedInAccount ? (
          <div className="p-6 space-y-5">
            <div className="flex items-center gap-3.5 p-4 rounded-xl border border-black/10 dark:border-white/10 bg-[#F8F8F5] dark:bg-[#0A0D11]">
              <span className="w-11 h-11 rounded-full bg-[#101418] dark:bg-emerald-500 text-white dark:text-[#0A0D11] text-sm font-bold flex items-center justify-center shrink-0">
                {currentUser.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">{currentUser.name}</p>
                <p className="text-xs text-[#525B65] dark:text-[#98A2AE] truncate">
                  {currentUser.email}
                </p>
                <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium capitalize mt-0.5">
                  {currentUser.role}
                  {currentUser.role === 'driver' && ` · ${currentUser.verificationStatus} (simulated)`}
                </p>
              </div>
            </div>
            <p className="text-xs text-[#525B65] dark:text-[#98A2AE] leading-relaxed">
              Your session is synced with Supabase. Sign out to switch to a different passenger, driver, or admin account.
            </p>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl border border-black/12 dark:border-white/12 hover:bg-red-50 dark:hover:bg-red-950/30 text-red-600 dark:text-red-400 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogOut className="w-4 h-4" />}
              Sign Out
            </button>
          </div>
        ) : (
          <>
            <div className="px-6 pt-4">
              <div className="inline-flex rounded-xl bg-[#F1F1EC] dark:bg-[#181F27] p-1 w-full">
                <button
                  type="button"
                  onClick={() => {
                    setTab('primary');
                    setError('');
                    setNotice('');
                    setShowAuthHints(false);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    tab === 'primary'
                      ? 'bg-white dark:bg-[#0A0D11] text-[#101418] dark:text-white shadow-sm'
                      : 'text-[#525B65] dark:text-[#98A2AE]'
                  }`}
                >
                  {supabaseEnabled ? 'Sign In' : 'Switch Demo User'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('register');
                    setError('');
                    setNotice('');
                    setShowAuthHints(false);
                  }}
                  className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                    tab === 'register'
                      ? 'bg-white dark:bg-[#0A0D11] text-[#101418] dark:text-white shadow-sm'
                      : 'text-[#525B65] dark:text-[#98A2AE]'
                  }`}
                >
                  Register New Account
                </button>
              </div>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto">
              {tab === 'primary' && !supabaseEnabled ? (
                <div className="space-y-2.5">
                  <p className="text-xs text-[#525B65] dark:text-[#98A2AE] mb-3 leading-relaxed">
                    All preloaded profiles are fictional Mumbai demo accounts. Verification is simulated inside the Admin console.
                  </p>
                  {db.users.map((u) => {
                    const isActive = u.id === currentUser.id;
                    const initials = u.name
                      .split(' ')
                      .map((p) => p[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    return (
                      <button
                        key={u.id}
                        type="button"
                        onClick={() => {
                          switchUser(u.id);
                          onClose();
                        }}
                        className={`w-full text-left flex items-center justify-between gap-3 p-3.5 rounded-xl border transition-all cursor-pointer ${
                          isActive
                            ? 'border-emerald-600 bg-emerald-500/8 dark:bg-emerald-500/12'
                            : 'border-black/10 dark:border-white/10 hover:border-emerald-600/45'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-9 h-9 rounded-full bg-[#101418] dark:bg-[#1E2630] text-white text-xs font-bold flex items-center justify-center shrink-0">
                            {initials}
                          </span>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold truncate">{u.name}</p>
                            <p className="text-xs text-[#525B65] dark:text-[#98A2AE] capitalize truncate">
                              {u.role}
                              {u.role === 'driver' && ` · ${u.verificationStatus} (simulated)`}
                              {u.vehicleModel ? ` · ${u.vehicleModel}` : ''}
                            </p>
                          </div>
                        </div>
                        {isActive && (
                          <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              ) : tab === 'primary' && supabaseEnabled ? (
                <form onSubmit={handleSignIn} className="space-y-4">
                  <p className="text-xs text-[#525B65] dark:text-[#98A2AE] leading-relaxed">
                    Sign in with your registered RideSync email and password. New here? Use the <button type="button" onClick={() => setTab('register')} className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer">Register New Account</button> tab first.
                  </p>
                  {error && (
                    <div className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3.5 py-2.5 space-y-2">
                      <p>{error}</p>
                      {showRateLimitHint && (
                        <ul className="list-disc pl-4 space-y-1 font-normal text-[11px] text-red-700/90 dark:text-red-300/90">
                          <li>Supabase&apos;s free built-in email server only allows a few emails per hour.</li>
                          <li>In your Supabase Dashboard, turn off <strong>Confirm email</strong> under <strong>Authentication → Sign In / Providers → Email</strong> to sign up without emails.</li>
                          <li>Or manually create/confirm your user under <strong>Authentication → Users</strong>, wait for the limit to reset, or connect custom SMTP.</li>
                        </ul>
                      )}
                      {showAuthHints && !showRateLimitHint && (
                        <ul className="list-disc pl-4 space-y-1 font-normal text-[11px] text-red-700/90 dark:text-red-300/90">
                          <li>Make sure you registered this email first (demo Mumbai emails cannot be used to sign in).</li>
                          <li>Double-check your password for typos.</li>
                          <li>If email confirmation is enabled in Supabase, click the link sent to your inbox before signing in.</li>
                        </ul>
                      )}
                    </div>
                  )}
                  {notice && (
                    <p className="text-xs font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 rounded-xl px-3.5 py-2.5 leading-relaxed">
                      {notice}
                    </p>
                  )}
                  <div>
                    <label className="block text-xs font-medium mb-1.5">Email</label>
                    <input
                      type="email"
                      required
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@domain.in"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium">Password</label>
                      <button
                        type="button"
                        disabled={submitting || emailCooldown > 0}
                        onClick={() => void handlePasswordReset()}
                        className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {emailCooldown > 0 ? `Wait ${emailCooldown}s` : 'Forgot password?'}
                      </button>
                    </div>
                    <input
                      type="password"
                      required
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Sign In
                  </button>
                  {showAuthHints && (
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                      <button
                        type="button"
                        onClick={() => {
                          setTab('register');
                          setError('');
                          setShowAuthHints(false);
                          setShowRateLimitHint(false);
                        }}
                        className="font-semibold text-emerald-700 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        Create this account instead
                      </button>
                      <button
                        type="button"
                        disabled={submitting || !email.trim() || emailCooldown > 0}
                        onClick={() => void handleResendConfirmation()}
                        className="font-medium text-[#525B65] dark:text-[#98A2AE] hover:text-[#101418] dark:hover:text-white hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {emailCooldown > 0 ? `Resend in ${emailCooldown}s` : 'Resend confirmation email'}
                      </button>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-4">
                  {error && (
                    <div className="text-xs font-medium text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 rounded-xl px-3.5 py-2.5 space-y-2">
                      <p>{error}</p>
                      {showRateLimitHint && (
                        <ul className="list-disc pl-4 space-y-1 font-normal text-[11px] text-red-700/90 dark:text-red-300/90">
                          <li>Supabase&apos;s free built-in email server only allows a few emails per hour.</li>
                          <li>Turn off <strong>Confirm email</strong> under <strong>Authentication → Sign In / Providers → Email</strong> in Supabase to skip confirmation emails.</li>
                          <li>Or add a custom SMTP provider / wait for the hourly limit to reset.</li>
                        </ul>
                      )}
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium mb-1.5">Full name</label>
                    <input
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Kabir Sharma"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="block text-xs font-medium mb-1.5">Email</label>
                      <input
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.in"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1.5">Phone</label>
                      <input
                        type="tel"
                        autoComplete="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 98200 00000"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                      />
                    </div>
                  </div>
                  {supabaseEnabled && (
                    <div>
                      <label className="block text-xs font-medium mb-1.5">
                        Password <span className="text-[#707A85]">(min 6 characters)</span>
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a secure password"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                      />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium mb-1.5">Role</label>
                    <select
                      value={supabaseEnabled && role === 'admin' ? 'passenger' : role}
                      onChange={(e) => setRole(e.target.value as UserRole)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                    >
                      <option value="passenger">Passenger</option>
                      <option value="driver">Driver (requires Admin simulated verification)</option>
                      {!supabaseEnabled && <option value="admin">Admin</option>}
                    </select>
                    {supabaseEnabled && (
                      <p className="mt-1.5 text-[11px] text-[#707A85] dark:text-[#7E8995]">
                        Admin access is granted directly in Supabase via the SQL promotion snippet in <code className="font-mono">supabase-schema.sql</code>.
                      </p>
                    )}
                  </div>
                  {role === 'driver' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-xs font-medium mb-1.5">Vehicle model</label>
                        <input
                          type="text"
                          required
                          value={vehicleModel}
                          onChange={(e) => setVehicleModel(e.target.value)}
                          placeholder="Tata Tigor EV"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1.5">Plate number</label>
                        <input
                          type="text"
                          value={vehiclePlate}
                          onChange={(e) => setVehiclePlate(e.target.value)}
                          placeholder="MH-01-XY-1234"
                          className="w-full px-3.5 py-2.5 rounded-xl border border-black/12 dark:border-white/12 bg-[#F8F8F5] dark:bg-[#0A0D11] text-sm focus:bg-white dark:focus:bg-[#11161C] focus:outline-none focus:ring-2 focus:ring-emerald-600/35"
                        />
                      </div>
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold shadow-sm transition-all active:scale-[0.98] cursor-pointer disabled:opacity-60"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    Create Account
                  </button>
                </form>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
