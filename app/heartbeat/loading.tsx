import { SkeletonCards } from "@/components/Skeleton";

export default function HeartbeatLoading() {
  return (
    <div className="pt-4">
      <h1 className="font-display text-2xl font-extrabold text-ink">Heartbeat</h1>
      <SkeletonCards count={9} className="mt-5" />
    </div>
  );
}
