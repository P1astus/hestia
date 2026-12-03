"use client";

import { Building2, ClipboardList, Handshake, ReceiptText, ShieldBan, UserRoundPlus } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useViewer } from "@/lib/hooks";
import { CompaniesPanel } from "./companies-panel";
import { InvoicesPanel } from "./invoices-panel";
import { TicketsPanel } from "./tickets-panel";

const tabs = [
  { value: "tickets", label: "Tickets", icon: ClipboardList },
  { value: "invoices", label: "Invoices", icon: ReceiptText },
  { value: "companies", label: "Companies", icon: Building2 },
  { value: "partners", label: "Partners", icon: Handshake },
  { value: "potential", label: "Potential partners", icon: UserRoundPlus },
  { value: "blacklist", label: "Blacklist", icon: ShieldBan },
] as const;

export function OperationsTabs() {
  const viewer = useViewer("admin");

  return (
    <Tabs key={viewer} defaultValue="tickets" className="min-w-0 gap-5">
      <TabsList
        aria-label="Operations"
        className="flex w-full justify-start gap-1 overflow-x-auto rounded-xl border bg-card p-1 [scrollbar-width:none] group-data-horizontal/tabs:h-auto lg:w-fit"
      >
        {tabs.map(({ value, label, icon: Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="h-9 min-h-9 flex-none rounded-lg px-3.5 text-sm [&_svg]:text-muted-foreground data-active:[&_svg]:text-foreground"
          >
            <Icon aria-hidden="true" className="size-4" />
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="tickets"><TicketsPanel /></TabsContent>
      <TabsContent value="invoices"><InvoicesPanel /></TabsContent>
      <TabsContent value="companies"><CompaniesPanel view="companies" /></TabsContent>
      <TabsContent value="partners"><CompaniesPanel view="partners" /></TabsContent>
      <TabsContent value="potential"><CompaniesPanel view="potential" /></TabsContent>
      <TabsContent value="blacklist"><CompaniesPanel view="blacklist" /></TabsContent>
    </Tabs>
  );
}
