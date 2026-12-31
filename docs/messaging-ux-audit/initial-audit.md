# Messaging: initial audit

31 December 2026. The state of direct messages, groups and event chats before
round 1.

Two independent views: the developer read the code and the screens; a tester
who had never seen the app used it in the iOS Simulator (iPhone 16 Pro Max).
The tester was given a goal and a friend's username, @AlyaskaTeam, and nothing
about how the app works.

## 1. Where things were

| Conversation | Found under | Started from | Who is in it |
| --- | --- | --- | --- |
| Direct message | Chat → People | A profile, or You → Friends | Header, opens the profile |
| Group | Chat → People, mixed in | A pencil icon on Chat | Tap the group's name |
| Event chat | Chat → Events, then Past | The event, or its card | People icon in the header |

All three use the same bubbles, message box and header.

## 2. Developer audit

| Finding | Effect |
| --- | --- |
| Nothing on the Chat screen starts a direct message | People have to leave Chat to write to somebody |
| Search looked at one tab at a time and took "@" literally | A friend's username, typed as given, finds nothing |
| Search with no result showed "No direct messages yet" | Untrue |
| Help text said "Tap +", and there is no + | A dead end |
| A direct or group message appeared only after two round trips | Looks lost, so it is sent twice |
| If the refresh after sending failed, the text came back as unsent | It is sent twice |
| A failed send gave no reason | Nobody knows what happened |
| A room that could not load stayed on "Loading…" | No way forward |
| Groups never announced that somebody was typing | Works in the other two |
| Jumping to an old search result could throw an error | The app shows an error screen |
| Polls showed as an empty line in the list for people and groups | Looks like an empty message |
| Group previews did not say who wrote | The list can't be read at a glance |
| "Create group" stayed grey without saying why | A dead end |

## 3. Tester's journey

| Scenario | Completed | Actions |
| --- | --- | --- |
| A. Direct message | Yes, after detours | about 24, where 6 would do |
| B. Group | Yes | about 13 |
| C. Event chat | Yes, except opening a participant | about 20 |

### Direct messages

- **Good:** the Chat tab is obvious; sending feels instant; "read" with a time
  beats coloured ticks; the button back to the newest message.
- **Bad:** searching for @AlyaskaTeam said "No direct messages yet", though the
  conversation was there. The pencil makes a group and nothing else.
- **Confusing:** "15:52 · read 11:46" looks read before it was sent. The single
  tick is never explained.
- **Hesitated:** after the failed search, "I thought I had the wrong person".

### Groups

- **Good:** one short panel, a live count of who is picked, and straight into
  the new group.
- **Bad:** the word "Groups" is nowhere on the screen. The grey button does not
  explain itself. The panel has no close button.
- **Confusing:** a star beside a name; a group is told from a person by a small
  grey icon.
- **Hesitated:** finding who is in the group, as nothing suggests that its name
  can be tapped.

### Event chats

- **Good:** the best explained of the three. The way in is on the event, and
  the line about who can read it "answered my question before I asked".
- **Bad:** people in the member list can't be opened.
- **Confusing:** "Members · 1" above two people.
- **Hesitated:** whether an invited friend can read the chat. The line settled it.

### Everywhere

The third button in the header does something different in each kind of room.
Scraps of messages show between the header's buttons. Grey numbers count
conversations and orange ones count messages, side by side.

## 4. Scores before

| Category | Score |
| --- | --- |
| Direct Messages navigation | 5 |
| Direct Messages usability | 7 |
| Group discovery | 5 |
| Group creation | 8 |
| Group chat usability | 7 |
| Event chat discovery | 9 |
| Event chat usability | 7 |
| Message composition | 8 |
| Overall messaging intuitiveness | 6 |

10 means a grandmother could do it without a pause, 7 means small pauses, 5
means stopping to work it out.

## 5. Rules for every round

- A new tester each time, with a different character, who sees neither the code
  nor earlier reports.
- They use the app only as a person can: looking, tapping, swiping, typing.
- @AlyaskaTeam is the only person written to or added. One group and three
  messages a round, each marked TEST.
- Nothing is deleted, and no other conversation is opened.

## 6. Limits

- One account is available, so a message arriving, being read or being answered
  can't be tested from the other side.
- The tester can't judge the keyboard well: the test tool hides it after typing.
