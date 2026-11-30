import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaEye, FaEyeSlash } from "react-icons/fa";

import loginImage from "../assets/login.jpeg";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  // =========================================
  // LOGIN
  // =========================================

  const handleLogin = (e) => {
    e.preventDefault();
    setError("");

    if (email === "admin@gmail.com" && password === "123456") {
      navigate("/dashboard");
    } else {
      setError("Email atau password salah.");
    }
  };

  // =========================================
  // LUPA PASSWORD
  // =========================================

  const handleForgotPassword = () => {
    alert("Fitur lupa kata sandi belum tersedia.");
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&display=swap');

        /* =========================================
           RESET
        ========================================= */

        * {
          margin: 0;
          padding: 0;
          box-sizing: border-box;
          font-family: "Poppins", sans-serif;
        }

        html,
        body,
        #root {
          width: 100%;
          height: 100%;
          margin: 0;
          padding: 0;
        }

        body {
          overflow: hidden;
        }

        /* =========================================
           CONTAINER UTAMA
        ========================================= */

        .login-container {
          width: 100vw;
          height: 100vh;

          display: flex;

          overflow: hidden;
        }

        /* =========================================
           BAGIAN KIRI - LOGIN
        ========================================= */

        .login-form-section {
          width: 50%;
          min-width: 0;
          height: 100vh;

          display: flex;
          align-items: center;
          justify-content: center;

          padding: 40px;

          overflow: hidden;

          background: linear-gradient(
            135deg,
            #EEF4EF 0%,
            #DFEBE1 30%,
            #C5DCC9 60%,
            #A7C6AD 80%,
            #8CB596 100%
          );
        }

        /* =========================================
           CARD TRANSPARAN / GLASS
        ========================================= */

        .login-card {
          width: 100%;
          max-width: 420px;

          padding: 42px 42px 36px 42px;

          background: rgba(255, 255, 255, 0.38);

          backdrop-filter: blur(18px);
          -webkit-backdrop-filter: blur(18px);

          border: 1px solid rgba(255, 255, 255, 0.60);

          border-radius: 30px;

          box-shadow:
            0 20px 50px rgba(0, 0, 0, 0.08),
            inset 0 1px 0 rgba(255, 255, 255, 0.45);
        }

        /* =========================================
           JUDUL
        ========================================= */

        .login-card h2 {
          margin: 0 0 10px 0;

          font-size: 30px;
          font-weight: 600;

          line-height: 1.25;

          text-align: center;

          color: #111111;
        }

        /* =========================================
           DESKRIPSI
        ========================================= */

        .login-description {
          margin: 0 0 38px 0;

          font-size: 12px;
          font-weight: 400;

          line-height: 1.6;

          text-align: center;

          color: #6b7280;
        }

        /* =========================================
           INPUT GROUP
        ========================================= */

        .input-group {
          width: 100%;

          margin-bottom: 20px;
        }

        /* =========================================
           LABEL
        ========================================= */

        .input-group label {
          display: block;

          width: 100%;

          margin: 0 0 8px 0;

          padding: 0;

          text-align: left;

          font-size: 13px;

          font-weight: 500;

          line-height: 1.4;

          color: #1f2937;
        }

        /* =========================================
           INPUT BOX
        ========================================= */

        .input-box {
          position: relative;

          width: 100%;
          height: 50px;

          display: flex;

          align-items: center;

          background: rgba(255, 255, 255, 0.92);

          border: 1px solid rgba(255, 255, 255, 0.95);

          border-radius: 12px;

          overflow: visible;

          transition: all 0.2s ease;
        }

        /* =========================================
           INPUT FOCUS
        ========================================= */

        .input-box:focus-within {
          background: rgba(255, 255, 255, 0.98);

          border-color: #79AB87;

          box-shadow:
            0 0 0 3px rgba(60, 141, 81, 0.12);
        }

        /* =========================================
           INPUT
        ========================================= */

        .input-box input {
          width: 100%;
          height: 100%;

          display: block;

          padding: 0 14px;

          border: none;
          outline: none;

          background: transparent;

          font-family: "Poppins", sans-serif;

          font-size: 13px;
          font-weight: 400;

          color: #1f2937;

          line-height: normal;

          appearance: none;
          -webkit-appearance: none;
        }

        .input-box input::placeholder {
          color: #9ca3af;

          opacity: 1;
        }

        /* =========================================
           FIX AUTOFILL CHROME
           MENGHILANGKAN KOTAK BIRU / DOUBLE BOX
        ========================================= */

        .input-box input:-webkit-autofill,
        .input-box input:-webkit-autofill:hover,
        .input-box input:-webkit-autofill:focus,
        .input-box input:-webkit-autofill:active {
          -webkit-text-fill-color: #1f2937 !important;

          -webkit-box-shadow:
            0 0 0 1000px rgba(255, 255, 255, 0.92) inset !important;

          box-shadow:
            0 0 0 1000px rgba(255, 255, 255, 0.92) inset !important;

          background-color: transparent !important;

          border: none !important;

          outline: none !important;

          transition:
            background-color 9999s ease-in-out 0s;
        }

        /* =========================================
           PASSWORD BOX
        ========================================= */

        .password-box {
          position: relative;

          width: 100%;

          overflow: visible;
        }

        .password-box input {
          width: 100%;

          padding: 0 52px 0 14px;
        }

        /* =========================================
           ICON MATA
           BENAR-BENAR DI POJOK KANAN
        ========================================= */

        .password-toggle {
          position: absolute !important;

          top: 50% !important;

          right: 10px !important;

          left: auto !important;

          transform: translateY(-50%) !important;

          width: 30px !important;

          height: 30px !important;

          min-width: 30px !important;

          max-width: 30px !important;

          display: flex !important;

          align-items: center !important;

          justify-content: center !important;

          padding: 0 !important;

          margin: 0 !important;

          border: none !important;

          outline: none !important;

          background: transparent !important;

          color: #555555 !important;

          cursor: pointer;

          z-index: 999 !important;

          box-shadow: none !important;

          appearance: none !important;

          -webkit-appearance: none !important;
        }

        .password-toggle svg {
          display: block;

          width: 16px;

          height: 16px;

          color: #555555;

          fill: currentColor;

          pointer-events: none;
        }

        .password-toggle:hover {
          color: #222222 !important;

          background: transparent !important;

          transform: translateY(-50%) !important;

          box-shadow: none !important;
        }

        .password-toggle:focus,
        .password-toggle:active {
          outline: none !important;

          border: none !important;

          background: transparent !important;

          transform: translateY(-50%) !important;

          box-shadow: none !important;
        }

        /* =========================================
           ERROR
        ========================================= */

        .login-error {
          width: 100%;

          padding: 10px 12px;

          margin: -3px 0 15px 0;

          border-radius: 9px;

          background: rgba(220, 38, 38, 0.10);

          color: #b91c1c;

          font-size: 12px;

          text-align: left;
        }

        /* =========================================
           LOGIN BUTTON
        ========================================= */

        .login-button {
          width: 100%;
          height: 50px;

          margin: 8px 0 0 0;

          padding: 0;

          border: none;

          border-radius: 12px;

          background: #111111;

          color: #ffffff;

          font-family: "Poppins", sans-serif;

          font-size: 14px;

          font-weight: 500;

          cursor: pointer;

          box-shadow:
            0 8px 20px rgba(0, 0, 0, 0.18);

          transition: all 0.2s ease;
        }

        .login-button:hover {
          background: #2a2a2a;

          transform: translateY(-1px);
        }

        .login-button:active {
          transform: translateY(0);
        }

        /* =========================================
           LUPA KATA SANDI
           DI BAWAH LOGIN + RATA KANAN
        ========================================= */

        .forgot-password {
          width: 100% !important;

          display: flex !important;

          justify-content: flex-end !important;

          align-items: center !important;

          margin-top: 10px !important;

          text-align: right !important;
        }

        .forgot-password button {
          width: auto !important;

          display: inline-block !important;

          padding: 0 !important;
          margin: 0 !important;

          border: none !important;
          outline: none !important;

          background: transparent !important;

          font-family: "Poppins", sans-serif !important;

          font-size: 11px !important;

          font-weight: 400 !important;

          color: #6b7280 !important;

          text-align: right !important;

          cursor: pointer;
        }

        .forgot-password button:hover {
          color: #3C8D51 !important;

          text-decoration: underline;
        }

        /* =========================================
           FOOTER
        ========================================= */

        .login-footer {
          margin: 20px 0 0 0;

          text-align: center;

          font-size: 11px;

          font-weight: 400;

          color: #6b7280;
        }

        /* =========================================
           BAGIAN KANAN
        ========================================= */

        .login-image-section {
          width: 50%;
          min-width: 0;

          height: 100vh;

          display: flex;

          align-items: center;

          justify-content: center;

          overflow: hidden;

          background: #ffffff;
        }

        /* =========================================
           GAMBAR
        ========================================= */

        .login-full-image {
          width: 100%;

          height: 100%;

          display: block;

          object-fit: cover;

          object-position: center;
        }

        /* =========================================
           TABLET
        ========================================= */

        @media (max-width: 800px) {

          body {
            overflow: auto;
          }

          .login-container {
            display: block;

            width: 100%;

            min-height: 100vh;

            height: auto;
          }

          .login-image-section {
            display: none;
          }

          .login-form-section {
            width: 100%;

            min-height: 100vh;

            height: auto;

            padding: 30px 20px;

            overflow-y: auto;
          }

          .login-card {
            max-width: 430px;
          }
        }

        /* =========================================
           HP
        ========================================= */

        @media (max-width: 450px) {

          .login-form-section {
            padding: 20px 16px;
          }

          .login-card {
            padding: 32px 24px 30px 24px;

            border-radius: 24px;
          }

          .login-card h2 {
            font-size: 25px;
          }

          .login-description {
            font-size: 11px;

            margin-bottom: 32px;
          }

          .input-box {
            height: 48px;
          }

          .login-button {
            height: 48px;
          }

          .password-toggle {
            right: 8px !important;
          }
        }
      `}</style>

      {/* =========================================
          CONTAINER UTAMA
      ========================================= */}

      <div className="login-container">

        {/* =========================================
            KIRI - LOGIN
        ========================================= */}

        <div className="login-form-section">

          <div className="login-card">

            {/* JUDUL */}

            <h2>
              Dashboard
              <br />
              Monitoring Nutrisi
            </h2>

            {/* DESKRIPSI */}

            <p className="login-description">
              Login untuk mengakses Smart Hydroponic Monitoring
            </p>

            {/* =====================================
                FORM LOGIN
            ===================================== */}

            <form onSubmit={handleLogin}>

              {/* =================================
                  EMAIL
              ================================= */}

              <div className="input-group">

                <label htmlFor="email">
                  Email
                </label>

                <div className="input-box">

                  <input
                    id="email"
                    type="email"
                    placeholder="Masukkan email"
                    value={email}
                    onChange={(e) =>
                      setEmail(e.target.value)
                    }
                    autoComplete="email"
                    required
                  />

                </div>

              </div>

              {/* =================================
                  PASSWORD
              ================================= */}

              <div className="input-group">

                <label htmlFor="password">
                  Password
                </label>

                <div className="input-box password-box">

                  <input
                    id="password"
                    type={
                      showPassword
                        ? "text"
                        : "password"
                    }
                    placeholder="Masukkan password"
                    value={password}
                    onChange={(e) =>
                      setPassword(e.target.value)
                    }
                    autoComplete="current-password"
                    required
                  />

                  {/* ICON MATA */}

                  <button
                    type="button"
                    className="password-toggle"
                    onClick={() =>
                      setShowPassword((prev) => !prev)
                    }
                    aria-label={
                      showPassword
                        ? "Sembunyikan password"
                        : "Tampilkan password"
                    }
                  >
                    {showPassword ? (
                      <FaEyeSlash />
                    ) : (
                      <FaEye />
                    )}
                  </button>

                </div>

              </div>

              {/* =================================
                  ERROR
              ================================= */}

              {error && (
                <div className="login-error">
                  {error}
                </div>
              )}

              {/* =================================
                  LOGIN
              ================================= */}

              <button
                type="submit"
                className="login-button"
              >
                Login
              </button>

              {/* =================================
                  LUPA KATA SANDI
              ================================= */}

              <div className="forgot-password">

                <button
                  type="button"
                  onClick={handleForgotPassword}
                >
                  Lupa kata sandi?
                </button>

              </div>

            </form>

            {/* =================================
                FOOTER
            ================================= */}

            <p className="login-footer">
              Smart Hydroponic Monitoring
            </p>

          </div>

        </div>

        {/* =========================================
            KANAN - GAMBAR
        ========================================= */}

        <div className="login-image-section">

          <img
            src={loginImage}
            alt="Smart Hydroponic"
            className="login-full-image"
          />

        </div>

      </div>
    </>
  );
}

export default Login;