/**
 * PageShell — common page wrapper with consistent padding and max-width.
 */

export default function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {children}
    </div>
  );
}
