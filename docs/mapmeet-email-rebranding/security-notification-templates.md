# Security notices

Seven emails, all saved in Supabase on 31 December 2026 and read back: identical
to the files in this repository.

They follow one pattern: what changed, on which account, and "Wasn't you?" with
the steps to take. They are factual and contain no button.

| Email                  | English subject                                            | Sending | Shows                            |
| ---------------------- | ---------------------------------------------------------- | ------- | -------------------------------- |
| Password changed       | Your MapMeet password has been changed                     | **on**  | Account                          |
| Email address changed  | Your MapMeet email address has been updated                | **on**  | Previous and new address         |
| Phone number changed   | Your MapMeet phone number has been updated                 | **on**  | Account, previous and new number |
| Sign-in method linked  | A new sign-in method was connected to your MapMeet account | off     | Account, method                  |
| Sign-in method removed | A sign-in method was removed from your MapMeet account     | off     | Account, method                  |
| MFA method added       | A new security verification method was added               | off     | Account, method                  |
| MFA method removed     | A security verification method was removed                 | off     | Account, method                  |

"Sending" is the project's own switch, exactly as it was before this work. The
four that are off have their new design ready and will use it the moment they
are switched on in Authentication → Emails. MapMeet has no two-step
verification, and linking accounts by hand is off in the project, so there is
little for them to report today.

## Variables

| Email                 | Available                          |
| --------------------- | ---------------------------------- |
| Password changed      | `Email`, `Data`, `SiteURL`         |
| Email address changed | the same, plus `OldEmail`          |
| Phone number changed  | the same, plus `Phone`, `OldPhone` |
| Sign-in method (both) | the same, plus `Provider`          |
| MFA method (both)     | the same, plus `FactorType`        |

## Details worth knowing

- **Email address changed goes to the old address.** Resetting the password no
  longer reaches the person there, so this email says to write to support
  instead.
- **The previous phone number is left out** when there wasn't one.
- **Methods are shown by name**: "Google" and "Authenticator app" rather than
  `google` and `totp`. A method the template doesn't know is shown as Supabase
  sends it.
- **The support address** is the one published in the privacy policy. If it
  changes, change it in `src/layout.mjs`.
- No times, places or devices are mentioned: Supabase doesn't provide them.
