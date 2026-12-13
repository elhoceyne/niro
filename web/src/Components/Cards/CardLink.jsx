export function CardLink({ statSubtitle, statTitle, statIconName }) {
  return (
    <div className="flex h-full w-full cursor-pointer items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5 transition-colors hover:border-primary/50 hover:bg-surface-elevated/40">
      <div className="min-w-0 flex-1">
        <h5 className="text-xs font-medium capitalize text-muted">
          {statSubtitle}
        </h5>
        <p className="font-mono-num mt-2 truncate text-xl font-bold tracking-tight text-foreground">
          {statTitle}
        </p>
      </div>
      {statIconName ? (
        <div className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-primary">
          <i className={statIconName} />
        </div>
      ) : null}
    </div>
  );
}
