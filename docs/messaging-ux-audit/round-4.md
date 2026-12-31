# Round 4

## 1. Developer changes

- One note in an event chat, before and after the first message, that says who can read it and what the people invited have to do.
- While nobody else could read an event chat, the newest message said "In the chat" and not "Sent".
- New group and Add friends say that nobody is told before the last button, and what is still missing.
- The number on Chats and on "Unread" counts conversations. The number on a row counts its messages.
- The plus is back beside the message box.
- "Find someone else" comes after the friends.
- Remove, Leave and Block are red words without a red button.
- Dates older than a week are written "10 Nov". Invitations keep their place while loading and say why they no longer work.

## 2. Direct Messages testing

A new tester, playing an organiser of several groups who cares about never writing to the wrong people.

Completed in about 19 actions, looking around included. The message showed "05:10 · Sent ✓". It was not shown as read.

## 3. Groups testing

Completed in about 15 actions. @AlyaskaTeam was added, taken off and added again. The group opened with "2 members", and its panel showed the owner and @AlyaskaTeam only.

## 4. Active Event Chats testing

Completed in about 18 actions, starting from an event nobody had been invited to. The tester said correctly that only the host could read it, went back to the event at the same place, reopened the chat and saw it at the top of the list.

## 5. Positive user feedback

- Groups are "the best part of the app". The line about when people are told "is exactly what I worry about".
- "Never got stuck." Back from an event chat led to the same event at the same place.
- The event chat is "impossible to miss", and "Can read and write here · 1" is "a very clear answer".
- "All three kinds share one list, one writing bar and one layout."

## 6. Negative user feedback

Worst first:

1. "Find someone else" opens "Friends" with the same people as before. Back from there doesn't return to "New chat".
2. On that page the icon for ending a friendship sits right beside the one for writing.
3. No lasting dates between old messages, and the floating date covers text.
4. Different words for one thing: "Sent ✓", "✓", "In the chat ✓", "read 19:47". Nothing says "not read".
5. An event chat doesn't say whether people who join later see what was written before.
6. The unread conversation is not on the first screen of "All".
7. Every group has the same picture unless it is changed, and nothing says that a photo is possible.
8. Inside a group nothing says "Group". The search hint doesn't mention groups.
9. The microphone takes the arrow's place after sending, so a double tap could start a recording.

## 7. Moments of hesitation

- On the "Friends" page after "Find someone else".
- Over whether a tick means sent, delivered or read.
- At "In the chat ✓", wondering whether the message had gone out.

## 8. UX scores

| Category | Before | Round 1 | Round 2 | Round 3 | Round 4 |
| --- | --- | --- | --- | --- | --- |
| Direct Messages navigation | 5 | 8 | 9 | 8 | 8 |
| Direct Messages usability | 7 | 7 | 8 | 7 | 7 |
| Group discovery | 5 | 7 | 9 | 8 | 9 |
| Group creation | 8 | 7 | 8 | 7 | 9 |
| Group chat usability | 7 | 8 | 8 | 8 | 8 |
| Event chat discovery | 9 | 9 | 9 | 9 | 9 |
| Event chat usability | 7 | 7 | 8 | 6 | 7 |
| Message composition | 8 | 8 | 9 | 7 | 8 |
| Overall messaging intuitiveness | 6 | 7 | 8 | 8 | 8 |

## 9. Developer response

Accepted: 1, 2, 4, 5, 8 and 9, and the photo in 7.

Not accepted: 3. The owner of the app asked for dates that show only while scrolling, with no lines between days.

Left alone: 6. The list is in order of the latest message, so something new arrives at the top. Here it was weeks old, under conversations the tests had just created, and "Unread" finds it in one tap. The same picture for every new group in 7: a picture picked by chance would say something about the group that nobody meant.

## 10. Improvements implemented

- "Find someone else" opens a page called "Find someone" with the keyboard ready and a line saying what to type and what happens next. Back returns to "New chat".
- On the Friends page, writing to somebody is a button that says "Message".
- The newest message says "Sent, not read yet" in every kind of chat, until it says "Read". "In the chat" is gone.
- An event chat with nobody invited says "Whoever joins later can read everything written here."
- The line under a group's name says "Group · 2 members". The search hint says "Name, @username, group or event".
- New group says that a photo can be used later.
- The microphone ignores a tap for a moment after sending.
- "Nobody found" and the hint before a search stay above the keyboard.

Checked in the simulator by the developer: Find someone and going back from it, the Friends page, the event chat's note and the new words on a message. Not checked on screen: the microphone's pause, because a check would record sound.
