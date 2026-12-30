// Shared helpers. Everything drawn here is an instance of a component that
// already lives on page 01, or a frame bound to the file's own variables, so
// the result stays linked to the design system.

const light = {}; // name -> variable, collection "Color" and "Layout"
const darkVars = {}; // name -> variable, collection "Color · Dark"
const lightIds = {}; // variable id -> name
const allVars = {}; // variable id -> variable
const textStyles = {};
const effectStyles = {};
const comps = {}; // name -> COMPONENT or COMPONENT_SET
const links = []; // style links, applied last: the setters are async

async function boot() {
  for (const style of ['Regular', 'Medium', 'Semi Bold', 'Bold']) {
    await figma.loadFontAsync({ family: 'Inter', style });
  }
  const names = {};
  for (const c of await figma.variables.getLocalVariableCollectionsAsync()) names[c.id] = c.name;
  for (const v of await figma.variables.getLocalVariablesAsync()) {
    const c = names[v.variableCollectionId];
    allVars[v.id] = v;
    if (c === 'Color' || c === 'Layout') light[v.name] = v;
    if (c === 'Color') lightIds[v.id] = v.name;
    if (c === 'Color · Dark') darkVars[v.name] = v;
  }
  for (const s of await figma.getLocalTextStylesAsync()) textStyles[s.name] = s;
  for (const s of await figma.getLocalEffectStylesAsync()) effectStyles[s.name] = s;

  const library = figma.root.children[0];
  await library.loadAsync();
  for (const n of library.findAllWithCriteria({ types: ['COMPONENT', 'COMPONENT_SET'] })) {
    if (n.parent.type !== 'COMPONENT_SET') comps[n.name] = n;
  }
  if (!comps['Tab Bar'] || !light['bg/page']) {
    throw new Error('Open the MapMeet Liquid Glass file first: its components were not found.');
  }
}

async function flushLinks() {
  while (links.length) await links.shift()();
}

