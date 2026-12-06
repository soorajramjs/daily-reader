import { Suspense } from "react";
import InsightsClient from "./InsightsClient";

export const metadata = { title: "All insights" };

export default function InsightsPage() {
  return (
    <div className="page narrow">
      <h1>All insights</h1>
      <p className="lede">Every item from every edition in one list. Search it, or narrow it by theme, email and month.</p>
      <Suspense fallback={<p className="note">Loading…</p>}>
        <InsightsClient />
      </Suspense>
    </div>
  );
}
