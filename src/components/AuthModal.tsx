import { useEffect, useState, type FormEvent } from 'react';
import {
  X,
  Mail,
  Lock,
  User,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';

export type AuthMode = 'login' | 'signup';

interface AuthModalProps {
  open: boolean;
  initialMode?: AuthMode;
  promptMessage?: string | null;
  onClose: () => void;
  onSuccess?: () => void;
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes('invalid login credentials')) {
    return 'E-posta adresi veya parola hatalı.';
  }
  if (lower.includes('email not confirmed')) {
    return 'E-posta adresiniz henüz doğrulanmamış. Lütfen gelen kutunuzu kontrol edin.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'Bu e-posta adresi ile zaten bir hesap bulunuyor. Giriş yapmayı deneyin.';
  }
  if (lower.includes('password should be at least')) {
    return 'Parola en az 6 karakter uzunluğunda olmalıdır.';
  }
  if (lower.includes('unable to validate email') || lower.includes('invalid email')) {
    return 'Lütfen geçerli bir e-posta adresi girin.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Çok fazla deneme yapıldı. Lütfen kısa bir süre sonra tekrar deneyin.';
  }
  return message;
}

export default function AuthModal({
  open,
  initialMode = 'login',
  promptMessage,
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setErrorMsg(null);
      setInfoMsg(null);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    const trimmedEmail = email.trim();
    const trimmedUsername = username.trim();

    if (!trimmedEmail) {
      setErrorMsg('Lütfen e-posta adresinizi girin.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Parolanız en az 6 karakter olmalıdır.');
      return;
    }

    if (mode === 'signup') {
      if (trimmedUsername.length < 2) {
        setErrorMsg('Kullanıcı adı en az 2 karakter olmalıdır.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Girdiğiniz parolalar eşleşmiyor.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
          return;
        }
        onSuccess?.();
        onClose();
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              username: trimmedUsername,
            },
          },
        });
        if (error) {
          setErrorMsg(translateAuthError(error.message));
          return;
        }

        if (data.session) {
          onSuccess?.();
          onClose();
        } else {
          setInfoMsg(
            'Kayıt başarılı! E-posta adresinize gönderilen doğrulama bağlantısına tıkladıktan sonra giriş yapabilirsiniz.'
          );
          setMode('login');
          setPassword('');
          setConfirmPassword('');
        }
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? translateAuthError(err.message)
          : 'Bağlantı sırasında beklenmeyen bir hata oluştu.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'login' ? 'Giriş Yap' : 'Kayıt Ol'}
    >
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="relative w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700/70 shadow-2xl overflow-hidden">
        {/* Top gradient bar */}
        <div className="h-1 w-full bg-gradient-to-r from-amber-500 via-amber-300 to-teal-400" />

        <div className="p-6">
          <div className="flex items-start justify-between gap-4 mb-5">
            <div>
              <h2 className="text-xl font-bold text-white">
                {mode === 'login' ? 'Hesabınıza Giriş Yapın' : 'Yeni Hesap Oluşturun'}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Kişisel izleme listenizi kaydedin ve belgeselleri puanlayın
              </p>
            </div>
            <button
              onClick={onClose}
              aria-label="Kapat"
              className="w-8 h-8 flex items-center justify-center rounded-full bg-slate-800 border border-slate-700 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Contextual notice when triggered from Watchlist / Rating */}
          {promptMessage && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-amber-200 text-xs leading-relaxed">
              <ShieldCheck className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{promptMessage}</span>
            </div>
          )}

          {/* Mode tabs */}
          <div className="grid grid-cols-2 p-1 mb-5 rounded-xl bg-slate-950/70 border border-slate-800">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 text-sm font-semibold rounded-lg transition-all ${
                mode === 'login'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Giriş Yap
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 text-sm font-semibold rounded-lg transition-all ${
                mode === 'signup'
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Kayıt Ol
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-200 text-xs">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="mb-4 flex items-start gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-200 text-xs">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Kullanıcı Adı
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="ornek_kasif"
                    autoComplete="username"
                    required
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-slate-950/70 border border-slate-700/80 focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/30 text-white placeholder:text-slate-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                E-posta Adresi
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="adiniz@ornek.com"
                  autoComplete="email"
                  required
                  className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-slate-950/70 border border-slate-700/80 focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/30 text-white placeholder:text-slate-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Parola
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="En az 6 karakter"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  className="w-full pl-9 pr-10 py-2.5 text-sm rounded-xl bg-slate-950/70 border border-slate-700/80 focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/30 text-white placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Parolayı gizle' : 'Parolayı göster'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Parola Tekrar
                </label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Parolanızı tekrar girin"
                    autoComplete="new-password"
                    required
                    minLength={6}
                    className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl bg-slate-950/70 border border-slate-700/80 focus:border-amber-400/60 focus:outline-none focus:ring-1 focus:ring-amber-400/30 text-white placeholder:text-slate-500"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold bg-amber-500 hover:bg-amber-400 disabled:opacity-60 disabled:cursor-not-allowed text-slate-950 shadow-lg shadow-amber-500/20 transition-all"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {mode === 'login' ? 'Giriş yapılıyor...' : 'Hesap oluşturuluyor...'}
                </>
              ) : mode === 'login' ? (
                'Giriş Yap'
              ) : (
                'Kayıt Ol'
              )}
            </button>
          </form>

          <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
            <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
            Kimlik doğrulama ve parola güvenliği Supabase Auth ile korunur.
          </p>
        </div>
      </div>
    </div>
  );
}
