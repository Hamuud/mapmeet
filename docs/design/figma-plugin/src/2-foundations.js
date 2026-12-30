// Page 1: "01 — Design System" specimens, and the component library wrapped
// in a "05 — Components" section.

function hexOf(variable) {
  let value = Object.values(variable.valuesByMode)[0];
  while (value && value.type === 'VARIABLE_ALIAS') {
    value = Object.values(allVars[value.id].valuesByMode)[0];
  }
  const h = (n) => Math.round(n * 255).toString(16).padStart(2, '0').toUpperCase();
  const alpha = value.a == null || value.a === 1 ? '' : ' · ' + Math.round(value.a * 100) + '%';
  return '#' + h(value.r) + h(value.g) + h(value.b) + alpha;
}

const panel = (title, body, children, w = 960) =>
  col({ gap: 20, pad: 24, radius: 'sheet', bg: 'bg/page', w, name: title }, [
    col({ gap: 4, w: 'fill', name: 'Heading' }, [
      text(title, 'Title'),
      text(body, 'Callout', 'text/secondary', { fill: true }),
    ]),
    ...children,
  ]);
const spec = (key, value) => line({ gap: 12, w: 'fill', pad: [8, 0], name: 'Spec' }, [
  text(key, 'Callout', 'text/secondary', { fill: true }), text(value, 'Callout Strong'),
]);

function swatch(name) {
  const dot = (variable) => {
    const e = figma.createEllipse();
    e.resize(36, 36);
    e.fills = [figma.variables.setBoundVariableForPaint(
      { type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', variable)];
    e.strokes = [paint('line/hairline')];
    return e;
  };
  return line({ gap: 12, w: 284, name }, [
    line({ gap: 4, name: 'Light and dark' }, [dot(light[name]), dot(darkVars[name])]),
    col({ gap: 0, name: 'Values' }, [
      text(name, 'Footnote Strong'),
      text(hexOf(light[name]) + '  /  ' + hexOf(darkVars[name]), 'Tab Label', 'text/tertiary'),
    ]),
  ]);
}

async function buildFoundations(page) {
  const sec = section(page, '01 — Design System', -2240, 0);
  put(sec, text('Paper and glass', 'Large Title'), 80, 80);
  const intro = text(
    'Content is paper: opaque cards on a warm page, no borders, easy to read. Controls that float over content are glass. Nothing else is. Indigo means interactive or selected, orange means create or unread, ink carries primary text and the primary button.',
    'Body', 'text/secondary');
  intro.textAutoResize = 'HEIGHT';
  intro.resize(900, intro.height);
  put(sec, intro, 80, 128);

  const groups = {};
  for (const name of Object.values(lightIds)) {
    const key = name.split('/')[0];
    (groups[key] = groups[key] || []).push(name);
  }
  const colour = panel('Colour', 'Each token has a light and a dark value under the same name. Left dot is light, right dot is dark.',
    Object.entries(groups).map(([key, names]) =>
      col({ gap: 12, w: 'fill', name: key }, [
        label(key[0].toUpperCase() + key.slice(1)),
        line({ gap: 16, w: 'fill', wrap: true, name: 'Swatches' }, names.map(swatch)),
      ])));
  put(sec, colour, 80, 220);

  const type = panel('Typography', 'One family, eleven styles. Inter here; the iOS app uses the system font. Nothing below 11.',
    Object.values(textStyles).map((s) => line({ gap: 16, w: 'fill', name: s.name }, [
      text(s.name, s.name, 'text/primary', { fill: true }),
      text(s.fontSize + ' / ' + (s.lineHeight.value || 'auto') + ' · ' + s.fontName.style, 'Footnote', 'text/tertiary'),
    ])), 860);
  put(sec, type, 1080, 220);

  const space = panel('Spacing', 'A 4-point scale. 16 is the screen margin, 12 the gap between cards.', [
    line({ gap: 20, align: 'MAX', name: 'Scale' }, [4, 8, 12, 16, 20, 24, 32, 40].map((n) =>
      col({ gap: 8, align: 'CENTER', name: 'space/' + n }, [rect(n, n, 'brand/fill', 2), text(String(n), 'Footnote', 'text/secondary')]))),
  ], 860);
  put(sec, space, 1080, type.y + type.height + 40);

  const radius = panel('Corner radius', 'By role, not by taste. Buttons, chips and fields that float are full capsules.', [
    line({ gap: 20, name: 'Scale' }, [['tile', 10], ['control', 14], ['card', 20], ['sheet', 28], ['full', 999]].map(([n, v]) =>
      col({ gap: 8, align: 'CENTER', name: 'radius/' + n }, [
        line({ w: 104, h: 72, radius: n, bg: 'brand/tint', name: 'Sample' }),
        text(n + ' · ' + v, 'Footnote', 'text/secondary'),
      ]))),
  ], 860);
  put(sec, radius, 1080, space.y + space.height + 40);

  const stage = col({ w: 812, h: 200, radius: 'card', clip: true, bg: 'map/land', name: 'Materials on a map' });
  float(stage, use('Map Canvas'), 0, -300);
  float(stage, use('Map Canvas'), 402, -300);
  ['regular', 'thick', 'clear'].forEach((kind, i) => {
    float(stage, glass(col({ w: 228, h: 96, radius: 'sheet', align: 'CENTER', justify: 'CENTER', gap: 4, name: 'Glass ' + kind }, [
      text('Glass / ' + kind[0].toUpperCase() + kind.slice(1), 'Callout Strong'),
      text(['Bars, buttons, chips', 'Toasts, search results', 'Date pill over a thread'][i], 'Footnote', 'text/secondary'),
    ]), kind), 32 + i * 260, 52);
  });
  const materials = panel('Materials', 'Three glass levels, all with a 1pt light edge. Where blur is unavailable (Android, Reduce Transparency) use bg/raised at full opacity.', [
    stage,
    line({ gap: 24, pad: 16, name: 'Elevation' }, ['Create', 'Dialog', 'Pin'].map((n) =>
      col({ w: 200, h: 88, radius: 'card', bg: 'bg/raised', align: 'CENTER', justify: 'CENTER', effect: 'Elevation/' + n, name: 'Elevation ' + n }, [
        text('Elevation / ' + n, 'Callout Strong')]))),
  ], 860);
  put(sec, materials, 1080, radius.y + radius.height + 40);

  const iconography = panel('Iconography', 'Ionicons, the set the app already ships. Outline at rest, filled when selected. 16 inline, 20 in rows and buttons, 24 in bars.', [
    line({ gap: 24, name: 'Sizes' }, [16, 20, 24].map((n) =>
      col({ gap: 8, align: 'CENTER', name: 'icon ' + n }, [icon('calendar-outline', n), text(String(n), 'Footnote', 'text/secondary')]))),
    line({ gap: 16, w: 'fill', wrap: true, name: 'All icons' },
      Object.keys(comps).filter((n) => n.startsWith('icon/')).sort().map((n) => icon(n.slice(5), 24))),
  ]);
  put(sec, iconography, 80, colour.y + colour.height + 40);
  sec.resizeWithoutConstraints(2020, Math.max(materials.y + materials.height, iconography.y + iconography.height) + 80);

  const library = page.children.find((n) => n.name === 'Component Library');
  if (library && !page.children.some((n) => n.name === '05 — Components')) {
    const at = [library.x, library.y];
    const wrap = section(page, '05 — Components', at[0] - 80, at[1] - 80);
    put(wrap, library, 80, 80);
    wrap.resizeWithoutConstraints(library.width + 160, library.height + 160);
  }
}
