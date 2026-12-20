import { LiveBanner, LiveSkeleton } from "@/features/live/live-banner";

/**
 * Shown at once while the page loads (design_plan.md X4): the real pink
 * banner straight away, skeletons only for the numbers and the map (X7).
 */
export default function Loading() {
  return (
    <div className="flex flex-col gap-4">
      <LiveBanner />
      <LiveSkeleton />
    </div>
  );
}
