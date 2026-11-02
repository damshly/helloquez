"use client";

import { useEffect } from "react";
import Link from "next/link";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container" style={{ paddingBlock: "5rem", textAlign: "center" }}>
      <p className="eyebrow">Error</p>
      <h1 className="display" style={{ fontSize: "2.6rem", marginBlock: "0.5rem" }}>Something went wrong.</h1>
      <p className="muted">The page could not be loaded. Try again, or return home.</p>
      <div className="row" style={{ justifyContent: "center", marginBlockStart: "1.2rem" }}>
        <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
        <Link href="/" className="btn btn-secondary">Go home</Link>
      </div>
    </div>
  );
}
