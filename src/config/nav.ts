import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  Banknote,
  Building2,
  Car,
  ChartColumn,
  CreditCard,
  FileCheck2,
  Gauge,
  History,
  IdCard,
  LayoutDashboard,
  LifeBuoy,
  MapPinned,
  Megaphone,
  Percent,
  ReceiptText,
  Route,
  Rocket,
  Settings,
  SlidersHorizontal,
  ShieldCheck,
  Tag,
  TicketPercent,
  UserCheck,
  Users,
  UsersRound,
  Wallet,
  Workflow,
} from "lucide-react";

/**
 * The admin menu — single source for the sidebar, the mobile drawer, the
 * breadcrumbs and the ⌘K command palette. Order = order on screen.
 *
 * Labels live in messages: `nav.groups.<group key>` and `nav.items.<key>`.
 * `key` doubles as the permission module name (§E). `phase` is the
 * ride_plan.md phase that builds the page.
 */
export type ModuleKey =
  | "dashboard"
  | "live"
  | "customers"
  | "drivers"
  | "fleet"
  | "vehicles"
  | "documents"
  | "rides"
  | "pricing"
  | "support"
  | "payments"
  | "commission"
  | "payouts"
  | "invoices"
  | "promotions"
  | "notifications"
  | "reports"
  | "admins"
  | "audit"
  | "settings";

/**
 * A menu entry's own key. Most entries are a module; the request pages
 * (admin_plan.md R9) are extra entries that belong to an existing module's
 * permissions (`module`), so roles need no new rows.
 */
export type NavKey = ModuleKey | "driverRequests" | "fleetRequests";

export type NavGroupKey = "overview" | "people" | "operations" | "finance" | "growth" | "system";

export type NavItem = {
  key: NavKey;
  /** The permission module, when `key` is not one itself. */
  module?: ModuleKey;
  href: `/${string}`;
  /** Other path prefixes that belong to this entry (breadcrumbs, highlight). */
  also?: `/${string}`[];
  /** Needs the real API (real sign-in); hidden in the demo. */
  apiOnly?: boolean;
  /** Shows only live API data — no "Sample data" badge on it (admin_plan.md R15, D11). */
  live?: boolean;
  icon: LucideIcon;
  phase: string;
  /** Extra words (PT and EN) the command palette matches on, besides the label. */
  keywords?: string[];
};

/** `icon` heads the group's drawer in the sidebar and stands for it on the icon rail. */
export type NavGroup = { key: NavGroupKey; icon: LucideIcon; items: NavItem[] };

