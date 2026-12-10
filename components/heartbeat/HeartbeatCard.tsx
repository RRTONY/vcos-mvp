import type { ReactNode } from "react";

export default function HeartbeatCard({ title, pill, children }: { title: string; pill: ReactNode; children: ReactNode }) {
  return (
    <section className="card !mb-0" aria-label={title}>
      <div className="card-hd">
        <h2 className="card-ti">{title}</h2>
        {pill}
      </div>
      <div className="card-body">{children}</div>
    </section>
  );
}
