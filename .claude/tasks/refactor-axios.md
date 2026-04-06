# Axios → Service Layer Refactor

## Goal
Move all inline axios calls out of components into a two-layer architecture:

```
web/src/
  services/        ← pure async functions (no React, no Jotai)
  hooks/           ← React 19 hooks + Jotai atoms per module
```

## Conventions per task
Each module produces **two new files** then **updates its components**:

1. `web/src/services/{module}.js`
   - Named exports only
   - Each function accepts plain args, returns the axios promise/data
   - Uses `axios` from `@/config/axios.js`
   - Auth header: `Authorization: Bearer ${token}` (token from localStorage)

2. `web/src/hooks/use{Module}.js`
   - Named exports only (no default exports)
   - Uses `useActionState` for mutations/form submissions
   - Uses Jotai atoms for list/shared state (defined in same file)
   - Uses `useOptimistic` for instant delete/update feedback where applicable

3. Update each component in the module
   - Remove axios import and urlAtom / token boilerplate
   - Call hooks instead

---

## Status legend
- `[ ]` not started
- `[~]` in progress
- `[x]` done

---

## Tasks

### Task 01 — Auth
**Files:** `Auth/Login.jsx`, `Register.jsx`, `ForgotPassword.jsx`, `ResetPassword.jsx`, `EmailVerification.jsx`, `ResentEmailVerification.jsx`, `Logout.jsx`, `VerifyToken.jsx`

**Service** `services/auth.js`
- `login(email, password)` → POST /login
- `register(data)` → POST /register
- `forgotPassword(email)` → POST /password/forgot
- `resetPassword(data)` → POST /password/reset
- `verifyEmail(code)` → POST /email/verify
- `resentVerification()` → POST /email/resent/code
- `logout()` → GET /logout
- `fetchLevels(search)` → GET /levels?search=

**Hooks** `hooks/useAuth.js`
- `useLogin()` → `useActionState`
- `useRegister()` → `useActionState`
- `useForgotPassword()` → `useActionState`
- `useResetPassword()` → `useActionState`
- `useEmailVerification()` → `useActionState`

**Status:** `[x]`

---

### Task 02 — Management / Groups
**Files:** `Management/Groups/GroupForm.jsx`, `CardGroups.jsx`, `InfoGroup.jsx`, `GroupSessions.jsx`

**Service** `services/groups.js`
- `fetchGroups(params)` → GET /groups
- `fetchAllGroups(params)` → GET /groups/all
- `createGroup(data)` → POST /groups
- `updateGroup(id, data)` → PUT /groups/:id
- `deleteGroup(id)` → DELETE /groups/:id
- `fetchGroupDetails(id)` → GET /groups/:id/all-details
- `fetchGroupSessions(id, params)` → GET /groups/:id/sessions

**Hooks** `hooks/useGroups.js`
- `groupsAtom`
- `useGroups(params)` — loads list
- `useGroupMutation()` — `useActionState` for create/update
- `useDeleteGroup()` — `useOptimistic`

**Status:** `[x]`

---

### Task 03 — Management / Levels
**Files:** `Management/Levels/LevelForm.jsx`, `CardLevels.jsx`

**Service** `services/levels.js`
- `fetchLevels(params)` → GET /levels
- `createLevel(data)` → POST /levels
- `updateLevel(id, data)` → PUT /levels/:id
- `deleteLevel(id)` → DELETE /levels/:id

**Hooks** `hooks/useLevels.js`
- `levelsAtom`
- `useLevels(params)` — loads list
- `useLevelMutation()` — `useActionState`
- `useDeleteLevel()` — `useOptimistic`

**Status:** `[x]`

---

### Task 04 — Management / Sessions
**Files:** `Management/Sessions/SessionForm.jsx`, `PresenceSheet.jsx`, `Attendance.jsx`, `PresenceForm.jsx`, `ProgramCalendar.jsx`, `ProgramEditing.jsx`

