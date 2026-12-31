# Links: how an email gets back into the app

The rule: an email opened on a phone leads into the MapMeet app, not to a
sign-in form on the website. How that was first set up is described in
[the sign-in report](../supabase-auth/deep-link-audit.md). No Supabase setting
was changed for this work.

## Settings it relies on (unchanged)

| Setting       | Value                                                                   |
| ------------- | ----------------------------------------------------------------------- |
| App scheme    | `mapmeet://`                                                            |
| Site URL      | `https://hamuud.github.io/mapmeet`                                      |
| Redirect URLs | six, including `mapmeet://**` and `https://hamuud.github.io/mapmeet/**` |
| Sign-in flow  | PKCE                                                                    |

## Two kinds of link

**Asked for in the app or on the website** (sign-up, reset). The button is
Supabase's own link, `{{ .ConfirmationURL }}`. It goes back to the address the
app passed along, and only the device that asked can finish it.

**Sent from the Supabase dashboard** (invitation, magic link, a reset sent by
hand). No device asked, so Supabase's own link would return with a ready-made
session in the address. The app refuses those on purpose: anybody could make
such a link and sign a person into the wrong account. These emails use the
confirmation page instead:

    {{ .SiteURL }}/auth-confirm#token_hash={{ .TokenHash }}&type=…

The template tells them apart by the hash: Supabase starts it with `pkce_` when
a device asked.

## The confirmation page

- On a phone it offers **Open MapMeet** first and the browser second.
- It does nothing until a button is pressed, because some mail services open
  every link to scan it.
- The hash sits after a `#`, which browsers don't send to the server.
- `type` picks the words and where to go next:

| `type`      | Page says                 | Leads to                        |
| ----------- | ------------------------- | ------------------------------- |
| none        | Confirm your email        | The map                         |
| `invite`    | You're invited to MapMeet | Name and username, then the map |
| `magiclink` | Sign in to MapMeet        | The map                         |
| `recovery`  | Choose a new password     | The new password form           |

It is also the fallback link in the sign-up and reset emails, for when the
button can't open the app.

## Rules in the app

- Only three addresses are accepted, and only these types.
- Each link is used once, however often it is delivered.
- A link never replaces somebody who is already signed in. A reset link opened
  in that situation isn't used at all, and a screen explains how to change the
  password.

## Which version of the app can do what

|                              | App Store version              | Next build         |
| ---------------------------- | ------------------------------ | ------------------ |
| Sign-up button opens the app | yes                            | yes                |
| Reset button opens the app   | yes, but it shows the map      | yes, password form |
| "Open MapMeet" on the page   | opens the app, doesn't sign in | yes                |
| Browser option on the page   | yes                            | yes                |

The App Store column was read from that version's code, not run.

Until a new build is out, somebody who can't choose a password in the app can
do it in the browser, through the fallback link in the same email.

## Not covered

- **Changing an email address** uses Supabase's own link. The app has no screen
  for it, so nothing sends that email today.
- **Universal Links** need a domain of MapMeet's own.
- **Link rewriting.** Emails go out through Gmail's SMTP server and the
  templates add no tracking. Some company mail filters rewrite links; the
  fallback link is there for such cases.
