import "./style.css";

export function Loading({
  width = "40px",
  height = "40px",
  color = "currentColor",
  weight = "4px",
}) {
  return (
    <span className="inline-flex items-center justify-center">
      <span
        style={{
          width,
          height,
          border: `${weight} solid ${color}`,
          borderBottomColor: "transparent",
          borderRadius: "50%",
          display: "inline-block",
          boxSizing: "border-box",
          animation: "rotation 1s linear infinite",
        }}
      />
    </span>
  );
}
