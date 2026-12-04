import { describe, expect, it } from "vitest";
import { emergencyHit, keywordTrade } from "@/lib/agent/triage";

// A wrong emergency pattern is a safety bug, so the Polish rules get their own checks.
describe("Polish safety rules", () => {
  it.each([
    ["Czuć gaz w kuchni", "gas"],
    ["Wyczuwam zapach gazu na klatce", "gas"],
    ["W łazience pękła rura, woda wszędzie", "water emergency"],
    ["Zalało mi łazienkę", "water emergency"],
    ["Kapie z sufitu w przedpokoju", "water emergency"],
    ["Z gniazdka leci dym", "fire or smoke"],
    ["Pożar na balkonie sąsiada", "fire or smoke"],
    ["Gniazdko iskrzy", "sparks or burning smell"],
    ["Czuję swąd spalenizny przy kontakcie", "sparks or burning smell"],
  ])("flags %s as %s", (claim, label) => expect(emergencyHit(claim)).toBe(label));

  it.each([
    "Kran cieknie w kuchni",
    "Czujnik dymu piszczy",
    "Piec gazowy nie grzeje",
    "Pralka nie wiruje",
    "Kaloryfer jest zimny",
  ])("does not flag %s", (claim) => expect(emergencyHit(claim)).toBeNull());
});

describe("Polish trade keywords", () => {
  it.each([
    ["Kran cieknie w kuchni", "plumbing"],
    ["Kaloryfer jest zimny", "heating"],
    ["Pralka nie wiruje", "appliances"],
    ["Nie działa gniazdko w sypialni", "electrical"],
    ["Zamek w drzwiach się zacina", "locksmith"],
    ["Okno w salonie się nie domyka", "windows_doors"],
    ["W piwnicy są myszy", "pest_control"],
  ])("%s → %s", (claim, trade) => expect(keywordTrade(claim)).toBe(trade));
});
