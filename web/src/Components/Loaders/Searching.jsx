import "./style.css";
export default function Searching({ weight, width, height, color }) {
	return (
		<>
			<span className="searching"></span>
		</>
	);
}

Searching.defaultProps = {
	weight: "5px",
	height: "50px",
	width: "50px",
	color: "black",
};
