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

Open `http://localhost:3000`. Without Firebase credentials the app uses demo mode. Use the prefilled login details (or any email and a password of four or more characters).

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
