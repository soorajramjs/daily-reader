import { Suspense } from "react";
import AskClient from "./AskClient";

export const metadata = { title: "Ask" };

export default function AskPage() {
  return (
    <div className="page narrow">
      <h1>Ask the archive</h1>
      <p className="lede">
        Ask anything about what these editions covered. The answer uses only the items it finds here, and links back to
        each one.
      </p>
      <Suspense fallback={null}>
        <AskClient />
      </Suspense>
    </div>
  );
}
