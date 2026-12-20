import { moduleMetadata } from "@/components/feedback/module-placeholder";
import { LivePage } from "@/features/live/live-page";

export const generateMetadata = moduleMetadata("live");

export default function Page() {
  return <LivePage />;
}
