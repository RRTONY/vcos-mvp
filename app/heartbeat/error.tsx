"use client";

export default function HeartbeatError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="pt-4">
      <h1 className="font-display text-2xl font-extrabold text-ink">Heartbeat</h1>
      <section className="card mt-5 max-w-md" role="alert">
        <div className="card-body">
          <p className="font-bold text-ink">Heartbeat couldn&apos;t load.</p>
          <p className="text-sm text-ink3 mt-1">Nothing is wrong with your data. Please try again in a moment.</p>
          <button type="button" className="btn-secondary mt-4" onClick={() => reset()}>
            Try again
          </button>
        </div>
      </section>
    </div>
  );
}
