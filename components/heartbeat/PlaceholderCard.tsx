import CardMeta from "./CardMeta";
import HeartbeatCard from "./HeartbeatCard";

/** BILL.com, Gusto, Banks, Subscription Register: not connected yet. */
export default function PlaceholderCard({ title, source }: { title: string; source: string }) {
  return (
    <HeartbeatCard title={title} pill={<span className="pill slate">Not measured</span>}>
      <p className="text-3xl font-extrabold text-ink3" aria-label="No value yet">
        &mdash;
      </p>
      <CardMeta m={{ value: null, source, period: "-", lastSync: null }} />
    </HeartbeatCard>
  );
}
