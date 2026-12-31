# Store privacy declarations

This file gives the answers for the Google Play **Data safety** form and the
Apple **App Privacy** form. The owner types them in Play Console and in App
Store Connect. The answers come from 2 sources:

- the Privacy Policy, version 2026-12-31 (SOT
  `projects/community-cares/legal/privacy-policy.md`);
- the code of this repository and of `community-cares-server`.

Update this file and the forms when the app collects a new data type, sends
data to a new provider or adds an SDK. Google Play and Apple compare the forms
with the Privacy Policy, so the 3 texts must agree.

When a rule of a store leaves a choice, this file picks the answer that
declares more.

## Data that leaves the device

Every request after the sign-in carries the session token, so the server
knows the account of each request below.

| Data | When | Where it goes | Kept by Community Cares |
|---|---|---|---|
| GitHub account identifier | Sign-in | Server | Yes, until the account is deleted |
| GitHub account creation date | App sign-in | Server | Only the date from which the user can join the ranking (creation + 30 days), until the account is deleted |
| Name, photo URL and primary e-mail | Sign-in, then each request | Server, inside the signed session token | No. The token stays on the device and expires in 30 days at most. |
| Session | Sign-in and token refresh | Server | Only the hash of the refresh token, with its expiry date |
| Age confirmation | Sign-in | Server | Date and text version, until the account is deleted |
| App events (`app_opened`, `filter_used`, `place_opened` with the place id) | App use while signed in | Server | Yes, as achievements and use data |
| Nickname and ranking consent | Only if the user turns the ranking on | Server | Yes, until the account is deleted |
| Device position, chosen place, mode, language | Only when the user taps "Draw route" | Server, then Google Routes API | No. The server keeps an hourly count of requests per user in memory, and deletes it 2 hours after the last request at most. |
| Typed question text | Only when the user types a question | Server, then Groq or the OpenRouter free models | No. The server keeps a count of questions per user for the current UTC day. Groq can log the text for up to 30 days. The providers of the OpenRouter free models can keep the text and use it. |
| IP address, user agent, method, route and response code | Each request | Server logs (Render) | 6 months at most, with no account identifier |

The server sends no user identifier to the AI providers or to Google Routes
API. But the server receives these requests with the session token, so the
stores count the data as linked to the account. The profile screen reads the
public GitHub profile directly from GitHub, on the device, so that data does
not reach Community Cares.

## Google Play — Data safety

### Overview

| Question | Answer |
|---|---|
| Does your app collect or share any of the required user data types? | Yes |
| Is all of the user data collected by your app encrypted in transit? | Yes. `src/env.ts` accepts only an `https` server address in a release build. |
| Do you provide a way for users to request that their data is deleted? | Yes |
| Delete account URL | `https://community-cares-web.vercel.app/privacy`, section 7. It gives the path in the app (Profile → Delete account) and the e-mail for a request. |
| Privacy policy URL | `https://community-cares-web.vercel.app/privacy` |

### Data types

Google Play calls data "processed ephemerally" when the app uses it only in
memory and keeps it no longer than the request needs. A data type that goes to
a provider that can keep it is not ephemeral.

| Category | Data type | Collected | Shared | Ephemeral | Required or optional | Purposes |
|---|---|---|---|---|---|---|
| Location | Approximate location | Yes | Yes, with Google (Routes API) | No | Optional | App functionality |
| Location | Precise location | Yes | Yes, with Google (Routes API) | No | Optional | App functionality |
| Personal info | Name | Yes | No | No | Required | App functionality, Account management |
| Personal info | Email address | Yes | No | No | Required | App functionality, Account management |
| Personal info | User IDs | Yes | No | No | Required | App functionality, Account management |
| Personal info | Other info (age confirmation, ranking eligibility date) | Yes | No | No | Required | App functionality, Account management |
| App activity | App interactions (app events, question and route counts) | Yes | No | No | Required | App functionality |
| App activity | App interactions (map panning and zooming, by the Maps SDK) | Yes | Yes, with Google | No | Required | Analytics |
| App activity | Other user-generated content (nickname, typed questions) | Yes | Yes, the questions go to the AI providers | No | Optional | App functionality |
| App info and performance | Crash logs (by the Maps SDK) | Yes | Yes, with Google | No | Required | Analytics |
| App info and performance | Diagnostics (Maps SDK request metadata, server logs) | Yes | Yes, with Google (Maps SDK only) | No | Required | Analytics (Maps SDK), App functionality and Fraud prevention, security, and compliance (server logs) |
| Device or other IDs | Device or other IDs (Maps SDK identifier) | Yes | Yes, with Google | No | Required | Analytics |

Notes:

- Android lets the user give only the approximate location. In that case the
  route request sends the approximate position, so both location types are on
  the list.
- The location rows mark Google as a share because the Privacy Policy says that
  Google processes the position under its own terms.
- The Maps SDK for Android collects request metadata, crash metrics, the IP
  address, a pseudonymous SDK identifier and the map panning and zooming of the
  camera APIs. Google uses these data to improve Google services
  ([Google page](https://developers.google.com/maps/documentation/android-sdk/play-data-disclosure)),
  so the Maps SDK rows mark Google as a share. Check the page again after each
  SDK upgrade.
- The server logs keep the IP address for security and error fixing. The
  Diagnostics row covers the logs.

## Apple — App Privacy

The iOS app draws the map with Apple Maps, so the Maps SDK rows do not apply.

| Question | Answer |
|---|---|
| Do you or your third-party partners collect data from this app? | Yes |
| Do you or your third-party partners use data for tracking? | No |

| Apple data type | Linked to the user | Purpose |
|---|---|---|
| Contact Info → Name | Yes | App Functionality |
| Contact Info → Email Address | Yes | App Functionality |
| Identifiers → User ID | Yes | App Functionality |
| Usage Data → Product Interaction (app events, question and route counts) | Yes | App Functionality |
| User Content → Other User Content (nickname) | Yes | App Functionality |
| User Content → Other User Content (typed questions) | Yes | App Functionality, Other Purposes |
| Location → Precise Location | Yes | App Functionality |
| Location → Coarse Location | Yes | App Functionality |
| Diagnostics → Other Diagnostic Data (server logs with the IP address) | No | App Functionality |
| Other Data → Other Data Types (age confirmation, ranking eligibility date) | Yes | App Functionality |

Notes:

- Apple counts data as collected when a partner can keep it longer than the
  request needs. Google can keep the route position under its terms. Groq and
  the providers of the free models can keep the questions. These rows stay on
  the list for that reason.
- The question and the route requests reach the server with the session token,
  so these rows are linked to the user. The server removes the identifier only
  before it sends the data to the providers.
- The providers of the OpenRouter free models can use the questions for their
  own purposes, such as model training. Apple has no exact purpose for that
  use, so the row adds Other Purposes.
- iOS lets the user turn off "Precise Location". In that case the route
  request sends the coarse position, so both location types are on the list.
- The server logs have no account identifier, so the Diagnostics row is not
  linked to the user. Apple puts security under App Functionality.

## Permissions in the release bundle

`app.json` asks for `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION`, and it
removes `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` and
`WRITE_EXTERNAL_STORAGE`. The packages add `INTERNET`, `ACCESS_NETWORK_STATE`,
`VIBRATE`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, the install referrer service
and the internal `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` of AndroidX. The
app asks only for the location at run time, and only in the foreground.

To read the list of a build, run `aapt dump permissions <file>.apk` from the
Android SDK build tools, or open App bundle explorer in Play Console.
