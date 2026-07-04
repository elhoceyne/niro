import { useState } from "react";
import { Link } from "react-router-dom";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import ReactCodeInput from "react-code-input";
import { Loading } from "@/Components/Loaders/Loading";
import authLogo from "@/assets/img/auth-logo.png";
import { useEmailVerification } from "@/hooks/useAuth.js";

export function EmailVerification() {
  const [code, setCode] = useState("");
  const { action, isPending } = useEmailVerification();

  return (
    <div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-primary-hover w-full h-fit justify-between">
      <div className="flex content-center justify-center z-50 h-full m-auto p-8">
        <div className="w-full lg:w-1/3 my-24">
          <div className="relative flex flex-col wrap-break-word w-full shadow-lg rounded-3xl bg-accent p-6">
            <Link to="/" className="absolute w-24 h-24 left-1/2 -translate-x-1/2 -translate-y-2/3 rounded-full bg-canvas z-50 shadow-lg">
              <img className="object-contain w-full h-full" src={authLogo} />
            </Link>
            <div className="flex-auto mt-12">
              <div className="text-center">
                <h6 className="font-bold">Verify Your Email</h6>
              </div>
              <div className="text-foreground text-center">
                <small>
                  If you didn't receive an email please click here to{" "}
                  <Link className="text-foreground-hover underline" to="/email.resent.code">resend verification code</Link>.
                </small>
              </div>
              <form action={action}>
                <input type="hidden" name="code" value={code} />
                <div className="relative w-full my-2">
                  <label className="block uppercase text-foreground font-bold">Email</label>
                  <input
                    name="email"
                    type="email"
                    className="p-3 my-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    placeholder="Email"
                  />
                </div>
                <div className="relative w-full my-2">
                  <label className="block uppercase text-foreground font-bold">Code</label>
                  <div className="flex justify-center my-2">
                    <ReactCodeInput
                      type="text"
                      value={code}
                      className="flex! justify-between flex-row"
                      fields={6}
                      inputStyle={{
                        width: "14%", height: "40px", fontSize: "30px",
                        textAlign: "center", padding: "5px", borderRadius: "10px",
                        boxShadow: "0px 1px 3px 0.5px rgba(0,0,0,0.2)",
                      }}
                      onChange={setCode}
                    />
                  </div>
                </div>
                <div className="text-center my-4 flex flex-row">
                  <button
                    disabled={isPending}
                    className="bg-[rgb(10,58,92)] text-foreground active:bg-secondary-hover py-2 font-bold uppercase rounded-lg shadow hover:shadow-lg outline-none focus:outline-none w-full ease-linear transition-all duration-150"
                    type="submit"
                  >
                    {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
                    Verify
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