**Service** `services/sessions.js`
- `fetchSessions(params)` → GET /sessions
- `createSession(groupId, data)` → POST /groups/:id/sessions
- `updateSession(id, data)` → PUT /sessions/:id
- `deleteSession(id)` → DELETE /sessions/:id
- `createException(id, data)` → POST /sessions/:id/exception
- `fetchPresenceSheets(params)` → GET /attendance/presence/sheets
- `createPresence(data)` → POST /attendance/presence

**Hooks** `hooks/useSessions.js`
- `sessionsAtom`
- `useSessions(params)`
- `useSessionMutation()` — `useActionState`
- `usePresence()`

**Status:** `[x]`

---

### Task 05 — Management / Exams
**Files:** `Management/Exams/Exams.jsx`, `Exam.jsx`, `ExamFrom.jsx`, `TakeExam.jsx`, `StudentExams.jsx`

**Service** `services/exams.js`
- `fetchExams()` → GET /exams
- `fetchExam(id)` → GET /exams/:id
- `fetchStudentExams(studentId)` → GET /exams/student/:id
- `createExam(data)` → POST /exams
- `openExam(id)` → PUT /exams/:id/open
- `closeExam(id)` → DELETE /exams/:id/close
- `deleteExam(id)` → DELETE /exams/:id
- `submitAnswers(examId, data)` → POST /exams/:id/student-answers

**Hooks** `hooks/useExams.js`
- `examsAtom`
- `useExams()`
- `useExam(id)`
- `useExamMutation()` — `useActionState`
- `useTakeExam(examId)` — `useActionState`

**Status:** `[x]`

---

### Task 06 — Management / Financials
**Files:** `Transactions.jsx`, `Checkouts.jsx`, `PaidSessions.jsx`, `InscriptionFees.jsx`, `Expenses.jsx`, `ExpenseForm.jsx`, `FinancialStats.jsx`, `EmployeeFinancials.jsx`, `EmployeeReceiptFilter.jsx`

**Service** `services/financials.js`
- `fetchTransactions(params)` → GET /transactions
- `fetchCheckouts(params)` → GET /checkouts
- `fetchPaidSessions(params)` → GET /paid-sessions
- `fetchInscriptionFees(params)` → GET /inscription_fees
- `fetchExpenses(params)` → GET /expenses
- `createExpense(data)` → POST /expenses
- `deleteExpense(id)` → DELETE /expenses/:id
- `fetchFinancialStats(params)` → GET /financial-stats
- `fetchEmployeeFinancials(params)` → GET /employee-financials

**Hooks** `hooks/useFinancials.js`
- Per-resource atoms + load hooks
- `useExpenseMutation()` — `useActionState`
- `useDeleteExpense()` — `useOptimistic`

**Status:** `[x]`

---

### Task 07 — Management / Users / Users
**Files:** `User.jsx`, `UserForm.jsx`, `CardUsers.jsx`, `Checkouts.jsx`, `Fees.jsx`, `Teacher.jsx`, `MyReceipts.jsx`

**Service** `services/users.js`
- `fetchUsers(params)` → GET /users
- `fetchUser(id)` → GET /users/:id
- `createUser(data)` → POST /users
- `updateUser(id, data)` → PUT /users/:id
- `deleteUser(id)` → DELETE /users/:id
- `fetchUserCheckouts(params)` → GET /checkouts
- `fetchUserFees(params)` → GET /inscription_fees
- `fetchUserReceipts(params)` → GET /receipts
- `payInscriptionFee(data)` → POST /inscription_fees/pay

**Hooks** `hooks/useUsers.js`
- `usersAtom`
- `useUsers(params)`
- `useUserMutation()` — `useActionState`
- `useDeleteUser()` — `useOptimistic`

**Status:** `[x]`

---

### Task 08 — Management / Users / Students
**Files:** `StudentForm.jsx`, `StudentInscriptionFee.jsx`, `CardStudents.jsx`, `InfoStudent.jsx`, `GroupRegister.jsx`, `MySessions.jsx`, `MyGroups.jsx`, `MyExams.jsx`, `MyCheckouts.jsx`, `CheckoutsPay.jsx`

