import type { CostType, Property, Ticket, Trade, Unit } from "../types";

/**
 * Who pays for a repair. Code only suggests; a person can change it.
 * "tenant" is never suggested: charging a tenant is always a human decision.
 */

/** Polish statutory warranty (rękojmia) for buildings is 5 years. Check before relying on it in a contract. */
export const WARRANTY_YEARS = 5;
const BUILDING_DEFECT_TRADES: Trade[] = ["plumbing", "electrical", "windows_doors", "roofing", "heating"];

export const COST_TYPE_LABEL: Record<CostType, string> = {
  running: "Running costs",
  warranty: "Warranty",
  tenant: "Tenant",
  insurance: "Insurance",
};

export function underWarranty(unit: Pick<Unit, "handover_date">, now = Date.now()): boolean {
  if (!unit.handover_date) return false;
  const end = new Date(unit.handover_date);
  end.setFullYear(end.getFullYear() + WARRANTY_YEARS);
  return now < end.getTime();
}

export function suggestCostType(
  ticket: Pick<Ticket, "triage">, unit: Pick<Unit, "handover_date">, property: Pick<Property, "developer">,
  emergencyRule: string | null, now = Date.now(),
): CostType {
  if (emergencyRule === "water emergency") return "insurance";
  const trade = ticket.triage?.trade ?? null;
  if (trade && BUILDING_DEFECT_TRADES.includes(trade) && property.developer && underWarranty(unit, now)) return "warranty";
  return "running";
}

/** Invoice payer for a cost type. Running costs come from the owner's wallet. */
export function payerFor(costType: CostType | undefined): "owner" | "tenant" | "developer" | "insurance" {
  switch (costType) {
    case "tenant": return "tenant";
    case "warranty": return "developer";
    case "insurance": return "insurance";
    default: return "owner";
  }
}
