import type { Metadata } from "next";
import { Suspense } from "react";
import { PartnerLoading } from "@/app/partner/_components/partner-ui";
import { JobScreen } from "./job-screen";

export const metadata: Metadata = {
  title: "Repair job",
  robots: { index: false },
};

type JobPageProps = { params: Promise<{ token: string }> };

async function JobForToken({ params }: JobPageProps) {
  const { token } = await params;
  return <JobScreen key={token} token={token} />;
}

export default function JobPage({ params }: JobPageProps) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] flex-col">
      <Suspense fallback={<div className="p-4"><PartnerLoading /></div>}>
        <JobForToken params={params} />
      </Suspense>
    </main>
  );
}
