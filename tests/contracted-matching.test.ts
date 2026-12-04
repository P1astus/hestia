import { describe, expect, it } from "vitest";
import { matchCompanies, optionsFor, rankOptions } from "@/lib/matching";
import type { Company, Property } from "@/types";

const property: Property = { id: "prop_x", address: "A 1", postcode: "52062", city: "Aachen", lat: 50.7753, lng: 6.0839, building_year: 1960, heating: "gas" };

let n = 0;
const company = (over: Partial<Company> & { ratings?: number[] } = {}): Company => {
  const { ratings = [], ...rest } = over;
  n += 1;
  return {
    id: `c_${n}`, name: `Co ${n}`, is_partner: false, trades: ["heating"], lat: 50.78, lng: 6.09, service_radius_km: 20,
    hourly_rate_eur: 80, callout_fee_eur: 40, phone: "+49", email: "x@y.z", booking: "phone", calendar_slots: [],
    reviews: ratings.map((rating, i) => ({ ticket_id: `t_${i}`, rating, created_at: "2026-11-01T00:00:00Z" })),
    status: "active", ...rest,
  };
};

describe("contracted matching", () => {
  it("uses the contracted pool even when the partner would score higher", () => {
    const contracted = company({ hourly_rate_eur: 120, lat: 50.8, ratings: [5, 5, 5, 5, 5] });
    const partner = company({ is_partner: true, hourly_rate_eur: 50, lat: property.lat, lng: property.lng, ratings: [10, 10, 10, 10, 10] });
    const companies = [partner, contracted];
    expect(rankOptions(optionsFor(property, companies, "heating"))[0].company_id).toBe(partner.id);

    const result = matchCompanies({ ...property, contracted_company_ids: [contracted.id] }, companies, "heating");
    expect(result.pool).toBe("contracted");
    expect(result.candidates.map(({ company_id }) => company_id)).toEqual([contracted.id]);
  });

  it.each([
    { reason: "out of radius", overrides: { lat: 52.52, lng: 13.4 } },
    { reason: "blacklisted", overrides: { status: "blacklisted" } },
  ] satisfies { reason: string; overrides: Partial<Company> }[])("uses the partner pool when a contracted company is $reason", ({ overrides }) => {
    const contracted = company({ is_partner: true, ...overrides });
    const partner = company({ is_partner: true });
    const result = matchCompanies({ ...property, contracted_company_ids: [contracted.id] }, [contracted, partner], "heating");
    expect(result.pool).toBe("partner");
    expect(result.candidates.map(({ company_id }) => company_id)).toEqual([partner.id]);
  });

  it("keeps partner priority and non-partner fallback when no contract list is set", () => {
    const partner = company({ is_partner: true, hourly_rate_eur: 120 });
    const local = company({ hourly_rate_eur: 50 });
    const both = matchCompanies(property, [local, partner], "heating");
    expect(both.pool).toBe("partner");
    expect(both.candidates.map(({ company_id }) => company_id)).toEqual([partner.id]);
    const fallback = matchCompanies(property, [local], "heating");
    expect(fallback.pool).toBe("non_partner");
    expect(fallback.candidates.map(({ company_id }) => company_id)).toEqual([local.id]);
  });

  it("ranks only contracted companies with 50% reviews, 30% price and 20% distance", () => {
    const cheapNear = company({ hourly_rate_eur: 60, lat: 50.776, lng: 6.084, ratings: [5, 5, 5, 5, 5] });
    const dearFar = company({ hourly_rate_eur: 100, lat: 50.8, lng: 6.12, ratings: [10, 10, 10, 10, 10] });
    const cheapFar = company({ hourly_rate_eur: 60, lat: dearFar.lat, lng: dearFar.lng });
    const outsider = company({ is_partner: true, hourly_rate_eur: 40, lat: property.lat, lng: property.lng });
    const propertyWithContracts = { ...property, contracted_company_ids: [dearFar.id, cheapNear.id, cheapFar.id] };
    const result = matchCompanies(propertyWithContracts, [dearFar, outsider, cheapNear, cheapFar], "heating");
    expect(result.pool).toBe("contracted");
    expect(result.candidates).toEqual(rankOptions(optionsFor(property, [dearFar, cheapNear, cheapFar], "heating")));
    expect(result.candidates).toMatchObject([
      { company_id: cheapNear.id, parts: { reviews: 0.5, price: 1, distance: 1 }, match: 0.75 },
      { company_id: cheapFar.id, parts: { reviews: 0.5, price: 1, distance: 0 }, match: 0.55 },
      { company_id: dearFar.id, parts: { reviews: 1, price: 0, distance: 0 }, match: 0.5 },
    ]);
  });
});
