# Round 3

## 1. Developer changes

- On iPhone the calendar and the time wheel open inside the step with a Done button. They no longer cover the line that confirms the choice. Minutes go in steps of five.
- The map's + became "New event".
- The finish screen has "Done" and says "You can always find it under Events."
- "See it on the map" opens the event's own card, and the chosen event keeps its own named pin even where several share a spot.
- The event panel has a close button, says "Just you so far" instead of "1 going", and "Invite more friends" once somebody has been asked.
- On My events the buttons sit inside each card, and the card shows the place.
- "Your pin. Strangers won't see it." replaces the sentence about the lock.
- "Place or address", an example and a purpose for tags, and a full line instead of "Safety message".

## 2. User testing scenarios

A new tester, playing someone busy and impatient who skims instead of reading. Two routes were new in this round.

- **A. Event without invitations, tomorrow at 18:30:** completed, about 17 actions, 6 of them on the time wheel.
- **B. Place chosen by pointing at the map, friend invited after the event existed:** created in about 11 actions and invited in 8. The tester could not find where the friend would see the invitation.
- **C. Event chat:** completed in 4 actions.
- **Also tried:** changing the title from the last step, and closing a half-finished form and carrying on. Both worked.

The database confirmed both events (private), one invitation to `@AlyaskaTeam`, one message, and nothing sent to anyone else. The tester used about 100 calls instead of 90.

## 3. Positive feedback

- One question per screen, and the button names what comes next.
- The full date and time are repeated in one line while they change.
- Fixing something at the end doesn't mean walking through every step again.
- The event says who was invited and that they haven't answered.
- The chat says plainly who can read it.

## 4. Negative feedback

Worst first:

1. After "Invited", nothing says what the friend gets or where.
2. The Events list still says "Just you so far" after inviting. "From the list I'd think the invite had failed."
3. The title lost a letter each of the three times it was typed.
4. A sent message vanished for a second or two before it appeared.
5. "You get moved around." Opening an event from Events leads to the map, and going back from the chat leads to a bare map.
6. Pointing at the map takes the first tap as final, with nothing to check.
7. "Joined" lists the same events as "Created".
8. After Done, the new event was hidden in a circle marked "3".
9. The chat heading ends in "Just you…", and the last step is cut off by the buttons.
10. "Private" is a different word from the "Only people I invite" they had chosen.

## 5. Moments of hesitation

- With the time wheel open there are three buttons: Done, Back and Next.
- While choosing on the map, "New event" and the tabs were still there, and a pin already said "New event here". Was it already done?
- Next on the guests step without choosing.

## 6. Event creation UX evaluation

Name, place, final check and finish were easy. Date and time, choosing on the map, and guests were usable with a pause.

## 7. Friend invitation UX evaluation

Obvious once the event is open, and quick to do. Two gaps: nothing warns that Invite sends at once, and the rows move while you search, so a button can slide away under the finger.

## 8. Chat interaction evaluation

Easy to find, and very clear about who reads it. The late message and the way back were the problems.

## 9. UX scores

| Category | Before | Round 1 | Round 2 | Round 3 |
|---|---|---|---|---|
| Navigation clarity | 6 | 7 | 7 | 6/10 |
| Event creation simplicity | 5 | 9 | 8 | 8/10 |
| Step progression | 6 | 9 | 9 | 9/10 |
| Input field clarity | 4 | 7 | 8 | 7/10 |
| Visual hierarchy | 7 | 8 | 8 | 8/10 |
| Participant invitation | 3 | 9 | 9 | 8/10 |
| Social interactions | 5 | 8 | 7 | 7/10 |
| Overall intuitiveness | 5 | 8 | 8 | 8/10 |

Navigation fell because this tester took routes nobody had tried before: inviting afterwards and choosing on the map.

## 10. Developer response and planned improvements

| Feedback | Response in round 4 |
|---|---|
| What does the friend get? | The invite screen says "It arrives as a message from you" before, and where it is afterwards. The event links to the chat that holds it |
| The list ignores invitations | Each card shows who hasn't answered yet, and has an Invite button |
| Lost letters | Not reproduced in five attempts, so the cause is not proven. The app no longer writes the title back into the field on every keystroke, which is the one way it could happen |
| Late message | Shown the moment you send it |
| Moved around | An event opens on the page you are on. Back from its chat returns to it |
| First tap is final | A tap moves the pin. The place is named below, with "Use this place" |
| "New event" and tabs while choosing | Hidden |
| "Joined" repeats "Created" | Your own events are no longer in it |
| New event hidden in a circle | It keeps its own pin until you open something else |
| Cut-off heading | Shortened; the line above the message box already says who is there |
| "Private" | "Invite only" |
| Rows move while searching | The list keeps its height |
| Safety line | "For your safety: tell a friend where you'll be" |

Not changed: Done under the time wheel stays, because round 2 asked for it and Next works without it.
