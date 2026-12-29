import { useState } from "react";
import { useMsal } from "@azure/msal-react";
import { loginRequest } from "../auth/msalConfig";
import styles from "../styles/Login.module.css";

type Color = "orange" | "blue" | "white" | "navy";
type Size = "c40" | "c20";

interface ContainerBox {
  size: Size;
  color: Color;
  label?: string;
}

// Filas de contenedores (de arriba hacia abajo)
const YARD: ContainerBox[][] = [
  [
    { size: "c20", color: "white", label: "TEP" },
    { size: "c40", color: "orange", label: "TEP" },
  ],
  [
    { size: "c40", color: "blue", label: "TEP" },
    { size: "c20", color: "orange" },
  ],
  [
    { size: "c40", color: "navy" },
    { size: "c40", color: "white", label: "TMS" },
  ],
];

export default function Login() {
  const { instance, inProgress } = useMsal();
  const [error, setError] = useState<string | null>(null);

  const isBusy = inProgress !== "none";

  const handleLogin = async () => {
    setError(null);
    try {
      await instance.loginRedirect(loginRequest);
    } catch (err) {
      console.error("Error al iniciar sesión:", err);
      setError("No se pudo iniciar sesión. Intenta de nuevo o contacta a TI.");
    }
  };

  return (
    <div className={styles.page}>
      {/* ===== Panel izquierdo ===== */}
      <section className={styles.yard}>
        <div className={styles.brand}>
          <div className={styles.brandMark}>
            <span className={styles.brandDot} />
            TEP
          </div>
          <h2 className={styles.headline}>
            Cada servicio, <span>bajo control.</span>
          </h2>
          <p className={styles.tagline}>
            Solicitudes, asignación, monitoreo y facturación de transporte en un solo lugar.
          </p>
        </div>

        <div className={styles.stack} aria-hidden="true">
          {YARD.map((row, r) => (
            <div className={styles.row} key={r}>
              {row.map((box, i) => {
                // las filas de abajo caen primero
                const order = (YARD.length - 1 - r) * 2 + i;
                return (
                  <div
                    key={i}
                    className={`${styles.container} ${styles[box.size]} ${styles[box.color]}`}
                    style={{ animationDelay: `${order * 0.12}s` }}
                  >
                    {box.label && <span className={styles.label}>{box.label}</span>}
                    <span className={styles.doors} />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className={styles.yardFooter}>TEP Manzanillo · Departamento de TI</div>
      </section>

      {/* ===== Panel derecho ===== */}
      <main className={styles.access}>
        <div className={styles.card}>
          <h1 className={styles.cardTitle}>TEP TMS</h1>
          {/* <p className={styles.cardSubtitle}>Transportation Management System</p> */}

          <div className={styles.divider} />

          <p className={styles.welcome}>Bienvenido</p>
          <p className={styles.hint}>Ingresa con tu cuenta corporativa de TEP.</p>

          <button
            type="button"
            className={styles.button}
            onClick={handleLogin}
            disabled={isBusy}
          >
            <span className={styles.msLogo} aria-hidden="true">
              <span style={{ background: "#f25022" }} />
              <span style={{ background: "#7fba00" }} />
              <span style={{ background: "#00a4ef" }} />
              <span style={{ background: "#ffb900" }} />
            </span>
            {isBusy ? "Conectando…" : "Iniciar sesión con Microsoft"}
          </button>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}

          <p className={styles.legal}>Acceso exclusivo para personal autorizado.</p>
        </div>
      </main>
    </div>
  );
}
