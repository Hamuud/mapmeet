// Page 3: "04 — Secondary Screens". People and events are invented.

const logo = () => line({ w: 64, h: 64, radius: 'card', bg: 'brand/fill', justify: 'CENTER', name: 'App mark' }, [icon('location', 32, 'text/on-fill')]);
const inlineLink = (lead, action) => line({ gap: 4, w: 'fill', justify: 'CENTER', name: 'Link row' }, [
  text(lead, 'Callout', 'text/secondary'), text(action, 'Callout Strong', 'brand/text')]);
const orDivider = () => line({ gap: 12, w: 'fill', name: 'Or' }, [
  fill(rect(20, 1, 'line/hairline')), text('or', 'Footnote', 'text/tertiary'), fill(rect(20, 1, 'line/hairline'))]);
const large = (title, body) => col({ gap: 8, w: 'fill', name: 'Heading' }, [
  text(title, 'Large Title', 'text/primary', { fill: true }), text(body, 'Body', 'text/secondary', { fill: true })]);

function bubble(side, body, time, o = {}) {
  const mine = side === 'Outgoing';
  const props = { Side: side, Reply: o.quote ? 'Yes' : 'No', Text: body, Time: time };
  if (!mine) props.Sender = o.from || 'Marta';
  if (o.quote) { props['Quote name'] = o.quote[0]; props['Quote text'] = o.quote[1]; }
  const b = use('Message Bubble', props);
  b.resize(o.w || 252, b.height);
  b.layoutSizingVertical = 'HUG';
  return row(mine, b);
}
const row = (mine, node) => line({ w: 'fill', justify: mine ? 'MAX' : 'MIN', name: mine ? 'Outgoing' : 'Incoming' }, [node]);
const centred = (node) => line({ w: 'fill', justify: 'CENTER', name: 'Centred' }, [node]);

function room(name, title, subtitle, emoji, thread, composer = 'Empty', bottom) {
  const header = withTile(use('Header', { Type: 'Room', Title: title, Subtitle: subtitle }), emoji);
  return screen(name, [header, content(thread, 8)], {
    over(f) {
      const c = bottom || use('Composer', { State: composer });
      float(f, c, 0, 0);
      c.y = 874 - 28 - c.height;
    },
  });
}

