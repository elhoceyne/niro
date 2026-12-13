import { useEffect, useState } from "react";
import Echo from "laravel-echo";
import Pusher from "pusher-js";
import api from "@/config/axios.js";

const useEcho = () => {
  const [echoInstance, setEchoInstance] = useState(null);

  useEffect(() => {
    const appKey = import.meta.env.VITE_REVERB_APP_KEY;
    if (!appKey || appKey === "your-reverb-app-key") return undefined;

    const PusherClient = new Pusher(appKey, {
      wsHost: import.meta.env.VITE_REVERB_HOST,
      wsPort: import.meta.env.VITE_REVERB_PORT,
      wssPort: import.meta.env.VITE_REVERB_PORT,
      forceTLS: (import.meta.env.VITE_REVERB_SCHEME ?? "https") === "https",
      enabledTransports: ["ws", "wss"],
      disableStats: true,
      cluster: "mt1",
      authorizer: (channel) => ({
        authorize: (socketId, callback) => {
          api
            .post(
              "/broadcasting/auth",
              {
                socket_id: socketId,
                channel_name: channel.name,
              },
              { silent: true, silentAuth: true }
            )
            .then((response) => callback(null, response.data))
            .catch((error) => callback(error));
        },
      }),
    });

    const echo = new Echo({
      broadcaster: "reverb",
      client: PusherClient,
    });

    setEchoInstance(echo);

    return () => {
      echo.disconnect();
    };
  }, []);

  return echoInstance;
};

export default useEcho;
