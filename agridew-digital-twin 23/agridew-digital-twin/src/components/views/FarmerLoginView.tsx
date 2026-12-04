import React, { useState } from 'react';
import { ArrowRight, KeyRound, Lock, Phone, Sprout, User } from 'lucide-react';
import type { FarmerProfile, LanguageCode } from '../../../shared/types';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../../i18n/translations';

interface FarmerLoginViewProps {
  language: LanguageCode;
  onChangeLanguage: (lang: LanguageCode) => void;
  onAuthenticated: (farmer: FarmerProfile, token: string) => void;
}

async function safeReadJson(res: Response): Promise<Record<string, unknown>> {
  const raw = await res.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return { error: `Unexpected server response (${res.status})` };
  }
}

export const FarmerLoginView: React.FC<FarmerLoginViewProps> = ({
  language,
  onChangeLanguage,
  onAuthenticated,
}) => {
  const t = TRANSLATIONS[language];
  const [authTab, setAuthTab] = useState<'otp' | 'password'>('otp');
  const [passwordMode, setPasswordMode] = useState<'signin' | 'register'>('register');
  const [imgError, setImgError] = useState(false);

  const [mobile, setMobile] = useState('');
  const [name, setName] = useState('');
  const [village, setVillage] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [otpSentTo, setOtpSentTo] = useState<string | null>(null);
  const [smsDelivered, setSmsDelivered] = useState(false);
  const [demoOtpPreview, setDemoOtpPreview] = useState<string | null>(null);
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/request-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mobile, name, village }),
      });
      const data = await safeReadJson(res);
      if (!res.ok) {
        setErrorMsg(String(data.error || 'Could not send OTP.'));
        return;
      }
      setOtpSentTo(String(data.mobile || mobile));
      setSmsDelivered(Boolean(data.smsDelivered));
      setDemoOtpPreview(data.demoOtpPreview ? String(data.demoOtpPreview) : null);
      setChallengeToken(data.challengeToken ? String(data.challengeToken) : null);
    } catch {
      setErrorMsg('Network error contacting authentication server.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mobile: otpSentTo || mobile,
          otp: otpInput,
          name,
          village,
          challengeToken,
        }),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.farmer || !data.token) {
        setErrorMsg(String(data.error || 'Invalid OTP code.'));
        return;
      }
      onAuthenticated(data.farmer as FarmerProfile, String(data.token));
    } catch {
      setErrorMsg('Network error verifying OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);
    const endpoint =
      passwordMode === 'register' ? '/api/auth/register' : '/api/auth/login';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          passwordMode === 'register'
            ? { mobile, password, name, village }
            : { mobile, password }
        ),
      });
      const data = await safeReadJson(res);
      if (!res.ok || !data.farmer || !data.token) {
        setErrorMsg(String(data.error || 'Authentication failed.'));
        return;
      }
      onAuthenticated(data.farmer as FarmerProfile, String(data.token));
    } catch {
      setErrorMsg('Network error signing in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8F5] dark:bg-slate-950 flex flex-col justify-center items-center px-4 py-8">
      <div className="w-full max-w-md space-y-5">
        {/* Language Bar */}
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => onChangeLanguage(lang.code)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-emerald-900 text-white border-emerald-900 dark:bg-emerald-700'
                    : 'bg-white dark:bg-slate-900 text-stone-700 dark:text-slate-200 border-stone-200 dark:border-slate-800 hover:bg-stone-100'
                }`}
              >
                {lang.nativeLabel}
              </button>
            );
          })}
        </div>

        {/* Main Farmer Auth Card */}
        <div className="bg-white dark:bg-slate-900 border border-stone-200 dark:border-slate-800 rounded-2xl p-6 sm:p-7 shadow-sm space-y-5">
          {/* Header with Farmer Portrait */}
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border border-emerald-900/20 bg-emerald-50 dark:bg-emerald-950/40 shrink-0 flex items-center justify-center">
              {!imgError ? (
                <img
                  src="/src/assets/images/farmer_portrait_1796412945451.jpg"
                  alt="AgriDew Farmer"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 text-emerald-800 dark:text-emerald-300" />
              )}
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-400">
                <Sprout className="w-3.5 h-3.5" />
                <span>{t.appName}</span>
              </div>
              <h1 className="font-display text-xl font-bold text-stone-900 dark:text-white leading-tight mt-0.5">
                {t.login.heading}
              </h1>
              <p className="text-xs text-stone-500 dark:text-slate-400 mt-0.5 leading-snug">
                {t.login.subheading}
              </p>
            </div>
          </div>

          {/* Auth Method Tabs */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-stone-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => {
                setAuthTab('otp');
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                authTab === 'otp'
                  ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                  : 'text-stone-600 dark:text-slate-300'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{t.login.otpTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAuthTab('password');
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                authTab === 'password'
                  ? 'bg-white dark:bg-slate-700 text-stone-900 dark:text-white shadow-xs'
                  : 'text-stone-600 dark:text-slate-300'
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              <span>{t.login.passwordTab}</span>
            </button>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-800 dark:text-red-200">
              {errorMsg}
            </div>
          )}

          {/* TAB 1: MOBILE + OTP */}
          {authTab === 'otp' && (
            <div className="space-y-4">
              {!otpSentTo ? (
                <form onSubmit={handleSendOtp} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                      {t.login.mobileLabel}
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="tel"
                        inputMode="numeric"
                        required
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        placeholder="9876543210"
                        className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-stone-900 dark:text-white font-mono focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                        {t.login.nameLabel}
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ramesh Reddy"
                        className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                        {t.login.villageLabel}
                      </label>
                      <input
                        type="text"
                        value={village}
                        onChange={(e) => setVillage(e.target.value)}
                        placeholder="Nalgonda"
                        className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-emerald-700"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 rounded-lg bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <span>{t.login.sendOtp}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <p className="text-[11px] text-center text-stone-500 dark:text-slate-400">
                    No SMS gateway is connected in demo mode — your 6-digit OTP appears directly on screen.
                  </p>
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-950 dark:text-emerald-100 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        {smsDelivered
                          ? `SMS sent to +91 ${otpSentTo}`
                          : `On-Screen OTP Ready (+91 ${otpSentTo})`}
                      </span>
                      {demoOtpPreview && (
                        <button
                          type="button"
                          onClick={() => setOtpInput(demoOtpPreview)}
                          className="px-2.5 py-1 rounded-md bg-emerald-900 hover:bg-emerald-800 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                        >
                          Fill OTP
                        </button>
                      )}
                    </div>

                    {demoOtpPreview && (
                      <div className="flex items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 rounded-lg px-3 py-2">
                        <span className="text-[11px] text-stone-600 dark:text-slate-300">
                          SMS is not active here; use this code:
                        </span>
                        <span className="font-mono text-lg font-bold tracking-widest text-emerald-900 dark:text-emerald-300 tabular-nums">
                          {demoOtpPreview}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                      {t.login.otpLabel}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                      placeholder="123456"
                      className="w-full px-3 py-2.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-center text-lg tracking-widest font-mono text-stone-900 dark:text-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpSentTo(null);
                        setOtpInput('');
                        setDemoOtpPreview(null);
                        setChallengeToken(null);
                      }}
                      className="px-3 py-2.5 rounded-lg border border-stone-200 dark:border-slate-700 text-xs font-medium text-stone-700 dark:text-slate-200 whitespace-nowrap"
                    >
                      Change Number
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2"
                    >
                      <span>{t.login.verifyLogin}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* TAB 2: MOBILE + PASSWORD */}
          {authTab === 'password' && (
            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              {passwordMode === 'register' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                      {t.login.nameLabel}
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ramesh Reddy"
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                      {t.login.villageLabel}
                    </label>
                    <input
                      type="text"
                      value={village}
                      onChange={(e) => setVillage(e.target.value)}
                      placeholder="Nalgonda"
                      className="w-full px-3 py-2 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-emerald-700"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                  {t.login.mobileLabel}
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    required
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="9876543210"
                    className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-stone-900 dark:text-white font-mono focus:outline-none focus:border-emerald-700"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-slate-300 mb-1">
                  {t.login.passwordLabel}
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 rounded-lg border border-stone-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-stone-900 dark:text-white focus:outline-none focus:border-emerald-700"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 rounded-lg bg-emerald-900 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
              >
                <span>
                  {passwordMode === 'register' ? t.login.createAccount : t.login.signIn}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPasswordMode((m) => (m === 'register' ? 'signin' : 'register'));
                    setErrorMsg(null);
                  }}
                  className="text-xs font-medium text-emerald-800 dark:text-emerald-400 hover:underline"
                >
                  {passwordMode === 'register'
                    ? t.login.switchToSignIn
                    : t.login.switchToRegister}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
