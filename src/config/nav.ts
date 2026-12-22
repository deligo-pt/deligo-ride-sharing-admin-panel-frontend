import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  Banknote,
  Building2,
  Car,
  ChartColumn,
  CircleGauge,
  CreditCard,
  FileBadge,
  FileCheck2,
  History,
  Handshake,
  IdCard,
  LayoutDashboard,
  LifeBuoy,
  Link2,
  MapPinned,
  Megaphone,
  Percent,
  ReceiptText,
  Route,
  Settings,
  ShieldCheck,
  Tag,
  TicketPercent,
  UserCheck,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";

/**
 * The admin menu — single source for the sidebar, the mobile drawer and the
 * ⌘K command palette. Order = order on screen. Groups, order and wording
 * follow Deligo Food's admin menu (design_plan.md D.1, X2).
 *
 * Labels live in messages: `nav.groups.<group key>`, `nav.menu.<key>` (the
 * menu wording, "All Drivers") and `nav.items.<key>` (the page title).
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
/**
 * A menu entry's own key. Most entries are a module; the others belong to an
 * existing module's permissions (`module`), so roles need no new rows: the
 * request pages (admin_plan.md R9) and food-style status links that open a
 * list already filtered (design_plan.md X2, `query`).
 */
export type NavKey =
  | ModuleKey
  | "driverRequests"
  | "driverEligibility"
  | "driverAssociations"
  | "fleetRequests"
  | "fleetLicences"
  | "fleetTeam"
  | "fleetActive"
  | "fleetSuspended"
  | "fleetDeactivated"
  | "customersActive"
  | "customersBlocked"
  | "customersDeactivated"
  | "driversActive"
  | "driversSuspended"
  | "driversDeactivated"
  | "vehiclesPending"
  | "vehiclesExpired"
  | "vehiclesSuspended"
  | "vehicleAssignments"
  | "ridesScheduled"
  | "ridesOngoing"
  | "ridesCompleted"
  | "ridesCancelled";

/** Pages with their own title (`nav.items.<key>`); status links reuse their list's page. */
export type PageKey =
  | ModuleKey
  | "driverRequests"
  | "driverEligibility"
  | "driverAssociations"
  | "fleetRequests"
  | "fleetLicences"
  | "fleetTeam"
  | "vehicleAssignments";

/** Deligo Food's menu groups, in food's order (design_plan.md D.1). */
export type NavGroupKey =
  | "dashboard"
  | "fleet"
  | "customers"
  | "drivers"
  | "vehicles"
  | "rides"
  | "payments"
  | "promotions"
  | "admins"
  | "support"
  | "reports"
  | "settings";

export type NavItem = {
  key: NavKey;
  /** The permission module, when `key` is not one itself. */
  module?: ModuleKey;
  href: `/${string}`;
  /** Filters the link sets on the list (`/drivers?account=ACTIVE`); the list reads them from the URL. */
  query?: Record<string, string>;
  /** Other path prefixes that belong to this entry (highlight, permissions). */
  also?: `/${string}`[];
  /** Needs the real API (real sign-in); hidden in the demo. */
  apiOnly?: boolean;
  /** The API has nothing for it yet: in the demo's menu only, hidden on a real sign-in. */
  demoOnly?: boolean;
  /** Shows only live API data — no "Sample data" badge on it (admin_plan.md R15, D11). */
  live?: boolean;
  icon: LucideIcon;
  phase: string;
  /** Extra words (PT and EN) the command palette matches on, besides the label. */
  keywords?: string[];
};

/**
 * `icon` heads the group in the sidebar and stands for it on the icon rail.
 * A group with a single entry is shown as a plain link (Dashboard, Reports…).
 */
export type NavGroup = { key: NavGroupKey; icon: LucideIcon; items: NavItem[] };

/** A status link: the same page as `base`, opened with a filter. */
const status = (
  base: NavItem,
  key: NavKey,
  query: Record<string, string>,
  keywords: string[] = [],
): NavItem => ({
  ...base,
  key,
  module: moduleOf(base),
  query,
  also: undefined,
  keywords,
});

