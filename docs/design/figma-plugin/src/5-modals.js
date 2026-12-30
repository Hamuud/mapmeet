// Page 3: "05 — Modals & Components". Every sheet, dialog and state.

const sheetHeader = (title, body) => line({ gap: 12, w: 'fill', align: 'MIN', name: 'Sheet header' }, [heading(title, body), iconButton('close', 'Solid', '36')]);
const plain = (rowsList) => card(rowsList, 16);
const emojiGrid = (list, selected) => line({ gap: 8, w: 'fill', wrap: true, name: 'Emoji grid' }, list.map((e, i) =>
  line({ w: 52, h: 52, radius: 'control', bg: i === selected ? 'brand/tint' : 'bg/card', stroke: i === selected ? 'brand/fill' : undefined, strokeWeight: 2, justify: 'CENTER', name: 'Emoji option' }, [text(e, 'Title')])));

function dialog(name, type, title, body, cancel, confirm, extra) {
  return screen(name, [], {
    over(f) {
      float(f, rect(402, 874, 'glass/scrim', 0, 'Scrim'), 0, 0);
      const d = use('Dialog', { Type: type, Title: title, Message: body });
      setProps(d.findOne((n) => n.name === 'Cancel'), { Label: cancel });
      setProps(d.findOne((n) => n.name === 'Confirm'), { Label: confirm });
      float(f, d, 40, 0);
      d.y = (874 - d.height) / 2;
      if (extra) extra(f, d);
    },
  });
}

