# Round 1

## 1. Developer changes

- All conversations are in one list, newest first, with filters for All, Events, People, Groups and Past. Each row says what it is: a username, "Group · 2 members" or "Your event · Sat, 2 Jan".
- Search covers every conversation and friends without one, with or without the "@".
- "New chat" is a labelled button that offers a friend, a new group or somebody else. It replaces a pencil that could only make a group.
- New group: friends can be searched, the people picked stay above the button, and the button says what is missing.
- A sent message appears at once with a clock, then a tick. The newest one says "Sent" or "Read" in words.
- If sending fails, the text goes back in the box with a message. A room that can't load says so and can be retried.
- The third button in the header opens the members in groups and events. An event's list separates "Can read and write here" from "Invited, not here yet", and everybody in it can be opened.
- Messages stop below the header, so nothing shows between its buttons.
- Groups announce typing. Jumping to an old search result no longer fails.

## 2. Direct Messages testing

A new tester, playing a person of about sixty who is wary of phones and reads everything.

Completed in about 17 actions. Typing @AlyaskaTeam left exactly one result. The message showed "04:36 · Sent ✓" and was still there after going back and reopening. It was not shown as read.

## 3. Groups testing

Completed in about 15 actions. @AlyaskaTeam was added, taken off and added again. The group opened with "2 members", and its member list showed the owner and @AlyaskaTeam only.

## 4. Active Event Chats testing

Completed in about 16 actions, starting from the event. The tester said correctly who can read the chat, opened @AlyaskaTeam's profile from the member list, went back to the event and reopened the chat.

## 5. Positive user feedback

- "I never got lost and no tap failed."
- One list with a line saying what each row is.
- "Sent" and "read" as words.
- The line about who can see an event's chat is "the best thing in the app".

## 6. Negative user feedback

Worst first:

1. In New group the whole panel jumped on "Add", which put another person's "Add" under the finger.
2. An event chat looked empty for a moment when reopened, and the line about who was invited was incomplete.
3. No date lines between messages from different days.
4. The old search and filter were still there on return, so conversations seemed to have vanished.
5. The tab says 9, and nothing in "All" is marked as new on the first screen.
6. Red buttons sit beside harmless ones: Delete under "Event chat", Remove and Leave in the member list.
7. The bell doesn't say what it will do.
8. The same thing in different words: "Chat" and "Chats", the viewer's own name instead of "You".

## 7. Moments of hesitation

- Looking for "New group" under Groups, where it wasn't.
- Whether to take somebody off with "Added" or with the small cross.
- "Event chat", because Delete was just below.
- "Event chat" or "See it in your private chat with them".

## 8. UX scores

| Category | Before | Round 1 |
| --- | --- | --- |
| Direct Messages navigation | 5 | 8 |
| Direct Messages usability | 7 | 7 |
| Group discovery | 5 | 7 |
| Group creation | 8 | 7 |
| Group chat usability | 7 | 8 |
| Event chat discovery | 9 | 9 |
| Event chat usability | 7 | 7 |
| Message composition | 8 | 8 |
| Overall messaging intuitiveness | 6 | 7 |

Group creation went down because of the jump, which this round's own change caused.

## 9. Developer response

Accepted: 1, 2, 4, 5, 6, 7 and 8, and all four hesitations.

Not accepted: 3. The owner of the app asked for dates that show only while scrolling, with no lines between days. That stays.

Left alone: "Owner" in a group and "Host" of an event are different roles.

## 10. Improvements implemented

- The row for picked people keeps one height, and so does the list while you search. Measured before and after a tap: no row moves.
- An event chat says "Loading…" until its messages are there, and the line about who can read it waits until it is complete. A chat that fails to load offers to try again.
- A search ends when you leave the list. A filter ends when you go to another tab.
- "Unread" is a filter with the same number as the tab, shown only while there is something unread.
- Deleting an event is a quiet line at the very end. Remove, Leave and Block are no longer red; all of them still ask first.
- The bell is now a switch called "Notifications" that says "On for this chat", in the same place as the members.
- "New group" is the first row under Groups, and the group's pictures have a heading.
- Adding people to a group says that they are in it straight away and get a notification. "Invite friends" there is now "Add friends".
- "You created this event" instead of the viewer's own name. These lines are now translated too.
- "The invitation is in your private chat with them" replaces "See it in…".
