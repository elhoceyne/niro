
import "./style.css";
export default function Loader({ weight, width, height, color }) {
	return (
		<>
			<span className="loader"></span>
		</>
	);
}

Loader.defaultProps = {
	weight: "5px",
	height: "50px",
	width: "50px",
	color: "black",
};
