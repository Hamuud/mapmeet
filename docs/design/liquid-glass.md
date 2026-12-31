# Paper & Glass: the MapMeet redesign

The audit, the direction and the design system behind the Liquid Glass redesign.

- **Figma:** <https://www.figma.com/design/BtI8ewO7sY0ZCwLbool0Tp>
- **Colours in code:** [`theme/palette.js`](../../theme/palette.js)
- **Rest of the Figma file:** [`figma-plugin/`](figma-plugin/README.md)

## 1. Audit

### Screens

| Group | Screens |
| --- | --- |
| Main (tabs) | Map, Events, Chat, You |
| Detail | Event room, direct chat, group room, user profile |
| Authentication | Sign in, sign up, forgot password, reset, handle setup, date of birth, auth callback |
| Settings | Settings, edit profile, privacy, notifications, premium |
| Other | Friends, admin (reports and roles), event invite, group invite, not found |
| Desktop web | Map sidebar, event panel, zoom controls |

| Sheets and dialogs | |
| --- | --- |
| Events | Create (6 steps, plus the daily limit), edit, preview, cluster picker, directions, date range, past event, attendees, tell a friend |
| Chat | New group, edit group, add members, members, message search, poll, poll results, message actions, group details, chat menu, attach menu |
| Account | Sign-in wall, guest gate, report, restriction, delete account, feedback, phone code, language, radius and reaction pickers |
| Shared | Share, confirmation, toast, error fallback |

### What was inconsistent

Measured over the 105 interface files before the redesign.

| Finding | Count |
| --- | --- |
| Hard-coded colour values | 215 |
| Bordered boxes, usually a card inside a card | 105 |
| Text at 9–10px | 96 |
| Uppercase monospace captions | 91 |
| Serif titles beside bold sans titles | 20 |
| Different segmented controls | 5 or more |

- Headers, back buttons and close buttons differed from screen to screen.
- Corner radii had no rule linking a size to a role.
- Orange marked creating, but also badges, stars, mute and system messages.
- Dark mode had low-contrast icons, tracks and spinners. Icon colours followed the
  phone's theme even when the app was set to the other one.
- Some strings were English in the Ukrainian app.

| Text on its background | Before | After |
| --- | --- | --- |
| Secondary text on the page | 3.22 | 5.27 |
| White on an orange button | 3.18 | 4.64 |
| Orange text | 2.89 on the page | 4.64 on a card |
| Red text, dark theme | 2.78 | 5.5 or more |

The target is 4.5:1. Orange text reaches only 4.22 on the light page, so it is kept
to cards and sheets.

## 2. Direction

Two materials, and a rule for which is which.

**Paper** is content: opaque cards on a warm page, no borders. Lists, messages,
forms and sheets are paper, because they are for reading.

**Glass** is what floats over content: the tab bar, map search and buttons, the
chat header, pushed-screen back buttons, toasts, the date pill. Nothing else. The
effect only reads as glass because the page beneath it is solid.

| Colour | Means |
| --- | --- |
| Ink | Primary text and the main button |
| Indigo | Interactive or selected |
| Orange | Creating an event, and unread counts |
| Red | Destructive |

Shapes carry meaning too. Controls are capsules, people are circles, groups and
events are rounded tiles.

**Several events in one place** are a small huddle of those same tiles: up to three,
with the most common kind in front and no emoji shown twice. The number of events is
always there, in ink on the front tile's lower edge. If they are all the same kind, the
tile behind is blank. Sizes and positions are in `components/map/clusterLayout.ts`.

## 3. Tokens

### Colour

| Token | Light | Dark |
| --- | --- | --- |
| page | `#F6F4EE` | `#0B0B0E` |
| card | `#FFFFFF` | `#17171C` |
| raised | `#FFFFFF` | `#1D1D23` |
| sunken | `#EDEAE1` | `#24242C` |
| thumb | `#FFFFFF` | `#3E3E4A` |
| text | `#14141A` | `#F5F5F2` |
| text secondary | `#4F4C45` | `#B4B4BC` |
| text tertiary | `#69655D` | `#9A9AA5` |
| brand text | `#4B5FE0` | `#A3AEF2` |
| brand fill | `#4B5FE0` | `#5468E8` |
| accent text | `#CF4600` | `#FF7A33` |
| danger text | `#C4261D` | `#FF8A7F` |
| success text | `#187238` | `#63D68B` |
| warning text | `#8F5400` | `#F2B85C` |

