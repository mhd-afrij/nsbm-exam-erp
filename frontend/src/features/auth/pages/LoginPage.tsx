import * as React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Eye, EyeOff, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { loginSchema, mfaVerifySchema, type LoginInput, type MfaVerifyInput } from '@nsbm/shared';
import { ApiError, apiPost } from '@/lib/api-client';
import { useAuth } from '@/lib/auth-context';
import { Button } from '@/components/ui/Button';
import { Card, CardContent } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';

interface LoginResponse {
  mfaRequired?: boolean;
  requiresMfa?: boolean;
  mfaToken?: string;
}

const resetRequestSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});
type ResetRequestInput = z.infer<typeof resetRequestSchema>;

export function LoginPage() {
  const navigate = useNavigate();
  const { user, isLoading: authLoading, refreshUser } = useAuth();
  const [step, setStep] = React.useState<'credentials' | 'mfa' | 'reset'>('credentials');
  const [mfaToken, setMfaToken] = React.useState<string | undefined>(undefined);
  const [pendingEmail, setPendingEmail] = React.useState<string>('');
  const [formError, setFormError] = React.useState<string | null>(null);
  const [resetSent, setResetSent] = React.useState<boolean>(false);
  const [showPassword, setShowPassword] = React.useState<boolean>(false);

  React.useEffect(() => {
    if (!authLoading && user) {
      navigate('/dashboard', { replace: true });
    }
  }, [authLoading, user, navigate]);

  const loginForm = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const mfaForm = useForm<MfaVerifyInput>({
    resolver: zodResolver(mfaVerifySchema),
    defaultValues: { code: '' },
  });

  const resetForm = useForm<ResetRequestInput>({
    resolver: zodResolver(resetRequestSchema),
    defaultValues: { email: '' },
  });

  const onLoginSubmit = async (values: LoginInput) => {
    setFormError(null);
    try {
      const res = await apiPost<LoginResponse>('/api/v1/auth/login', values);
      if (res?.mfaRequired || res?.requiresMfa) {
        setPendingEmail(values.email);
        setMfaToken(res.mfaToken);
        setStep('mfa');
        return;
      }
      await refreshUser();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to sign in. Check your connection and try again.');
      }
    }
  };

  const onMfaSubmit = async (values: MfaVerifyInput) => {
    setFormError(null);
    try {
      await apiPost('/api/v1/auth/mfa/verify', {
        code: values.code,
        ...(mfaToken ? { mfaToken } : {}),
      });
      await refreshUser();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Verification failed. Check your code and try again.');
      }
    }
  };

  const onResetSubmit = async (values: ResetRequestInput) => {
    setFormError(null);
    try {
      await apiPost('/api/v1/auth/password/reset-request', values);
      setResetSent(true);
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Unable to send reset link. Please try again.');
      }
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-10">
      <div className="w-full max-w-[420px]">
        {/* Brand Header */}
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 rounded-xl bg-white px-4 py-2 shadow-sm ring-1 ring-border/60">
            <img
              src="/nsbm-logo.png"
              alt="NSBM Green University Town"
              className="h-14 w-auto object-contain"
            />
          </div>
          <h1 className="text-[24px] font-semibold leading-[1.3] text-ink-primary">
            Exam &amp; Grading ERP
          </h1>
          <p className="mt-1 text-[14px] text-ink-secondary">
            Examinations Division &middot; Green University Town
          </p>
        </div>

        <Card className="overflow-hidden">
          <div className="h-1.5 w-full bg-gradient-to-r from-[#1B5FA8] to-[#7CC242]" />
          <CardContent className="p-6">
            {step === 'credentials' && (
              <form
                onSubmit={loginForm.handleSubmit(onLoginSubmit)}
                className="space-y-4"
                noValidate
              >
                <div>
                  <h2 className="text-[18px] font-semibold text-ink-primary">Sign in</h2>
                  <p className="mt-0.5 text-[13px] text-ink-secondary">
                    Use your university email and password to continue.
                  </p>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-control border border-status-rejected-border bg-status-rejected-bg px-3 py-2.5 text-[13px] text-status-rejected"
                  >
                    {formError}
                  </div>
                )}

                <Input
                  label="University email"
                  type="email"
                  autoComplete="email"
                  placeholder="name@nsbm.ac.lk"
                  required
                  error={loginForm.formState.errors.email?.message}
                  {...loginForm.register('email')}
                />

                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  error={loginForm.formState.errors.password?.message}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      aria-pressed={showPassword}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-muted transition-colors hover:bg-surface hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  }
                  {...loginForm.register('password')}
                />

                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError(null);
                      setResetSent(false);
                      setStep('reset');
                    }}
                    className="text-[13px] font-medium text-brand-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  isLoading={loginForm.formState.isSubmitting}
                  loadingText="Signing in..."
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Sign in</span>
                </Button>
              </form>
            )}

            {step === 'mfa' && (
              <form
                onSubmit={mfaForm.handleSubmit(onMfaSubmit)}
                className="space-y-4"
                noValidate
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-primary-light text-brand-primary">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-[18px] font-semibold text-ink-primary">
                      Two-factor verification
                    </h2>
                    <p className="mt-0.5 text-[13px] text-ink-secondary">
                      Enter the 6-digit code from your authenticator app for {pendingEmail}.
                    </p>
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-control border border-status-rejected-border bg-status-rejected-bg px-3 py-2.5 text-[13px] text-status-rejected"
                  >
                    {formError}
                  </div>
                )}

                <Input
                  label="Verification code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="000000"
                  required
                  className="tabular-nums tracking-widest"
                  error={mfaForm.formState.errors.code?.message}
                  {...mfaForm.register('code')}
                />

                <Button
                  type="submit"
                  className="w-full"
                  size="lg"
                  isLoading={mfaForm.formState.isSubmitting}
                  loadingText="Verifying..."
                >
                  Verify and sign in
                </Button>

                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    mfaForm.reset();
                    setStep('credentials');
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink-primary"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to sign in</span>
                </button>
              </form>
            )}

            {step === 'reset' && (
              <form
                onSubmit={resetForm.handleSubmit(onResetSubmit)}
                className="space-y-4"
                noValidate
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-brand-primary-light text-brand-primary">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2 className="text-[18px] font-semibold text-ink-primary">
                      Reset password
                    </h2>
                    <p className="mt-0.5 text-[13px] text-ink-secondary">
                      Enter your university email to receive a password reset link.
                    </p>
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="rounded-control border border-status-rejected-border bg-status-rejected-bg px-3 py-2.5 text-[13px] text-status-rejected"
                  >
                    {formError}
                  </div>
                )}

                {resetSent ? (
                  <div
                    role="status"
                    className="rounded-control border border-status-approved-border bg-status-approved-bg px-3 py-3 text-[13px] text-status-approved"
                  >
                    If an account exists for that email, a password reset link has been sent.
                  </div>
                ) : (
                  <>
                    <Input
                      label="University email"
                      type="email"
                      autoComplete="email"
                      placeholder="name@nsbm.ac.lk"
                      required
                      error={resetForm.formState.errors.email?.message}
                      {...resetForm.register('email')}
                    />
                    <Button
                      type="submit"
                      className="w-full"
                      size="lg"
                      isLoading={resetForm.formState.isSubmitting}
                      loadingText="Sending..."
                    >
                      Send reset link
                    </Button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setStep('credentials');
                  }}
                  className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-secondary hover:text-ink-primary"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Back to sign in</span>
                </button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="mt-6 text-center text-[12px] text-ink-secondary">
          Don&apos;t have an account? Contact the Examinations Division at Homagama, Colombo.
        </p>
      </div>
    </div>
  );
}
