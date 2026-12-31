# MapMeet email rebranding: summary

31 December 2026.

All 13 emails Supabase can send for MapMeet have a new subject, new text and
MapMeet's own design, in English and Ukrainian. They are **live**: saved in
Supabase and read back, identical to this repository.

| Email                  | Saved | Links or trigger tested        |
| ---------------------- | ----- | ------------------------------ |
| Confirm sign up        | yes   | yes                            |
| Invite user            | yes   | yes                            |
| Magic link / OTP       | yes   | yes                            |
| Change email address   | yes   | no: the app has no such screen |
| Reset password         | yes   | yes                            |
| Reauthentication       | yes   | no: the app doesn't ask for it |
| Password changed       | yes   | yes                            |
| Email address changed  | yes   | no                             |
| Phone number changed   | yes   | no: it would send a real SMS   |
| Sign-in method linked  | yes   | no, sending is off             |
| Sign-in method removed | yes   | no, sending is off             |
| MFA method added       | yes   | no, sending is off             |
| MFA method removed     | yes   | no, sending is off             |

"Tested" means against a local stand-in server. No real email has been sent.

## What else changed

- The confirmation page on the website and the app now handle invitations,
  sign-in links and resets, not only sign-ups.
- A clear screen for a reset link opened while already signed in.
- The logo for emails is served by the website.

## What did not change

Sender, addresses, limits, expiry, security settings and notification switches.

## Open points

1. **A new iOS build** is needed for the app's side of this.
2. **Four notices are switched off**, as they were before.
3. **The sender is a personal Gmail account**, which limits how many emails go
   out in a day. A domain of MapMeet's own would lift that and look more
   trustworthy.
4. **Real mail apps** are still to be checked with a real message.

## Files

| File                                                                       | What it is                           |
| -------------------------------------------------------------------------- | ------------------------------------ |
| `supabase/templates/src/`                                                  | Texts, design and build script       |
| `supabase/templates/*.html`, `subjects.json`                               | What is saved in Supabase            |
| `public/email/logo.png`                                                    | The logo                             |
| [`previous-templates.json`](previous-templates.json)                       | The emails as they were, for undoing |
| [`branding-analysis.md`](branding-analysis.md)                             | Where the look comes from            |
| [`authentication-templates.md`](authentication-templates.md)               | The six account emails               |
| [`security-notification-templates.md`](security-notification-templates.md) | The seven notices                    |
| [`deep-link-configuration.md`](deep-link-configuration.md)                 | How links open the app               |
| [`email-testing-report.md`](email-testing-report.md)                       | What was tested, and what wasn't     |

**To undo one email:** copy its subject and body from
`previous-templates.json` into Authentication → Emails, and save.
