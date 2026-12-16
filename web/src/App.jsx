import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import {
  createBrowserRouter,
  createRoutesFromElements,
  Outlet,
  Route,
  RouterProvider,
  useLocation,
} from "react-router-dom";
import "@fortawesome/fontawesome-free/css/all.min.css";
import "aos/dist/aos.css";
import AOS from "aos";
import { FeedbackHost } from "@/Components/Feedback/FeedbackHost";
import "./config/i18n.js";

import { DashboardLayout } from "@/Layouts/DashboardLayout";
import { PageLoader, RouteErrorElement } from "@/Components/Resilience";

const lazyNamed = (loader, name) =>
  lazy(async () => {
    const delays = [350, 700];
    let lastError;
    for (let attempt = 0; attempt <= delays.length; attempt += 1) {
      try {
        const mod = await loader();
        return { default: mod[name] ?? mod.default };
      } catch (err) {
        lastError = err;
        if (attempt < delays.length) {
          await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
        }
      }
    }
    throw lastError;
  });

// Public pages
const Index = lazyNamed(() => import("@/Pages/Index"), "Index");
const AboutUs = lazyNamed(() => import("@/Pages/AboutUs"), "AboutUs");
const ContactUs = lazyNamed(() => import("@/Pages/ContactUs"), "ContactUs");
const School = lazyNamed(() => import("@/Pages/School"), "School");
const Profession = lazyNamed(() => import("@/Pages/Profession"), "Profession");
const Academy = lazyNamed(() => import("@/Pages/Academy"), "Academy");
const OurTeachers = lazyNamed(() => import("@/Pages/OurTeachers"), "OurTeachers");
const GroupDetail = lazyNamed(() => import("@/Pages/GroupDetail"), "GroupDetail");
const Program = lazyNamed(() => import("@/Pages/Program"), "Program");

// Auth pages
const Login = lazyNamed(() => import("@/Auth/Login"), "Login");
const Register = lazyNamed(() => import("@/Auth/Register"), "Register");
const Logout = lazyNamed(() => import("@/Auth/Logout"), "Logout");
const ForgotPassword = lazyNamed(() => import("@/Auth/ForgotPassword"), "ForgotPassword");
const ResetPassword = lazyNamed(() => import("@/Auth/ResetPassword"), "ResetPassword");
const ResentEmailVerification = lazyNamed(
  () => import("@/Auth/ResentEmailVerification"),
  "ResentEmailVerification"
);
const EmailVerification = lazyNamed(() => import("@/Auth/EmailVerification"), "EmailVerification");

// Dashboard & profile pages
const Dashboard = lazyNamed(() => import("@/Pages/Dashboard"), "Dashboard");
const Posts = lazyNamed(() => import("@/Pages/News/Posts"), "Posts");
const Post = lazyNamed(() => import("@/Pages/News/Post"), "Post");
const Settings = lazyNamed(() => import("@/Management/Users/Profile/Settings"), "Settings");
const Profile = lazyNamed(() => import("@/Management/Users/Profile/Profile"), "Profile");
const Inbox = lazyNamed(() => import("@/Management/Users/Profile/Inbox"), "Inbox");

// Management pages
const Teachers = lazyNamed(() => import("@/Management/Users/Teachers/Teachers"), "Teachers");
const Students = lazyNamed(() => import("@/Management/Users/Students/Students"), "Students");
const MyCheckouts = lazyNamed(
  () => import("@/Management/Users/Students/MyCheckouts"),
  "MyCheckouts"
);
const MyExams = lazyNamed(() => import("@/Management/Exams/MyExams"), "MyExams");
const MyReceipts = lazyNamed(() => import("@/Management/Users/Users/MyReceipts"), "MyReceipts");
const Parents = lazyNamed(() => import("@/Management/Users/Parents/Parents"), "Parents");
const Users = lazyNamed(() => import("@/Management/Users/Users/Users"), "Users");
const User = lazyNamed(() => import("@/Management/Users/Users/User"), "User");
const Levels = lazyNamed(() => import("@/Management/Levels/Levels"), "Levels");
const Level = lazyNamed(() => import("@/Management/Levels/Level"), "Level");
const Groups = lazyNamed(() => import("@/Management/Groups/Groups"), "Groups");
const Group = lazyNamed(() => import("@/Management/Groups/Group"), "Group");
const Sessions = lazyNamed(() => import("@/Management/Sessions/Sessions"), "Sessions");
const Attendance = lazyNamed(() => import("@/Management/Sessions/Attendance"), "Attendance");

