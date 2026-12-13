import { CommandPalette } from "./command-palette";
import { LanguageSwitcher } from "./language-switcher";
import { Logo } from "./logo";
import { MobileNav } from "./mobile-nav";
import { NotificationsBell } from "./notifications-bell";
import { SampleDataBadge } from "./sample-data-badge";
import { SosButton } from "./sos-button";
import { UserMenu } from "./user-menu";

/**
 * White top bar like the Deligo Food panels (design_plan.md X1): language,
 * red SOS, notifications and the account menu on the right. On phones the
 * menu button and the DeliGo mark sit on the left; search is in the sidebar
 * (desktop) or behind the search icon (phone).
 */
export function Topbar() {
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-2 border-b bg-card px-4 sm:gap-3 sm:px-6">
      <MobileNav />
      <Logo compact className="lg:hidden" />
      <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
        <SampleDataBadge />
        <CommandPalette className="lg:hidden" />
        <LanguageSwitcher />
        <SosButton />
        <NotificationsBell />
        <UserMenu />
      </div>
    </header>
  );
}