/** A paint bound to a colour variable. */
function paint(name) {
  if (!light[name]) throw new Error('No colour variable ' + name);
  return figma.variables.setBoundVariableForPaint(
    { type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', light[name]);
}

// How a node wants to be sized once it has a parent.
const sizing = new Map();
function sized(node, w, h) {
  sizing.set(node, [w, h]);
  return node;
}
const fill = (node) => sized(node, 'fill');

/** Spacing and radii use tokens when one exists, a raw number otherwise. */
function measure(frame, field, value) {
  const token = typeof value === 'string' ? light['radius/' + value] : light['space/' + value];
  if (token) frame.setBoundVariable(field, token);
  else frame[field] = value;
}

function setEffect(node, name) {
  const style = effectStyles[name];
  if (!style) throw new Error('No effect style ' + name);
  node.effects = style.effects;
  links.push(() => node.setEffectStyleIdAsync(style.id));
}

function text(value, styleName, color = 'text/primary', o = {}) {
  const style = textStyles[styleName];
  if (!style) throw new Error('No text style ' + styleName);
  const t = figma.createText();
  t.fontName = style.fontName;
  t.fontSize = style.fontSize;
  t.lineHeight = style.lineHeight;
  t.letterSpacing = style.letterSpacing;
  t.characters = value;
  t.fills = [paint(color)];
  t.name = o.name || value.slice(0, 24);
  if (o.center) t.textAlignHorizontal = 'CENTER';
  if (o.fill) sizing.set(t, ['fill']);
  links.push(() => t.setTextStyleIdAsync(style.id));
  return t;
}

function add(frame, children) {
  for (const child of children) {
    if (!child) continue;
    frame.appendChild(child);
    const s = sizing.get(child);
    if (!s) continue;
    if (child.type === 'TEXT' && s[0] === 'fill') child.textAutoResize = 'HEIGHT';
    if (s[0] === 'fill') child.layoutSizingHorizontal = 'FILL';
    if (s[1] === 'fill') child.layoutSizingVertical = 'FILL';
  }
  return frame;
}

/** Auto-layout frame. `w`/`h` take a number, or 'fill'; default is hug. */
function box(direction, o = {}, children = []) {
  const f = figma.createFrame();
  f.layoutMode = direction;
  f.primaryAxisSizingMode = 'AUTO';
  f.counterAxisSizingMode = 'AUTO';
  f.name = o.name || 'Group';
  f.fills = o.bg ? [paint(o.bg)] : [];
  f.clipsContent = !!o.clip;
  if (o.gap != null) measure(f, 'itemSpacing', o.gap);
  let p = o.pad == null ? [0, 0, 0, 0] : o.pad;
  if (typeof p === 'number') p = [p, p, p, p];
  if (p.length === 2) p = [p[0], p[1], p[0], p[1]];
  ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].forEach((k, i) => {
    if (p[i]) measure(f, k, p[i]);
  });
  if (o.radius != null) {
    for (const k of ['topLeftRadius', 'topRightRadius', 'bottomLeftRadius', 'bottomRightRadius']) {
      measure(f, k, o.radius);
    }
  }
  if (o.stroke) {
    f.strokes = [paint(o.stroke)];
    f.strokeWeight = o.strokeWeight || 1;
    f.strokeAlign = 'INSIDE';
  }
  if (o.effect) setEffect(f, o.effect);
  f.counterAxisAlignItems = o.align || (direction === 'VERTICAL' ? 'MIN' : 'CENTER');
  f.primaryAxisAlignItems = o.justify || 'MIN';
  const w = typeof o.w === 'number';
  const h = typeof o.h === 'number';
  if (w || h) {
    f.resize(w ? o.w : Math.max(f.width, 10), h ? o.h : Math.max(f.height, 10));
    f.layoutSizingHorizontal = w ? 'FIXED' : 'HUG';
    f.layoutSizingVertical = h ? 'FIXED' : 'HUG';
  }
  if (o.w === 'fill' || o.h === 'fill') sizing.set(f, [o.w, o.h]);
  if (o.wrap) {
    f.layoutWrap = 'WRAP';
    f.counterAxisSpacing = o.gap || 8;
  }
  return add(f, children);
}
const col = (o, children) => box('VERTICAL', o, children);
const line = (o, children) => box('HORIZONTAL', o, children);

function glass(frame, kind = 'regular') {
  frame.fills = [paint('glass/' + kind)];
  setEffect(frame, 'Glass/' + kind[0].toUpperCase() + kind.slice(1));
  frame.strokes = [paint('glass/edge')];
  frame.strokeWeight = 1;
  frame.strokeAlign = 'INSIDE';
  return frame;
}

/** Set component properties by their readable name. Unknown names throw. */
function setProps(instance, props) {
  const next = {};
  const keys = Object.keys(instance.componentProperties);
  for (const [name, value] of Object.entries(props)) {
    const key = keys.find((k) => k.split('#')[0] === name);
    if (!key) throw new Error(instance.name + ' has no property ' + name);
    const isIcon = typeof value === 'string' && value.startsWith('icon/');
    if (isIcon && !comps[value]) throw new Error('No component ' + value);
    next[key] = isIcon ? comps[value].id : value;
  }
  instance.setProperties(next);
  return instance;
}

function use(name, props = {}, layerName) {
  const c = comps[name];
  if (!c) throw new Error('No component ' + name);
  const instance = (c.type === 'COMPONENT_SET' ? c.defaultVariant : c).createInstance();
  setProps(instance, props);
  if (layerName) instance.name = layerName;
  return instance;
}

function withTile(instance, initial) {
  setProps(instance.findOne((n) => n.name === 'Tile'), { Initial: initial });
  return instance;
}

function icon(name, size = 20, color = 'text/primary') {
  const i = use('icon/' + name);
  i.resize(size, size);
  i.name = 'icon';
  i.findOne((n) => n.name === 'glyph').fills = [paint(color)];
  return i;
}

function rect(w, h, color, radius = 0, name = 'Shape') {
  const r = figma.createRectangle();
  r.resize(w, h);
  r.cornerRadius = radius;
  r.fills = [paint(color)];
  r.name = name;
  return r;
}

function float(parent, node, x, y) {
  parent.appendChild(node);
  node.layoutPositioning = 'ABSOLUTE';
  node.x = x;
  node.y = y;
  return node;
}

// ── App-level shorthands ────────────────────────────────────────────

const button = (style, label, iconName, size = 'Large') =>
  use('Button', Object.assign(
    { Style: style, Size: size, Label: label, 'Show icon': !!iconName },
    iconName ? { Icon: 'icon/' + iconName } : {}));
const iconButton = (iconName, material = 'Solid', size = '44') =>
  use('Icon Button', { Material: material, Size: size, Icon: 'icon/' + iconName });
const chip = (label, state = 'Default') => use('Chip', { State: state, Label: label, 'Show icon': false });
const avatar = (type, size, initial) => use('Avatar', { Type: type, Size: String(size), Initial: initial });
const badge = (tone, label) => use('Badge', { Tone: tone, Label: label, 'Show icon': false });
const notice = (tone, title, body) =>
  fill(use('Notice', { Tone: tone, 'Show title': !!title, Title: title || ' ', Body: body }));
const input = (label, value, state = 'Filled', o = {}) =>
  fill(use('Input', {
    Type: o.area ? 'Text Area' : 'Field', State: state, Label: label || ' ', Value: value,
    'Show label': !!label, 'Show helper': !!o.helper, Helper: o.helper || ' ',
  }));
const search = (value, state = 'Empty') => fill(use('Search Field', { Material: 'Solid', State: state, Value: value }));
const listRow = (trailing, title, subtitle, iconName, value) =>
  use('List Row', Object.assign(
    { Trailing: trailing, Title: title, Subtitle: subtitle || ' ', 'Show subtitle': !!subtitle, 'Show icon': !!iconName },
    iconName ? { Icon: 'icon/' + iconName } : {}, value ? { Value: value } : {}));
const person = (action, initial, name, handle) =>
  withTile(use('Person Row', { Action: action, Name: name, Handle: handle }), initial);
const eventCard = (state, emoji, title, meta, going) =>
  fill(withTile(use('Event Card', { State: state, Title: title, Meta: meta, Going: going }), emoji));

const hairline = (inset) =>
  line({ w: 'fill', pad: [0, 0, 0, inset], name: 'Divider' }, [fill(rect(20, 1, 'line/hairline', 0, 'Hairline'))]);
function card(rows, inset = 16) {
  const children = [];
  rows.forEach((row, i) => {
    if (i) children.push(hairline(inset));
    children.push(fill(row));
  });
  return col({ bg: 'bg/card', radius: 'card', clip: true, w: 'fill', name: 'Card' }, children);
}
const label = (value) => text(value, 'Footnote Strong', 'text/secondary');
const note = (value) => text(value, 'Footnote', 'text/tertiary', { fill: true });
const group = (title, children) => col({ gap: 8, w: 'fill', name: title }, [label(title), ...children]);
const heading = (title, body) => col({ gap: 4, w: 'fill', name: 'Heading' }, [
  text(title, 'Title', 'text/primary', { fill: true }),
  body ? text(body, 'Callout', 'text/secondary', { fill: true }) : null,
]);
const actions = (...buttons) => line({ gap: 8, w: 'fill', name: 'Actions' }, buttons.map(fill));
const spacer = () => col({ w: 'fill', h: 'fill', name: 'Spacer' });
const empty = (emoji, title, body, action) => {
  const e = withTile(use('Empty State', { Title: title, Description: body, 'Show action': !!action }), emoji);
  if (action) setProps(e.findOne((n) => n.name === 'Action'), { Label: action });
  return fill(e);
};

function segmented(labels, selected = 0) {
  const props = { Segments: String(labels.length) };
  labels.forEach((l, i) => { props['Label ' + (i + 1)] = l; });
  const s = use('Segmented Control', props);
  if (selected) {
    const a = s.children[0];
    const b = s.children[selected];
    const swap = (x, y, field) => { const keep = x[field]; x[field] = y[field]; y[field] = keep; };
    const styles = [a.effectStyleId, b.effectStyleId];
    swap(a, b, 'fills');
    swap(a, b, 'effects');
    links.push(() => a.setEffectStyleIdAsync(styles[1] || ''));
    links.push(() => b.setEffectStyleIdAsync(styles[0] || ''));
    swap(a.findOne((n) => n.type === 'TEXT'), b.findOne((n) => n.type === 'TEXT'), 'fills');
  }
  return fill(s);
}

/** A 402 × 874 phone screen. */
function screen(name, children, o = {}) {
  const f = col({ w: 402, h: 874, bg: 'bg/page', clip: true, name });
  f.cornerRadius = 44;
  if (o.map) float(f, use('Map Canvas', {}, 'Map'), 0, 0);
  add(f, [use('Status Bar'), ...children]);
  if (o.over) o.over(f);
  float(f, use('Home Indicator'), 0, 853);
  return f;
}
const content = (children, gap = 16) => col({ gap, pad: [4, 16, 0, 16], w: 'fill', name: 'Content' }, children);
const footer = (children) => (f) => {
  const b = col({ w: 402, gap: 12, pad: [12, 16, 40, 16], align: 'CENTER', name: 'Footer' }, children);
  float(f, b, 0, 0);
  b.y = 874 - b.height;
};
const back = (title) => use('Header', { Type: 'Back', Title: title });

const grabber = () => {
  const g = rect(36, 5, 'line/control', 3, 'Grabber');
  g.opacity = 0.5;
  return g;
};
/** A bottom sheet over a dimmed screen. */
function sheet(name, children, o = {}) {
  return screen(name, [], {
    map: o.map !== false,
    over(f) {
      float(f, rect(402, 874, 'glass/scrim', 0, 'Scrim'), 0, 0);
      const s = col({
        w: 402, h: o.h, gap: o.gap || 16, pad: [8, 16, 40, 16], bg: o.bg || 'bg/page',
        align: 'CENTER', effect: 'Elevation/Dialog', name: 'Sheet',
      }, [grabber(), ...children]);
      s.topLeftRadius = 28;
      s.topRightRadius = 28;
      float(f, s, 0, 0);
      s.y = 874 - s.height;
    },
  });
}

// ── Sections ────────────────────────────────────────────────────────

const STEP = 462;
function section(page, name, x, y) {
  const s = figma.createSection();
  page.appendChild(s);
  s.name = name;
  s.x = x;
  s.y = y;
  s.fills = [paint('bg/sunken')];
  return s;
}
function put(sec, node, x, y) {
  sec.appendChild(node);
  node.x = x;
  node.y = y;
  return node;
}
/** Lays rows of screens out and sizes the section round them. */
function rows(sec, list) {
  let y = 80;
  let widest = 1;
  for (const [title, frames] of list) {
    put(sec, text(title, 'Large Title'), 80, y);
    frames.forEach((f, i) => put(sec, f, 80 + i * STEP, y + 80));
    widest = Math.max(widest, frames.length);
    y += 80 + Math.max(...frames.map((f) => f.height)) + 100;
  }
  sec.resizeWithoutConstraints(100 + widest * STEP, y);
}

/** Point every bound colour at the same-named variable in the dark set.
 *  Repeats because an instance's layers only settle after the first pass. */
async function toDark(root) {
  const flip = (paints) => {
    let changed = false;
    const next = paints.map((p) => {
      const bound = p.boundVariables && p.boundVariables.color;
      const name = bound && lightIds[bound.id];
      if (!name || !darkVars[name]) return p;
      changed = true;
      return figma.variables.setBoundVariableForPaint(p, 'color', darkVars[name]);
    });
    return changed ? next : null;
  };
  for (let pass = 0; pass < 4; pass++) {
    const ids = [];
    const walk = (n) => { ids.push(n.id); if ('children' in n) n.children.forEach(walk); };
    walk(root);
    let left = 0;
    for (const id of ids) {
      const n = await figma.getNodeByIdAsync(id);
      if (!n) continue;
      for (const field of ['fills', 'strokes']) {
        if (!Array.isArray(n[field]) || !n[field].length) continue;
        const next = flip(n[field]);
        if (next) { n[field] = next; left++; }
      }
    }
    if (!left) return;
  }
}
async function darkCopy(source) {
  const c = source.clone();
  c.name = source.name + ' · Dark';
  await toDark(c);
  return c;
}
