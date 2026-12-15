import { useState } from "react";
import QRCode from "react-qr-code";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { SafeBoundary } from "@/Components/Resilience";
import { getFileUrl } from "@/services/files.js";
import { translateRole } from "@/utils/i18nDynamic.js";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function UserPrint({ user }) {
	const [imgError, setImgError] = useState(false);
	const avatarUrl = getFileUrl(user?.profile_picture?.url);
	const displayName =
		[user?.firstname, user?.lastname].filter(Boolean).join(" ") ||
		user?.name ||
		"—";
	const phoneDisplay = formatPhones(user?.phone_numbers);
	const level = [
		user?.student?.level?.year,
		user?.student?.level?.education,
		user?.student?.level?.specialty,
	]
		.filter(Boolean)
		.join(" ");

	return (
		<div className="print-surface flex w-full flex-col gap-4 rounded-[24px] border border-slate-200 bg-white p-5 text-slate-900">
			<div className="flex items-center justify-between border-b border-slate-200 pb-3">
				<NiroLogo variant="mono" size="sm" />
				{user?.role ? (
					<span className="rounded-full border border-slate-300 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold capitalize text-slate-700">
						{translateRole(user.role)}
					</span>
				) : null}
			</div>

			<div className="flex flex-row items-center justify-between gap-4">
				<div className="flex flex-row items-center gap-4">
					<div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-[20px] border border-slate-200 bg-slate-100">
						{avatarUrl && !imgError ? (
							<img
								className="h-full w-full object-cover"
								src={avatarUrl}
								alt={displayName}
								onError={() => setImgError(true)}
							/>
						) : (
							<div className="flex h-full w-full items-center justify-center text-slate-500">
								<i className="fa-solid fa-user text-3xl leading-none" aria-hidden="true" />
							</div>
						)}
					</div>

					<div className="flex flex-col gap-1 text-sm text-slate-700">
						<h6 className="font-display text-base font-semibold capitalize text-slate-900">
							{displayName}
						</h6>
						{user?.email || phoneDisplay ? (
							<p className="text-slate-600">
								{[user?.email, phoneDisplay].filter(Boolean).join(" / ")}
							</p>
						) : null}
						{user?.role ? <p className="capitalize text-slate-700">{translateRole(user.role)}</p> : null}
						{user?.role === "student" && level ? (
							<p className="font-medium text-slate-800">{level}</p>
						) : null}
					</div>
				</div>

				{user?.id ? (
					<SafeBoundary variant="inline" fallback={null}>
						<div className="h-28 w-28 shrink-0 rounded-[20px] border border-slate-200 bg-white p-1.5">
							<QRCode value={String(user.id)} style={{ height: "100%", width: "100%" }} />
						</div>
					</SafeBoundary>
				) : null}
			</div>
		</div>
	);
}
