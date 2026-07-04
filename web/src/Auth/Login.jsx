import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import { Loading } from "@/Components/Loaders/Loading";
import authLogo from "@/assets/img/auth-logo.png";
import { useLogin, useVerifyTokenGuard } from "@/hooks/useAuth.js";

export function Login() {
  const [location, setLocation] = useState("unknown");
  const { action, isPending } = useLogin();

  useVerifyTokenGuard();

  useEffect(() => {
    if (!("geolocation" in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setLocation(`${pos.coords.latitude},${pos.coords.longitude}`),
      () => setLocation("unknown"),
    );
  }, []);

  return (
    <div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-primary-hover w-full h-fit justify-between">
      <div className="flex content-center justify-center z-50 m-auto p-8 w-full">
        <div className="w-full lg:w-1/2 xl:1/3 my-24">
          <div className="relative flex flex-col wrap-break-word w-full shadow-lg rounded-3xl bg-accent p-6">
            <Link to="/" className="absolute w-24 h-24 left-1/2 -translate-x-1/2 -translate-y-2/3 rounded-full bg-canvas z-50 shadow-lg">
              <img className="object-contain w-full h-full" src={authLogo} />
            </Link>
            <div className="flex-auto mt-12">
              <div className="flex flex-row items-center justify-center gap-4">
                <Link to="/login" className="text-foreground bg-accent-hover rounded-full px-6 py-2 bold font-semibold">
                  Login
                </Link>
                <Link to="/register" className="text-foreground bg-canvas rounded-full px-6 py-2 bold hover:shadow-lg transition-all duration-300 ease-in-out font-semibold">
                  Sign Up
                </Link>
              </div>
              <form action={action}>
                <input type="hidden" name="location" value={location} />
                <div className="relative w-full my-2">
                  <label className="block capitalize text-infoGray-600 font-bold" htmlFor="email">
                    Email
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    className="my-2 p-3 placeholder-primaryGray-300 text-infoGray-600 bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    placeholder="Email"
                  />
                </div>
                <div className="relative w-full my-2">
                  <label className="block capitalize text-infoGray-600 font-bold" htmlFor="password">
                    Password
                  </label>
                  <input
                    id="password"
                    name="password"
                    type="password"
                    className="my-2 p-3 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    placeholder="Password"
                  />
                  <div className="flex flex-wrap relative w-full">
                    <Link to="/forgot.password" className="text-foreground">
                      <small>Forgot password?</small>
                    </Link>
                  </div>
                </div>
                <div className="text-center my-4">
                  <button
                    className="bg-[rgb(10,58,92)] text-foreground active:bg-secondary-hover font-bold capitalize py-2 rounded-lg shadow hover:shadow-lg outline-none focus:outline-none w-full align-middle flex justify-center"
                    type="submit"
                    disabled={isPending}
                  >
                    {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
                    Sign In
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
      <FooterSmallDark />
    </div>
  );
}
