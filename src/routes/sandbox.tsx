import { Sandbox } from "@/components/sandbox/Sandbox";
import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/sandbox")({ component: Page });

/** A board to set up by hand and test cards on, rather than playing random games. */
function Page() {
  return (
    <div className="min-h-dvh bg-bg text-fg">
      <header className="flex items-center justify-between border-b border-line px-4 py-2">
        <p className="font-mono text-xs uppercase tracking-widest text-muted">Card sandbox</p>
        <nav className="flex gap-4 font-mono text-xs text-[#d7b56d]">
          <Link to="/debug">Engine</Link>
          <Link to="/play">Table</Link>
        </nav>
      </header>
      <Sandbox />
    </div>
  );
}
