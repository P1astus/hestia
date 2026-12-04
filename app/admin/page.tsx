import { OperationsPage } from "./_components/operations-page";

export const metadata = { title: "Operations" };

/** The language is chosen in the browser (hestia_lang cookie); the page title updates there too. */
export default function AdminPage() {
  return <OperationsPage />;
}