async function buildSecondary(page) {
  const sec = section(page, '04 — Secondary Screens', 0, 0);

  const access = [
    screen('Sign in', [content([col({ h: 24, name: 'Gap' }), logo(), large('Welcome back', 'Sign in to meet friends on the map today.'),
      input('Email', 'you@example.com', 'Empty'), input('Password', '••••••••••'),
      line({ w: 'fill', justify: 'MAX', name: 'Forgot' }, [text('Forgot password?', 'Callout Strong', 'brand/text')]),
      fill(button('Primary', 'Sign in')), orDivider(),
      fill(button('Secondary', 'Continue with Apple', 'logo-apple')), fill(button('Secondary', 'Continue with Google', 'logo-google')),
      inlineLink('New here?', 'Create an account')])]),
    screen('Create account', [back('Create account'), content([large('Set up your profile', 'This is what people see when you host or join.'),
      input('Display name', 'Nika Orlan'), input('Username', 'nika.o'), input('Email', 'you@example.com', 'Empty'),
      input('Password', 'At least 8 characters', 'Empty'), input('Date of birth', '14 May 1998')])],
      { over: footer([fill(button('Primary', 'Continue')), inlineLink('Already have an account?', 'Sign in')]) }),
    screen('Reset password', [back('Reset password'), content([large('Reset password', 'We’ll email you a secure reset link.'), input('Email', 'you@example.com', 'Empty')])],
      { over: footer([fill(button('Primary', 'Send reset link')), inlineLink('Remembered it?', 'Back to sign in')]) }),
    screen('New password', [back('New password'), content([large('New password', 'Choose something you haven’t used elsewhere.'),
      input('New password', '••••••••••'), input('Confirm password', '••••••••', 'Error', { helper: 'The passwords don’t match' })])],
      { over: footer([fill(button('Primary', 'Update password'))]) }),
    screen('Choose a handle', [content([col({ h: 24, name: 'Gap' }), centred(avatar('Person', 88, 'N')), large('Almost there', 'Pick the handle people will see on your profile.'),
      input('Display name', 'Nika Orlan'), input('Username', 'nika.o', 'Focused'),
      line({ gap: 8, name: 'Availability' }, [icon('checkmark-circle', 20, 'success/text'), text('@nika.o is free', 'Callout Strong', 'success/text')]),
      note('Letters, numbers, “_” and “.”, 3 to 24 characters.')])],
      { over: footer([fill(button('Primary', 'Start exploring')), fill(button('Ghost', 'Keep the one you gave me'))]) }),
    screen('Date of birth', [content([col({ h: 24, name: 'Gap' }), large('How old are you?', 'MapMeet puts people in the same room, so we ask once. Nobody else sees your birthday.'),
      input('Date of birth', '14 May 1998', 'Focused'),
      notice('Neutral', 'Only you can read it', 'Stored apart from your profile. We use it to check your age and nothing else.')])],
      { over: footer([fill(button('Primary', 'Continue')), fill(button('Ghost', 'Sign out instead'))]) }),
  ];

  const thread = [
    centred(use('System Message', { Label: 'Marta joined the event' })),
    bubble('Incoming', 'I saved us two seats by the window', '14:02'),
    bubble('Outgoing', 'On my way, ten minutes', '14:05', { w: 212 }),
    bubble('Incoming', 'Me! Side A only though', '14:06', { from: 'Andrii', quote: ['You', 'Who is bringing records?'] }),
    row(false, use('Voice Message', { Side: 'Incoming', Duration: '0:14' })),
    fill(use('Unread Divider', { Label: '2 new messages' })),
    row(false, use('Poll Card', { Question: 'Who’s coming?', Tally: '11 votes · tap to change' })),
  ];
  const rooms = [
    room('Event room', 'Rooftop jazz & vinyl', 'Tonight 19:30 · 14 going', '🎷', thread),
    room('Group room · replying', 'Weekend crew', '5 members', '🎉', [
      bubble('Incoming', 'Who is in for Saturday?', '12:20', { from: 'Ana', w: 220 }),
      bubble('Outgoing', 'Me. Coffee first?', '12:22', { w: 180 }),
      row(false, use('Invite Card', { Title: 'Bouldering night', Meta: 'Thu 18:00 · Hangar 9' })),
      bubble('Incoming', 'See you there', '12:31', { from: 'Leo', w: 160 }),
    ], 'Reply'),
    room('Direct message', 'Marta Koval', 'typing…', 'M', [
      bubble('Incoming', 'Are you near the river?', '14:01', { w: 220 }),
      bubble('Outgoing', 'Two minutes away', '14:02', { w: 180 }),
      row(true, use('Voice Message', { Side: 'Outgoing', Duration: '0:08' })),
      bubble('Incoming', 'See you by the fountain!', '14:02', { w: 226 }),
    ], 'Typing'),
    room('Recording a voice message', 'Rooftop jazz & vinyl', 'Tonight 19:30 · 14 going', '🎷', thread.slice(0, 3).map((n) => fill(n.clone())), 'Recording'),
    room('Empty room', 'Life drawing', 'Sat 16:00 · 1 going', '🎨', [col({ h: 120, name: 'Gap' }), empty('👋', 'Say hi', 'You’re in. Start the conversation.')]),
    room('Direct message · not friends', 'Sofia Lind', '@sofia.l', 'S', [
      bubble('Outgoing', 'Hi! Loved the walk today.', '10:12', { w: 236 })], 'Empty',
      col({ w: 402, gap: 12, pad: 16, name: 'Request bar' }, [
        notice('Brand', 'Waiting for Sofia', 'You can send more once your friend request is accepted.'), fill(button('Tinted', 'Requested', 'checkmark', 'Medium'))])),
  ];

  const profile = (name, tab, body) => screen(name, [back('Profile'), content([
    col({ gap: 8, w: 'fill', align: 'CENTER', name: 'Identity' }, [avatar('Person', 88, 'M'), text('Marta Koval', 'Title'), text('@marta.k', 'Callout', 'text/tertiary')]),
    actions(button('Primary', 'Add friend', 'person-add-outline', 'Medium'), button('Secondary', 'Message', 'chatbubble-outline', 'Medium')),
    line({ gap: 12, pad: 16, radius: 'card', bg: 'bg/card', w: 'fill', name: 'Rating' }, [
      col({ w: 'fill', name: 'Score' }, [text('96%', 'Title'), text('48 ratings', 'Footnote', 'text/tertiary')]),
      iconButton('thumbs-up-outline'), iconButton('thumbs-down-outline')]),
    segmented(['Upcoming', 'Past', 'Reviews'], tab), ...body])]);
  const list = (children) => content([search('Search by @username'), segmented(['Friends', 'Requests'], children.tab || 0), ...children.body]);
  const people = [
    profile('Public profile', 0, [eventCard('Default', '🎷', 'Rooftop jazz & vinyl', 'Tonight 19:30 · 1.2 km', '14 going'), eventCard('Default', '🎺', 'Brass in the park', 'Sat 17:00 · 2.2 km', '31 going')]),
    profile('Public profile · reviews', 2, [
      input('', 'Share your experience. It’s posted anonymously', 'Empty', { area: true }), fill(button('Primary', 'Post anonymously', null, 'Medium')),
      col({ gap: 8, pad: 16, radius: 'card', bg: 'bg/card', w: 'fill', name: 'Review' }, [text('Anonymous', 'Callout Strong'), text('Warm host, great playlist, started on time.', 'Body', 'text/secondary', { fill: true })])]),
    screen('Friends', [back('Friends'), list({ body: [card([person('Message', 'M', 'Marta Koval', '@marta.k'), person('Message', 'L', 'Leo Brandt', '@leo.b'), person('Message', 'A', 'Ana Ruiz', '@ana.r')], 68)] })]),
    screen('Friend requests', [back('Friends'), list({ tab: 1, body: [card([person('Accept', 'S', 'Sofia Lind', '@sofia.l'), person('Accept', 'T', 'Tomas Vale', '@tomas.v')], 68)] })]),
    screen('Friends · empty', [back('Friends'), list({ body: [col({ h: 60, name: 'Gap' }), empty('🫂', 'No friends yet', 'Search for a handle, or meet someone at an event.', 'Open the map')] })]),
  ];

  const settings = [
    screen('Settings', [back('Settings'), content([
      card([withTile(use('Person Row', { Action: 'Chevron', Name: 'Nika Orlan', Handle: '@nika.o' }), 'N')]),
      group('Account', [card([listRow('Chevron', 'Personal info', '', 'person-outline'), listRow('Chevron', 'MapMeet Premium', 'Styled pins and more markers a day', 'sparkles-outline'),
        listRow('Chevron', 'Privacy', 'Who can see what you attend', 'lock-closed-outline'), listRow('Value', 'Location', '', 'location-outline', 'On')], 60)]),
      group('Preferences', [card([listRow('Value', 'Notifications', '', 'notifications-outline', 'On'), listRow('Switch', 'Add events to my calendar', '', 'calendar-outline'),
        listRow('Value', 'Language', '', 'globe-outline', 'English'), listRow('Value', 'Search radius', '', 'options-outline', '10 km')], 60)])])]),
    screen('Settings · lower half', [back('Settings'), content([
      group('Appearance', [segmented(['Light', 'Dark', 'Auto'], 2), card([listRow('Value', 'Favourite reaction', '', 'happy-outline', '❤️')], 60)]),
      group('Moderation', [card([listRow('Chevron', 'Complaints & reports', 'Staff only', 'shield-checkmark-outline')], 60)]),
      group('Support', [card([listRow('Chevron', 'Help center', '', 'help-circle-outline'), listRow('Chevron', 'Send feedback', 'Attach photos or video', 'chatbubble-outline'), listRow('Chevron', 'Terms & privacy', '', 'document-text-outline')], 60)]),
      fill(button('Secondary', 'Sign out', 'log-out-outline')), centred(text('Delete account', 'Callout Strong', 'danger/text'))])]),
    screen('Edit profile', [back('Edit profile'), content([
      centred(col({ gap: 8, align: 'CENTER', name: 'Photo' }, [avatar('Person', 88, 'N'), button('Tinted', 'Change photo', 'camera', 'Small')])),
      input('Display name', 'Nika Orlan'), input('Bio', 'Runs, records and too much coffee.', 'Filled', { area: true, helper: '34 of 240' }),
      card([listRow('Value', 'Phone', '', 'call-outline', 'Verified')], 60),
      group('Interests', [line({ gap: 8, w: 'fill', wrap: true, name: 'Chips' }, [chip('🎵 Music', 'Selected'), chip('🏃 Running', 'Selected'), chip('🎨 Art'), chip('🎲 Games'), chip('🍜 Food'), chip('🎬 Cinema', 'Selected')])])])],
      { over: footer([fill(button('Primary', 'Save changes'))]) }),
    screen('Notifications', [back('Notifications'), content([
      card([listRow('Switch', 'Push notifications', 'Turn everything off without signing out', 'notifications-outline')], 60),
      group('What you hear about', [card([listRow('Switch', 'Messages', 'Events, groups and direct'), listRow('Switch', 'People joining', 'Your events and groups'), listRow('Switch', 'Your events', 'An hour before, or if plans change'), listRow('Switch', 'Friends', 'Requests and accepts'), listRow('Switch', 'New events near you', 'Every day or two')])]),
      notice('Neutral', 'What counts as your area', 'Events within 10 km of where you last opened the map.')])]),
    screen('Privacy', [back('Privacy'), content([heading('Who can see the events I’m attending?', 'This controls the Upcoming list on your profile.'),
      card([listRow('None', 'Nobody', 'Only you can see them'), listRow('Radio', 'Friends only', 'People you’re friends with'), listRow('None', 'Everyone', 'Anyone who views your profile')])])]),
    screen('Premium', [back('Premium'), content([large('Make your pins yours', 'Cancel any time. You keep Premium until the paid period ends.'),
      card([['color-palette-outline', 'Any pin colour'], ['sparkles-outline', 'Animated pin effects'], ['location-outline', '25 pins a day instead of 5'], ['ribbon-outline', 'A badge on your profile']].map(([i, t]) => listRow('None', t, '', i)), 60),
      card([listRow('Radio', 'Monthly', 'Price from the App Store'), listRow('None', 'Yearly', 'Price from the App Store')])])],
      { over: footer([fill(button('Primary', 'Subscribe')), text('Renews automatically until you cancel.', 'Footnote', 'text/tertiary'), text('Restore  ·  Terms  ·  Privacy', 'Footnote Strong', 'brand/text')]) }),
    screen('Premium · active', [back('Premium'), content([col({ h: 40, name: 'Gap' }), empty('✨', 'Premium is active', 'Renews on 14 February.'),
      notice('Neutral', 'Manage or cancel', 'Settings, Apple Account, Subscriptions.')])]),
  ];

  const other = [
    screen('Moderation · reports', [back('Complaints & reports'), content([segmented(['Reports', 'Roles']),
      line({ gap: 8, name: 'Status' }, [chip('Open', 'Selected'), chip('Resolved'), chip('Dismissed')]),
      ...[['Event', 'Misleading description', '2 reports'], ['Person', 'Rude messages', '1 report']].map(([k, r, n]) =>
        col({ gap: 12, pad: 16, radius: 'card', bg: 'bg/card', w: 'fill', name: 'Report card' }, [
          line({ gap: 8, name: 'Tags' }, [badge('Neutral', k), badge('Warning', n)]), text(r, 'Headline'),
          text('Sent today at 11:20. Tap to see the detail and act.', 'Callout', 'text/secondary', { fill: true }),
          actions(button('Secondary', 'Dismiss', null, 'Medium'), button('Primary', 'Review', null, 'Medium'))]))])]),
    screen('Moderation · roles', [back('Complaints & reports'), content([segmented(['Reports', 'Roles'], 1), input('Username', 'marta.k'),
      card([listRow('Radio', 'Support', 'Reviews reports'), listRow('None', 'Admin', 'Full moderation'), listRow('None', 'Remove access', 'Back to a regular account')]),
      fill(button('Primary', 'Apply role')), group('Current roles', [card([person('Chevron', 'L', 'Leo Brandt', 'Support')], 68)])])]),
    screen('Event invite', [content([col({ h: 80, name: 'Gap' }), centred(text('You’re invited', 'Callout Strong', 'brand/text')), eventCard('Default', '🧗', 'Bouldering night', 'Thu 18:00 · Hangar 9', '9 going'),
      centred(text('This invite works for 24 hours.', 'Footnote', 'text/tertiary'))])], { map: true, over: footer([fill(button('Primary', 'Join event')), fill(button('Ghost', 'Back to the map'))]) }),
    screen('Group invite', [content([col({ h: 120, name: 'Gap' }), empty('🎉', 'Weekend crew', '5 members. This invite works for 24 hours.')])], { over: footer([fill(button('Primary', 'Join group')), fill(button('Ghost', 'Back to the map'))]) }),
    screen('Invite expired', [content([col({ h: 200, name: 'Gap' }), empty('⌛️', 'This invite has expired', 'Ask the host or someone going for a fresh one.', 'Open the map')])]),
    screen('Not found', [content([col({ h: 200, name: 'Gap' }), empty('🧭', 'Not found', 'There’s nothing at this address.', 'Go home')])]),
    screen('Something went wrong', [content([col({ h: 200, name: 'Gap' }), empty('🔧', 'Something went wrong', 'Nothing was lost. Try again in a moment.', 'Try again')])]),
  ];

  rows(sec, [['Sign in and set-up', access], ['Rooms', rooms], ['People', people], ['Settings and Premium', settings], ['Moderation, links and errors', other]]);
  await flushLinks();
  const dark = [];
  for (const s of [access[0], rooms[0], people[0], settings[0], settings[5]]) dark.push(await darkCopy(s));
  const y = sec.height;
  put(sec, text('Dark theme', 'Large Title'), 80, y);
  dark.forEach((f, i) => put(sec, f, 80 + i * STEP, y + 80));
  sec.resizeWithoutConstraints(sec.width, y + 80 + 874 + 100);
  return sec;
}