async function buildModals(page, y) {
  const sec = section(page, '05 — Modals & Components', 0, y);

  const events = [
    sheet('Edit event', [sheetHeader('Edit event'), input('Title', 'Rooftop jazz & vinyl'), input('Description', 'Bring a record you love and we’ll play side A.', 'Filled', { area: true }),
      card([listRow('Value', 'Date', '', 'calendar-outline', '30 December'), listRow('Value', 'Time', '', 'time-outline', '19:30'), listRow('Value', 'Maximum participants', '', 'people-outline', '20'), listRow('Switch', 'Private event', 'Only people with the link', 'lock-closed-outline')], 60),
      actions(button('Secondary', 'Cancel'), button('Primary', 'Save'))]),
    sheet('Directions', [sheetHeader('Directions', 'Pick your navigation app'), card([listRow('Chevron', 'Google Maps', 'Live traffic', 'map-outline'), listRow('Chevron', 'Apple Maps', 'iOS and macOS', 'navigate'), listRow('Chevron', 'Waze', 'Driver-first', 'car-outline')], 60)]),
    sheet('Date range', [sheetHeader('Pick dates', 'Show events between two days.'), card([listRow('Value', 'From', '', 'calendar-outline', '2 January'), listRow('Value', 'To', '', 'calendar-outline', '9 January')], 60), actions(button('Secondary', 'Clear'), button('Primary', 'Show events'))], { map: true }),
    sheet('Who’s going', [sheetHeader('Who’s going', '14 people'), card([person('Friend', 'M', 'Marta Koval', 'Host'), person('Friend', 'L', 'Leo Brandt', '@leo.b'), person('Chevron', 'T', 'Tomas Vale', '@tomas.v'), person('Chevron', 'I', 'Iris Moen', '@iris.m')], 68), note('2 more keep their plans private.')]),
    sheet('Tell a friend', [sheetHeader('Tell a friend', 'Send someone the details and when you expect to be back.'), card([listRow('Value', 'Back by', '', 'time-outline', '23:00')], 60), card([person('Message', 'M', 'Marta Koval', '@marta.k'), person('Message', 'A', 'Ana Ruiz', '@ana.r')], 68), fill(button('Primary', 'Send the details'))]),
    sheet('Past event', [sheetHeader('Vinyl swap', 'Hosted by Marta Koval'), line({ gap: 8, w: 'fill', name: 'Badges' }, [badge('Neutral', 'Ended'), badge('Success', '18 went')]), text('Everyone left with something new. Thanks for coming.', 'Body', 'text/secondary', { fill: true })]),
  ];

  const chat = [
    sheet('Message actions', [line({ gap: 8, w: 'fill', justify: 'SPACE_BETWEEN', name: 'Reactions' }, ['❤️', '😂', '👍', '🔥', '😮', '😢'].map((e) => line({ w: 52, h: 52, radius: 'full', bg: 'bg/card', justify: 'CENTER', name: 'Reaction' }, [text(e, 'Title')]))),
      card([listRow('None', 'Reply', '', 'arrow-undo-outline'), listRow('None', 'Copy text', '', 'copy-outline'), listRow('None', 'Delete for me', '', 'eye-off-outline'), listRow('None', 'Remove for everyone', '', 'trash-outline')], 60)], { map: false }),
    sheet('Attach', [line({ gap: 24, w: 'fill', justify: 'CENTER', name: 'Options' }, [['image-outline', 'Photo'], ['location-outline', 'Location'], ['stats-chart', 'Poll'], ['ticket-outline', 'Invite']].map(([i, l]) => use('Sheet Action', { Tone: 'Default', Label: l, Icon: 'icon/' + i })))], { map: false }),
    sheet('Group details', [col({ gap: 8, w: 'fill', align: 'CENTER', name: 'Identity' }, [avatar('Group', 88, '🎉'), text('Weekend crew', 'Title'), text('5 members', 'Callout', 'text/tertiary')]),
      card([listRow('Chevron', 'Edit group', '', 'create-outline'), listRow('Chevron', 'Invite friends', '', 'person-add-outline'), listRow('Chevron', 'Share invite link', '', 'link-outline')], 60),
      card([person('Chevron', 'N', 'You', 'Creator'), person('Remove', 'A', 'Ana Ruiz', '@ana.r'), person('Remove', 'L', 'Leo Brandt', '@leo.b')], 68), centred(text('Leave group', 'Callout Strong', 'danger/text'))], { map: false }),
    sheet('Edit group', [sheetHeader('Edit group'), col({ gap: 8, w: 'fill', align: 'CENTER', name: 'Photo' }, [avatar('Group', 88, '🎉'), line({ gap: 8, name: 'Photo actions' }, [button('Tinted', 'Add photo', 'camera', 'Small'), button('Ghost', 'Remove', null, 'Small')])]),
      input('Name', 'Weekend crew', 'Focused'), group('Emoji', [emojiGrid(['🎉', '🏕', '⚽️', '🎮', '🍕', '🎵', '📚', '✈️', '🐶', '🌊', '🔥', '☕️'], 0)]), fill(button('Primary', 'Save'))], { map: false }),
    sheet('New group', [sheetHeader('New group'), input('Group name', 'Weekend crew'), group('Add friends', [card([listRow('Checkbox', 'Marta Koval', '@marta.k'), listRow('Checkbox', 'Leo Brandt', '@leo.b'), listRow('None', 'Ana Ruiz', '@ana.r')])]), fill(button('Primary', 'Create group'))], { map: false }),
    sheet('Add people', [sheetHeader('Add people', 'Friends who aren’t in the group yet.'), card([listRow('Checkbox', 'Sofia Lind', '@sofia.l'), listRow('None', 'Iris Moen', '@iris.m')]), fill(button('Primary', 'Add to group'))], { map: false }),
    sheet('Search in chat', [search('window', 'Filled'), card([listRow('None', 'I saved us two seats by the window', 'Marta · today 14:02'), listRow('None', 'The window side is free', 'Leo · yesterday')]), note('Only text messages are searchable.')], { map: false }),
    sheet('New poll', [sheetHeader('New poll'), input('Question', 'Who’s coming?'), group('Options', [input('', 'Yes, I’m in'), input('', 'Maybe'), input('', 'Option 3', 'Empty')]), fill(button('Tinted', 'Add option', 'add', 'Medium')), card([listRow('Switch', 'Anonymous', 'Only the totals are shown')]), fill(button('Primary', 'Create poll'))], { map: false }),
    sheet('Poll results', [sheetHeader('Results', 'Who’s coming?'), group('Yes, I’m in · 7', [card([person('Chevron', 'M', 'Marta Koval', '@marta.k'), person('Chevron', 'L', 'Leo Brandt', '@leo.b')], 68)]), group('Maybe · 3', [card([person('Chevron', 'A', 'Ana Ruiz', '@ana.r')], 68)])], { map: false }),
    sheet('Direct message options', [card([listRow('Chevron', 'View profile', '', 'person-outline'), listRow('None', 'Mute this chat', 'Only this conversation', 'notifications-off'), listRow('None', 'Report', '', 'flag-outline'), listRow('None', 'Block Sofia', '', 'ban')], 60)], { map: false }),
  ];

  const account = [
    sheet('Sign-in wall', [centred(avatar('Group', 88, '🗺️')), col({ gap: 4, w: 'fill', name: 'Heading' }, [text('Sign in to join', 'Title', 'text/primary', { fill: true, center: true }), text('Browsing is free. An account lets you join, host and chat.', 'Callout', 'text/secondary', { fill: true, center: true })]), fill(button('Primary', 'Create an account')), fill(button('Secondary', 'I already have one')), fill(button('Ghost', 'Not now'))]),
    sheet('Report', [sheetHeader('Report this event', 'Pick everything that applies. They won’t be told who sent it.'), card([listRow('Checkbox', 'Misleading or false'), listRow('None', 'Spam'), listRow('None', 'Unsafe'), listRow('None', 'Offensive')]), input('More detail (optional)', 'Anything that helps us understand', 'Empty', { area: true }), fill(button('Destructive', 'Send report'))]),
    sheet('Send feedback', [sheetHeader('Send feedback'), input('', 'What happened? Steps to reproduce help a lot.', 'Empty', { area: true }), fill(button('Tinted', 'Add photo or video', 'images-outline', 'Medium')), fill(button('Primary', 'Send feedback'))], { map: false }),
    sheet('Share link', [sheetHeader('Share link', 'Anyone with this link can join. It expires in 24 hours.'), group('Send to a friend', [card([person('Message', 'M', 'Marta Koval', '@marta.k'), person('Message', 'L', 'Leo Brandt', '@leo.b')], 68)]), actions(button('Secondary', 'More options', 'share-social-outline'), button('Primary', 'Copy link', 'copy-outline'))]),
    sheet('Verify phone', [sheetHeader('Enter the code', 'We sent it to your phone.'), input('', '123456', 'Focused'), fill(button('Primary', 'Verify phone')), fill(button('Ghost', 'Resend'))], { map: false }),
    sheet('Language', [sheetHeader('Language', 'Changes apply everywhere, right away.'), card([listRow('Radio', 'English'), listRow('None', 'Українська')])], { map: false }),
    sheet('Search radius', [sheetHeader('Search radius', 'Used by Nearby to show events around you.'), card(['1 km', '5 km', '10 km', '25 km', '50 km'].map((k) => listRow(k === '10 km' ? 'Radio' : 'None', k)))], { map: false }),
    sheet('Favourite reaction', [sheetHeader('Favourite reaction', 'A one-tap suggestion on messages.'), emojiGrid(['❤️', '😂', '👍', '🔥', '😮', '😢', '🎉', '👏', '🙏', '😍', '🤔', '👀'], 0)], { map: false }),
    sheet('Delete account', [sheetHeader('Delete your account', 'This is permanent. Your profile, events, friends and ratings go with it.'), group('Why are you leaving?', [card([listRow('None', 'I don’t find it useful'), listRow('Radio', 'Not enough events near me'), listRow('None', 'Privacy concerns'), listRow('None', 'I’m just taking a break')])]), input('Anything else? (optional)', 'Tell us what went wrong', 'Empty', { area: true }), fill(button('Destructive', 'Continue'))], { map: false }),
  ];

  const dialogs = [
    dialog('Dialog · sign out', 'Default', 'Sign out?', 'You’ll need to sign back in to see your events.', 'Cancel', 'Sign out'),
    dialog('Dialog · delete event', 'Destructive', 'Delete this event?', 'Attendees will lose their spot. This can’t be undone.', 'Cancel', 'Delete'),
    dialog('Dialog · leave group', 'Destructive', 'Leave Weekend crew?', 'You’ll stop getting messages. An invite link lets you back in.', 'Stay', 'Leave'),
    dialog('Dialog · remove member', 'Destructive', 'Remove Ana?', 'They can rejoin with an invite link.', 'Cancel', 'Remove'),
    dialog('Dialog · account limited', 'Default', 'Action temporarily blocked', 'This isn’t available because of complaints about your account. It opens again on 4 January.', 'Close', 'Got it'),
    screen('Toasts', [content(['Success', 'Error', 'Info'].map((tone, i) => fill(use('Toast', { Tone: tone, Message: ['You’re in. See you there!', 'Couldn’t save. Try again.', 'Chat muted'][i] }))), 12)], { map: true }),
    screen('Loading states', [content([text('Lists', 'Headline'), fill(use('Loading Card')), fill(use('Loading Card')), text('Buttons', 'Headline'), fill(use('Button States', { State: 'Loading', Label: 'Saving…' })), fill(use('Button States', { State: 'Disabled', Label: 'Continue' }))])]),
    screen('Notices', [content(['Neutral', 'Brand', 'Warning', 'Danger'].map((tone, i) => notice(tone, ['Good to know', 'Part of Premium', 'That time has passed', 'Couldn’t load your messages'][i], ['Events within 10 km of where you last opened the map.', 'Free pins use the standard style.', 'The event won’t show up on the map.', 'Check your connection. Nothing was lost.'][i])), 12)]),
  ];

  rows(sec, [['Event sheets', events], ['Chat sheets', chat], ['Account sheets', account], ['Dialogs, toasts and states', dialogs]]);
  await flushLinks();
  const dark = [];
  for (const s of [events[0], chat[2], account[0], dialogs[1]]) dark.push(await darkCopy(s));
  const top = sec.height;
  put(sec, text('Dark theme', 'Large Title'), 80, top);
  dark.forEach((f, i) => put(sec, f, 80 + i * STEP, top + 80));
  sec.resizeWithoutConstraints(sec.width, top + 80 + 874 + 100);
  return sec;
}