export const NAV: NavGroup[] = [
  {
    key: "overview",
    icon: Gauge,
    items: [
      {
        key: "dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        phase: "P8",
        keywords: ["kpi", "home", "início"],
      },
      {
        key: "live",
        href: "/live",
        icon: MapPinned,
        phase: "P15",
        keywords: ["map", "mapa", "tracking"],
      },
    ],
  },
  {
    key: "people",
    icon: UsersRound,
    items: [
      {
        key: "customers",
        live: true,
        href: "/customers",
        icon: Users,
        phase: "P9",
        keywords: ["riders", "passageiros"],
      },
      {
        key: "drivers",
        live: true,
        href: "/drivers",
        icon: IdCard,
        phase: "P10",
        keywords: ["tvde", "licence", "carta"],
      },
      {
        key: "driverRequests",
        live: true,
        module: "drivers",
        href: "/drivers/requests",
        also: ["/drivers/registrations"],
        apiOnly: true,
        icon: UserCheck,
        phase: "R9",
        keywords: ["registration", "registo", "onboarding", "approval", "aprovação", "kyc"],
      },
      {
        key: "fleet",
        live: true,
        href: "/fleet-managers",
        icon: Building2,
        phase: "P11",
        keywords: ["frota", "partners"],
      },
      {
        key: "fleetRequests",
        live: true,
        module: "fleet",
        href: "/fleet-managers/requests",
        apiOnly: true,
        icon: BadgeCheck,
        phase: "R9",
        keywords: ["tvde", "operator", "operador", "approval", "aprovação"],
      },
      {
        key: "vehicles",
        live: true,
        href: "/vehicles",
        icon: Car,
        phase: "P12",
        keywords: ["insurance", "seguro", "inspeção"],
      },
      {
        key: "documents",
        live: true,
        href: "/documents",
        icon: FileCheck2,
        phase: "P24",
        keywords: ["verification", "verificação", "kyc"],
      },
    ],
  },
  {
    key: "operations",
    icon: Workflow,
    items: [
      {
        key: "rides",
        href: "/rides",
        icon: Route,
        phase: "P13",
        keywords: ["trips", "corridas", "scheduled", "agendadas"],
      },
      {
        key: "pricing",
        href: "/pricing",
        icon: Tag,
        phase: "P16",
        keywords: ["surge", "zones", "zonas", "dinâmico"],
      },
      {
        key: "support",
        href: "/support",
        icon: LifeBuoy,
        phase: "P21",
        keywords: ["tickets", "sos", "incidents", "incidentes"],
      },
    ],
  },
  {
    key: "finance",
    icon: Wallet,
    items: [
      {
        key: "payments",
        href: "/payments",
        icon: CreditCard,
        phase: "P17",
        keywords: ["refunds", "reembolsos", "transactions"],
      },
      {
        key: "commission",
        href: "/commission",
        icon: Percent,
        phase: "P18",
        keywords: ["settlements", "liquidações"],
      },
      {
        key: "payouts",
        href: "/payouts",
        icon: Banknote,
        phase: "P19",
        keywords: ["earnings", "ganhos", "payouts"],
      },
      {
        key: "invoices",
        href: "/invoices",
        icon: ReceiptText,
        phase: "P25",
        keywords: ["saft", "e-fatura", "iva", "vat"],
      },
    ],
  },
  {
    key: "growth",
    icon: Rocket,
    items: [
      {
        key: "promotions",
        href: "/promotions",
        icon: TicketPercent,
        phase: "P20",
        keywords: ["promo codes", "códigos", "discounts", "descontos"],
      },
      {
        key: "notifications",
        href: "/notifications",
        icon: Megaphone,
        phase: "P22",
        keywords: ["announcements", "broadcast", "avisos"],
      },
      {
        key: "reports",
        href: "/reports",
        icon: ChartColumn,
        phase: "P23",
        keywords: ["export", "exportar", "csv", "analytics"],
      },
    ],
  },
  {
    key: "system",
    icon: SlidersHorizontal,
    items: [
      {
        key: "admins",
        href: "/admin-users",
        icon: ShieldCheck,
        phase: "P26",
        keywords: ["permissions", "permissões", "roles"],
      },
      {
        key: "audit",
        href: "/audit-logs",
        icon: History,
        phase: "P27",
        keywords: ["logs", "histórico"],
      },
      {
        key: "settings",
        href: "/settings",
        icon: Settings,
        phase: "P28",
        keywords: ["privacy", "privacidade", "gdpr", "rgpd"],
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV.flatMap((group) => group.items);

/** The permission module an entry belongs to. */
export const moduleOf = (item: NavItem): ModuleKey => item.module ?? (item.key as ModuleKey);

/** The nav entry for a (locale-free) pathname — the longest matching path wins. */
export function findNavItem(pathname: string): {
  item: NavItem;
  group: NavGroup;
  /** The path that matched (href or `also`). */ matched: string;
} | null {
  let best: { item: NavItem; group: NavGroup; matched: string } | null = null;
  for (const group of NAV) {
    for (const item of group.items) {
      for (const path of [item.href, ...(item.also ?? [])]) {
        const match = pathname === path || pathname.startsWith(`${path}/`);
        if (match && (!best || path.length > best.matched.length))
          best = { item, group, matched: path };
      }
    }
  }
  return best;
}
