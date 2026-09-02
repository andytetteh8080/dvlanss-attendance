"use client";

import Image from "next/image";
import type React from "react";
import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {

  }, []);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setFormError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Invalid username or password.");
        return;
      }
      router.push("/admin");
    } catch {
      setFormError("Unable to sign in. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        .login-root {
          display: flex;
          min-height: 100vh;
          background: #edeae4;
        }

        .left-half {
          display: none;
          width: 55%;
          flex-shrink: 0;
          align-items: stretch;
          justify-content: flex-end;
          padding: 16px 10px 16px 20px;
        }
        @media (min-width: 900px) { .left-half { display: flex; } }

        .right-half {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px 20px 16px 10px;
          min-height: 100vh;
        }
        @media (max-width: 899px) { .right-half { padding: 32px 20px; justify-content: center; } }

        .image-card {
          position: relative;
          width: 100%;
          min-height: calc(100vh - 32px);
          border-radius: 20px;
          overflow: hidden;
          box-shadow: 0 8px 48px rgba(0,0,0,0.22);
          display: flex;
          flex-direction: column;
          background-image: url("/imagebar.jpg");
          background-size: cover;
          background-position: center;
          background-repeat: no-repeat;
        }

        .image-overlay {
          position: absolute;
          inset: 0;
          background: rgba(0,0,0,0.38);
        }

        .image-top {
          position: relative;
          z-index: 2;
          padding: 0 36px 36px;
          display: flex;
          flex-direction: column;
          justify-content: flex-end;
          flex: 1;
        }

        .image-headline {
          margin-top: 0;
          font-size: clamp(1.75rem, 2.6vw, 2.4rem);
          font-weight: 800;
          line-height: 1.12;
          letter-spacing: -0.02em;
          color: #fff;
        }
        .image-headline span { color: #facc15; }

        .image-desc {
          margin-top: 14px;
          font-size: 13px;
          color: rgba(255,255,255,0.65);
          line-height: 1.7;
          max-width: 320px;
        }

        .image-bottom {
          position: relative;
          z-index: 2;
          display: flex;
          justify-content: space-between;
          gap: 8px;
          padding: 24px 28px;
          border-top: 1px solid rgba(255,255,255,0.13);
        }

        .stat-item { display: flex; flex-direction: column; gap: 4px; }
        .stat-num {
          font-size: 1.5rem;
          font-weight: 800;
          color: #fff;
          line-height: 1;
        }
        .stat-label {
          font-size: 10px;
          color: rgba(255,255,255,0.48);
          letter-spacing: 0.1em;
          text-transform: uppercase;
          font-weight: 500;
        }

        .signin-card {
          background: #faf9f6;
          border-radius: 20px;
          padding: 52px 44px;
          width: 100%;
          max-width: 460px;
          min-height: calc(100vh - 32px);
          box-shadow: 0 8px 40px rgba(0,0,0,0.09);
          flex-shrink: 0;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }

        .logo-row {
          display: flex;
          align-items: center;
          gap: 11px;
          margin-bottom: 26px;
        }
        .logo-wrap {
          width: 44px; height: 44px;
          border-radius: 10px;
          background: #fff;
          border: 1px solid #e0dbd3;
          display: flex; align-items: center; justify-content: center;
          overflow: hidden;
          flex-shrink: 0;
          box-shadow: 0 2px 6px rgba(0,0,0,0.07);
        }
        .logo-text { display: flex; flex-direction: column; gap: 1px; }
        .logo-eyebrow {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.14em;
          text-transform: uppercase;
          color: #009f4d;
        }
        .logo-title {
          font-size: 13.5px;
          font-weight: 700;
          color: #1a1814;
          line-height: 1.25;
        }

        .divider {
          height: 1px;
          background: linear-gradient(to right, #e0dbd3 50%, transparent);
          margin-bottom: 26px;
        }

        .form-heading {
          font-size: 1.6rem;
          font-weight: 800;
          letter-spacing: -0.022em;
          color: #1a1814;
          line-height: 1.17;
          margin-bottom: 7px;
        }
        .form-sub {
          font-size: 12.5px;
          color: #7c7670;
          line-height: 1.65;
          margin-bottom: 28px;
        }

        .form-group { display: flex; flex-direction: column; gap: 5px; margin-bottom: 15px; }
        .form-label {
          font-size: 11.5px;
          font-weight: 600;
          color: #4a4641;
          letter-spacing: 0.03em;
        }
        .input-wrap { position: relative; }
        .form-input {
          width: 100%;
          padding: 11px 14px;
          border: 1.5px solid #e0dbd3;
          border-radius: 10px;
          background: #fff;
          font-size: 13.5px;
          color: #1a1814;
          outline: none;
          transition: border-color .18s, box-shadow .18s;
          font-family: inherit;
        }
        .form-input::placeholder { color: #c5c0b8; }
        .form-input:focus {
          border-color: #009f4d;
          box-shadow: 0 0 0 3px rgba(0,159,77,0.11);
        }
        .pw-toggle {
          position: absolute;
          right: 12px; top: 50%;
          transform: translateY(-50%);
          background: none; border: none; cursor: pointer;
          color: #9b9589; font-size: 11px; font-weight: 600;
          padding: 4px; font-family: inherit; letter-spacing: 0.04em;
        }

        .remember-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 22px;
          font-size: 12px;
        }
        .remember-check {
          display: flex; align-items: center; gap: 6px;
          color: #6b6560; cursor: pointer;
        }
        .remember-check input { accent-color: #009f4d; cursor: pointer; }
        .forgot-link {
          color: #009f4d; font-weight: 600;
          text-decoration: none; font-size: 12px;
        }
        .forgot-link:hover { text-decoration: underline; }

        .submit-btn {
          width: 100%;
          padding: 13px;
          border-radius: 10px;
          background: #009f4d;
          color: #fff;
          font-size: 14px;
          font-weight: 700;
          letter-spacing: 0.025em;
          border: none;
          cursor: pointer;
          transition: background .18s, box-shadow .18s, transform .1s;
          box-shadow: 0 4px 18px rgba(0,159,77,0.28);
          font-family: inherit;
        }
        .submit-btn:hover { background: #007d3c; box-shadow: 0 6px 22px rgba(0,159,77,0.34); }
        .submit-btn:active { transform: scale(0.989); }

        .bottom-copy {
          margin-top: 22px;
          font-size: 10.5px;
          color: #b5b0a8;
          text-align: center;
          letter-spacing: 0.04em;
        }
      `}</style>

      <div className="login-root">
        <div className="left-half">
          <div className="image-card">
            <div className="image-overlay" />

            <div className="image-top">
              <h2 className="image-headline">
                NSS Personnel Attendance
                <br />
                <span> Management System</span>
                <br />
              </h2>
              <p className="image-desc">
                A centralised system for tracking and managing the daily
                attendance of National Service Scheme personnel across all DVLA
                regional offices and service centres in Ghana.
              </p>
            </div>

            <div className="image-bottom">
              <div className="stat-item">
                <span className="stat-num">16</span>
                <span className="stat-label">Regions Covered</span>
              </div>
              <div className="stat-item">
                <span className="stat-num">24/7</span>
                <span className="stat-label">Live Monitoring</span>
              </div>
              <div className="stat-item">
                <span className="stat-num">QR</span>
                <span className="stat-label">Frequent Scan</span>
              </div>
              <div className="stat-item">
                <span className="stat-num">NSS</span>
                <span className="stat-label">Personnel Tracking</span>
              </div>
            </div>
          </div>
        </div>

        <div className="right-half">
          <div className="signin-card">
            <div className="logo-row">
              <div className="logo-wrap">
                <Image
                  src="/dvlalogo.png"
                  alt="DVLA Ghana"
                  width={36}
                  height={36}
                  style={{ objectFit: "contain" }}
                  priority
                />
              </div>
              <div className="logo-text">
                <span className="logo-eyebrow">DVLA Ghana</span>
                <span className="logo-title">NSSA Admin Portal</span>
              </div>
            </div>

            <div className="divider" />

            <h1 className="form-heading">
              Administrator
              <br />
              Sign In
            </h1>
            <p className="form-sub">
              Restricted to authorised DVLA administrators. NSS personnel check
              in daily via QR ID tags at entry gates — this portal manages their
              attendance records and reporting.
            </p>

            <Suspense fallback={null}>
              <ErrorBanner />
            </Suspense>

            <form onSubmit={handleSubmit}>
              {formError && (
                <div style={{ marginBottom: 12 }}>
                  <p
                    style={{
                      fontSize: 12,
                      fontWeight: 600,
                      color: "#dc2626",
                      margin: 0,
                    }}
                  >
                    {formError}
                  </p>
                </div>
              )}
              <div className="form-group">
                <label htmlFor="staffId" className="form-label">
                  Username
                </label>
                <div className="input-wrap">
                  <input
                    id="staffId"
                    type="text"
                    className="form-input"
                    placeholder="Enter your admin username"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="password" className="form-label">
                  Password
                </label>
                <div className="input-wrap">
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    className="form-input"
                    placeholder="Enter your password"
                    style={{ paddingRight: "50px" }}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    className="pw-toggle"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
              </div>

              <div className="remember-row">
                <label className="remember-check">
                  <input type="checkbox" />
                  Remember me
                </label>
                <a href="#" className="forgot-link">
                  Forgot password?
                </a>
              </div>

              <button
                type="submit"
                className="submit-btn"
                disabled={submitting}
              >
                {submitting ? "Signing In..." : "Sign In →"}
              </button>
            </form>

            <p className="bottom-copy">
              © {new Date().getFullYear()} Driver &amp; Vehicle Licensing
              Authority, Ghana
            </p>
          </div>
        </div>
      </div>
    </>
  );
}

function ErrorBanner() {
  const params = useSearchParams();
  const err =
    params.get("error") || (params.get("unauthorized") ? "not_admin" : null);
  const msg =
    err === "signin_required"
      ? "Please sign in to continue."
      : err === "not_admin"
        ? "Your account is not authorised for admin access."
        : null;
  if (!msg) return null;
  return (
    <div style={{ marginBottom: 12 }}>
      <p style={{ fontSize: 12, fontWeight: 600, color: "#dc2626", margin: 0 }}>
        {msg}
      </p>
    </div>
  );
}
