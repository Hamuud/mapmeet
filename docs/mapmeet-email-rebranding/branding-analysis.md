# Branding analysis

What MapMeet already looks like, and what of it the emails use. Nothing here
was invented for the emails.

## Where the brand lives

| Part            | Source                                           |
| --------------- | ------------------------------------------------ |
| Logo            | The app icon: an "M" in a speech bubble on black |
| Colours         | `theme/palette.js`, light and dark               |
| Type            | The system font (San Francisco on Apple devices) |
| Buttons         | Full-width pills                                 |
| Surfaces        | Warm off-white page, white cards, large corners  |
| Glass           | Floating controls only: tab bar, map buttons     |
| Support address | The one published on the privacy and terms pages |

## What the emails take over

| In the email | Light     | Dark      |
| ------------ | --------- | --------- |
| Page         | `#F6F4EE` | `#0B0B0E` |
| Card         | `#FFFFFF` | `#17171C` |
| Panel        | `#F6F4EE` | `#24242C` |
| Button       | `#4B5FE0` | `#5468E8` |
| Heading      | `#14141A` | `#F5F5F2` |
| Text         | `#4F4C45` | `#B4B4BC` |
| Small text   | `#69655D` | `#9A9AA5` |
| Links        | `#4B5FE0` | `#A3AEF2` |

Text and buttons were measured against their backgrounds: every pair is at
least 4.5:1.

## Decisions

- **The button is indigo**, not black as in the app. The app uses indigo for
  whatever is active, and a black button would vanish in dark mode in mail
  apps that recolour messages by themselves.
- **No glass.** Mail apps don't support blur, and in the app glass is only for
  controls that float over content.
- **The name is text beside the logo**, so an email still says MapMeet when
  images are blocked.
- **One image in the whole email**: `public/email/logo.png`, 8.6 KB, served by
  the MapMeet website. No fonts, scripts or tracking.
- **Security notices have no button.** They say where to go in the app.
  Messages of the "click here, your account is in danger" kind are what
  phishing looks like, so ours never ask for that.
- **English and Ukrainian**, like the app.
