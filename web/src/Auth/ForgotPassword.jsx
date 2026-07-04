import { Link } from "react-router-dom";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import { Loading } from "@/Components/Loaders/Loading";
import authLogo from "@/assets/img/auth-logo.png";
import { useForgotPassword } from "@/hooks/useAuth.js";

export function ForgotPassword() {
  const { action, isPending } = useForgotPassword();

  return (
    <div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-primary-hover w-full h-fit justify-between">
      <div className="flex content-center justify-center z-50 m-auto p-8 w-full">
        <div className="w-full lg:w-1/3 my-24">
          <div className="relative flex flex-col break-words w-full shadow-lg rounded-3xl bg-accent p-6">
            <Link to="/" className="absolute w-24 h-24 left-1/2 -translate-x-1/2 -translate-y-2/3 rounded-full bg-canvas z-50 shadow-lg">
              <img className="object-contain w-full h-full" src={authLogo} />
            </Link>
            <div className="flex-auto mt-12">
              <div className="text-center">
                <h6 className="font-bold">Password Restore Process</h6>
              </div>
              <div className="text-foreground text-center">
                <small>
                  Forgot your password? don't worry just enter your email, and we'll send further instructions. for more clarification{" "}
                  <Link className="text-foreground-hover underline" to="/contact.us">contact us</Link>.
                </small>
              </div>
              <form action={action}>
                <div className="relative w-full my-2">
                  <input
                    name="email"
                    type="email"
                    className="p-3 placeholder-primaryGray-300 text-infoGray-600 bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    placeholder="Email"
                  />
                </div>
                <div className="text-center my-4">
                  <button
                    className="bg-[rgb(10,58,92)] text-foreground active:bg-secondary-hover font-bold capitalize py-2 rounded-lg shadow hover:shadow-lg outline-none focus:outline-none w-full ease-linear transition-all duration-150"
                    type="submit"
                    disabled={isPending}
                  >
                    {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
                    Send Now
                  </button>
                </div>
              </form>
              <div className="flex flex-wrap relative">
                <div className="w-1/2 text-left">
                  <Link to="/login" className="text-foreground"><small>Go back to login</small></Link>
                </div>
                <div className="w-1/2 text-right">
                  <Link to="/reset.password" className="text-foreground"><small>Already got the code?</small></Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <FooterSmallDark />
    </div>
  );
}
