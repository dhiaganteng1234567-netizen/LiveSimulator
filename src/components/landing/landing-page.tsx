import {
  GAME_NAME,
  GAME_VERSION,
  GAME_CURRENCY
} from "@/lib/config";

import { SystemCheck } from "@/components/landing/system-check";

const gameModules = [
  {
    number: "01",
    title: "Character",
    description:
      "Buat karakter dan tentukan identitas kehidupanmu.",
    category: "IDENTITY"
  },
  {
    number: "02",
    title: "Career & Education",
    description:
      "Bangun karier, belajar, dan kembangkan kemampuan.",
    category: "DEVELOPMENT"
  },
  {
    number: "03",
    title: "Economy & Business",
    description:
      "Kelola uang, membeli aset, dan membangun bisnis.",
    category: "ECONOMY"
  },
  {
    number: "04",
    title: "Social & Community",
    description:
      "Berteman dan berinteraksi dengan pemain lain.",
    category: "MULTIPLAYER"
  }
];

export function LandingPage() {
  return (
    <main className="site-shell">
      <header className="topbar">
        <a
          href="#home"
          className="brand"
          aria-label={GAME_NAME}
        >
          <span className="brand-mark">LS</span>

          <span className="brand-text">
            <strong>LIFE SIMULATOR</strong>
            <span>MODERN LIFE ONLINE</span>
          </span>
        </a>

        <nav className="top-navigation">
          <a href="#features">Features</a>
          <a href="#foundation">Foundation</a>

          <span className="version-label">
            v{GAME_VERSION}
          </span>
        </nav>
      </header>

      <section
        id="home"
        className="hero-section"
      >
        <div className="hero-content">
          <div className="eyebrow">
            <span className="eyebrow-dot" />

            ONLINE LIFE SIMULATION
          </div>

          <h1>
            Build Your Life.
            <br />
            <span>Define Your Future.</span>
          </h1>

          <p className="hero-description">
            Jalani kehidupan modern dalam dunia multiplayer.
            Bangun karier, tingkatkan kemampuan, kumpulkan
            aset, dirikan perusahaan, dan ciptakan perjalanan
            hidupmu sendiri.
          </p>

          <div className="hero-actions">
            <a
              href="#foundation"
              className="button button-primary"
            >
              Explore the Game
              <span aria-hidden="true">↗</span>
            </a>

            <a
              href="#features"
              className="button button-outline"
            >
              Discover Features
            </a>
          </div>

          <div className="hero-meta">
            <span>
              <i className="meta-indicator" />
              Multiplayer World
            </span>

            <span>
              Activity-Based Progress
            </span>

            <span>
              {GAME_CURRENCY} Economy
            </span>
          </div>
        </div>

        <div className="preview-wrapper">
          <div className="preview-card">
            <div className="preview-header">
              <div>
                <span className="preview-subtitle">
                  PLAYER OVERVIEW
                </span>

                <h2>My Life</h2>
              </div>

              <span className="preview-version">
                {GAME_VERSION}
              </span>
            </div>

            <div className="player-overview">
              <div className="player-avatar">
                LS
              </div>

              <div className="player-information">
                <span>CHARACTER PROFILE</span>

                <strong>
                  Character not created
                </strong>

                <small>
                  Waiting for account registration
                </small>
              </div>
            </div>

            <div className="preview-stat-grid">
              <div className="preview-stat">
                <span>LEVEL</span>

                <strong>—</strong>

                <small>Awaiting character</small>
              </div>

              <div className="preview-stat">
                <span>EXPERIENCE</span>

                <strong>—</strong>

                <small>Awaiting activity</small>
              </div>

              <div className="preview-stat">
                <span>BALANCE</span>

                <strong>—</strong>

                <small>{GAME_CURRENCY}</small>
              </div>

              <div className="preview-stat">
                <span>CAREER</span>

                <strong>—</strong>

                <small>No active job</small>
              </div>
            </div>

            <div className="preview-development">
              <div className="development-heading">
                <strong>Life Development</strong>

                <span>OVERVIEW</span>
              </div>

              <div className="development-item">
                <span>Character</span>
                <span className="state-label">
                  Not created
                </span>
              </div>

              <div className="development-item">
                <span>Education</span>
                <span className="state-label">
                  Coming in PART 7
                </span>
              </div>

              <div className="development-item">
                <span>Career</span>
                <span className="state-label">
                  Coming in PART 8
                </span>
              </div>
            </div>

            <div className="preview-footer">
              <span>GAME INTERFACE PREVIEW</span>

              <span>NO PLAYER DATA</span>
            </div>
          </div>

          <div className="floating-decoration decoration-one">
            <span>01</span>
            <small>ONE CHARACTER</small>
          </div>

          <div className="floating-decoration decoration-two">
            <span>∞</span>
            <small>YOUR JOURNEY</small>
          </div>
        </div>
      </section>

      <section
        id="features"
        className="features-section"
      >
        <div className="section-heading">
          <div>
            <span className="section-eyebrow">
              GAME SYSTEMS
            </span>

            <h2>
              Everything in One Life.
            </h2>
          </div>

          <p>
            Satu dunia modern dengan berbagai sistem
            kehidupan yang saling terhubung.
          </p>
        </div>

        <div className="module-grid">
          {gameModules.map((module) => (
            <article
              key={module.number}
              className="module-card"
            >
              <div className="module-top">
                <span className="module-number">
                  {module.number}
                </span>

                <span className="module-category">
                  {module.category}
                </span>
              </div>

              <h3>{module.title}</h3>

              <p>{module.description}</p>

              <div className="module-bottom">
                <span>
                  GAME MODULE
                </span>

                <span aria-hidden="true">
                  ↗
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section
        id="foundation"
        className="foundation-section"
      >
        <div className="foundation-content">
          <span className="section-eyebrow">
            PROJECT FOUNDATION
          </span>

          <h2>
            The World Is Being Built.
          </h2>

          <p>
            Fondasi aplikasi, database, dan sistem
            koneksi sedang disiapkan. Fitur permainan
            akan diimplementasikan berdasarkan PART.
          </p>

          <div className="foundation-points">
            <div>
              <span className="foundation-check">01</span>

              <span>
                <strong>Persistent Database</strong>
                <small>Supabase PostgreSQL</small>
              </span>
            </div>

            <div>
              <span className="foundation-check">02</span>

              <span>
                <strong>Online Infrastructure</strong>
                <small>Next.js and Supabase</small>
              </span>
            </div>

            <div>
              <span className="foundation-check">03</span>

              <span>
                <strong>Permanent Game Identity</strong>
                <small>Version 0.0.1</small>
              </span>
            </div>
          </div>
        </div>

        <div
          id="status-sistem"
          className="system-panel"
        >
          <div className="system-panel-heading">
            <div>
              <span className="section-eyebrow">
                SYSTEM MONITOR
              </span>

              <h3>Infrastructure Check</h3>
            </div>

            <span className="monitor-icon">
              ◉
            </span>
          </div>

          <SystemCheck />

          <div className="system-note">
            Pemeriksaan ini menguji koneksi Supabase
            menggunakan fungsi database yang tidak
            mengakses data pribadi pemain.
          </div>
        </div>
      </section>

      <footer className="footer">
        <a
          href="#home"
          className="footer-brand"
        >
          LIFE SIMULATOR MMO
        </a>

        <span>
          Version {GAME_VERSION}
        </span>

        <span>
          Modern Life Simulation
        </span>
      </footer>
    </main>
  );
}
