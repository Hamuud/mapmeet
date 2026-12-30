# Initial audit

The event creation flow as it was before this work (commit `918ee3d`), judged in two ways: by a tester who had never seen the app, and by reading the code.

**How the testing works.** Each round has two sides that don't share notes. The developer changes the app. Then a new tester, started from nothing, uses the running app in the iOS Simulator (iPhone 16 Pro Max) through screenshots, taps and typing only. The tester has no access to the code, the design notes, earlier reports or element inspection. A different tester does every round, so nobody "learns" the app.

**What the reports leave out.** This repository is public. No screenshots are kept here, and nobody is named except the designated test account, `@AlyaskaTeam`.

## 1. Developer changes

None. This is the starting point.

The flow was a six-step sheet: Basics (title, emoji), Style (pin colour and effect), Details (description, tags), When, Where, Finish (guest limit, private switch, summary).

What the code showed:

| Finding | Effect on a person |
|---|---|
| At least one tag was compulsory | The only hard stop in the flow, for the least important field |
| A tag typed but not "committed" was ignored | You see your word in the box and are told to add one |
| The Style step came second | Colours were asked before date and place |
| No way to invite anyone while creating | The step called "Decide who can come" had nobody to choose |
| Nothing after creation was called "Invite" | It was behind a share icon |
| The share panel was drawn inside the event card and cut off by its edges | Its heading and half of the friends' faces were hidden |
| "Use my location" ignored the first tap when the position wasn't known yet | A button that appears to do nothing |
| Picking a search result started the same search again | Suggestions reappeared over the answer |
| Search ignored where you are | Results in other countries came first |
| A place without a search was shown as coordinates | Numbers instead of a street |
| An event in the past got a warning but could still be created | It was saved and never appeared on the map |
| Closing the sheet discarded everything without asking | One stray swipe lost the draft |

## 2. User testing scenarios

- **A. Event without invitations:** completed, about 21 actions, two of them failed attempts to pass the tag field.
- **B. Event with @AlyaskaTeam invited:** completed, about 17 actions to create, 7 to find out how to invite, 9 to check. The invitation was real, but the event itself never showed it.
- **C. Event chat:** completed, 4 actions.

After the test, the database confirmed both events, exactly one invitation (to `@AlyaskaTeam`), exactly one message, and nothing sent to anyone else.

## 3. Positive feedback

- The orange plus button is obvious.
- The pin preview follows the title as you type.
- The date step: quick buttons for today and tomorrow, and the answer repeated in words. Rated the best step.
- The final summary, whose rows look tappable.
- The "Private" badges, and the event details at the top of the chat.

## 4. Negative feedback

Worst first, in the tester's order:

1. No way to invite anyone while creating, and nothing called "Invite" afterwards.
2. After inviting, the event shows no trace of it.
3. The tag box refuses a word that has already been typed. "Enter, comma or space commits. Backspace on empty removes the last." is not normal language.
4. The cut-off share panel, where a single tap sends with no undo.
5. "Only you can see private events. Share the link to invite others." suggests that a link is the only way.
6. Tapping an event under My events moves the map but doesn't open the event.
7. The chat doesn't say that the invited friend isn't in it.
8. Map coordinates instead of an address.
9. Wording made for designers: "Any hex colour you like", "Designer access", "#7C3AED".
10. "Accept invite" shown to the person who sent the invitation.
11. "No cap", "Standard", and "It stays on the map until an hour after it starts".

## 5. Moments of hesitation

- Two emoji pickers on one screen, with a rocket nobody had chosen.
- Scrolling the colour step to find out whether anything in it was required.
- The tag field, twice.
- "Pin dropped", when nothing had been dropped.
- On the finished event: "Tell a friend", "Share" or "1 going"?
- The direct chat opened on "Say hi" for a moment, as if the invitation had been lost.

## 6. Event creation UX evaluation

It can be completed, but one step is needless, one blocks people, and the order is wrong: how the pin looks comes before when and where the event is. The main button was always easy to find.

## 7. Friend invitation UX evaluation

The weakest area. Inviting is one tap once found, but finding it took seven actions and a guess. The panel was cut off, no `@username` was visible, and the event never confirmed that somebody had been asked.

## 8. Chat interaction evaluation

Finding the chat and sending a message was easy, and it was clear which event it belonged to. It was not clear who would read it: the tester was writing to an empty room without being told.

## 9. UX scores

| Category | Score |
|---|---|
| Navigation clarity | 6/10 |
| Event creation simplicity | 5/10 |
| Step progression | 6/10 |
| Input field clarity | 4/10 |
| Visual hierarchy | 7/10 |
| Participant invitation | 3/10 |
| Social interactions | 5/10 |
| Overall intuitiveness | 5/10 |

The testers score on fixed anchors: 10 means "my grandmother could do it without a pause", 7 small pauses, 5 "I had to stop and work it out", 3 "I nearly gave up", 1 impossible.

## 10. Developer response and planned improvements

For round 1:

- Five steps with one question each: name, when, where, who, check.
- Description, tags, guest limit and pin style become optional extras on the last screen. None can block you.
- Friends can be invited during creation, with a search by name or `@username`.
- The main button says where it leads ("Next: place") instead of "Continue".
- A finish screen says what was created and who was invited, and offers the next steps.
- The event and its chat show who was invited and hasn't answered.
- Tapping an event opens it.

**A fault that needs the owner's decision.** Someone who accepts an invitation to a *private* event is added to it but can't open it: the database lets people read only public events and their own. It was there before this work and can't be fixed in the app. A change is prepared and waits for the owner, because it touches access rules on the live database.

**Invitations expire after 24 hours**, whenever the event takes place. A proposal is in [`supabase/proposed/invites_last_until_the_event.sql`](../../supabase/proposed/invites_last_until_the_event.sql), also not applied.
