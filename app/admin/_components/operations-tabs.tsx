"use client";

import { useAdminT } from "@/lib/i18n/admin";
import { Building2, ClipboardList, Handshake, ReceiptText, ShieldBan, UserRoundPlus } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useViewer } from "@/lib/hooks";
import { CompaniesPanel } from "./companies-panel";
import { InvoicesPanel } from "./invoices-panel";
import { TicketsPanel } from "./tickets-panel";

const tabs = [
  { value: "tickets", icon: ClipboardList },
  { value: "invoices", icon: ReceiptText },
  { value: "companies", icon: Building2 },
  { value: "partners", icon: Handshake },
  { value: "potential", icon: UserRoundPlus },
  { value: "blacklist", icon: ShieldBan },
] as const;

export function OperationsTabs() {
  const { t } = useAdminT();
  const viewer = useViewer("admin");

  return (
    <Tabs key={viewer} defaultValue="tickets" className="min-w-0 gap-5">
      <TabsList
        aria-label={t("operations")}
        className="flex w-full justify-start gap-1 overflow-x-auto rounded-xl border bg-card p-1 [scrollbar-width:none] group-data-horizontal/tabs:h-auto lg:w-fit"
      >
        {tabs.map(({ value, icon: Icon }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="h-9 min-h-9 flex-none rounded-lg px-3.5 text-sm [&_svg]:text-muted-foreground data-active:[&_svg]:text-foreground"
          >
            <Icon aria-hidden="true" className="size-4" />
            {t(value)}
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