**Service** `services/students.js`
- `fetchStudents(params)` → GET /students
- `fetchStudent(id)` → GET /students/:id
- `createStudent(data)` → POST /students
- `updateStudent(id, data)` → PUT /students/:id
- `deleteStudent(id)` → DELETE /students/:id
- `registerInGroup(studentId, groupId)` → POST /students/:id/groups
- `fetchStudentSessions(params)` → GET /students/sessions
- `fetchStudentGroups(params)` → GET /students/groups
- `fetchStudentExams(params)` → GET /students/exams
- `fetchStudentCheckouts(params)` → GET /students/checkouts
- `payCheckout(id, data)` → POST /checkouts/:id/pay

**Hooks** `hooks/useStudents.js`
- `studentsAtom`
- `useStudents(params)`
- `useStudentMutation()` — `useActionState`

**Status:** `[x]`

---

### Task 09 — Management / Users / Teachers
**Files:** `TeacherForm.jsx`, `CardTeachers.jsx`, `MyStudents.jsx`, `MySessions.jsx`, `MyGroups.jsx`, `MyExams.jsx`

**Service** `services/teachers.js`
- `fetchTeachers(params)` → GET /teachers
- `createTeacher(data)` → POST /users (role=teacher)
- `updateTeacher(id, data)` → PUT /users/:id
- `fetchTeacherStudents(params)` → GET /teachers/students
- `fetchTeacherSessions(params)` → GET /teachers/sessions
- `fetchTeacherGroups(params)` → GET /teachers/groups
- `fetchTeacherExams(params)` → GET /teachers/exams

**Hooks** `hooks/useTeachers.js`
- `teachersAtom`
- `useTeachers(params)`
- `useTeacherMutation()` — `useActionState`

**Status:** `[x]`

---

### Task 10 — Management / Users / Parents
**Files:** `ParentForm.jsx`, `CardParents.jsx`, `MyStudents.jsx`

**Service** `services/parents.js`
- `fetchParents(params)` → GET /parents
- `createParent(data)` → POST /users (role=parent)
- `updateParent(id, data)` → PUT /users/:id
- `fetchParentStudents(params)` → GET /parents/students

**Hooks** `hooks/useParents.js`
- `parentsAtom`
- `useParents(params)`
- `useParentMutation()` — `useActionState`

**Status:** `[x]`

---

### Task 11 — Management / Users / Profile
**Files:** `Profile.jsx`, `Inbox.jsx`, `Settings.jsx`

**Service** `services/profile.js`
- `fetchProfile()` → GET /profile
- `updateProfile(data)` → PUT /profile
- `fetchInbox(params)` → GET /messages
- `updateSettings(data)` → PUT /settings

**Hooks** `hooks/useProfile.js`
- `profileAtom`
- `useProfile()`
- `useProfileMutation()` — `useActionState`
- `useInbox()`

**Status:** `[x]`

---

### Task 12 — Components / Cards
**Files:** `Components/Cards/Cards.jsx`, `FinancialCards.jsx`

**Service** — reuses existing services (no new file)

**Hooks** — reuses existing hooks (no new file)

**Update components** to accept data via props or read from existing atoms

**Status:** `[x]`

---

### Task 13 — Components / Filters
**Files:** `CheckoutsFilter.jsx`, `ExpensesFilter.jsx`, `FeesFilter.jsx`, `PaidSessionsFilter.jsx`, `TransactionsFilter.jsx`

**Service** — reuses `services/students.js`, `services/groups.js`

**Hooks** `hooks/useFilters.js`
- `useStudentOptions(params)` — students dropdown data
- `useGroupOptions(params)` — groups dropdown data

**Status:** `[x]`

---

### Task 14 — Components / Dropdowns + Receipts
**Files:** `NotificationDropdown.jsx`, `Components/Receipts/NumidiaReceipt.jsx`

**Service** `services/notifications.js`
- `fetchNotifications(params)` → GET /notifications
- `addWallet(data)` → POST /wallet/add

