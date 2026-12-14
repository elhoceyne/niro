export function CardLink({
  statSubtitle,
  statTitle,
  statIconName,
  icon: Icon,
  onClick,
  className = "",
}) {
  const Wrapper = onClick ? "button" : "div";

  return (
    <Wrapper
      type={onClick ? "button" : undefined}
      onClick={onClick}
      className={`flex h-full w-full items-center justify-between gap-4 rounded-lg border border-border bg-surface p-5 text-start transition-colors ${
        onClick
          ? "cursor-pointer hover:border-primary/50 hover:bg-surface-elevated/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          : ""
      } ${className}`}
    >
      <div className="min-w-0 flex-1">
        <h5 className="text-xs font-medium text-muted">
          {statSubtitle}
        </h5>
        <p className="font-mono-num mt-2 truncate text-xl font-bold tracking-tight text-foreground">
          {statTitle}
        </p>
      </div>
      {Icon ? (
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-primary leading-none">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      ) : statIconName ? (
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated text-primary leading-none">
          <i
            className={`${statIconName} inline-flex items-center justify-center leading-none`}
            aria-hidden="true"
          />
        </span>
      ) : null}
    </Wrapper>
  );
}
