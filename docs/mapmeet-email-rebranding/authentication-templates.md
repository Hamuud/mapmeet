# Authentication emails

Six emails, all saved in Supabase on 31 December 2026 and read back: identical
to the files in this repository.

The texts are in `supabase/templates/src/emails.mjs`, the design in
`supabase/templates/src/layout.mjs`. `npm run emails` builds the `.html` files
and `subjects.json`.

> **A change in the repository is not live by itself.** Supabase doesn't read
> these files. After building, paste the subject and the body into
> Authentication → Emails and save.

## Overview

| Email            | English subject                          | Sent when                              |
| ---------------- | ---------------------------------------- | -------------------------------------- |
| Confirm sign up  | Welcome to MapMeet — confirm your email  | Somebody signs up                      |
| Invite user      | You've been invited to join MapMeet      | You invite somebody from the dashboard |
| Magic link / OTP | Your MapMeet sign-in link                | You send one from the dashboard        |
| Change email     | Confirm your new email address — MapMeet | An address is being changed            |
| Reset password   | Reset your MapMeet password              | Somebody taps "Forgot?"                |
| Reauthentication | Your MapMeet security verification code  | A sensitive change needs a code        |

The app itself triggers only the first and the reset. It has no screen for
changing an address, no sign-in by link and no step that asks for a
reauthentication code.

## Each email

### Confirm sign up — `confirm-sign-up.html`

- **Purpose:** prove that the address belongs to the person who signed up.
- **Shows:** "Verify my email" button, a code to type instead, a fallback link,
  what to do if it wasn't you.
- **Uses:** `ConfirmationURL`, `Token`, `TokenHash`, `SiteURL`, `Data.locale`.
- The code is shown only when the sign-up came from a version of the app that
  has a field for it.

### Invite user — `invite-user.html`

- **Purpose:** bring somebody in who has no account yet.
- **Shows:** that somebody invited them, the invited address, "Accept
  invitation", and three lines on what happens next.
- **Uses:** `Email`, `TokenHash`, `SiteURL`, `Data.locale`.
- Supabase doesn't say who sent the invitation, so the email doesn't either.

### Magic link / OTP — `magic-link-or-otp.html`

- **Purpose:** sign in without a password.
- **Shows:** which address asked, "Sign in to MapMeet", single use and expiry, a
  warning not to forward it.
- **Uses:** `ConfirmationURL`, `Email`, `TokenHash`, `SiteURL`, `Data.locale`.
- No code: the app has no field to type one into.

### Change email address — `change-email-address.html`

- **Purpose:** confirm a new address.
- **Shows:** the current and the new address, "Confirm new email", what to do if
  it wasn't you.
- **Uses:** `ConfirmationURL`, `Email`, `NewEmail`, `SiteURL`, `Data.locale`.
- **Secure email change** is on in the project, so the email goes to both
  addresses and says that both must confirm. If that setting is ever switched
  off, this sentence has to go.

### Reset password — `reset-password.html`

- **Purpose:** choose a new password.
- **Shows:** which address asked, "Reset password", a fallback link, expiry, and
  that the password hasn't changed yet.
- **Uses:** `ConfirmationURL`, `Email`, `TokenHash`, `SiteURL`, `Data.locale`.

### Reauthentication — `reauthentication.html`

- **Purpose:** check that it is really the account's owner.
- **Shows:** the code, large and easy to select, single use, expiry, "never
  share it".
- **Uses:** `Token`, `SiteURL`, `Data.locale`.

## Variables Supabase offers

| Email            | Available                                                                         |
| ---------------- | --------------------------------------------------------------------------------- |
| First five       | `ConfirmationURL`, `Token`, `TokenHash`, `SiteURL`, `Email`, `Data`, `RedirectTo` |
| Change email     | the same, plus `NewEmail`                                                         |
| Reauthentication | `Token`, `SiteURL`, `Email`, `Data`                                               |

## Language

`Data.locale` is what the app sends at sign-up. `uk` selects Ukrainian and
anything else selects English, including accounts made before the app sent it.

## Expiry

The emails say "1 hour" because Email OTP expiration is 3600 seconds. If that
setting changes, change `LASTS` in `emails.mjs` too.
