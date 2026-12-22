"use client";

export default function ErrorPage({ retry }: { error: Error; retry: () => void }) {
  return (
    <main className="mx-auto max-w-md p-8">
      <h1 className="text-2xl font-bold">The pipeline didn&apos;t load</h1>
      <p className="mt-2 text-muted">
        The database may be waking up, which takes a few seconds. Your deals are safe.
      </p>
      <button type="button" onClick={() => retry()} className="button button-primary mt-4">
        Try again
      </button>
    </main>
  );
}
