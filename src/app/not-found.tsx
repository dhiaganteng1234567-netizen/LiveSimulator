import Link from "next/link";

export default function NotFound() {
  return (
    <main className="not-found">
      <div className="not-found-card">
        <h1>404</h1>

        <h2>Page Not Found</h2>

        <p>
          Halaman yang kamu cari tidak ditemukan
          dalam LIFE SIMULATOR MMO.
        </p>

        <Link
          href="/"
          className="button button-primary"
        >
          Return to Home
        </Link>
      </div>
    </main>
  );
}
