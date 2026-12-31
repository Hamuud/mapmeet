# Round 5

## 1. Developer changes

Made after round 4 and before this test:

- While creating, the button beside a friend says "Add", and the line above the list says "Nothing is sent until you create the event."
- Pins sit exactly where you tap, and places are named after the building instead of the nearest big street.
- Creating or closing the form from My events returns there. The new event is marked "New" and the list scrolls to it.
- "Event chat" and "your private chat with them" are named apart.
- Delete is inside the event only. The colour mixer is folded away.
- The first attempt at this round was stopped: the time wheel showed one time and the form kept another if Done was pressed while the wheel was still turning. The wheel was replaced and the round started again with a new tester.

## 2. User testing scenarios

A new tester, playing a parent in their forties who double-checks everything and changes their mind.

- **A. Event without invitations:** completed, about 23 actions, including changing the emoji on the final check. The event was seen on the map with its padlock and on My events.
- **B. Event with a friend invited during creation:** completed, about 19 actions, including adding the friend, removing them and adding them again. The invitation was found on the event and in the private chat.
- **C. Event chat:** completed in 5 actions. The message appeared with its time and one tick, and Back returned to the event.
- **D. Abandoned event:** the app asked "Discard this event?", returned to My events, and nothing had been saved.

The database confirmed both events (private), one invitation to `@AlyaskaTeam`, one message, and nothing sent to anyone else. The tester used 113 calls instead of the 100 they were asked to keep to.

## 3. Positive feedback

- "Nothing is sent until you create the event" stands exactly where the worry comes up.
- The Next button names the next step.
- "Save and go back" after changing one thing.
- Public or private is a deliberate choice.
- The chat says who reads it.
- "Invited, no answer yet" on the event.

## 4. Negative feedback

Worst first:

1. 09:00 was filled in without saying so. It is easy to publish a wrong time.
2. The final check doesn't say that Create also sends the invitation.
3. "Tap anything to change it" wasn't true of the pin picture, and the emoji wasn't mentioned.
4. After adding a friend the search cleared and the list moved, so the next tap could land on the wrong person.
5. The time wheel was fiddly, and one swipe moved the page instead.
6. Closing the form offers no "save for later".
7. Two chats still need careful reading.
8. Small things: a stray dot before "Show on map", "Edit" shown only as an icon, a music note that can't be seen on the dark background, search boxes that don't light up.

## 5. Moments of hesitation

- "Pick one from the list below" before there was a list.
- "Your pin": whose?
- Whether people who join later see earlier messages.
- The emoji sat under "Title" on the final check.

## 6. Event creation UX evaluation

| Screen | Verdict |
|---|---|
| Name | Easy |
| Date and time | Usable with a pause |
| Place | Easy |
| Guests | Easy |
| Final check | Usable with a pause |
| Ready screen | Easy |

The next action was found at every step. Not tried by this tester: the calendar, choosing on the map, repeating, and the optional extras. Testers in earlier rounds chose on the map and opened the extras; nobody was asked to use the calendar or repeating.

## 7. Friend invitation UX evaluation

Easy to find, easy to search, and clear that the friend was added. The remaining risk was the list moving after a tap.

## 8. Chat interaction evaluation

Clear which event the chat belongs to and who reads it. Going back leads to the event.

## 9. UX scores

| Category | Before | Round 1 | Round 2 | Round 3 | Round 4 | Round 5 |
|---|---|---|---|---|---|---|
| Navigation clarity | 6 | 7 | 7 | 6 | 7 | 8/10 |
| Event creation simplicity | 5 | 9 | 8 | 8 | 8 | 8/10 |
| Step progression | 6 | 9 | 9 | 9 | 9 | 9/10 |
| Input field clarity | 4 | 7 | 8 | 7 | 7 | 7/10 |
| Visual hierarchy | 7 | 8 | 8 | 8 | 7 | 8/10 |
| Participant invitation | 3 | 9 | 9 | 8 | 8 | 9/10 |
| Social interactions | 5 | 8 | 7 | 7 | 8 | 8/10 |
| Overall intuitiveness | 5 | 8 | 8 | 8 | 8 | 8/10 |

## 10. Developer response and planned improvements

| Feedback | Response |
|---|---|
| 09:00 filled in silently | No time is assumed. The field says "Pick a time", and Next opens the wheel if you haven't |
| Create also invites | The button says "Create and invite", and the row says "Will be invited when you create it" |
| "Tap anything" | The pin picture opens the name step, and the row is called "Title and emoji" |
| The list moves | The search text stays and is selected for the next name. Added friends are listed below, so no row shifts |
| Fiddly wheel | Bigger rows, both columns turn endlessly, and tapping a number chooses it |
| "Pick one" before a list | "Searching…", then "Pick one from the list below" or "Nothing found yet" |
| "Your pin" | "How it looks on your map. Strangers won't see it." |
| Later joiners | The chat says invited friends will see it "with everything already in it" once they accept |
| Small things | Fixed: the dot, the "Edit" label, the emoji, and search boxes that light up |

**How these were checked.** The developer checked them in the simulator, not another tester, so the scores above are from before these fixes. All five steps were walked twice: in English with the dark theme, and in Ukrainian with the light theme. One more private event, "TEST R5 check", was created from My events with nobody invited: it saved with the chosen time, and Done returned to My events with the event marked "New". Its time was then changed in Edit event with the same wheel.

Not changed:

- **Save for later.** The form is five short steps, and closing it asks first.
- **The date repeated on several screens.** It reassures more than it costs.
- **The floating date in a chat.** An earlier decision by the owner.
- **Two events at the same spot overlap.** Rare outside testing.
