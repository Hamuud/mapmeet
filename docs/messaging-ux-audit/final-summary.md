# Final summary

A baseline and five rounds, six different testers. Every one started from the app's first screen, had never seen the app, and went through direct messages, groups and event chats.

## Result

| Category | Before | R1 | R2 | R3 | R4 | R5 | Change |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Direct Messages navigation | 5 | 8 | 9 | 8 | 8 | 9 | +4 |
| Direct Messages usability | 7 | 7 | 8 | 7 | 7 | 8 | +1 |
| Group discovery | 5 | 7 | 9 | 8 | 9 | 9 | +4 |
| Group creation | 8 | 7 | 8 | 7 | 9 | 9 | +1 |
| Group chat usability | 7 | 8 | 8 | 8 | 8 | 7 | 0 |
| Event chat discovery | 9 | 9 | 9 | 9 | 9 | 8 | -1 |
| Event chat usability | 7 | 7 | 8 | 6 | 7 | 8 | +1 |
| Message composition | 8 | 8 | 9 | 7 | 8 | 8 | 0 |
| Overall messaging intuitiveness | 6 | 7 | 8 | 8 | 8 | 8 | +2 |

Finding things improved clearly. Using a chat once it is open was already decent, and its scores moved up and down with the tester, so a point either way there means little.

Two things did not improve by the numbers. Group chat usability is where it began: the last tester missed a line saying who can read a group, which has since been added. Event chat discovery ended a point lower because the last tester's event was the ninth in a list without a search.

Round 5's own changes came after its scores. The developer checked them; no tester has.

## Before and after

| | Before | Now |
| --- | --- | --- |
| Where chats are | Events, People and Past, with groups mixed in with people | One list, newest first, with filters for Unread, Events, People, Groups and Past |
| Telling them apart | A small grey icon | A mark on the picture and a line of words: a username, "Group · 2 members", "Your event · Sat, 2 Jan" |
| Searching for a username | "No direct messages yet", even when there was a conversation | Finds the person, with or without the "@" |
| Starting a chat | A pencil that could only make a group | "New chat": a friend, a new group, or a search for somebody else |
| Sending | Appeared after two trips to the server | Appears at once, says "Sending…", then "Sent, not read yet", then "Read" |
| When sending fails | No reason given | The text goes back in the box and a message says it wasn't sent |
| When a chat can't load | "Loading…" for ever | Says so and offers to try again |
| Making a group | A grey button without a reason | Says what is missing, who is picked, and that nobody is told before the last button |
| Who can read it | Only in event chats | In all three, including whether people who join later see older messages |
| People in an event chat | "Members · 1" above two people, none of whom could be opened | "Can read and write here" and "Invited, not here yet". Each one opens, and Back returns to the list |
| Red buttons | Beside everyday ones | Red words at the end of a panel. They still ask first |

## What each round found

| Round | Tester | The main problem found |
| --- | --- | --- |
| Before | Ordinary first-time user | Searching for a friend by username finds nothing |
| 1 | About sixty, wary of phones | The New group panel jumped after adding a person |
| 2 | Busy and impatient, one hand | Groups and events look alike |
| 3 | Literal reader in a second language | Who can see a message in an event chat |
| 4 | Organiser of several groups | "Find someone else" showed the same friends |
| 5 | Parent who checks everything twice | Who can read a private conversation or a group |

Two of the developer's own changes made things worse and were taken back after round 3: a shorter note in event chats, and a chart instead of the plus.

## Checked, and how

| Tested by testers in the simulator | Checked by the developer only | Not tested |
| --- | --- | --- |
| Finding @AlyaskaTeam and writing to them | Round 5's changes | A message arriving, or being read or answered, from a second account |
| Creating a group, adding, removing and adding again before creating it | Ukrainian and the light theme | Android and smaller iPhones |
| The event chat, its people, and going back to the event | Search inside a chat | The website while signed in |
| The list, its filters and numbers | An invitation to a deleted event | A failed search, a failed send and a chat that fails to load, on screen |

- The type check shows no new errors and the web version builds.
- "Sent" means that the server stored the message. Nothing shows whether the friend's phone displayed a notification.

## Known limits

- Dates show only while scrolling. Every tester since round 1 asked for lasting dates between days. The owner of the app chose it this way.
- The app's own lines, such as "You created the group", don't name the people added. The server writes them.
- One account was available, so nothing could be tested from the friend's side.

## Test data

The rounds left six groups called "TEST M0" to "TEST M5" with only @AlyaskaTeam in them, and three messages a round marked TEST. Nothing was deleted.

## Files changed

### Event creation, round 5

`app/(tabs)/events.tsx` · `components/events/`: `AddressField`, `EmojiPicker`, `EventCard`, `FriendPicker`, `WhenPicker` (three files) · `components/ui/`: `DateTimeField` (native and web), `SearchField`, `WheelColumn` · `features/events/`: `CreateEventSheet`, `EditEventSheet`, `EventPreviewBody` · `features/events/create/`: `StepReview`, `StepWhen`, `StepWhere`, `StepWho`, `dates` · `utils/validators.ts` · `i18n/en.ts`, `i18n/uk.ts`

### Confirmation email and links

`app/(auth)/`: `_layout`, `login`, `signup` · `app/`: `_layout`, `auth-confirm`, `reset` · `features/auth/`: `CheckInbox`, `LinkNotice`, `authLink`, `useDeepLinkSession` · `components/ui/`: `Input`, `LoadingSpinner` · `hooks/useTypedText.ts` · `services/auth.service.ts` · `store/authLink.store.ts` · `supabase/templates/confirm-sign-up.html` · `README.md` · `i18n/en.ts`, `i18n/uk.ts`

### Messaging

`app/(tabs)/`: `_layout`, `chat`, `events` · `app/`: `chat/[id]`, `dm/[username]`, `group/[id]`, `group-invite/[token]`, `friends` · `components/chat/`: `ConversationRow`, `MessageBubble`, `MessageInput`, `NotificationsRow`, `RoleTag`, `RoomFailed`, `RoomHeader`, `RoomLoading`, `WhoReads` · `components/events/`: `FriendPicker`, `SearchBar` · `components/ui/`: `Chip`, `PrimaryButton` · `features/chat/`: `AddGroupMembersSheet`, `MembersSheet`, `MessageSearchSheet`, `NewChatSheet`, `NewGroupSheet` · `features/events/`: `AttendeesSheet`, `EventPreviewBody`, `create/CreatedPanel`, `create/StepWho` · `hooks/`: `useChat`, `useFriends`, `useInvitees`, `useRoomExtras`, `useSystemText` · `services/`: `groups.service`, `messages.service` · `store/chat.store.ts` · `utils/`: `format`, `pendingMessage` · `i18n/en.ts`, `i18n/uk.ts`
