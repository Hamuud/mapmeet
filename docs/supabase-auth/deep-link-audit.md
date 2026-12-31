# Email confirmation and deep links: audit

31 December 2026. Covers the email sent after signing up, the password reset
email, and what the app and the website do with the links in them.

> **Later the same day** all 13 emails got MapMeet's own design, and invitations,
> sign-in links and resets learned to use the fallback page. Sections 4 and 8
> describe the state before that; see
> [the email rebranding](../mapmeet-email-rebranding/final-summary.md).

## 1. Previous behaviour

1. Someone signed up in the iOS app and was sent back to the sign-in screen.
2. The email's link opened the **website**, not the app.
3. The website could not finish the sign-in, so it asked for the password.
4. Back in the app, they had to sign in by hand as well.

## 2. Root cause

**The app's address was not on the project's list of allowed redirects.**

The app always asked for the right thing: `emailRedirectTo` was
`mapmeet:///login?confirmed=1`. Supabase only redirects to addresses on its
allow list. The list held five entries, all for the website or for local
development, and none for `mapmeet://`. When an address is not listed, Supabase
reports nothing and uses the **Site URL** instead, which is the website.

The website then had no way to finish. The app uses the PKCE flow: a sign-in
code only works together with a secret that never leaves the phone that asked
for it. The website never had that secret, so asking for the password was the
only thing left to it.

This was proven against the live server with a made-up token, one request per
return address, before and after the change:

| Return address                                       | Before     | After      |
| ---------------------------------------------------- | ---------- | ---------- |
| `mapmeet:///login?confirmed=1`                       | website    | **app**    |
| `mapmeet://reset`                                    | website    | **app**    |
| `https://hamuud.github.io/mapmeet/login?confirmed=1` | website    | website    |
| `http://localhost:8081/login?confirmed=1`            | local site | local site |
| `https://example.com/login`                          | refused    | refused    |
| `mapmeetx://login`                                   | refused    | refused    |

### Problems found next to it

| Problem                                                            | Effect                                      |
| ------------------------------------------------------------------ | ------------------------------------------- |
| A reset link opened in the app landed on the map                   | No way to choose the new password           |
| "Email confirmed" was shown for every link, failed ones included   | A false message                             |
| Expired and used links were ignored                                | A sign-in screen with no explanation        |
| One link delivered twice was processed twice                       | The second attempt failed                   |
| A link could carry a ready-made session (`#access_token=`)         | Anyone's link could switch the account      |
| An unconfirmed account signing in got a bare error                 | A dead end                                  |
| Form fields could lose the second letter when typed into very fast | A wrong address, so the email never arrives |

## 3. Configuration changes

Made in the Supabase dashboard. They are live, and none of them is stored in
the repository.

| Setting                  | Before                     | After                                                                                      |
| ------------------------ | -------------------------- | ------------------------------------------------------------------------------------------ |
| Redirect URLs            | 5 entries                  | the same 5, plus `mapmeet://**`                                                            |
| Confirm sign up: subject | Confirm your email address | Confirm your email for MapMeet                                                             |
| Confirm sign up: body    | Supabase's default text    | [`supabase/templates/confirm-sign-up.html`](../../supabase/templates/confirm-sign-up.html) |

Unchanged: the Site URL, the PKCE flow, link lifetime, the reset email and
every provider. The body stored by Supabase was read back after a reload and is
identical to the file.

The redirect entry also fixes the version of the app already in the App Store.
Everything in section 5 needs a new build.

**To undo:** remove `mapmeet://**` from the redirect URLs, and use _Reset
template_ on the template's page.

## 4. The email

- One heading, one sentence, one button: **Confirm and open MapMeet**.
- A code to type in instead. It is shown only when the sign-up came
  from a version of the app that has a field for it.
- "The button did not open the app?" with a fallback link.
- "Didn't create an account? Just ignore this email."
- Ukrainian or English, whichever the app was in at sign-up.
- The app's own colours. No images, so nothing is missing when a mail app
  blocks them.

The fallback link opens `/auth-confirm` on the website. On a phone it offers
the app first and that browser second. It **does nothing until a button is
pressed**, because some mail services open every link to scan it, and a page
that confirmed by itself would be used up before anybody read the email.

## 5. In the app

| File                                  | Role                                                          |
| ------------------------------------- | ------------------------------------------------------------- |
| `features/auth/authLink.ts`           | Reads a link and decides what it is. Accepts three paths only |
| `features/auth/useDeepLinkSession.ts` | Signs in with it, once                                        |
| `store/authLink.store.ts`             | What the last link did, for the screens to show               |
| `features/auth/CheckInbox.tsx`        | "Check your email": code, resend, change address              |
| `features/auth/LinkNotice.tsx`        | Expired, failed or confirmed, in words                        |
| `app/auth-confirm.tsx`                | The fallback page                                             |
| `app/reset.tsx`                       | Waits for the link before showing the password form           |
| `hooks/useTypedText.ts`               | Stops a form field losing letters                             |

