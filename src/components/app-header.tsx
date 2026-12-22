import Link from "next/link";

const VIEWS = [
  { href: "/", name: "Daniel", role: "Agent" },
  { href: "/manager", name: "Priya", role: "Manager" },
] as const;

export function AppHeader({ currentPath }: { currentPath: (typeof VIEWS)[number]["href"] }) {
  return (
    <header className="bg-ink text-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 sm:px-6">
        <p className="font-bold whitespace-nowrap">Deal Pipeline</p>
        <nav aria-label="Switch person" className="flex rounded-md bg-white/10 p-1">
          {VIEWS.map(({ href, name, role }) => (
            <Link
              key={href}
              href={href}
              aria-current={href === currentPath ? "page" : undefined}
              className="flex min-h-9 items-center rounded px-3 text-sm font-semibold outline-white aria-[current]:bg-white aria-[current]:text-ink"
            >
              {name}
              <span className="ml-1 hidden font-normal opacity-80 sm:inline">({role})</span>
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}
