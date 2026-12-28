import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <h2 className="font-display text-2xl font-bold tracking-tight text-heading sm:text-3xl">Page not found</h2>
      <p className="max-w-md text-sm text-neutral-400">
        The page you are looking for does not exist or was moved.
      </p>
      <Link
        href="/"
        className="ms-btn-primary mt-2"
      >
        Go back home
      </Link>
    </main>
  );
}
