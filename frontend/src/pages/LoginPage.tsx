import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import { WhoopBrandMark } from "../components/shared/Icons";
import { useAuth } from "../context/useAuth";
import { getErrorMessage, isValidEmail } from "../lib/errors";

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    const redirect = (location.state as { from?: string } | undefined)?.from ?? "/";
    return <Navigate to={redirect} replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (!isValidEmail(email)) {
      setEmailError("Enter a valid email address");
      return;
    }
    setEmailError(null);

    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      const redirect = (location.state as { from?: string } | undefined)?.from ?? "/";
      navigate(redirect, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to sign in"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <div className="mb-5 flex justify-center">
            <WhoopBrandMark />
          </div>
          <h1 className="text-2xl font-extrabold uppercase tracking-[0.12em] text-white">
            Sign In
          </h1>
          <p className="mt-1.5 text-sm text-[#8e96a3]">
            Access your nutrition, strain, and recovery dashboard
          </p>
        </div>

        <div className="whoop-card-hero p-6 sm:p-7">
          <form className="space-y-4" onSubmit={handleSubmit}>
            {error && (
              <p className="rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3.5 py-2.5 text-sm text-[#ff7085]">
                {error}
              </p>
            )}

            <div>
              <label htmlFor="email" className="whoop-eyebrow mb-2 block">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="whoop-input"
              />
              {emailError && <p className="mt-1.5 text-xs text-[#ff4d67]">{emailError}</p>}
            </div>

            <div>
              <label htmlFor="password" className="whoop-eyebrow mb-2 block">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="Your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="whoop-input"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="whoop-btn-primary mt-2 w-full py-3.5"
            >
              {isSubmitting ? "Signing in…" : "Sign in"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs font-medium text-[#8e96a3]">
            Need an account?{" "}
            <Link
              to="/register"
              className="font-bold uppercase tracking-[0.1em] text-whoop-teal transition hover:text-white"
            >
              Create one
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
