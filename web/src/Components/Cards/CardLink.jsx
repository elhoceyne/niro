export function CardLink({ statSubtitle, statTitle, statIconName, statIconColor }) {
	return (
		<div className="flex h-full w-full cursor-pointer flex-col rounded-xl border border-border bg-surface px-5 py-6 shadow-sm transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md">
			<div className="flex flex-nowrap items-center justify-between gap-4">
				<div className="min-w-0 flex-1">
					<h5 className="text-xs font-semibold uppercase tracking-wider text-muted">
						{statSubtitle}
					</h5>
					<p className="mt-1.5 truncate text-lg font-bold text-foreground">
						{statTitle}
					</p>
				</div>
				<div className="shrink-0">
					<div
						className={`inline-flex h-12 w-12 items-center justify-center rounded-xl text-on-primary shadow-sm ${statIconColor || "bg-primary"}`}
					>
						<i className={statIconName} />
					</div>
				</div>
			</div>
		</div>
	);
}
