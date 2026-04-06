import Loading from "@/Components/Loaders/Loading.jsx";
import { useLogout } from "@/hooks/useAuth.js";

export function Logout() {
  useLogout();

  return (
    <container className="flex h-screen w-full justify-center align-middle items-center flex-row">
      <h1 className="text-3xl">Loading...</h1>
      <Loading width="35px" height="35px" color="black" />
    </container>
  );
}
