import { Suspense } from "react";
import AskClient from "./AskClient";

export const metadata = { title: "Ask" };

export default function AskPage() {
  return (
    <div className="page narrow">
      <h1>Ask the archive</h1>
      <p className="lede">
        Ask anything. The answer uses only what&rsquo;s here: the Daily Reader editions, plus my reading notes once
        they&rsquo;re unlocked, and links back to each item it used.
      </p>
      <Suspense fallback={null}>
        <AskClient />
      </Suspense>
    </div>
  );
}