The same in both themes: accent `#FE5800` (the Create button only), accent strong
`#CF4600` (orange with white text on it), danger fill `#C4261D`.

### Glass

| | Light | Dark | Used for |
| --- | --- | --- | --- |
| Regular | white 66% | `#1D1D23` 60% | Buttons, chat header |
| Thick | `#FDFCF8` 88% | `#17171C` 88% | Tab bar, map search, anywhere text must win |
| Edge | white 70% | white 18% | One-pixel lit border |
| Selected | brand 13% | brand 20% | Capsule behind the current tab |

One soft shadow: `#14141A` at 14%, 16 blur, 6 down. Blur is live on iOS and web.
Glass becomes a solid surface on Android and when Reduce Transparency is on, and
small repeated pieces such as map chips are always solid.

### Type

System font on iOS and web, Inter in Figma.

| Style | Size / line | Weight |
| --- | --- | --- |
| Large Title | 32 / 38 | Bold |
| Title | 22 / 28 | Bold |
| Headline | 17 / 22 | Semibold |
| Body | 16 / 22 | Regular |
| Callout | 15 / 20 | Regular |
| Footnote | 13 / 18 | Regular or Semibold |
| Caption | 12 / 16 | Medium |
| Tab Label | 11 / 13 | Semibold |

Nothing is below 11 except the initials in the smallest avatar.

### Space, corners, sizes

- **Spacing:** 4, 8, 12, 16, 20, 24, 32, 40
- **Corners:** tile 10, field 14, card 20, sheet 28, control full
- **Icons:** 16, 20, 24
- **Touch:** 44 minimum, by size or by extended hit area

Tailwind classes are rem-based. `metro.config.js` sets the native rem to 16 so that
`h-11` is 44pt on a phone, as it is on web; NativeWind's default of 14 made it 38.5.

## 4. Tab bar

[`FloatingTabBar`](../../components/ui/FloatingTabBar.tsx) knows nothing about
routes: the tabs layout passes items in and receives presses back.

- A glass capsule 62 tall, 16 from each side, at most 420 wide.
- The current tab is marked three ways: a capsule behind it, a filled icon and the
  brand colour. It never rests on colour alone.
- The capsule slides between tabs, and jumps when Reduce Motion is on.
- It moves out of the way while a sheet is open.
- Lists add `useTabBarInset()` below their content so the last row clears it.

## 5. Components

| Component | Use |
| --- | --- |
| `GlassSurface` | The one glass material. Do not write another blur. |
| `IconButton` | Round 44pt button: glass, solid or plain |
| `PrimaryButton` | Primary, accent, secondary, ghost, destructive |
| `ScreenHeader` | Back button and centred title on pushed screens |
| `RoomHeader` | Floating header shared by the three chat rooms |
| `ScreenColumn` | Keeps content readable on tablet and desktop |
| `SegmentedControl` | Two to four equal choices |
| `Chip` | Filters and tags, when labels vary in length |
| `CountBadge` | Unread counts, always orange |
| `TextField`, `Input` | Fields, bare and labelled |
| `Toggle` | On or off |
| `Icon` | Ionicons with a colour by role instead of by hex |

Dialogs, toasts, avatars and cards kept their names and behaviour. Sheets that hug
their content (`autoHeight`) now rise with the iOS keyboard. A fixed-height sheet
with a form needs a `KeyboardAvoidingView` using `sheetKeyboardOffset`, plus
`useFocusedFieldVisible` on its scroll view, as the create and edit event forms do.

## 6. Known gaps

- Figma uses Inter because SF Pro needs its licence accepted by the file's owner.
- Figma's free plan allows three pages and one mode per variable collection. The
  five planned pages are sections on three pages, and dark is its own collection.
- On Android, glass is a solid surface by design.
- On Android, sheets were not checked with the keyboard open.