// Financials pages
const Financials = lazyNamed(() => import("@/Management/Financials/Financials"), "Financials");
const InscriptionFees = lazyNamed(
  () => import("@/Management/Financials/InscriptionFees"),
  "InscriptionFees"
);
const Checkouts = lazyNamed(() => import("@/Management/Financials/Checkouts"), "Checkouts");
const Transactions = lazyNamed(
  () => import("@/Management/Financials/Transactions"),
  "Transactions"
);
const Expenses = lazyNamed(() => import("@/Management/Financials/Expenses"), "Expenses");
const FinancialStats = lazyNamed(
  () => import("@/Management/Financials/FinancialStats"),
  "FinancialStats"
);

// Library pages
const PublicLibrary = lazyNamed(() => import("@/Pages/Library/PublicLibrary"), "PublicLibrary");
const CartPage = lazyNamed(() => import("@/Pages/Library/CartPage"), "CartPage");
const BuyProduct = lazyNamed(() => import("@/Pages/Library/BuyProduct"), "BuyProduct");
const ProductDetails = lazyNamed(() => import("@/Pages/Library/ProductDetails"), "ProductDetails");
const Library = lazyNamed(() => import("@/Pages/Library/Library"), "Library");
const Orders = lazyNamed(() => import("@/Pages/Library/Orders/Orders"), "Orders");
const Order = lazyNamed(() => import("@/Pages/Library/Orders/Order"), "Order");
const Clients = lazyNamed(() => import("@/Pages/Library/Clients/Clients"), "Clients");
const Client = lazyNamed(() => import("@/Pages/Library/Clients/Client"), "Client");
const Products = lazyNamed(() => import("@/Pages/Library/Products/Products"), "Products");
const Product = lazyNamed(() => import("@/Pages/Library/Products/Product"), "Product");

// Exams pages
const Exams = lazyNamed(() => import("@/Management/Exams/Exams"), "Exams");
const ExamForm = lazyNamed(() => import("@/Management/Exams/ExamForm"), "ExamForm");
const TakeExam = lazyNamed(() => import("@/Management/Exams/TakeExam"), "TakeExam");
const Exam = lazyNamed(() => import("@/Management/Exams/Exam"), "Exam");
const StudentExams = lazyNamed(() => import("@/Management/Exams/StudentExams"), "StudentExams");
const StudentAnswers = lazyNamed(
  () => import("@/Management/Exams/StudentAnswers"),
  "StudentAnswers"
);

// Dawarat pages
const Dawarat = lazyNamed(() => import("@/Pages/Dawarat/Dawarat"), "Dawarat");
const ReserveTicket = lazyNamed(
  () => import("@/Pages/Dawarat/Dawarat/ReserveTicket"),
  "ReserveTicket"
);
const DawaratDashboard = lazyNamed(() => import("@/Pages/Dawarat/Dashboard"), "Dashboard");
const Dawarats = lazyNamed(() => import("@/Pages/Dawarat/Dawarat/Dawarats"), "Dawarats");
const Amphitheaters = lazyNamed(
  () => import("@/Pages/Dawarat/Amphitheaters/Amphitheaters"),
  "Amphitheaters"
);
const DawaratTeachers = lazyNamed(
  () => import("@/Pages/Dawarat/Teachers/Teachers"),
  "Teachers"
);
const DawaratSessions = lazyNamed(
  () => import("@/Pages/Dawarat/Sessions/Sessions"),
  "Sessions"
);
const Tickets = lazyNamed(() => import("@/Pages/Dawarat/Tickets/Tickets"), "Tickets");
const DawaratPresences = lazyNamed(
  () => import("@/Pages/Dawarat/Sessions/Attendance"),
  "Attendance"
);
const WaitingList = lazyNamed(
  () => import("@/Pages/Dawarat/Tickets/WaitingList"),
  "WaitingList"
);

