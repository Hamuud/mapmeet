# Round 4

## 1. Developer changes

- An event opens on the page you are on. Back from its chat returns to it, and the address has "Show on map".
- Each card on My events has Invite and Chat, and shows who hasn't answered yet.
- "Joined" no longer repeats the events you created.
- Choosing on the map is its own screen: a tap moves the pin, the place is named below, and "Use this place" confirms it.
- The invite screen says that Invite sends at once, and its list keeps its height while you search.
- A sent message appears immediately.
- A new event keeps its own named pin after Done.
- "Invite only" replaces "Private".
- The title field no longer has its text written back on every keystroke.

## 2. User testing scenarios

A new tester, playing someone who reads English slowly and literally, and worries about who can see what.

- **A. Event without invitations, the day after tomorrow, place chosen on the map after changing their mind:** completed, about 16 actions.
- **B. Started from My events, place found by name, description added, friend invited during creation:** completed, about 17 actions. The invitation was found on the event and in the private chat.
- **C. Event chat:** completed in about 5 actions.

The database confirmed both events (private), one invitation to `@AlyaskaTeam`, one message, and nothing sent to anyone else. The tester used 104 calls instead of 90. They could not check as a stranger that the event is hidden; no second account was used.

## 3. Positive feedback

- "Tap the map where it will be" and "Not quite right? Tap somewhere else to move it" were called excellent.
- "It isn't created yet. Tap anything to change it." is what a nervous person needs.
- Who can join must be chosen; it is never decided for you.
- The chat says who will read it.
- All text appeared exactly as typed.

## 4. Negative feedback

Worst first:

1. "+ Invite" doesn't say beforehand that nothing is sent yet.
2. "Invite only" on the finished event is a different phrase again, and tapping it explains nothing.
3. Two search results with the same name and no way to choose.
4. While a new place was being typed, the card above still named the old one, and Next would have accepted it.
5. "Chat" and "your chat" are easy to mix up.
6. In pin style, purple looks chosen when nothing is.
7. The new event isn't marked in the list.
8. A tap on one building was named after the next street, and the pin's dot landed below the finger.
9. A bin on every card is worrying.
10. Starting from My events ends on the map.

## 5. Moments of hesitation

- "Where you are now": does this show people where I am?
- A green tick beside a date they hadn't chosen.
- "You count as one of them" needed a second reading.
- Tags for an event nobody else can see.

## 6. Event creation UX evaluation

Name, date and time, choosing on the map, final check and finish were easy. Place by name and guests were usable with a pause. Pin style was hard; only staff and Premium accounts see it.

## 7. Friend invitation UX evaluation

Obvious where, easy to search, very clear that the friend was added. The reassurance that nothing is sent yet came one tap too late.

## 8. Chat interaction evaluation

Very clear which event the chat belongs to and who reads it. Going back led to the event on the map: sensible, but not where they had started.

## 9. UX scores

| Category | Before | Round 1 | Round 2 | Round 3 | Round 4 |
|---|---|---|---|---|---|
| Navigation clarity | 6 | 7 | 7 | 6 | 7/10 |
| Event creation simplicity | 5 | 9 | 8 | 8 | 8/10 |
| Step progression | 6 | 9 | 9 | 9 | 9/10 |
| Input field clarity | 4 | 7 | 8 | 7 | 7/10 |
| Visual hierarchy | 7 | 8 | 8 | 8 | 7/10 |
| Participant invitation | 3 | 9 | 9 | 8 | 8/10 |
| Social interactions | 5 | 8 | 7 | 7 | 8/10 |
| Overall intuitiveness | 5 | 8 | 8 | 8 | 8/10 |

## 10. Developer response and planned improvements

| Feedback | Response in round 5 |
|---|---|
| Does "+ Invite" send now? | While creating, the button says "Add". The line above the list says "Nothing is sent until you create the event." |
| "Invite only" | An opened event says "Only people you invite can see this" |
| Identical results | Places that read the same and lie within a kilometre are shown once |
| Old place while searching | The card says "Pick one from the list below", and Next asks you to finish or clear the search |
| "Chat" and "your chat" | "Event chat" and "See it in your private chat with them". The finish screen links to it as well |
| Pin style | The colour mixer is folded behind "Mix your own colour" |
| New event not marked | Marked "New", and the list scrolls to it |
| Wrong street, dot below the finger | Names now come from the building, not the nearest big street. The dot sits exactly where you tap, on iPhone, Android and the web |
| Bin on every card | Delete is inside the event only |
| Ending on the map | Creating from My events ends there, and so does closing the form |
| "Where you are now" | "Where you are now. Guests will see this address." |
| Green tick on a suggested date | A calendar icon |
| Guest limit | "You are counted too: 5 means you and 4 others." |
| Tags on a private event | Not offered |

Not changed: the floating date in a chat, which appears only while scrolling, and the event chat's three-line title, which shows which event it is.
