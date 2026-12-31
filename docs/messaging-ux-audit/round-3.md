# Round 3

## 1. Developer changes

- Groups carry a people mark on their picture and events a calendar mark.
- The line about people being added straight away stays visible while picking. "Create group" and "Add to group" look unfinished until they can work.
- The note about who can read an event chat shrinks to a short line after the first message.
- Back from a person's profile returns to the member list.
- One wording, "Invite friends", on the event and after creating one.
- Chat search has a title, marks the message picked, and says when it failed or when the message is too old to jump to.
- The button beside the message box shows a chart instead of a plus, because a poll is all it makes.

## 2. Direct Messages testing

A new tester, playing somebody whose first language isn't English and who reads every word literally.

Completed in about 18 actions, about 6 of them to find the person, write and send. The message showed a clock, then "05:01 · Sent ✓". It was not shown as read.

## 3. Groups testing

Completed in about 16 actions. @AlyaskaTeam was added, taken off and added again. The group opened with "2 members", and its panel showed the owner and @AlyaskaTeam only.

## 4. Active Event Chats testing

Completed in about 17 actions, starting from the event. The tester said correctly who can read the chat and who has not answered, opened @AlyaskaTeam's profile, went back to the event and found the same chat in the list.

## 5. Positive user feedback

- "I never got stuck and no tap failed."
- Search finds the person at once and clears itself afterwards.
- "Sent" and "read" are words with times.
- "Event chat" is a big button with words, and "Only you can read this" is "the most useful sentence I saw".

## 6. Negative user feedback

Worst first:

1. "Sent ✓" next to "Only you can read this". Sent to whom?
2. "Everyone you add is in the group straight away" sounds as if "Add" tells people at once. The tester was afraid to try it.
3. No dates between old messages. The floating date and the round arrow cover text.
4. Icons without words, the chart beside the message box worst of all.
5. "Waiting for @AlyaskaTeam" doesn't say what they must do, or whether they will see earlier messages. "Invite" beside it reads as if they had to be invited again.
6. The 9 was one conversation with nine messages, not nine conversations.
7. "Block" looks as calm as "Open profile", and "Leave group" as calm as "Add friends".
8. "10/11/2026" can be read two ways.
9. "This invite is no longer available" doesn't say why, and invitations that load late move the messages.

## 7. Moments of hesitation

- Before the first "Add", because of the sentence about being in straight away.
- In "New chat", between "Find someone else" and the search below it.
- Before writing in the event chat, not knowing whether it had any purpose.

## 8. UX scores

| Category | Before | Round 1 | Round 2 | Round 3 |
| --- | --- | --- | --- | --- |
| Direct Messages navigation | 5 | 8 | 9 | 8 |
| Direct Messages usability | 7 | 7 | 8 | 7 |
| Group discovery | 5 | 7 | 9 | 8 |
| Group creation | 8 | 7 | 8 | 7 |
| Group chat usability | 7 | 8 | 8 | 8 |
| Event chat discovery | 9 | 9 | 9 | 9 |
| Event chat usability | 7 | 7 | 8 | 6 |
| Message composition | 8 | 8 | 9 | 7 |
| Overall messaging intuitiveness | 6 | 7 | 8 | 8 |

Each round has a different tester, and this one was asked to take words literally, so part of the drop is the reader. Two drops were caused by this round's own changes: the short note left out what people had found useful, and the chart icon was harder to understand than the plus.

## 9. Developer response

Accepted: 1, 2, 5, 6, 7, 8, 9, and the chart in 4.

Not accepted: 3. The owner of the app asked for dates that show only while scrolling, with no lines between days.

Left alone: the other icons in 4, which are the usual ones for a microphone, members and more, and carry names for screen readers.

## 10. Improvements implemented

- One note for an event chat, before and after the first message: "Only you are here so far. @name can read all of this after accepting your invitation." It has an "Invite" button only while nobody has been invited.
- While nobody else can read an event chat, the newest message says "In the chat" and not "Sent".
- "Nobody is told until you press “Create group”. Then they are in the group and get a notification." The same line, with its own button, is in Add friends. Below the list it says what is still missing.
- The number on Chats and on "Unread" counts conversations. The number on a row counts its messages.
- The plus is back beside the message box.
- "Find someone else" comes after the friends and says "Not friends yet?".
- Remove, Leave and Block are red words without a red button, at the end of their panels.
- Dates older than a week are written "10 Nov".
- An invitation that is gone says that the event may have been deleted. One that couldn't be loaded says so and can be tried again. Cards keep their place while loading and don't load twice.

Checked in the simulator by the developer: the list and its numbers, New chat, an event chat, a group's panel, Add friends, and an invitation that is gone. Not checked on screen: an invitation that fails to load, and Block in its new colour.