**Hooks** `hooks/useNotifications.js`
- `notificationsAtom`
- `useNotifications()`

**Status:** `[x]`

---

### Task 15 — Pages / root
**Files:** `Pages/ContactUs.jsx`, `Pages/EmployeeDashboard.jsx`

**Service** `services/contacts.js`
- `sendContact(data)` → POST /contacts

**Hooks** `hooks/useDashboard.js`
- `useDashboard()` — fetches program + levels

**Status:** `[x]`

---

### Task 16 — Pages / News
**Files:** `Pages/News/Posts.jsx`, `Post.jsx`, `PostForm.jsx`

**Service** `services/posts.js`
- `fetchPosts(params)` → GET /posts
- `fetchPost(id)` → GET /posts/:id
- `createPost(data)` → POST /posts
- `updatePost(id, data)` → PUT /posts/:id
- `deletePost(id)` → DELETE /posts/:id

**Hooks** `hooks/usePosts.js`
- `postsAtom`
- `usePosts(params)`
- `usePostMutation()` — `useActionState`
- `useDeletePost()` — `useOptimistic`

**Status:** `[x]`

---

### Task 17 — Pages / Dawarat / Dashboard
**Files:** `Pages/Dawarat/Dashboard.jsx`

**Service** — reuses `services/sessions.js`, `services/levels.js`

**Hooks** `hooks/useDawaratDashboard.js`
- `useDawaratDashboard()`

**Status:** `[x]`

---

### Task 18 — Pages / Dawarat / Amphitheaters
**Files:** `Amphitheaters.jsx`, `AmphiForm.jsx`

**Service** `services/amphitheaters.js`
- `fetchAmphitheaters(params)` → GET /amphitheaters
- `createAmphitheater(data)` → POST /amphitheaters
- `updateAmphitheater(id, data)` → PUT /amphitheaters/:id
- `deleteAmphitheater(id)` → DELETE /amphitheaters/:id

**Hooks** `hooks/useAmphitheaters.js`
- `amphitheatersAtom`
- `useAmphitheaters(params)`
- `useAmphitheaterMutation()` — `useActionState`
- `useDeleteAmphitheater()` — `useOptimistic`

**Status:** `[x]`

---

### Task 19 — Pages / Dawarat / Dawarat
**Files:** `Dawarats.jsx`, `DawaratForm.jsx`, `DawaratSessions.jsx`, `InfoDawarat.jsx`, `ReserveTicket.jsx`

**Service** `services/dawarat.js`
- `fetchDawarats(params)` → GET /dawarat
- `fetchAllDawarats(params)` → GET /dawarat/all
- `fetchDawarat(id)` → GET /dawarat/:id
- `createDawarat(data)` → POST /dawarat
- `updateDawarat(id, data)` → PUT /dawarat/:id
- `deleteDawarat(id)` → DELETE /dawarat/:id
- `fetchDawaratSessions(id)` → GET /dawarat/:id/sessions
- `reserveGuestTicket(data)` → POST /guest-ticket

**Hooks** `hooks/useDawarat.js`
- `dawaratsAtom`
- `useDawarats(params)`
- `useDawaratMutation()` — `useActionState`

**Status:** `[x]`

---

### Task 20 — Pages / Dawarat / Sessions
**Files:** `SessionForm.jsx`, `PresenceSheet.jsx`, `Attendance.jsx`, `PresenceForm.jsx`, `ProgramCalendar.jsx`, `ProgramEditing.jsx`

**Service** — extends `services/sessions.js` with dawarat variants
- `fetchDawaratSessions(params)` → GET /dawarat/sessions
- `createDawaratSession(dawaratId, data)` → POST /dawarat/:id/sessions
- `fetchDawaratPresenceSheets(params)` → GET /dawarat/attendance/presence/sheets
- `createDawaratPresence(data)` → POST /dawarat/attendance/presence

**Hooks** `hooks/useDawaratSessions.js`
- `dawaratSessionsAtom`
- `useDawaratSessions(params)`
- `useSessionMutation()` — `useActionState`

