# Final summary

Five rounds, five different testers, one flow. Every round started from the app's first screen with someone who had never seen it.

## Result

| Category | Before | After round 5 | Change |
|---|---|---|---|
| Navigation clarity | 6 | 8 | +2 |
| Event creation simplicity | 5 | 8 | +3 |
| Step progression | 6 | 9 | +3 |
| Input field clarity | 4 | 7 | +3 |
| Visual hierarchy | 7 | 8 | +1 |
| Participant invitation | 3 | 9 | +6 |
| Social interactions | 5 | 8 | +3 |
| Overall intuitiveness | 5 | 8 | +3 |

The scores come from different people with different temperaments, so a point up or down between rounds means little. The distance from the starting point is the useful part. Round 5's own fixes came after its scores and were checked by the developer, not by another tester.

## Before and after

| | Before | Now |
|---|---|---|
| Steps | Six, with pin colours second | Five: name, when, where, guests, check |
| Compulsory fields | Title, a tag, date, place | Title, start time, who can join. The date and place are suggested and easy to change |
| Main button | "Continue" | Says what comes next: "Next: place", "Create and invite" |
| Inviting | Only afterwards, behind a share icon | While creating, by name or `@username`. Nothing is sent until the event exists |
| After inviting | No trace on the event | "Invited, no answer yet: @…" on the event, on its card and in its chat |
| Place | Coordinates, results from other countries first | A named place, nearby results first, or a tap on the map that you confirm |
| Finish | The form closed | "Your event is ready", with invite, chat and map |
| Closing halfway | Everything lost without a question | Asks first |
| Events in the past | Accepted, then never shown | Can't be created |

## What each round found

| Round | Tester | The main problem found |
|---|---|---|
| Before | Ordinary first-time user | No way to invite anyone while creating |
| 1 | Ordinary first-time user | "Everyone" was already ticked |
| 2 | About sixty, wary of new apps | "See it on the map" ended on a circle with a number |
| 3 | Busy, skims | What does the friend get, and where? |
| 4 | Literal reader in a second language | Whether "Invite" sends at once |
| 5 | Parent who double-checks | A time nobody had chosen |

## Checked, and how

| Tested by testers in the simulator | Checked by the developer only | Not tested |
|---|---|---|
| All five steps, the final check and the finish screen | Round 5's fixes, including the new time wheel | Accepting an invitation on a second account |
| Inviting `@AlyaskaTeam` during and after creation | Ukrainian, and the light theme | Android |
| The event chat and the way back from it | Changing the time in Edit event | Smaller iPhones |
| Choosing on the map, extras, discarding | Finishing from My events | The website while signed in |

- The web version builds, and the type check shows no new errors.
- An invitation was counted as sent only when the event showed it and the database held it. Whether the friend's phone displayed a notification is unknown.

## Known limits

- An invitation stops working after 24 hours, even when the event is weeks away.
- Pin style is long, but only staff and Premium accounts see it.
- There is no "save for later".

## Test data

The rounds created private events whose titles start with "TEST", invitations and test messages, all with `@AlyaskaTeam` only. The testers and the developer deleted nothing.
