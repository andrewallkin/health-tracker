import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { WhoopBrandMark } from "../components/shared/Icons";
import { useAuth } from "../context/useAuth";
import { getErrorMessage, isValidEmail } from "../lib/errors";

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setEmailError(null);
    setPasswordError(null);

    if (!isValidEmail(email)) {
      setEmailError("Enter a valid email address");
      return;
    }
    if (password.length < 8) {
      setPasswordError("Password must be at least 8 characters");
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("Passwords must match");
      return;
    }

    setIsSubmitting(true);
    try {
      await register(email.trim(), password);
      navigate("/onboarding/goals", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Unable to create account"));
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
            Create Account
          </h1>
          <p className="mt-1.5 text-sm text-[#8e96a3]">
            Set up your personal performance dashboard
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
                autoComplete="new-password"
                placeholder="At least 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="whoop-input"
              />
            </div>

            <div>
              <label htmlFor="confirmPassword" className="whoop-eyebrow mb-2 block">
                Confirm password
              </label>
              <input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="whoop-input"
              />
              {passwordError && <p className="mt-1.5 text-xs text-[#ff4d67]">{passwordError}</p>}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="whoop-btn-primary mt-2 w-full py-3.5"
            >
              {isSubmitting ? "Creating account…" : "Create account"}
            </button>
          </form>

          <p className="mt-5 text-center text-xs font-medium text-[#8e96a3]">
            Already have an account?{" "}
            <Link
              to="/login"
              className="font-bold uppercase tracking-[0.1em] text-whoop-teal transition hover:text-white"
            >
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
