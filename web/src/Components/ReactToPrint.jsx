import { cloneElement } from "react";
import { useReactToPrint } from "react-to-print";

/**
 * Compatibility wrapper for react-to-print v3.
 * Preserves the v2 component API: <ReactToPrint trigger={fn} content={fn} onAfterPrint={fn} />
 * - trigger: () => ReactElement  (the button to render)
 * - content: () => RefObject     (returns the ref of the element to print)
 * - onAfterPrint: () => void     (optional callback after printing)
 */
export default function ReactToPrint({ trigger, content, onAfterPrint, ...rest }) {
	const handlePrint = useReactToPrint({
		contentRef: content(),
		onAfterPrint,
		...rest,
	});

	return cloneElement(trigger(), { onClick: handlePrint });
}
