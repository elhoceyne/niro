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
      className={`flex h-full w-full items-center justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-start transition-colors ${
        onClick
          ? "cursor-pointer hover:border-primary/45 hover:bg-md-surface-low focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-md-on-primary-container leading-none">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      ) : statIconName ? (
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-primary/20 bg-md-primary-container text-md-on-primary-container leading-none">
          <i
            className={`${statIconName} inline-flex items-center justify-center leading-none`}
            aria-hidden="true"
          />
        </span>
      ) : null}
    </Wrapper>
  );
}
