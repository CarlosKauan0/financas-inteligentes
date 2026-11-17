import AppShell from "@/components/AppShell";

export default function Loading() {
  return (
    <AppShell>
      <div className="animate-pulse space-y-6">
        {/* Header skeleton */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-2">
            <div className="h-3 w-20 rounded-md bg-white/10" />
            <div className="h-7 w-48 rounded-lg bg-white/10" />
            <div className="h-3 w-64 rounded-md bg-white/5" />
          </div>
          <div className="h-9 w-32 rounded-xl bg-white/10" />
        </div>

        {/* Top stats cards skeleton */}
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="panel panel-pad h-24 space-y-2">
              <div className="flex justify-between">
                <div className="h-3 w-16 rounded bg-white/10" />
                <div className="h-4 w-4 rounded-full bg-white/10" />
              </div>
              <div className="h-6 w-24 rounded bg-white/15" />
              <div className="h-2.5 w-20 rounded bg-white/5" />
            </div>
          ))}
        </div>

        {/* Main panels skeleton */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="panel panel-pad h-64 space-y-3">
            <div className="h-4 w-32 rounded bg-white/10" />
            <div className="h-24 rounded-xl bg-white/5" />
            <div className="space-y-2 pt-2">
              <div className="h-3 w-full rounded bg-white/5" />
              <div className="h-3 w-3/4 rounded bg-white/5" />
            </div>
          </div>
          <div className="panel panel-pad h-64 space-y-3">
            <div className="h-4 w-32 rounded bg-white/10" />
            <div className="h-24 rounded-xl bg-white/5" />
            <div className="space-y-2 pt-2">
              <div className="h-3 w-full rounded bg-white/5" />
              <div className="h-3 w-3/4 rounded bg-white/5" />
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

