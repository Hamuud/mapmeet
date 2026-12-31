# Round 2

## 1. Developer changes

- The New group panel keeps still when somebody is added. Measured before and after a tap: no row moves.
- "Unread" is a filter with the same number as the tab. A search ends when you leave the list, and a filter ends when you go to another tab.
- An event chat says "Loading…" until its messages are there. If it can't load, it offers to try again.
- The bell became a switch called "Notifications", in the same panel as the members.
- "New group" is the first row under Groups.
- Delete, Remove, Leave and Block are quiet, away from everyday buttons, and still ask first.
- The app's own lines say "You" instead of the viewer's name, and are translated.
- Adding people to a group says that they are in it straight away and get a notification.

## 2. Direct Messages testing

A new tester, playing somebody busy and impatient who uses one hand.

Completed in about 16 actions. Typing @AlyaskaTeam left exactly one result. The message showed "04:50 · Sent ✓" and the conversation moved to the top of the list. It was not shown as read. Picking @AlyaskaTeam under "New chat" opened the conversation that already existed.

## 3. Groups testing

Completed in about 17 actions. @AlyaskaTeam was added, taken off and added again. The group opened with "2 members", and its panel showed the owner and @AlyaskaTeam only.

## 4. Active Event Chats testing

Completed in about 17 actions. The chat was opened from the event's card, from the event itself and from the list. The tester said correctly who can read it, and opened @AlyaskaTeam's profile from the member list.

## 5. Positive user feedback

- "I never got lost and no tap did something I didn't expect."
- The three kinds "feel like one app: same list, same message box, same Sent".
- "Add", "Added" and the cross are obvious, and "the panel stayed still".
- Event chats are "the best explained of the three".

## 6. Negative user feedback

Worst first:

1. No lasting dates between messages from different days, and the floating date covers text while it shows.
2. Groups and events look nearly the same in "All". Only a small grey line tells them apart.
3. The title opens the members in a group but the event in an event chat.
4. The line about people being added straight away disappears once somebody is added, "which is when it matters".
5. "Create group" looks ready while the form is empty.
6. The number 9 doesn't say whether it means messages or conversations.
7. Several wordings for one action: "Invite friends", "Invite more", "Invite more friends".
8. The note about who can read an event chat stays large after the first message.
9. Going back from a person's profile leads to the chat, not to the member list.

## 7. Moments of hesitation

- Over the 9, because no row on the first screen of "All" was marked as new.
- Over whether the group's title and its members button do different things. They don't.
- At the top of an event chat, where they do.

## 8. UX scores

| Category | Before | Round 1 | Round 2 |
| --- | --- | --- | --- |
| Direct Messages navigation | 5 | 8 | 9 |
| Direct Messages usability | 7 | 7 | 8 |
| Group discovery | 5 | 7 | 9 |
| Group creation | 8 | 7 | 8 |
| Group chat usability | 7 | 8 | 8 |
| Event chat discovery | 9 | 9 | 9 |
| Event chat usability | 7 | 7 | 8 |
| Message composition | 8 | 8 | 9 |
| Overall messaging intuitiveness | 6 | 7 | 8 |

## 9. Developer response

Accepted: 2, 4, 5, 7, 8 and 9.

Not accepted: 1. The owner of the app asked for dates that show only while scrolling, with no lines between days.

Left alone: 3, because an event has a page of its own to open and a group doesn't. 6, because the "Unread" filter answers it in one tap.

The developer also went through parts no tester had tried, and found that chat search said "Nothing found" when it had failed, listed the app's own lines as messages from "?", and didn't show which message had been picked.

## 10. Improvements implemented

- Groups carry a small people mark on their picture and events a calendar mark. People have round pictures and no mark.
- The line about being added straight away is always visible, in New group and in Add friends.
- "Create group" and "Add" look unfinished until they can work. A tap still says what is missing.
- "Invite friends" is the wording on the event and after creating one. The note in the chat has a short "Invite".
- After your first message, the note about who can read an event chat shrinks to a short line.
- Back from a person's profile returns to the member list, in events and groups.
- Chat search has a title and a close button, marks the message you picked for a moment, says when it is too old to jump to, and says when the search failed.
- The app's own lines are left out of search results.
- The button beside the message box shows a poll, because a poll is all it makes.

Checked in the simulator by the developer: the marks, the short note, going back to the member list of an event and of a group, New group, Add friends, and picking an old message from a search. The list, an event chat, its member list and New group were also checked in Ukrainian and in the light theme.

Not checked on screen: a failed search, and a message too old to jump to.