const customers: NavItem = {
  key: "customers",
  live: true,
  href: "/customers",
  icon: Users,
  phase: "P9",
  keywords: ["riders", "passageiros", "clientes"],
};
const drivers: NavItem = {
  key: "drivers",
  live: true,
  href: "/drivers",
  icon: IdCard,
  phase: "P10",
  keywords: ["tvde", "licence", "carta", "motoristas", "riders", "estafetas"],
};
const fleet: NavItem = {
  key: "fleet",
  live: true,
  href: "/fleet-managers",
  icon: Building2,
  phase: "P11",
  keywords: ["frota", "partners", "operador"],
};
const vehicles: NavItem = {
  key: "vehicles",
  live: true,
  href: "/vehicles",
  icon: Car,
  phase: "P12",
  keywords: ["insurance", "seguro", "inspeção", "veículos"],
};
const rides: NavItem = {
  key: "rides",
  href: "/rides",
  icon: Route,
  phase: "P13",
  keywords: ["trips", "corridas", "viagens", "orders", "encomendas"],
};

export const NAV: NavGroup[] = [
  {
    key: "dashboard",
    icon: LayoutDashboard,
    items: [
      {
        key: "dashboard",
        href: "/dashboard",
        icon: LayoutDashboard,
        phase: "P8",
        keywords: ["kpi", "home", "início", "painel"],
      },
    ],
  },
  {
    key: "fleet",
    icon: Building2,
    items: [
      fleet,
      status(fleet, "fleetActive", { account: "ACTIVE" }, ["ativos", "active"]),
      {
        key: "fleetRequests",
        live: true,
        module: "fleet",
        href: "/fleet-managers/requests",
        apiOnly: true,
        icon: BadgeCheck,
        phase: "R9",
        keywords: ["tvde", "operator", "operador", "approval", "aprovação", "pedidos", "requests"],
      },
      {
        key: "fleetLicences",
        live: true,
        module: "fleet",
        href: "/fleet-managers/licence-renewals",
        apiOnly: true,
        icon: FileBadge,
        phase: "PA4",
        keywords: ["imt", "licence", "licença", "renewal", "renovação", "expiry"],
      },
      {
        key: "fleetTeam",
        live: true,
        module: "fleet",
        href: "/fleet-managers/team",
        apiOnly: true,
        icon: UserCog,
        phase: "OA3",
        keywords: ["team", "equipa", "member", "membro", "staff", "permissions", "permissões"],
      },
      status(fleet, "fleetSuspended", { account: "SUSPENDED" }, ["blocked", "bloqueados"]),
      status(fleet, "fleetDeactivated", { account: "DEACTIVATED" }, ["closed", "desativados"]),
    ],
  },
  {
    key: "customers",
    icon: Users,
    items: [
      customers,
      status(customers, "customersActive", { account: "ACTIVE" }, ["ativos", "active"]),
      status(customers, "customersBlocked", { account: "SUSPENDED" }, ["blocked", "bloqueados"]),
      status(customers, "customersDeactivated", { account: "DEACTIVATED" }, [
        "closed",
        "desativados",
      ]),
    ],
  },
  {
    key: "drivers",
    icon: IdCard,
    items: [
      drivers,
      status(drivers, "driversActive", { account: "ACTIVE" }, ["ativos", "active"]),
      {
        key: "driverRequests",
        live: true,
        module: "drivers",
        href: "/drivers/requests",
        also: ["/drivers/registrations"],
        apiOnly: true,
        icon: UserCheck,
        phase: "R9",
        keywords: [
          "registration",
          "registo",
          "onboarding",
          "approval",
          "aprovação",
          "kyc",
          "pedidos",
        ],
      },
      {
        key: "documents",
        live: true,
        href: "/documents",
        icon: FileCheck2,
        phase: "P24",
        keywords: ["verification", "verificação", "kyc", "documentos"],
      },
      {
        key: "driverEligibility",
        live: true,
        module: "drivers",
        href: "/drivers/eligibility",
        apiOnly: true,
        icon: CircleGauge,
        phase: "MA3",
        keywords: ["eligible", "elegibilidade", "can drive", "pode conduzir", "compliance"],
      },
      {
        key: "driverAssociations",
        live: true,
        module: "drivers",
        href: "/drivers/associations",
        apiOnly: true,
        icon: Handshake,
        phase: "OA1",
        keywords: ["association", "associação", "contract", "contrato", "fleet", "frota", "link"],
      },
      status(drivers, "driversSuspended", { account: "SUSPENDED" }, ["blocked", "bloqueados"]),
      status(drivers, "driversDeactivated", { account: "DEACTIVATED" }, ["closed", "desativados"]),
      {
        key: "live",
        // To bring it back once the API has drivers' positions: drop `demoOnly`.
        demoOnly: true,
        live: true,
        href: "/live",
        icon: MapPinned,
        phase: "P15",
        keywords: ["map", "mapa", "tracking", "rastreio", "monitoring"],
      },
    ],
  },
  {
    key: "vehicles",
    icon: Car,
    items: [
      vehicles,
      status(vehicles, "vehiclesPending", { status: "PENDING_REVIEW" }, ["approval", "aprovação"]),
      status(vehicles, "vehiclesExpired", { status: "EXPIRED" }, ["expirados", "seguro"]),
      status(vehicles, "vehiclesSuspended", { status: "SUSPENDED" }, ["blocked", "bloqueados"]),
      {
        key: "vehicleAssignments",
        live: true,
        module: "vehicles",
        href: "/vehicles/assignments",
        apiOnly: true,
        icon: Link2,
        phase: "AA1",
        keywords: ["assignment", "atribuição", "driver", "motorista", "pair", "par"],
      },
    ],
  },
  {
    key: "rides",
    icon: Route,
    items: [
      rides,
      status(rides, "ridesScheduled", { tab: "scheduled" }, ["agendadas"]),
      status(rides, "ridesOngoing", { tab: "ongoing" }, ["live", "em curso"]),
      status(rides, "ridesCompleted", { tab: "completed" }, ["concluídas", "done"]),
      status(rides, "ridesCancelled", { tab: "cancelled" }, ["canceladas"]),
    ],
  },
  {
    key: "payments",
    icon: Wallet,
    items: [
      {
        key: "payments",
        href: "/payments",
        icon: CreditCard,
        phase: "P17",
        keywords: ["refunds", "reembolsos", "transactions", "transações"],
      },
      {
        key: "commission",
        href: "/commission",
        icon: Percent,
        phase: "P18",
        keywords: ["settlements", "liquidações", "earnings", "ganhos"],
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
        keywords: ["saft", "e-fatura", "iva", "vat", "taxes"],
      },
    ],
  },
  {
    key: "promotions",
    icon: TicketPercent,
    items: [
      {
        key: "promotions",
        href: "/promotions",
        icon: TicketPercent,
        phase: "P20",
        keywords: ["promo codes", "códigos", "discounts", "descontos", "offers", "coupons"],
      },
      {
        key: "pricing",
        href: "/pricing",
        icon: Tag,
        phase: "P16",
        keywords: ["surge", "zones", "zonas", "dinâmico", "fares"],
      },
    ],
  },
  {
    key: "admins",
    icon: ShieldCheck,
    items: [
      {
        key: "admins",
        href: "/admin-users",
        icon: ShieldCheck,
        phase: "P26",
        keywords: ["permissions", "permissões", "roles", "funções"],
      },
      {
        key: "audit",
        href: "/audit-logs",
        icon: History,
        phase: "P27",
        keywords: ["logs", "histórico", "audit", "auditoria"],
      },
    ],
  },
  {
    key: "support",
    icon: LifeBuoy,
    items: [
      {
        key: "support",
        href: "/support",
        icon: LifeBuoy,
        phase: "P21",
        keywords: ["tickets", "sos", "incidents", "incidentes", "complaints", "reclamações"],
      },
      {
        key: "notifications",
        href: "/notifications",
        icon: Megaphone,
        phase: "P22",
        keywords: ["announcements", "broadcast", "avisos"],
      },
    ],
  },
  {
    key: "reports",
    icon: ChartColumn,
    items: [
      {
        key: "reports",
        href: "/reports",
        icon: ChartColumn,
        phase: "P23",
        keywords: ["export", "exportar", "csv", "analytics", "análises", "insights"],
      },
    ],
  },
  {
    key: "settings",
    icon: Settings,
    items: [
      {
        key: "settings",
        href: "/settings",
        icon: Settings,
        phase: "P28",
        keywords: ["privacy", "privacidade", "gdpr", "rgpd", "global"],
      },
    ],
  },
];

export const NAV_ITEMS: NavItem[] = NAV.flatMap((group) => group.items);

/** The permission module an entry belongs to. */
export function moduleOf(item: NavItem): ModuleKey {
  return item.module ?? (item.key as ModuleKey);
}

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

/**
 * The menu entry to highlight: the page's entry, or the status link whose
 * filters the URL carries (`/drivers?account=ACTIVE` → Active Drivers).
 */
export function findActiveNavKey(pathname: string, params: URLSearchParams): NavKey | undefined {
  const base = findNavItem(pathname);
  if (!base) return undefined;
  const match = base.group.items.find(
    (item) =>
      item.query &&
      item.href === base.matched &&
      Object.entries(item.query).every(([k, v]) => params.get(k) === v),
  );
  return (match ?? base.item).key;
}

/** The link of an entry, filters included (`/drivers?account=ACTIVE`). */
export function navHref(item: NavItem): string {
  return item.query ? `${item.href}?${new URLSearchParams(item.query)}` : item.href;
}
