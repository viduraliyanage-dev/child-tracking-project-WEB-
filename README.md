# Ilama Preschool — Nursery LMS & Live Transport

A responsive Next.js nursery experience with separate admin and parent portals, student/driver/route management, and a real-time transport dashboard inspired by the supplied reference.

## Included

- Nursery marketing home page with `/track-system` entry point
- Parent and admin login modes
- Admin overview plus student, driver and route management
- Automatic student IDs and parent email access field
- Parent child, assigned driver, vehicle and route views
- Firebase Realtime Database writes for management records
- Realtime listener at `liveLocations/DRV-01`
- Google Maps integration with a polished map fallback when no key is configured
- Responsive desktop/mobile UI and demo mode

## Run locally

Install Node.js 20 LTS or newer, then:

```bash
npm install
copy .env.example .env.local
npm run dev
```

Open `http://localhost:3000`. Without Firebase credentials the app uses demo mode. Use `admin@littleroutes.lk` for demo admin login. Demo parent login accepts any email. Both require a password of four or more characters.

## Firebase setup

1. Create a Firebase project and a Web App.
2. Enable **Authentication → Email/Password**.
3. Create a **Realtime Database**.
4. Copy `.env.example` to `.env.local` and fill in every Firebase value.
5. Deploy `firebase.database.rules.json` using the Firebase console or CLI.
6. Create the first admin in Firebase Authentication, then add:

```json
users/{ADMIN_UID}: {
  "email": "admin@example.com",
  "role": "admin"
}
```

Web login verifies the account role at `users/{uid}/role`. Admin login requires `admin`; parent login requires `parent`; teacher login requires `teacher`. Missing roles and failed role checks deny login. Admin pages also check the verified role on navigation and reload. Database rules and server API role checks enforce access to the underlying data.

When adding or editing a student, select their Route. Saving reads the current route and driver records and assigns that route's driver to the student, including both children in a multiple-child save. A driver linked through Driver management's Assign route is also supported when the route has no explicit driver. Changing or removing a student's route recalculates or clears the driver assignment. The student list displays the assigned driver. To repair an older student with a missing driver, open Edit, select the correct route, and Update. Parent Access must still be active for the student to appear among the driver's available children.

Parent access is created automatically when an admin adds a student. The server route verifies the admin ID token, creates or reuses the Firebase Auth user, applies the parent role, links the Firebase UID to the student, and generates a password-setup link. Configure the three server-only `FIREBASE_ADMIN_*` values from a Firebase service account. Never prefix these credentials with `NEXT_PUBLIC_`.

## Live driver location payload

The driver app/device updates this path every few seconds:

```json
liveLocations/DRV-01: {
  "lat": 6.8721,
  "lng": 79.8887,
  "speed": 32,
  "heading": 42,
  "updatedAt": 1788021600000
}
```

Add `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` to `.env.local` and enable Maps JavaScript API to switch the tracking screen from the built-in route preview to Google Maps.

## Database shape

```text
users/{uid}                 role, email, driverId?
students/{key}              id, parentUid, parentEmail, driverId, routeId, ...
drivers/{key}               id, vehicle, routeId, ...
routes/{key}                id, start, destination, driverId, stops
liveLocations/{driverId}    lat, lng, speed, heading, updatedAt
```

## Web design

The web app shares the mobile palette: teal `#208577`, ink `#163D3B`, background `#F3F7F5`, mint `#E4F2EC`, bus blue `#4389BE` and warm orange `#EF8965`. The landing page, login, admin overview, management forms, parent portal and tracking use rounded cards and consistent buttons. Below 600 px the dashboard sidebar becomes bottom navigation, with home/logout controls inside the page.

Parent Home displays all linked children's route cards together. Each card retains its own driver contact and tracking link. Tracking labels its built-in illustrated map as a preview and waits for a real GPS update before showing a speed/update time.

`web-ui-preview/` contains screenshots and local review scripts. `parent-sample.html` and `admin-sample.html` render the actual components with fictional sample data for layout review, without Firebase calls. Run `node web-ui-preview/make-fixtures.cjs` to refresh those samples. With the app running on port 3100, `node web-ui-preview/review.cjs` checks desktop/mobile layouts using installed Chrome. Actual account changes and Firebase writes are not exercised by the visual review.

## Teacher management and classroom portal

The main **Login** page offers **Parent** and **Teacher** choices. Admin login remains a separate link. In **Admin → Teachers**, add the teacher's name, separate email, phone and an initial password (at least six characters). Share the password privately. Teachers can request a password reset from their login page. Existing parent/admin emails cannot be converted into teacher accounts.

Teachers can view all nursery students and parent contact details, search and filter by class, enter monthly fees in LKR (amount due, total paid and a note), and mark daily attendance as Present, Absent or Late. Fee balances are calculated per student and month. The paid amount is the month's cumulative total; this is a fee tracker, not an online payment processor. Attendance dates default to Sri Lanka time and can be changed to review or correct earlier records.

Teacher creation and classroom writes require Firebase Authentication and the server-only `FIREBASE_ADMIN_*` service account configuration. Demo mode does not persist teacher accounts, fees or attendance. Deploy the updated `firebase.database.rules.json` before use. Staff API routes verify ID tokens, database roles and active teacher access on every request. Disabling a teacher disables Firebase login, revokes refresh tokens and removes the database role. Teachers cannot add other teachers or use admin pages. Fee/attendance records include the last editor UID and update time.

Additional database paths:

```text
teachers/{uid}                         name, email, phone, active, updatedAt, updatedBy
studentFees/{YYYY-MM}/{studentKey}      due, paid, note, updatedAt, updatedBy
studentAttendance/{YYYY-MM-DD}/{key}    status, updatedAt, updatedBy
```

Run `node --test tests/*.test.cjs` and `npm run build` to verify the implementation. For desktop/mobile layout previews with fictional data, run `node web-ui-preview/make-teacher-fixtures.cjs` then `node web-ui-preview/review-teachers.cjs`. These previews do not test real Firebase account creation or live writes.

## Parent fees and attendance

Parents can open **Fees** and **Attendance** on the web dashboard, or **School → Fees / Attendance** in the mobile app. They can choose among their actively linked children, review a month's amount due, total paid, balance and teacher note, or select a date to view the teacher's attendance entry. Updates appear through realtime listeners. A missing record is shown as not yet recorded; it is not treated as a zero fee or an absence.

Deploy the updated `firebase.database.rules.json` to enable these reads. Parents may read only `studentFees/{month}/{theirStudentKey}` and `studentAttendance/{date}/{theirStudentKey}` while the student's `parentUid` matches their authenticated UID and `accessStatus` is `active`. Reading an entire fee/attendance collection and editing teacher records remain blocked. Switching student or account clears the previously displayed records. Teacher classroom attendance is separate from the mobile parent's transport absence setting.
