# Testing report

31 December 2026. **No real email has been sent with the new templates.** The
flows ran against a local stand-in for Supabase's auth server, with made-up
people and the real template files.

## Implemented and verified

### Templates

| Check                                                                       | Result                     |
| --------------------------------------------------------------------------- | -------------------------- |
| Built with Go's `html/template`, which Supabase uses: 91 versions of the 13 | No errors or leftovers     |
| Among them: English, Ukrainian, no language, a hostile language value       | Correct; hostile → English |
| HTML: tags balanced, images described and sized, only safe links            | No problems                |
| Size                                                                        | 5 to 7 KB each             |
| Contrast of text and buttons, light and dark                                | At least 4.5:1             |
| Saved in Supabase, page reloaded, read back                                 | 13 of 13 identical         |
| Other settings: sender, addresses, limits, expiry, notification switches    | Unchanged                  |

### Appearance

| Check                             | Where                           | Result                                         |
| --------------------------------- | ------------------------------- | ---------------------------------------------- |
| Phone width, light                | Chrome engine                   | Most emails looked at, in English or Ukrainian |
| Phone width, dark                 | Chrome engine                   | Three emails looked at                         |
| Desktop width                     | Chrome engine                   | Good                                           |
| 320 px, the narrowest phones      | Chrome engine, longest language | Nothing cut off                                |
| Images blocked and styles removed | Chrome engine                   | Readable, button intact                        |
| Invitation and reset              | Safari in the iOS Simulator     | Good                                           |

Apple Mail uses the same engine as Safari, so the last row is a close
stand-in, not proof.

### Flows

| Flow                                        | Website          | App in the simulator     |
| ------------------------------------------- | ---------------- | ------------------------ |
| Sign up, type the code                      | works            | tested earlier\*         |
| Sign up, press the button                   | tested earlier\* | tested earlier\*         |
| Invitation → signed in → name and username  | works            | works                    |
| Magic link → signed in                      | works            | works                    |
| Reset asked for in the app → form → saved   | —                | works                    |
| Reset sent from the dashboard → form        | works            | works                    |
| Reset link while somebody else is signed in | not run          | link not used, explained |
| Expired reset link → "Send a new link"      | works            | tested earlier\*         |
| "Password changed" goes out after a change  | works            | works                    |

\* With the previous sign-up template or link code. The new sign-up email
contains exactly the same links and code.

### Found and fixed on the way

- Supabase's own links in invitations and other emails sent from the dashboard
  would have been refused by both the app and the website.
- Somebody already signed in who opened a reset link was offered "Send a new
  link", which led straight back. There is now an explanation that works.
- The text for an expired reset link said it only worked on one device, which
  is no longer true.

## Implemented, not fully tested

- **Gmail, Outlook and Apple Mail themselves.** The HTML follows their known
  limits: tables, inline styles, no comments. Outlook for Windows shows square
  corners.
- **Real delivery**, including whether messages land in spam.
- **Five events that MapMeet has no way to trigger**: changing an email
  address, reauthentication, linking and removing a sign-in method, and
  two-step verification. Their emails were built and checked, never triggered.
- **The phone number notice.** Changing a number sends a real SMS, so it wasn't
  triggered.
- **Android.**

## How to see a real one

1. On the website, open the sign-in page and tap "Forgot?".
2. Enter your own address. The reset email should arrive in the new design.
3. Choose a new password, and "Your MapMeet password has been changed" follows.
