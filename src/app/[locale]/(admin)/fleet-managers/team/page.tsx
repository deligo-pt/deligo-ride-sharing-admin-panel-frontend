import { notFound } from "next/navigation";
import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { TeamList } from "@/features/team/team-list";
import { isApiAuth } from "@/lib/api/config";

export const generateMetadata = moduleMetadata("fleetTeam");

/** The people who work for the fleets (module 5 plan OA3). */
export default function FleetTeamPage() {
  // Live API only, like the review pages.
  if (!isApiAuth()) notFound();
  return <TeamList />;
}