// Public SaaS Tenant Landing Pages
const TenantLandingPage = lazyNamed(
  () => import("@/Pages/Public/TenantLandingPage"),
  "TenantLandingPage"
);

// SaaS & Elementor Builder Pages
const SchoolsManager = lazyNamed(() => import("@/Pages/Saas/SchoolsManager"), "SchoolsManager");
const DepartmentsManager = lazyNamed(
  () => import("@/Pages/Saas/DepartmentsManager"),
  "DepartmentsManager"
);
const PagesManager = lazyNamed(() => import("@/Pages/Saas/PagesManager"), "PagesManager");
const AiAgentManager = lazyNamed(
  () => import("@/Pages/Saas/AiAgentManager"),
  "AiAgentManager"
);
const EditorPage = lazyNamed(() => import("@/Builder/EditorPage"), "EditorPage");
const PrincipalDeskPage = lazyNamed(
  () => import("@/Pages/PrincipalDesk/PrincipalDeskPage"),
  "PrincipalDeskPage"
);
const NiroPlatformErp = lazyNamed(
  () => import("@/Pages/Saas/NiroPlatformErp"),
  "NiroPlatformErp"
);
const ParentPortal = lazyNamed(
  () => import("@/Pages/Portals/ParentPortal"),
  "ParentPortal"
);
const MyPortal = lazyNamed(
  () => import("@/Pages/Portals/MyPortal"),
  "MyPortal"
);

// E-Learn Portal & Studios
const ELearnDashboard = lazyNamed(() => import("@/Pages/ELearn/ELearnDashboard"), "ELearnDashboard");
const ELearnCourses = lazyNamed(() => import("@/Pages/ELearn/ELearnCourses"), "ELearnCourses");
const CourseBuilder = lazyNamed(() => import("@/Pages/ELearn/CourseBuilder"), "CourseBuilder");
const CoursePlayer = lazyNamed(() => import("@/Pages/ELearn/CoursePlayer"), "CoursePlayer");
const ELearnWhiteboards = lazyNamed(() => import("@/Pages/ELearn/ELearnWhiteboards"), "ELearnWhiteboards");
const WhiteboardStudio = lazyNamed(() => import("@/Pages/ELearn/WhiteboardStudio"), "WhiteboardStudio");
const ELearnMeetings = lazyNamed(() => import("@/Pages/ELearn/ELearnMeetings"), "ELearnMeetings");
const MeetingRoom = lazyNamed(() => import("@/Pages/ELearn/MeetingRoom"), "MeetingRoom");

// Error pages
const Error403 = lazyNamed(() => import("@/Pages/Errors/Error403"), "Error403");
const Error404 = lazyNamed(() => import("@/Pages/Errors/Error404"), "Error404");
const Error500 = lazyNamed(() => import("@/Pages/Errors/Error500"), "Error500");

function RootLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [pathname]);

  return (
    <Suspense fallback={<PageLoader />}>
      <Outlet />
    </Suspense>
  );
}

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<RootLayout />} errorElement={<RouteErrorElement />}>
      {/* Main Public */}
      <Route path="/" element={<Index />} />
      <Route path="/about" element={<AboutUs />} />
      <Route path="/contact" element={<ContactUs />} />
      <Route path="/school" element={<School />} />
      <Route path="/profession" element={<Profession />} />
      <Route path="/academy" element={<Academy />} />
      <Route path="/our-teachers" element={<OurTeachers />} />
      <Route path="/group/:groupId" element={<GroupDetail />} />
      <Route path="/program" element={<Program />} />

      {/* Public Library */}
      <Route path="/library" element={<PublicLibrary />} />
      <Route path="/library/cart" element={<CartPage />} />
      <Route path="/library/cart/:productId" element={<CartPage />} />
      <Route path="/library/buy/products/:productId" element={<BuyProduct />} />
      <Route path="/products/:id" element={<ProductDetails />} />

      {/* Public Dawarat */}
      <Route path="/dawarat" element={<Dawarat />} />
      <Route path="/dawarat/:id/register" element={<ReserveTicket />} />

      {/* Public SaaS Tenant Landing Pages */}
      <Route path="/s/:schoolSlug" element={<TenantLandingPage />} />
      <Route path="/s/:schoolSlug/p/:pageSlug" element={<TenantLandingPage />} />
      <Route path="/s/:schoolSlug/:departmentSlug" element={<TenantLandingPage />} />
      <Route path="/s/:schoolSlug/:departmentSlug/p/:pageSlug" element={<TenantLandingPage />} />

      {/* Fullscreen Elementor Builder Studio */}
      <Route path="/builder/:pageId" element={<EditorPage />} />

      {/* Fullscreen Focused Principal Daily Desk */}
      <Route path="/principal-desk" element={<PrincipalDeskPage />} />

      {/* Fullscreen E-Learn Interactive Studios */}
      <Route path="/elearn/whiteboards/:id" element={<WhiteboardStudio />} />
      <Route path="/elearn/meetings/:id" element={<MeetingRoom />} />
      <Route path="/elearn/learn/:courseId" element={<CoursePlayer />} />

      {/* Auth */}
      <Route path="/login/:annex?" element={<Login />} />
      <Route path="/register/:annex?" element={<Register />} />
      <Route path="/logout" element={<Logout />} />
      <Route path="/forgot.password" element={<ForgotPassword />} />
      <Route path="/reset.password" element={<ResetPassword />} />
      <Route path="/email.resent.code" element={<ResentEmailVerification />} />
      <Route path="/email.verify" element={<EmailVerification />} />

      {/* Persistent Authenticated Dashboard Shell */}
      <Route element={<DashboardLayout />} errorElement={<RouteErrorElement />}>
        <Route
          path="/dashboard"
          element={<Dashboard />}
        />
        <Route path="/news" element={<Posts />} />
        <Route path="/posts/:id" element={<Post />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/inbox" element={<Inbox />} />
        <Route path="/exams/:exam_id/take" element={<TakeExam />} />
        <Route
          path="/stats"
          element={<FinancialStats />}
          handle={{ header: "financials" }}
        />

        {/* Department Management */}
        <Route
          path="/teachers"
          element={<Teachers />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/students"
          element={<Students />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/my-checkouts"
          element={<MyCheckouts />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/my-exams"
          element={<MyExams />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/my-receipts"
          element={<MyReceipts />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/parents"
          element={<Parents />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/users"
          element={<Users />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/users/:id"
          element={<User />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/levels"
          element={<Levels />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/levels/:id"
          element={<Level />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/groups"
          element={<Groups />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/groups/:id"
          element={<Group />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/sessions"
          element={<Sessions />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/attendance"
          element={<Attendance />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/exams"
          element={<Exams />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/exams/create"
          element={<ExamForm />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/exams/:exam_id"
          element={<Exam />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/students/:student_id/exams"
          element={<StudentExams />}
          handle={{ navSection: "department" }}
        />
        <Route
          path="/students/:student_id/exams/:exam_id"
          element={<StudentAnswers />}
          handle={{ navSection: "department" }}
        />

        {/* Financials Management */}
        <Route
          path="/financials"
          element={<Financials />}
          handle={{ navSection: "financials" }}
        />
        <Route
          path="/financials/fees"
          element={<InscriptionFees />}
          handle={{ navSection: "financials" }}
        />
        <Route
          path="/financials/checkouts"
          element={<Checkouts />}
          handle={{ navSection: "financials" }}
        />
        <Route
          path="/financials/transactions"
          element={<Transactions />}
          handle={{ navSection: "financials" }}
        />
        <Route
          path="/financials/expenses"
          element={<Expenses />}
          handle={{ navSection: "financials" }}
        />

        {/* Library Management */}
        <Route
          path="/library/dashboard"
          element={<Library />}
          handle={{ navSection: "library" }}
        />
        <Route
          path="/library/orders"
          element={<Orders />}
          handle={{ navSection: "library" }}
        />
        <Route
          path="/library/orders/:id"
          element={<Order />}
          handle={{ navSection: "library" }}
        />
        <Route
          path="/library/clients"
          element={<Clients />}
          handle={{ navSection: "library" }}
        />
        <Route
          path="/library/clients/:id"
          element={<Client />}
          handle={{ navSection: "library" }}
        />
        <Route
          path="/library/products"
          element={<Products />}
          handle={{ navSection: "library" }}
        />
        <Route
          path="/library/products/:id"
          element={<Product />}
          handle={{ navSection: "library" }}
        />

        {/* Dawarat Management */}
        <Route
          path="/dawarat/dashboard"
          element={<DawaratDashboard />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/groups"
          element={<Dawarats />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/amphitheaters"
          element={<Amphitheaters />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/students"
          element={<Students />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/teachers"
          element={<DawaratTeachers />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/sessions"
          element={<DawaratSessions />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/tickets"
          element={<Tickets />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/presences"
          element={<DawaratPresences />}
          handle={{ navSection: "dawarat" }}
        />
        <Route
          path="/dawarat/waiting-list"
          element={<WaitingList />}
          handle={{ navSection: "dawarat" }}
        />

        {/* SaaS & Landing Page Builder */}
        <Route
          path="/saas/schools"
          element={<SchoolsManager />}
          handle={{ navSection: "saas" }}
        />
        <Route
          path="/saas/schools/:schoolId/departments"
          element={<DepartmentsManager />}
          handle={{ navSection: "saas" }}
        />
        <Route
          path="/saas/departments"
          element={<DepartmentsManager />}
          handle={{ navSection: "saas" }}
        />
        <Route
          path="/saas/pages"
          element={<PagesManager />}
          handle={{ navSection: "saas" }}
        />
        <Route
          path="/saas/ai-agent"
          element={<AiAgentManager />}
          handle={{ navSection: "saas" }}
        />
        <Route
          path="/saas/platform"
          element={<NiroPlatformErp />}
          handle={{ navSection: "saas" }}
        />
        <Route
          path="/parent-portal"
          element={<ParentPortal />}
          handle={{ navSection: "portals" }}
        />
        <Route
          path="/my-portal"
          element={<MyPortal />}
          handle={{ navSection: "portals" }}
        />

        {/* E-Learn Portal Management */}
        <Route
          path="/elearn/dashboard"
          element={<ELearnDashboard />}
          handle={{ navSection: "elearn" }}
        />
        <Route
          path="/elearn/courses"
          element={<ELearnCourses />}
          handle={{ navSection: "elearn" }}
        />
        <Route
          path="/elearn/courses/:courseId/edit"
          element={<CourseBuilder />}
          handle={{ navSection: "elearn" }}
        />
        <Route
          path="/elearn/whiteboards"
          element={<ELearnWhiteboards />}
          handle={{ navSection: "elearn" }}
        />
        <Route
          path="/elearn/meetings"
          element={<ELearnMeetings />}
          handle={{ navSection: "elearn" }}
        />
      </Route>

      {/* Error pages */}
      <Route path="/403" element={<Error403 />} />
      <Route path="/404" element={<Error404 />} />
      <Route path="/500" element={<Error500 />} />

      {/* Page Not Found */}
      <Route path="*" element={<Error404 />} />
    </Route>
  )
);

export function App() {
  useLayoutEffect(() => {
    AOS.init({ once: true, duration: 500 });
  }, []);

  return (
    <>
      <FeedbackHost />
      <RouterProvider router={router} />
    </>
  );
}
