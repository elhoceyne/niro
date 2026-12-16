import { cloneElement } from "react";
import { flushSync } from "react-dom";
import { useReactToPrint } from "react-to-print";

/**
 * Compatibility wrapper for react-to-print v3.
 * Preserves the v2 component API: <ReactToPrint trigger={fn} content={fn} onAfterPrint={fn} />
 * - trigger: () => ReactElement  (the button to render)
 * - content: () => RefObject     (returns the ref of the element to print)
 * - onAfterPrint: () => void     (optional callback after printing)
 */
export function ReactToPrint({
	trigger,
	content,
	onAfterPrint,
	onBeforeGetContent,
	onBeforePrint,
	...rest
}) {
	const handlePrint = useReactToPrint({
		onAfterPrint,
		onBeforePrint: onBeforePrint || onBeforeGetContent,
		suppressErrors: true,
		...rest,
	});

	const resolveContentNode = () => {
		const target = typeof content === "function" ? content() : content;
		if (target && typeof target === "object" && "current" in target) {
			return target.current;
		}
		return target ?? null;
	};

	const triggerEl = trigger();

	const handleClick = (event) => {
		const { onClick, onMouseEnter, onFocus } = triggerEl?.props || {};

		flushSync(() => {
			onMouseEnter?.(event);
			onFocus?.(event);
			onClick?.(event);
		});

		const node = resolveContentNode();
		if (node) {
			handlePrint(() => node);
			return;
		}

		setTimeout(() => {
			const deferredNode = resolveContentNode();
			if (deferredNode) {
				handlePrint(() => deferredNode);
			}
		}, 0);
	};

	return cloneElement(triggerEl, { onClick: handleClick });
}

