# Round 1

## 1. Developer changes

- Six steps became five, with one question each: name, when, where, who, check.
- The colour step is gone. Description, tags, guest limit and pin style are optional extras on the last screen, and none of them can block you.
- Friends can be invited during creation, searched by name or `@username`. Nothing is sent until the event is created.
- The main button says where it leads: "Next: place", "Next: guests", "Create event".
- The place is a street or a venue, not coordinates. Search looks near you first.
- The last step is a summary. "Change" opens one step and "Save and go back" returns.
- A new finish screen, "Your event is ready", shows who was invited and offers the next steps.
- The event says "Invited, no answer yet: @…" and has large "Invite friends" and "Chat" buttons. Its chat says who will see the messages.
- Events in the past can't be created, and closing a half-finished event asks first.
- Tapping an event under My events opens it.

## 2. User testing scenarios

A new tester, first contact with the app, iPhone 16 Pro Max simulator.

- **A. Event without invitations:** completed, 21 actions (about 15 without detours), 3 to check.
- **B. Event with @AlyaskaTeam invited:** completed, 21 actions (about 17 without detours), 6 to check.
- **C. Event chat:** completed, 4 actions.
- **Also tried:** going back a step, changing an answer from the last screen, opening an optional extra.

The database confirmed both events (private), one invitation to `@AlyaskaTeam`, one message, and nothing sent to anyone else.

## 3. Positive feedback

- One question per screen, and buttons that name the next step.
- The summary, with "Save and go back" after a change.
- Plain sentences about the invitation and about who can see the event.
- The chat says who is in it.
- Pressing Next without a name gives a clear message.

## 4. Negative feedback

Worst first:

1. "Everyone" is ticked by default. Someone who only wants to invite friends could publish a place and time to strangers.
2. The place screen doesn't say that the current location is already the chosen one.
3. The title error stays red after the title has been typed.
4. The chat tabs "Active", "Direct" and "Archive" are unclear, and the star next to event chats isn't explained.
5. The preview shows an orange pin, but the real one looks different and has an unexplained white dot.
6. No way to create an event from the My events screen.
7. Smaller: a red "Delete" under every event but no chat button; an unlabelled arrow on event cards; "Safety message"; past days not greyed out; two different time formats; a direct chat that looks empty for a moment.

## 5. Moments of hesitation

- The calendar has no "Done" button. Going on with it open worked.
- "All set" on the last step: was the event already created?
- "Invite" sounds immediate until you read the line below.
- Which chat tab holds the invitation.

## 6. Event creation UX evaluation

Short and easy to follow. Name, date, guests and summary were rated easy, and the place step usable with a pause. The remaining risk is a default, not a layout: public unless you notice.

Felt unnecessary: four repeat choices on the date screen, and the full colour mixer in Pin style, which opened below the visible area.

## 7. Friend invitation UX evaluation

"This was the best part." The step was obvious, the search found the right person, it was clear that they had been added and when the invitation would go out. Finding the invitation again later was harder, because of the chat tab names.

## 8. Chat interaction evaluation

Easy to reach from the finish screen and from the event. Who reads the chat was "very clear". Open question for the tester: does the friend see messages sent before they accept?

## 9. UX scores

| Category | Before | Round 1 |
|---|---|---|
| Navigation clarity | 6 | 7/10 |
| Event creation simplicity | 5 | 9/10 |
| Step progression | 6 | 9/10 |
| Input field clarity | 4 | 7/10 |
| Visual hierarchy | 7 | 8/10 |
| Participant invitation | 3 | 9/10 |
| Social interactions | 5 | 8/10 |
| Overall intuitiveness | 5 | 8/10 |

## 10. Developer response and planned improvements

| Feedback | Response in round 2 |
|---|---|
| "Everyone" ticked by default | Nothing is ticked. You choose, and Next says so if you haven't |
| Is the current location chosen? | The card always says "Your event will be here", and adds "Where you are now" |
| Sticky title error | Clears as soon as the title is valid |
| Chat tab names, star | "Events", "People", "Past". The star became the word "Host" |
| Preview doesn't match | The preview moved to the last step and shows the real pin, with its lock. The white dot was a fault: the lock was drawn white on white in dark mode |
| No create button on My events | "New event" at the top |
| Red Delete, no chat, arrow | Chat comes first, Delete is quiet, and the arrow is the usual "opens" arrow |
| Past days, time formats, empty chat | Past days can't be picked, one time format everywhere, and a loading sign |
| Repeat choices | One line, "Just once", with "Change" |
| Pin style opens out of sight | Extras scroll into view when opened |
| "All set" | "Check your event. It isn't created yet." |

Not changed: "Safety message" (watching whether others stumble), and the date heading in chats, which follows an earlier decision by the owner.
