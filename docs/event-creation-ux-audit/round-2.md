# Round 2

## 1. Developer changes

- Nobody is chosen for you on the guests step. "Everyone" or "Only people I invite" is a decision, and Next says so if you haven't made it.
- The place card always says "Your event will be here", and adds "Where you are now" when that is the case.
- The title error clears as soon as the title is valid.
- The chat tabs are called "Events", "People" and "Past". A star nobody understood became the word "Host".
- The preview moved to the last step and shows the real pin. The lock on private pins was drawn white on white in dark mode and is now visible.
- "New event" button on My events. Chat comes first among an event's buttons, and Delete is no longer red there.
- Past days can't be picked, repeating is one line, extras scroll into view, and times look the same everywhere.

## 2. User testing scenarios

A new tester, playing someone around sixty who isn't comfortable with new apps.

- **A. Event without invitations:** completed, about 19 actions including looking around ("about 10 would do").
- **B. Event at a place looked up by name, with @AlyaskaTeam invited:** completed, about 17 actions.
- **C. Finding the chat again from another part of the app:** completed, about 6 actions.
- **Also tried:** Next without choosing who can join, going back, "Change" from the last step, Tags and Pin style.

The database confirmed both events (private), one invitation to `@AlyaskaTeam`, one message, and nothing sent to anyone else.

## 3. Positive feedback

- One question per screen, and the button names what comes next.
- Having to choose between "Everyone" and "Only people I invite", with a plain explanation of each. The reminder was "clear and not scary".
- "It isn't created yet. Tap anything to change it." was reassuring.
- The app says when the invitation goes out, and afterwards that it did.
- The chat says who is there.

## 4. Negative feedback

Worst first:

1. "See it on the map" ended on a circle marked "2", because another event was at the same spot.
2. "Your pin on the map. The lock means private." Would strangers see a locked pin?
3. Two chats for one event: the invitation is in the chat with the friend, and the event has its own.
4. An "Invite" button next to a sentence saying the friend is already invited.
5. "1 going" right after inviting someone.
6. The event panel has no close button.
7. The finish screen has no "Done" and doesn't say where the event can be found later.
8. On My events, Chat, Edit and Delete sit outside the cards, and the list doesn't show the place.
9. "Today" is already chosen on the date step.
10. "Safety message" is not understood.
11. Small grey text is faint, and the place in the chat heading is cut off.

## 5. Moments of hesitation

- The orange + has no words.
- The time wheel has no "Done" and covers the line that confirms the choice. The tester pressed Next "and hoped", then went back to check.
- "Search address": would the name of a park work?

## 6. Event creation UX evaluation

Name, place, guests, final check and finish were rated easy. Date and time was usable with a pause, only because of the time wheel. Tags and Pin style were hard to understand but easy to ignore.

## 7. Friend invitation UX evaluation

"This was the best part." Obvious where, easy to search, clear that the friend was added, and clear when the invitation goes out and that it did. Small remark: the friend's name appears three times after adding.

## 8. Chat interaction evaluation

Easy to find from another part of the app: the Chat page opens on Events, newest first. It was very clear which event the chat belongs to and who reads it. Two chats for one event had to be read twice.

## 9. UX scores

| Category | Before | Round 1 | Round 2 |
|---|---|---|---|
| Navigation clarity | 6 | 7 | 7/10 |
| Event creation simplicity | 5 | 9 | 8/10 |
| Step progression | 6 | 9 | 9/10 |
| Input field clarity | 4 | 7 | 8/10 |
| Visual hierarchy | 7 | 8 | 8/10 |
| Participant invitation | 3 | 9 | 9/10 |
| Social interactions | 5 | 8 | 7/10 |
| Overall intuitiveness | 5 | 8 | 8/10 |

Two scores went down. This tester was asked to be less at ease with apps than the first, so the rounds are not strictly comparable.

## 10. Developer response and planned improvements

| Feedback | Response in round 3 |
|---|---|
| Lands on a cluster | The chosen event always keeps its own named pin, and its card opens with it |
| The lock | "Your pin. Strangers won't see it." |
| Two chats | The guests step says the invitation arrives "as a message from you" |
| "Invite" next to "already invited" | "Invite more" once somebody has been asked |
| "1 going" | "Just you so far" |
| No close button | Added to the event panel |
| No "Done" on the finish screen | Added, with "You can always find it under Events." |
| Buttons outside the cards, no place | Inside the cards, with the place shown |
| "Safety message" | A full line: "Let a friend know where you'll be" |
| Time wheel | The calendar and the wheel open inside the step with a Done button, and no longer cover the confirmation |
| The + without words | "New event" |
| "Search address" | "Place or address" |
| Tags | A plain example and a sentence saying what they are for |
| Name three times | The search clears once someone is picked |

Not changed: "Today" stays chosen. Asking for a day that is usually right adds a tap for everybody, and the date is repeated in words on that step and again on the last one. The colour code in Pin style is only offered to designer and owner accounts, like the one used for testing.
