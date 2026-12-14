import { memo } from "react";
import { Dialog } from "@/Components/UI/Dialog";

export function FormModal({
  children,
  hide,
  onClose,
  open = true,
  title,
  width,
  height,
  size = "md",
  fixedHeight = false,
  bodyClassName = "",
  ...rest
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose ?? hide}
      title={title}
      width={width}
      height={height}
      size={size}
      fixedHeight={fixedHeight}
      bodyClassName={bodyClassName}
      {...rest}
    >
      {children}
    </Dialog>
  );
}

export default memo(FormModal);
