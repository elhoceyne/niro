import { useEffect, useState } from "react";
import Echo from "laravel-echo";
import Pusher from "pusher-js";
import axios from "axios"; // Ensure you have axios installed

const useEcho = () => {
	const [echoInstance, setEchoInstance] = useState(null);

	useEffect(() => {
		const PusherClient = new Pusher(import.meta.env.VITE_REVERB_APP_KEY, {
			wsHost: import.meta.env.VITE_REVERB_HOST,
			wsPort: import.meta.env.VITE_REVERB_PORT,
			wssPort: import.meta.env.VITE_REVERB_PORT,
			forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? "https") === "https",
			enabledTransports: ["ws", "wss"],
			authEndpoint: `${import.meta.env.VITE_API_URL_AUTH}/broadcasting/auth`,
			disableStats: true,
			cluster: "mt1",
			authorizer: (channel) => ({
				authorize: (socketId, callback) => {
					const token = localStorage.getItem("token");
					axios
						.post(
							`${import.meta.env.VITE_API_URL_AUTH}/broadcasting/auth`,
							{
								socket_id: socketId,
								channel_name: channel.name,
							},
							{
								headers: {
									Authorization: `Bearer ${token}`,
								},
							}
						)
						.then((response) => {
							callback(null, response.data);
						})
						.catch((error) => {
							callback(error);
						});
				},
			}),
		});

		// Create Echo instance
		const echo = new Echo({
			broadcaster: "reverb",
			client: PusherClient,
		});

		setEchoInstance(echo);

		return () => {
			if (echo) {
				echo.disconnect();
			}
		};
	}, []);

	return echoInstance;
};

export default useEcho;