What happens after a tap on the button:

1. Supabase checks the link and redirects to `mapmeet:///login?confirmed=1&code=…`
2. iOS asks "Open in MapMeet?".
3. The app exchanges the code, together with its own secret, for a session.
4. The map opens, signed in. The session is stored and survives a restart.

If the email was confirmed on another device, coming back to the app is enough:
it signs in by itself.

### Why not Universal Links

They were the preferred option and are not possible with the current hosting.
Apple needs a file at the root of the domain. The site lives in a sub-folder of
`hamuud.github.io`, and that root belongs to a separate repository that does
not exist. They would also need a new entitlement and a new native build. The
app already had the `mapmeet://` scheme, so it was reused and no second scheme
was added. With a domain of its own, Universal Links would remove the "Open in
MapMeet?" question.

## 6. Security

- No secret, token or service key is in the code, the template or this file.
- The email holds no session. The button carries a single-use token, and the
  fallback carries its hash after a `#`, which browsers don't send to the
  server that hosts the page.
- Links that contain a ready-made session are refused.
- A link never replaces somebody who is already signed in.
- Each link is processed once, however many times it is delivered.
- Nothing from a link is written to a log.
- `mapmeet://**` covers only this app's scheme. Another app could register the
  same scheme, but a code it caught would be useless without the secret on the
  phone. That is what PKCE is for.
- The language in the template comes from the sign-up form, so it is treated as
  untrusted. A hostile value was tried and only selects English.

## 7. Test results

The app ran in the iOS Simulator (iPhone 16 Pro Max) and the website in a
browser. Both used a **local stand-in for the auth server**, with made-up
people and the real template, so no real account was created.

### Implemented and verified

| Test                                                  | Result                                                   |
| ----------------------------------------------------- | -------------------------------------------------------- |
| A. New sign-up, app running, link tapped in Safari    | Map, signed in, one exchange                             |
| A. New sign-up, app fully closed first                | Map, signed in, one exchange                             |
| A. Still signed in after a restart                    | Yes                                                      |
| B. Existing unconfirmed account signs in              | "Check your email", then signed in with the code         |
| B. Password reset, app fully closed first             | New password form, saved, signed in                      |
| C. Expired or used link, signed out                   | Explained, with the way forward                          |
| C. Used link, already signed in                       | Stays on the map, no error                               |
| C. Expired reset link                                 | "This link no longer works", with a button for a new one |
| C. Wrong code                                         | Explained under the field                                |
| C. Same link delivered twice at once                  | One verification                                         |
| C. Link opened on a different device                  | "Your email is confirmed. Sign in"                       |
| C. Confirmed elsewhere, then back to the app          | Signs in by itself                                       |
| C. Link carrying somebody else's session              | Refused                                                  |
| C. App not installed: the fallback page               | Confirms and signs in, in the browser                    |
| D. Website sign-up, confirmation, sign-in, reset      | All work                                                 |
| Template in Go's `html/template`, which Supabase uses | 6 cases, no errors                                       |
| Live redirects                                        | As in section 2                                          |
| New screens in Ukrainian and light theme              | Checked on the website                                   |

Two faults turned up during these tests and were fixed. A link opened on a
different device showed the date of birth screen, and form fields lost their
second letter.

### Implemented, not fully tested

- **A real sign-up with a real inbox.** It needs a real password and mailbox,
  so it is for the owner to do. Until then, no message has been sent with the
  new template.
- **Tapping the button without the app installed.** Safari will say that it
  can't open the address. The account is confirmed by then, so signing in
  works. Only the fallback page was tested.
- **Android**, and other mail apps' built-in browsers.

### Not implemented

- Universal Links, for the reasons in section 5.
- A MapMeet design for the reset email. _Done since, see the note at the top._

## 8. Needs attention: who sends the email

_Settled since: the owner has set up an SMTP sender of their own. What follows
is why it was needed._

The project uses Supabase's built-in email service, which is meant for trying
things out:

- It is limited to **2 emails an hour** for the whole project.
- Supabase's documentation says it only delivers to members of the project's
  own team.

People who sign up may therefore never get the email, however good it is. The
fix is an SMTP service of your own, set under **Authentication → Emails → SMTP
Settings**. It needs an account with a provider, so it is for the owner to do.
