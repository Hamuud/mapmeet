// Page 2: "02 — Navigation".

function mapStage(w, h, name) {
  const f = col({ w, h, radius: 'card', clip: true, bg: 'map/land', name });
  float(f, use('Map Canvas'), (w - 402) / 2, -420);
  return f;
}

async function buildNavigation(page) {
  const sec = section(page, '02 — Navigation', 0, 0);
  put(sec, text('Bottom navigation', 'Large Title'), 80, 80);
  const intro = text(
    'One floating glass capsule replaces the edge-to-edge bar. Same four destinations, same order, same guest rules. Selection shows three ways at once (capsule, filled icon, brand colour), so it never depends on colour alone.',
    'Body', 'text/secondary');
  intro.textAutoResize = 'HEIGHT';
  intro.resize(860, intro.height);
  put(sec, intro, 80, 128);

  const onMap = mapStage(420, 180, 'Bar on map');
  float(onMap, use('Tab Bar', { Selected: 'Map' }), 25, 59);
  const anatomy = panel('Anatomy', 'Glass bar, tinted selection capsule, 24pt icon, 11pt label.', [
    line({ gap: 32, w: 'fill', align: 'MIN', name: 'Spec' }, [onMap, col({ w: 'fill', name: 'Measurements' }, [
      spec('Height', '62'), spec('Side margin', '16, max width 420'), spec('Inner padding', '4'),
      spec('Bottom offset', 'safe area − 12, min 12'), spec('Touch target', '88 × 54'), spec('Material', 'Glass / Regular'),
    ])]),
  ], 900);
  put(sec, anatomy, 80, 220);

  const states = panel('Selected tab', 'Property “Selected” on the Tab Bar component. The capsule slides between slots while icons go from outline to filled.', [
    col({ w: 'fill', gap: 16, pad: 24, radius: 'card', bg: 'map/water', align: 'CENTER', name: 'States' },
      ['Map', 'Events', 'Chat', 'You'].map((s) => use('Tab Bar', { Selected: s }))),
  ], 900);
  put(sec, states, 1020, 220);

  const item = (state, caption, props) => col({ gap: 12, align: 'CENTER', name: caption }, [
    use('Tab Item', Object.assign({ State: state, 'Show badge': false }, props)), text(caption, 'Footnote', 'text/secondary')]);
  const items = panel('Tab item', 'The badge counts unread chats and caps at 99+.', [
    line({ gap: 32, name: 'States' }, [
      item('Selected', 'Selected'), item('Inactive', 'Inactive'), item('Pressed', 'Pressed'),
      item('Inactive', 'With badge', { 'Show badge': true, 'Badge count': '3', Label: 'Chat', Icon: 'icon/chatbubbles-outline' }),
    ]),
  ], 900);
  put(sec, items, 80, anatomy.y + anatomy.height + 40);

  const moment = (name, barY, o) => {
    const f = col({ w: 260, h: 300, radius: 'card', clip: true, name });
    float(f, use('Map Canvas'), -70, -500);
    if (o.scrim) float(f, rect(260, 300, 'glass/scrim', 0, 'Scrim'), 0, 0);
    const bar = use('Tab Bar', { Selected: 'Map' });
    bar.rescale(0.62);
    bar.opacity = o.opacity || 1;
    float(f, bar, 15, barY);
    if (o.sheet) float(f, col({ w: 260, h: o.sheet + 24, pad: 8, align: 'CENTER', bg: 'bg/raised', radius: 'card', name: 'Sheet' }, [grabber()]), 0, 300 - o.sheet);
    return f;
  };
  const captioned = (frame, title, body) => col({ w: 260, gap: 12, name: title }, [frame,
    col({ gap: 4, w: 'fill', name: 'Caption' }, [text(title, 'Callout Strong'), text(body, 'Footnote', 'text/secondary', { fill: true })])]);
  const behaviour = panel('Behaviour', 'Navigation logic is unchanged. What is new is how the bar arrives and leaves.', [
    line({ gap: 24, align: 'MIN', name: 'Moments' }, [
      captioned(moment('At rest', 248, {}), '1  At rest', 'Content scrolls underneath. Lists keep enough bottom padding for the last row to clear the bar.'),
      captioned(moment('Sheet opening', 274, { opacity: 0.5, sheet: 110, scrim: true }), '2  A sheet opens', 'The bar drops out of the way as the sheet rises.'),
      captioned(moment('Sheet open', 320, { sheet: 200, scrim: true }), '3  Sheet open', 'The bar is gone, so a sheet’s buttons never compete with tabs.'),
    ]),
    col({ w: 'fill', name: 'Rules' }, [
      spec('Selection motion', 'Spring, about 300 ms'), spec('Reduce Motion', 'Capsule jumps, nothing slides'),
      spec('Android and Reduce Transparency', 'Solid bg/raised, same shape'),
      spec('Signed-out tap on Events, Chat or You', 'Opens the sign-in sheet; the tab does not change'),
    ]),
  ], 900);
  put(sec, behaviour, 80, items.y + items.height + 40);

  const stage = mapStage(420, 420, 'Floating elements on map');
  float(stage, use('Search Field', { Material: 'Glass', State: 'Empty', Value: 'Search events' }), 25, 24);
  float(stage, line({ gap: 8, name: 'Filters' }, [chip('All', 'Selected'), chip('Today', 'Glass'), chip('Tomorrow', 'Glass')]), 25, 84);
  float(stage, use('Date Pill', { Label: 'Today' }), 40, 170);
  float(stage, iconButton('layers', 'Glass'), 351, 226);
  float(stage, iconButton('navigate', 'Glass'), 351, 278);
  float(stage, use('Create Button'), 344, 336);
  const floating = panel('Floating elements', 'Glass is kept for controls that hover over content. Create is the one solid exception: it is the most important action on the map.', [
    line({ gap: 32, w: 'fill', align: 'MIN', name: 'Spec' }, [stage, col({ w: 'fill', name: 'Measurements' }, [
      spec('Search', '48 high, 16 margin'), spec('Filter chips', '36 high, 8 apart'), spec('Icon button', '44 × 44'),
      spec('Create button', '58 × 58, orange'), spec('Between stacked buttons', '8'), spec('Above the tab bar', '16'),
    ])]),
    fill(use('Toast', { Tone: 'Success', Message: 'You’re in. See you there!' })),
  ], 900);
  put(sec, floating, 1020, states.y + states.height + 40);
  const bottom = Math.max(behaviour.y + behaviour.height, floating.y + floating.height) + 80;
  sec.resizeWithoutConstraints(2000, bottom);
  // The main screens were placed first, so keep the two sections apart.
  const main = page.children.find((n) => n.name === '03 — Main Screens');
  if (main && main.y < bottom + 200) main.y = bottom + 200;
}
