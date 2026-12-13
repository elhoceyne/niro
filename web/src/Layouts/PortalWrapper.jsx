import { useEffect, useState } from "react";
import ReactDOM from "react-dom";

export function PortalWrapper({ children }) {
  const [portalContainer] = useState(() => document.createElement("div"));

  useEffect(() => {
    document.body.appendChild(portalContainer);
    return () => {
      if (portalContainer.parentNode === document.body) {
        document.body.removeChild(portalContainer);
      }
    };
  }, [portalContainer]);

  return ReactDOM.createPortal(<>{children}</>, portalContainer);
}

export default PortalWrapper;
