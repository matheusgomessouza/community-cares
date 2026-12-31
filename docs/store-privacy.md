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

## Data that leaves the device

| Data | When | Where it goes | Kept by Community Cares |
|---|---|---|---|
| GitHub account identifier | Sign-in | Server | Yes, until the account is deleted |
| Name, photo URL and primary e-mail | Sign-in, then each request | Server, inside the signed session token | No. The token stays on the device and expires in 30 days at most. |
| Age confirmation | Sign-in | Server | Date and text version, until the account is deleted |
| App events (`app_opened`, `filter_used`, `place_opened` with the place id) | App use while signed in | Server | Yes, as achievements and use data |
| Nickname and ranking consent | Only if the user turns the ranking on | Server | Yes, until the account is deleted |
| Device position, chosen place, mode, language | Only when the user taps "Draw route" | Server, then Google Routes API | No |
| Typed question text | Only when the user types a question | Server, then Groq or the OpenRouter free models | No. The providers of the free models can keep the text. |
| IP address and user agent | Each request | Server logs (Render) | 6 months at most |

The server sends no user identifier to the AI providers or to Google Routes
API. The profile screen reads the public GitHub profile directly from GitHub,
on the device, so that data does not reach Community Cares.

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

"Ephemeral" means that Community Cares processes the data in memory and does
not store it.

| Category | Data type | Collected | Shared | Ephemeral | Required or optional | Purposes |
|---|---|---|---|---|---|---|
| Location | Approximate location | Yes | Yes, with Google (Routes API) | Yes | Optional | App functionality |
| Location | Precise location | Yes | Yes, with Google (Routes API) | Yes | Optional | App functionality |
| Personal info | Name | Yes | No | Yes | Required | App functionality, Account management |
| Personal info | Email address | Yes | No | Yes | Required | App functionality, Account management |
| Personal info | User IDs | Yes | No | No | Required | App functionality, Account management |
| Personal info | Other info (age confirmation) | Yes | No | No | Required | App functionality |
| App activity | App interactions | Yes | No | No | Required | App functionality |
| App activity | Other user-generated content (nickname, typed questions) | Yes | Yes, the questions go to the AI providers | No (nickname), Yes (questions) | Optional | App functionality |
| App info and performance | Crash logs | Yes, by the Maps SDK | No | No | Required | Analytics |
| App info and performance | Diagnostics | Yes, by the Maps SDK | No | No | Required | Analytics |
| Device or other IDs | Device or other IDs | Yes, by the Maps SDK | No | No | Required | Analytics |

Notes:

- Android lets the user give only the approximate location. In that case the
  route request sends the approximate position, so both location types are on
  the list.
- The location rows mark Google as a share because the Privacy Policy says that
  Google processes the position under its own terms. If the owner treats
  Google Maps Platform as a service provider that works for Community Cares,
  Google Play allows "Shared: No" for these rows.
- The Maps SDK for Android collects device metadata, crash metrics, the IP
  address and a pseudonymous SDK identifier to improve Google services
  ([Google page](https://developers.google.com/maps/documentation/android-sdk/play-data-disclosure)).
  The last 3 rows of the table come from that page. Check the page again after
  each SDK upgrade.
- The server logs keep the IP address for security. Google Play has no data
  type for an IP address that the app does not use for location, so no row
  covers the logs.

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
| Usage Data → Product Interaction | Yes | App Functionality |
| User Content → Other User Content (nickname) | Yes | App Functionality |
| User Content → Other User Content (typed questions) | No | App Functionality |
| Location → Precise Location | No | App Functionality |
| Other Data → Other Data Types (age confirmation) | Yes | App Functionality |

Notes:

- Apple counts data as collected when a partner can keep it longer than the
  request needs. Google can keep the route position under its terms, and the
  providers of the free models can keep the questions. Both rows stay on the
  list for that reason.
- The question and the route requests carry no user identifier, so the 2 rows
  are not linked to the user.

## Permissions in the release bundle

`app.json` asks for `ACCESS_COARSE_LOCATION` and `ACCESS_FINE_LOCATION`, and it
removes `SYSTEM_ALERT_WINDOW`, `READ_EXTERNAL_STORAGE` and
`WRITE_EXTERNAL_STORAGE`. The packages add `INTERNET`, `ACCESS_NETWORK_STATE`,
`VIBRATE`, `USE_BIOMETRIC`, `USE_FINGERPRINT`, the install referrer service
and the internal `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` of AndroidX. The
app asks only for the location at run time, and only in the foreground.

To read the list of a build, run `aapt dump permissions <file>.apk` from the
Android SDK build tools, or open App bundle explorer in Play Console.
