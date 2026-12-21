/*
 * Roles and permissions for the EELS team portal (Team Login blueprint, step 1).
 * Build the permission list once, then attach it to roles. A module that is
 * not listed for a role means "no access".
 * This file has no server-only imports so screens can use it to hide buttons;
 * the server always checks again before doing anything.
 */

export const roles = [
  "owner",
  "manager",
  "sales",
  "technician",
  "stock",
  "rider",
  "accountant",
] as const;
export type Role = (typeof roles)[number];

export const roleLabels: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  sales: "Sales",
  technician: "Technician",
  stock: "Stock keeper",
  rider: "Rider",
  accountant: "Accountant",
};

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (roles as readonly string[]).includes(v);
}

export type Module =
  | "orders"
  | "quotes"
  | "products"
  | "stock"
  | "customers"
  | "reports"
  | "staff"
  | "settings";

/**
 * Access levels, lowest to highest. "own" means the person only sees records
 * assigned to them; "view" is read-only; "edit" can change records; "full"
 * includes deleting and exporting.
 */
export type Level = "none" | "own" | "view" | "edit" | "full";
const rank: Record<Level, number> = { none: 0, own: 1, view: 2, edit: 3, full: 4 };

/** The matrix from the blueprint, translated into levels. */
export const matrix: Record<Role, Partial<Record<Module, Level>>> = {
  owner: {
    orders: "full",
    quotes: "full",
    products: "full",
    stock: "full",
    customers: "full",
    reports: "full",
    staff: "full",
    settings: "full",
  },
  manager: {
    orders: "full",
    quotes: "full",
    products: "full",
    stock: "full",
    customers: "full",
    reports: "view",
    staff: "edit", // invite and edit, never the Owner
    settings: "view", // limited
  },
  sales: {
    orders: "edit",
    quotes: "full",
    products: "view",
    stock: "view",
    customers: "full",
    reports: "own",
  },
  technician: {
    orders: "own",
    quotes: "own",
    products: "view",
    stock: "own", // request items
    customers: "own",
  },
  stock: {
    orders: "view", // pack and view
    products: "own", // stock fields only
    stock: "full",
  },
  rider: {
    orders: "own", // own deliveries
    customers: "own", // delivery contact only
  },
  accountant: {
    orders: "view",
    quotes: "view",
    products: "view",
    stock: "view",
    customers: "view",
    reports: "full",
  },
};

/** Plain-language summary of each cell, shown on the Team page. */
export const matrixText: Record<Role, Record<Module, string>> = {
  owner: { orders: "Full", quotes: "Full", products: "Full", stock: "Full", customers: "Full", reports: "Full", staff: "Full", settings: "Full" },
  manager: { orders: "Full", quotes: "Full", products: "Full", stock: "Full", customers: "Full", reports: "View", staff: "Invite and edit (not Owner)", settings: "Limited" },
  sales: { orders: "Create and edit", quotes: "Full", products: "View", stock: "View", customers: "Full", reports: "Own sales", staff: "–", settings: "–" },
  technician: { orders: "Own jobs", quotes: "Own jobs", products: "View", stock: "Request items", customers: "Own jobs", reports: "–", staff: "–", settings: "–" },
  stock: { orders: "Pack and view", quotes: "–", products: "Stock fields only", stock: "Full", customers: "–", reports: "–", staff: "–", settings: "–" },
  rider: { orders: "Own deliveries", quotes: "–", products: "–", stock: "–", customers: "Delivery contact only", reports: "–", staff: "–", settings: "–" },
  accountant: { orders: "View", quotes: "View", products: "View", stock: "View", customers: "View", reports: "Full", staff: "–", settings: "–" },
};

export const moduleLabels: Record<Module, string> = {
  orders: "Orders",
  quotes: "Quotes",
  products: "Products and prices",
  stock: "Stock",
  customers: "Customers",
  reports: "Reports and money",
  staff: "Staff and access",
  settings: "Settings",
};

export function levelFor(role: Role, module: Module): Level {
  return matrix[role][module] ?? "none";
}

/** True when `role` has at least `need` on `module`. */
export function can(role: Role, module: Module, need: Level = "view"): boolean {
  return rank[levelFor(role, module)] >= rank[need];
}

/** Roles whose people must use the second step on every sign-in. */
export function alwaysNeedsSecondStep(role: Role): boolean {
  return role === "owner" || role === "manager" || role === "accountant";
}

/** Where each person lands after signing in (blueprint step 4). */
export function homeFor(role: Role): string {
  switch (role) {
    case "technician":
      return "/admin/jobs";
    case "rider":
      return "/admin/deliveries";
    case "stock":
      return "/admin/stock";
    default:
      return "/admin";
  }
}

/** Which roles a person may give to others. Managers cannot create Owners. */
export function assignableRoles(actor: Role): Role[] {
  if (actor === "owner") return [...roles];
  if (actor === "manager") return roles.filter((r) => r !== "owner");
  return [];
}