**Status:** `[x]`

---

### Task 21 — Pages / Dawarat / Teachers
**Files:** `Teachers.jsx`, `TeacherForm.jsx`

**Service** — reuses `services/teachers.js`

**Hooks** — reuses `hooks/useTeachers.js`

**Update components** only

**Status:** `[x]`

---

### Task 22 — Pages / Dawarat / Tickets
**Files:** `Tickets.jsx`, `TicketForm.jsx`, `WaitingList.jsx`, `MinimalTickets.jsx`

**Service** `services/tickets.js`
- `fetchTickets(params)` → GET /tickets
- `fetchTicket(id)` → GET /tickets/:id
- `createTicket(data)` → POST /tickets
- `updateTicket(id, data)` → PUT /tickets/:id
- `deleteTicket(id)` → DELETE /tickets/:id

**Hooks** `hooks/useTickets.js`
- `ticketsAtom`
- `useTickets(params)`
- `useTicketMutation()` — `useActionState`
- `useDeleteTicket()` — `useOptimistic`

**Status:** `[x]`

---

### Task 23 — Pages / Library / root
**Files:** `Library.jsx`, `PublicLibrary.jsx`, `ProductDetails.jsx`, `BuyProduct.jsx`, `CartPage.jsx`

**Service** — reuses `services/products.js`, `services/orders.js`

**Hooks** — reuses hooks from Tasks 26–27

**Update components** only

**Status:** `[x]`

---

### Task 24 — Pages / Library / Clients
**Files:** `Clients.jsx`, `Client.jsx`, `ClientForm.jsx`

**Service** `services/clients.js`
- `fetchClients(params)` → GET /clients
- `fetchClient(id)` → GET /clients/:id
- `createClient(data)` → POST /clients
- `updateClient(id, data)` → PUT /clients/:id
- `deleteClient(id)` → DELETE /clients/:id

**Hooks** `hooks/useClients.js`
- `clientsAtom`
- `useClients(params)`
- `useClientMutation()` — `useActionState`

**Status:** `[x]`

---

### Task 25 — Pages / Library / Components
**Files:** `CartForm.jsx`, `CartPageForm.jsx`

**Service** — reuses `services/orders.js`

**Hooks** — reuses `hooks/useOrders.js`

**Update components** only

**Status:** `[x]`

---

### Task 26 — Pages / Library / Orders
**Files:** `Orders.jsx`, `Order.jsx`, `MyOrders.jsx`, `Form.jsx`

**Service** `services/orders.js`
- `fetchOrders(params)` → GET /orders
- `fetchOrder(id)` → GET /orders/:id
- `fetchMyOrders()` → GET /clients/orders
- `createOrder(clientId, data)` → POST /orders/clients/:id
- `updateOrder(id, data)` → PUT /orders/:id
- `deleteOrder(id)` → DELETE /orders/:id
- `payOrder(id, data)` → POST /orders/:id/pay
- `fetchOrderReceipt(id)` → GET /orders/:id/receipt
- `createGuestOrder(data)` → POST /guest-order

**Hooks** `hooks/useOrders.js`
- `ordersAtom`
- `useOrders(params)`
- `useOrderMutation()` — `useActionState`
- `useDeleteOrder()` — `useOptimistic`

**Status:** `[x]`

---

### Task 27 — Pages / Library / Products
**Files:** `Products.jsx`, `Product.jsx`, `Form.jsx`

**Service** `services/products.js`
- `fetchProducts(params)` → GET /products
- `fetchProduct(id)` → GET /products/:id
- `createProduct(data)` → POST /products
- `updateProduct(id, data)` → PUT /products/:id
- `deleteProduct(id)` → DELETE /products/:id
- `uploadFile(data)` → POST {base_url} (file upload)
- `fetchFile(url)` → GET /files?url=

**Hooks** `hooks/useProducts.js`
- `productsAtom`
- `useProducts(params)`
- `useProductMutation()` — `useActionState`
- `useDeleteProduct()` — `useOptimistic`

**Status:** `[x]`
