import { useState } from "react";
import { Link } from "react-router-dom";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import { Loading } from "@/Components/Loaders/Loading";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import authLogo from "@/assets/img/auth-logo.png";
import { useRegister, useLevels } from "@/hooks/useAuth.js";

export function Register() {
  const [role, setRole] = useState("student");
  const [levelId, setLevelId] = useState("");
  const [step, setStep] = useState(true);
  const [page, setPage] = useState(1);
  const [levelSearch, setLevelSearch] = useState("");

  const { action, isPending } = useRegister();
  const { levels, lastPage } = useLevels({ page, search: levelSearch });

  return (
    <div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-primary-hover w-full h-fit justify-between">
      <div className="flex content-center justify-center z-50 w-full p-8 m-auto">
        <div className="w-full lg:w-1/2 xl:1/3 my-24">
          <div className="relative flex flex-col wrap-break-word w-full shadow-lg rounded-3xl bg-accent p-6">
            <Link to="/" className="absolute w-24 h-24 left-1/2 -translate-x-1/2 -translate-y-2/3 rounded-full bg-canvas z-50 shadow-lg">
              <img className="object-contain w-full h-full" src={authLogo} />
            </Link>
            <div className="flex-auto mt-12">
              <div className="flex flex-row items-center justify-center gap-4">
                <Link to="/login" className="text-foreground bg-canvas rounded-full px-4 py-2 bold hover:shadow-lg transition-all duration-300 ease-in-out font-semibold">
                  Login
                </Link>
                <Link to="/register" className="text-foreground bg-accent-hover rounded-full px-4 py-2 bold font-semibold">
                  Sign Up
                </Link>
              </div>
              <form action={action}>
                {/* hidden fields carry cross-step values */}
                <input type="hidden" name="level_id" value={levelId} />

                {step ? (
                  <div className="transition-all">
                    <div className="relative w-full flex gap-2 justify-between items-center flex-row my-2">
                      <div className="w-full">
                        <label className="block capitalize text-infoGray-600 font-bold">Sign Up As</label>
                        <select
                          name="role"
                          className="my-2 p-3 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                          defaultValue="student"
                          onChange={(e) => setRole(e.target.value)}
                        >
                          <option value="student">Student</option>
                          <option value="supervisor">Parent</option>
                        </select>
                      </div>
                      {role === "student" && (
                        <div className="w-full">
                          <label className="block capitalize text-infoGray-600 font-bold">Level</label>
                          <SelectOption
                            onChange={(option) => setLevelId(option.id)}
                            data={levels}
                            page={page}
                            setPage={setPage}
                            withPagination={true}
                            lastPage={lastPage}
                            setSearch={setLevelSearch}
                          />
                        </div>
                      )}
                    </div>
                    <div className="relative w-full flex flex-row gap-2 my-2">
                      <div className="w-1/2">
                        <label className="block capitalize text-infoGray-600 font-bold">First Name</label>
                        <input
                          name="firstname"
                          type="text"
                          className="my-2 p-3 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                          placeholder="Firstname"
                        />
                      </div>
                      <div className="w-1/2">
                        <label className="block capitalize text-infoGray-600 font-bold">Family Name</label>
                        <input
                          name="lastname"
                          type="text"
                          className="p-3 my-2 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                          placeholder="Lastname"
                        />
                      </div>
                    </div>
                    <div className="relative w-full flex flex-row gap-2 my-2">
                      <div className="w-2/3">
                        <label className="block capitalize text-infoGray-600 font-bold">Phone Number</label>
                        <input
                          name="phone_numbers"
                          type="number"
                          onWheel={(e) => e.target.blur()}
                          className="my-2 p-3 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                          placeholder="Phone Number"
                        />
                      </div>
                      <div className="w-1/3">
                        <label className="block capitalize text-infoGray-600 font-bold">Gender</label>
                        <select
                          name="gender"
                          className="my-2 p-3 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                          defaultValue="male"
                        >
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                        </select>
                      </div>
                    </div>
                    <div className="text-center my-4">
                      <button
                        className="bg-[rgb(10,58,92)] flex items-center justify-center w-full text-foreground active:bg-secondary-hover font-bold capitalize py-2 gap-2 rounded-lg shadow hover:shadow-lg outline-none focus:outline-none ease-linear transition-all duration-150"
                        type="button"
                        onClick={() => setStep(false)}
                      >
                        Next <i className="fa-solid fa-forward" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="transition-all">
                    <div className="relative w-full my-2">
                      <label className="block capitalize text-infoGray-600 font-bold">Email</label>
                      <input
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
                        name="password"
                        type="password"
                        className="my-2 p-3 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                        placeholder="Password"
                      />
                    </div>
                    <div className="relative w-full my-2">
                      <label className="block capitalize text-infoGray-600 font-bold" htmlFor="password_confirmation">
                        Password Confirmation
                      </label>
                      <input
                        name="password_confirmation"
                        type="password"
                        className="my-2 p-3 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                        placeholder="Password Confirmation"
                      />
                    </div>
                    <div className="text-center gap-2 my-4 flex flex-row">
                      <button
                        className="bg-[rgb(10,58,92)] text-foreground active:bg-secondary-hover justify-center flex items-center gap-2 py-2 font-bold capitalize rounded-lg shadow hover:shadow-lg outline-none focus:outline-none w-1/2 ease-linear transition-all duration-150"
                        type="button"
                        onClick={() => setStep(true)}
                      >
                        <i className="fa-solid fa-backward" /> Back
                      </button>
                      <button
                        className="bg-[rgb(10,58,92)] text-foreground active:bg-secondary-hover text-center font-bold py-2 capitalize rounded-lg shadow hover:shadow-lg outline-none focus:outline-none w-1/2 ease-linear transition-all duration-150"
                        type="submit"
                        disabled={isPending}
                      >
                        {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
                        Sign Up
                      </button>
                    </div>
                  </div>
                )}
                <div>
                  By signing up you agree to the Numidia{" "}
                  <Link className="text-foreground-hover underline" to="/contact.us">Terms of Service</Link>{" "}
                  and Numidia{" "}
                  <Link className="text-foreground-hover underline" to="/contact.us">Privacy Policy</Link>.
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
