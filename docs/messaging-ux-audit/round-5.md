# Round 5

## 1. Developer changes

- "Find someone else" opens a search called "Find someone", with the keyboard ready. Back returns to "New chat".
- Writing to somebody on the Friends page is a button that says "Message".
- The newest message says "Sent, not read yet" until it says "Read".
- An event chat with nobody invited says that whoever joins later can read everything written there.
- "Group · 2 members" under a group's name. The search hint mentions groups and events.
- The microphone ignores a tap for a moment after sending.

## 2. Direct Messages testing

A new tester, playing a parent who checks everything twice.

Completed in about 21 actions, many of them looking around; the tester put the shortest way at about 5. The message went from a clock to "05:18 · Sent, not read yet ✓". It was not seen as read.

## 3. Groups testing

Completed in about 14 actions. @AlyaskaTeam was added, taken off and added again, and was the only name shown before "Create group". The panel then listed the owner and @AlyaskaTeam.

## 4. Active Event Chats testing

Completed in about 16 actions, with an event @AlyaskaTeam had been invited to. The tester said correctly that only the host could read it so far, opened @AlyaskaTeam's profile from the list of people, came back to the same list, went back to the event and opened the chat again.

## 5. Positive user feedback

- "No tap failed or did something alarming, and I was never lost."
- "Sent, not read yet" is "exactly what I want to know, in plain words".
- "Nobody is told until you press “Create group”" is "the best sentence in the app".
- Picking a friend under "New chat" opened the conversation that was already there.
- Event chats have "the clearest answer to who can read this".
- All three kinds "sit in one list and look and work the same inside".

## 6. Negative user feedback

Worst first:

1. Only event chats say who can read them. Private conversations and groups don't.
2. No lasting dates between old messages. The floating date covers text while it shows.
3. "Sent, not read yet" in an event chat with nobody else in it sounds as if somebody has received it.
4. The top of an event chat never says "event". The button is "Chat" in one place and "Event chat" in another.
5. "Share invite link" doesn't say whether whoever joins can read older messages.
6. The button at the top right is three dots in one kind of chat and two people in the others.
7. The number on Chats counts conversations, the one on a row counts messages.
8. The arrow beside a person's name looks like a menu and opens a page.
9. A new group says "You created the group", not who was added.

## 7. Moments of hesitation

- At the clock on a message being sent, which has no words.
- Checking whether anybody else can read a private conversation.
- Before "Create group", to read the names again.
- At "Remove", in red right beside the person.

## 8. UX scores

| Category | Before | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
| --- | --- | --- | --- | --- | --- | --- |
| Direct Messages navigation | 5 | 8 | 9 | 8 | 8 | 9 |
| Direct Messages usability | 7 | 7 | 8 | 7 | 7 | 8 |
| Group discovery | 5 | 7 | 9 | 8 | 9 | 9 |
| Group creation | 8 | 7 | 8 | 7 | 9 | 9 |
| Group chat usability | 7 | 8 | 8 | 8 | 8 | 7 |
| Event chat discovery | 9 | 9 | 9 | 9 | 9 | 8 |
| Event chat usability | 7 | 7 | 8 | 6 | 7 | 8 |
| Message composition | 8 | 8 | 9 | 7 | 8 | 8 |
| Overall messaging intuitiveness | 6 | 7 | 8 | 8 | 8 | 8 |

## 9. Developer response

Accepted: 1, 3, 4, 5 and 8, and the clock.

Not accepted: 2. The owner of the app asked for dates that show only while scrolling, with no lines between days.

Left alone: 6, because three dots lead to things you can do with one person, and two people lead to a list. 7, as explained in round 3. 9, because those lines are written by the server, and changing them means changing the live database.

"Who can read a group" was checked against the database's rules before it was written: every member can read every message, including those from before they joined.

No further round: nobody got stuck, and no score is below 7. What is left is either the owner's choice or small.

## 10. Improvements implemented

- A private conversation says "Only you and … are in this chat", at its start and in its panel.
- A group says "Only members can read this group. Anyone added later sees everything written here", at its start and right above "Add friends" and "Share invite link". Add friends says it too.
- With nobody else in an event chat, the newest message says "Sent, nobody else is here yet".
- The top of an event chat says "Your event" or "Event", then when, as the list does. The place moved into the event's panel, one tap away.
- The button is "Event chat" everywhere.
- A message on its way says "Sending…" beside the clock.
- The arrow beside a person's name points sideways, because it opens a page.

Checked in the simulator by the developer, in English and dark: all of these except "Sending…", which is gone too quickly to catch. The event chat, the group, its panel, Find someone and Friends were also checked in Ukrainian and in the light theme. No tester has seen these changes.
