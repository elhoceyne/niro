import "./style.css";
export default function Deleting({ weight, width, height, color }) {
	return (
		<>
			<span className="deleting"></span>
		</>
	);
}

Deleting.defaultProps = {
	weight: "5px",
	height: "50px",
	width: "50px",
	color: "black",
};
