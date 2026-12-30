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
    for (const c of await figma.variables.getLocalVariableCollectionsAsync())
        names[c.id] = c.name;
    for (const v of await figma.variables.getLocalVariablesAsync()) {
        const c = names[v.variableCollectionId];
        allVars[v.id] = v;
        if (c === 'Color' || c === 'Layout')
            light[v.name] = v;
        if (c === 'Color')
            lightIds[v.id] = v.name;
        if (c === 'Color · Dark')
            darkVars[v.name] = v;
    }
    for (const s of await figma.getLocalTextStylesAsync())
        textStyles[s.name] = s;
    for (const s of await figma.getLocalEffectStylesAsync())
        effectStyles[s.name] = s;
    const library = figma.root.children[0];
    await library.loadAsync();
    for (const n of library.findAllWithCriteria({ types: ['COMPONENT', 'COMPONENT_SET'] })) {
        if (n.parent.type !== 'COMPONENT_SET')
            comps[n.name] = n;
    }
    if (!comps['Tab Bar'] || !light['bg/page']) {
        throw new Error('Open the MapMeet Liquid Glass file first: its components were not found.');
    }
}
async function flushLinks() {
    while (links.length)
        await links.shift()();
}
/** A paint bound to a colour variable. */
function paint(name) {
    if (!light[name])
        throw new Error('No colour variable ' + name);
    return figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', light[name]);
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
    if (token)
        frame.setBoundVariable(field, token);
    else
        frame[field] = value;
}
function setEffect(node, name) {
    const style = effectStyles[name];
    if (!style)
        throw new Error('No effect style ' + name);
    node.effects = style.effects;
    links.push(() => node.setEffectStyleIdAsync(style.id));
}
function text(value, styleName, color = 'text/primary', o = {}) {
    const style = textStyles[styleName];
    if (!style)
        throw new Error('No text style ' + styleName);
    const t = figma.createText();
    t.fontName = style.fontName;
    t.fontSize = style.fontSize;
    t.lineHeight = style.lineHeight;
    t.letterSpacing = style.letterSpacing;
    t.characters = value;
    t.fills = [paint(color)];
    t.name = o.name || value.slice(0, 24);
    if (o.center)
        t.textAlignHorizontal = 'CENTER';
    if (o.fill)
        sizing.set(t, ['fill']);
    links.push(() => t.setTextStyleIdAsync(style.id));
    return t;
}
function add(frame, children) {
    for (const child of children) {
        if (!child)
            continue;
        frame.appendChild(child);
        const s = sizing.get(child);
        if (!s)
            continue;
        if (child.type === 'TEXT' && s[0] === 'fill')
            child.textAutoResize = 'HEIGHT';
        if (s[0] === 'fill')
            child.layoutSizingHorizontal = 'FILL';
        if (s[1] === 'fill')
            child.layoutSizingVertical = 'FILL';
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
    if (o.gap != null)
        measure(f, 'itemSpacing', o.gap);
    let p = o.pad == null ? [0, 0, 0, 0] : o.pad;
    if (typeof p === 'number')
        p = [p, p, p, p];
    if (p.length === 2)
        p = [p[0], p[1], p[0], p[1]];
    ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].forEach((k, i) => {
        if (p[i])
            measure(f, k, p[i]);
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
    if (o.effect)
        setEffect(f, o.effect);
    f.counterAxisAlignItems = o.align || (direction === 'VERTICAL' ? 'MIN' : 'CENTER');
    f.primaryAxisAlignItems = o.justify || 'MIN';
    const w = typeof o.w === 'number';
    const h = typeof o.h === 'number';
    if (w || h) {
        f.resize(w ? o.w : Math.max(f.width, 10), h ? o.h : Math.max(f.height, 10));
        f.layoutSizingHorizontal = w ? 'FIXED' : 'HUG';
        f.layoutSizingVertical = h ? 'FIXED' : 'HUG';
    }
    if (o.w === 'fill' || o.h === 'fill')
        sizing.set(f, [o.w, o.h]);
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
        if (!key)
            throw new Error(instance.name + ' has no property ' + name);
        const isIcon = typeof value === 'string' && value.startsWith('icon/');
        if (isIcon && !comps[value])
            throw new Error('No component ' + value);
        next[key] = isIcon ? comps[value].id : value;
    }
    instance.setProperties(next);
    return instance;
}
function use(name, props = {}, layerName) {
    const c = comps[name];
    if (!c)
        throw new Error('No component ' + name);
    const instance = (c.type === 'COMPONENT_SET' ? c.defaultVariant : c).createInstance();
    setProps(instance, props);
    if (layerName)
        instance.name = layerName;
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
const button = (style, label, iconName, size = 'Large') => use('Button', Object.assign({ Style: style, Size: size, Label: label, 'Show icon': !!iconName }, iconName ? { Icon: 'icon/' + iconName } : {}));
const iconButton = (iconName, material = 'Solid', size = '44') => use('Icon Button', { Material: material, Size: size, Icon: 'icon/' + iconName });
const chip = (label, state = 'Default') => use('Chip', { State: state, Label: label, 'Show icon': false });
const avatar = (type, size, initial) => use('Avatar', { Type: type, Size: String(size), Initial: initial });
const badge = (tone, label) => use('Badge', { Tone: tone, Label: label, 'Show icon': false });
const notice = (tone, title, body) => fill(use('Notice', { Tone: tone, 'Show title': !!title, Title: title || ' ', Body: body }));
const input = (label, value, state = 'Filled', o = {}) => fill(use('Input', {
    Type: o.area ? 'Text Area' : 'Field', State: state, Label: label || ' ', Value: value,
    'Show label': !!label, 'Show helper': !!o.helper, Helper: o.helper || ' ',
}));
const search = (value, state = 'Empty') => fill(use('Search Field', { Material: 'Solid', State: state, Value: value }));
const listRow = (trailing, title, subtitle, iconName, value) => use('List Row', Object.assign({ Trailing: trailing, Title: title, Subtitle: subtitle || ' ', 'Show subtitle': !!subtitle, 'Show icon': !!iconName }, iconName ? { Icon: 'icon/' + iconName } : {}, value ? { Value: value } : {}));
const person = (action, initial, name, handle) => withTile(use('Person Row', { Action: action, Name: name, Handle: handle }), initial);
const eventCard = (state, emoji, title, meta, going) => fill(withTile(use('Event Card', { State: state, Title: title, Meta: meta, Going: going }), emoji));
const hairline = (inset) => line({ w: 'fill', pad: [0, 0, 0, inset], name: 'Divider' }, [fill(rect(20, 1, 'line/hairline', 0, 'Hairline'))]);
function card(rows, inset = 16) {
    const children = [];
    rows.forEach((row, i) => {
        if (i)
            children.push(hairline(inset));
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
    if (action)
        setProps(e.findOne((n) => n.name === 'Action'), { Label: action });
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
    if (o.map)
        float(f, use('Map Canvas', {}, 'Map'), 0, 0);
    add(f, [use('Status Bar'), ...children]);
    if (o.over)
        o.over(f);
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
            if (!name || !darkVars[name])
                return p;
            changed = true;
            return figma.variables.setBoundVariableForPaint(p, 'color', darkVars[name]);
        });
        return changed ? next : null;
    };
    for (let pass = 0; pass < 4; pass++) {
        const ids = [];
        const walk = (n) => { ids.push(n.id); if ('children' in n)
            n.children.forEach(walk); };
        walk(root);
        let left = 0;
        for (const id of ids) {
            const n = await figma.getNodeByIdAsync(id);
            if (!n)
                continue;
            for (const field of ['fills', 'strokes']) {
                if (!Array.isArray(n[field]) || !n[field].length)
                    continue;
                const next = flip(n[field]);
                if (next) {
                    n[field] = next;
                    left++;
                }
            }
        }
        if (!left)
            return;
    }
}
async function darkCopy(source) {
    const c = source.clone();
    c.name = source.name + ' · Dark';
    await toDark(c);
    return c;
}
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
const panel = (title, body, children, w = 960) => col({ gap: 20, pad: 24, radius: 'sheet', bg: 'bg/page', w, name: title }, [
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
        e.fills = [figma.variables.setBoundVariableForPaint({ type: 'SOLID', color: { r: 0, g: 0, b: 0 } }, 'color', variable)];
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
    const intro = text('Content is paper: opaque cards on a warm page, no borders, easy to read. Controls that float over content are glass. Nothing else is. Indigo means interactive or selected, orange means create or unread, ink carries primary text and the primary button.', 'Body', 'text/secondary');
    intro.textAutoResize = 'HEIGHT';
    intro.resize(900, intro.height);
    put(sec, intro, 80, 128);
    const groups = {};
    for (const name of Object.values(lightIds)) {
        const key = name.split('/')[0];
        (groups[key] = groups[key] || []).push(name);
    }
    const colour = panel('Colour', 'Each token has a light and a dark value under the same name. Left dot is light, right dot is dark.', Object.entries(groups).map(([key, names]) => col({ gap: 12, w: 'fill', name: key }, [
        label(key[0].toUpperCase() + key.slice(1)),
        line({ gap: 16, w: 'fill', wrap: true, name: 'Swatches' }, names.map(swatch)),
    ])));
    put(sec, colour, 80, 220);
    const type = panel('Typography', 'One family, eleven styles. Inter here; the iOS app uses the system font. Nothing below 11.', Object.values(textStyles).map((s) => line({ gap: 16, w: 'fill', name: s.name }, [
        text(s.name, s.name, 'text/primary', { fill: true }),
        text(s.fontSize + ' / ' + (s.lineHeight.value || 'auto') + ' · ' + s.fontName.style, 'Footnote', 'text/tertiary'),
    ])), 860);
    put(sec, type, 1080, 220);
    const space = panel('Spacing', 'A 4-point scale. 16 is the screen margin, 12 the gap between cards.', [
        line({ gap: 20, align: 'MAX', name: 'Scale' }, [4, 8, 12, 16, 20, 24, 32, 40].map((n) => col({ gap: 8, align: 'CENTER', name: 'space/' + n }, [rect(n, n, 'brand/fill', 2), text(String(n), 'Footnote', 'text/secondary')]))),
    ], 860);
    put(sec, space, 1080, type.y + type.height + 40);
    const radius = panel('Corner radius', 'By role, not by taste. Buttons, chips and fields that float are full capsules.', [
        line({ gap: 20, name: 'Scale' }, [['tile', 10], ['control', 14], ['card', 20], ['sheet', 28], ['full', 999]].map(([n, v]) => col({ gap: 8, align: 'CENTER', name: 'radius/' + n }, [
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
        line({ gap: 24, pad: 16, name: 'Elevation' }, ['Create', 'Dialog', 'Pin'].map((n) => col({ w: 200, h: 88, radius: 'card', bg: 'bg/raised', align: 'CENTER', justify: 'CENTER', effect: 'Elevation/' + n, name: 'Elevation ' + n }, [
            text('Elevation / ' + n, 'Callout Strong')
        ]))),
    ], 860);
    put(sec, materials, 1080, radius.y + radius.height + 40);
    const iconography = panel('Iconography', 'Ionicons, the set the app already ships. Outline at rest, filled when selected. 16 inline, 20 in rows and buttons, 24 in bars.', [
        line({ gap: 24, name: 'Sizes' }, [16, 20, 24].map((n) => col({ gap: 8, align: 'CENTER', name: 'icon ' + n }, [icon('calendar-outline', n), text(String(n), 'Footnote', 'text/secondary')]))),
        line({ gap: 16, w: 'fill', wrap: true, name: 'All icons' }, Object.keys(comps).filter((n) => n.startsWith('icon/')).sort().map((n) => icon(n.slice(5), 24))),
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
// Page 2: "02 — Navigation".
function mapStage(w, h, name) {
    const f = col({ w, h, radius: 'card', clip: true, bg: 'map/land', name });
    float(f, use('Map Canvas'), (w - 402) / 2, -420);
    return f;
}
async function buildNavigation(page) {
    const sec = section(page, '02 — Navigation', 0, 0);
    put(sec, text('Bottom navigation', 'Large Title'), 80, 80);
    const intro = text('One floating glass capsule replaces the edge-to-edge bar. Same four destinations, same order, same guest rules. Selection shows three ways at once (capsule, filled icon, brand colour), so it never depends on colour alone.', 'Body', 'text/secondary');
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
        col({ w: 'fill', gap: 16, pad: 24, radius: 'card', bg: 'map/water', align: 'CENTER', name: 'States' }, ['Map', 'Events', 'Chat', 'You'].map((s) => use('Tab Bar', { Selected: s }))),
    ], 900);
    put(sec, states, 1020, 220);
    const item = (state, caption, props) => col({ gap: 12, align: 'CENTER', name: caption }, [
        use('Tab Item', Object.assign({ State: state, 'Show badge': false }, props)), text(caption, 'Footnote', 'text/secondary')
    ]);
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
        if (o.scrim)
            float(f, rect(260, 300, 'glass/scrim', 0, 'Scrim'), 0, 0);
        const bar = use('Tab Bar', { Selected: 'Map' });
        bar.rescale(0.62);
        bar.opacity = o.opacity || 1;
        float(f, bar, 15, barY);
        if (o.sheet)
            float(f, col({ w: 260, h: o.sheet + 24, pad: 8, align: 'CENTER', bg: 'bg/raised', radius: 'card', name: 'Sheet' }, [grabber()]), 0, 300 - o.sheet);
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
    if (main && main.y < bottom + 200)
        main.y = bottom + 200;
}
// Page 3: "04 — Secondary Screens". People and events are invented.
const logo = () => line({ w: 64, h: 64, radius: 'card', bg: 'brand/fill', justify: 'CENTER', name: 'App mark' }, [icon('location', 32, 'text/on-fill')]);
const inlineLink = (lead, action) => line({ gap: 4, w: 'fill', justify: 'CENTER', name: 'Link row' }, [
    text(lead, 'Callout', 'text/secondary'), text(action, 'Callout Strong', 'brand/text')
]);
const orDivider = () => line({ gap: 12, w: 'fill', name: 'Or' }, [
    fill(rect(20, 1, 'line/hairline')), text('or', 'Footnote', 'text/tertiary'), fill(rect(20, 1, 'line/hairline'))
]);
const large = (title, body) => col({ gap: 8, w: 'fill', name: 'Heading' }, [
    text(title, 'Large Title', 'text/primary', { fill: true }), text(body, 'Body', 'text/secondary', { fill: true })
]);
function bubble(side, body, time, o = {}) {
    const mine = side === 'Outgoing';
    const props = { Side: side, Reply: o.quote ? 'Yes' : 'No', Text: body, Time: time };
    if (!mine)
        props.Sender = o.from || 'Marta';
    if (o.quote) {
        props['Quote name'] = o.quote[0];
        props['Quote text'] = o.quote[1];
    }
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
                input('Password', 'At least 8 characters', 'Empty'), input('Date of birth', '14 May 1998')])], { over: footer([fill(button('Primary', 'Continue')), inlineLink('Already have an account?', 'Sign in')]) }),
        screen('Reset password', [back('Reset password'), content([large('Reset password', 'We’ll email you a secure reset link.'), input('Email', 'you@example.com', 'Empty')])], { over: footer([fill(button('Primary', 'Send reset link')), inlineLink('Remembered it?', 'Back to sign in')]) }),
        screen('New password', [back('New password'), content([large('New password', 'Choose something you haven’t used elsewhere.'),
                input('New password', '••••••••••'), input('Confirm password', '••••••••', 'Error', { helper: 'The passwords don’t match' })])], { over: footer([fill(button('Primary', 'Update password'))]) }),
        screen('Choose a handle', [content([col({ h: 24, name: 'Gap' }), centred(avatar('Person', 88, 'N')), large('Almost there', 'Pick the handle people will see on your profile.'),
                input('Display name', 'Nika Orlan'), input('Username', 'nika.o', 'Focused'),
                line({ gap: 8, name: 'Availability' }, [icon('checkmark-circle', 20, 'success/text'), text('@nika.o is free', 'Callout Strong', 'success/text')]),
                note('Letters, numbers, “_” and “.”, 3 to 24 characters.')])], { over: footer([fill(button('Primary', 'Start exploring')), fill(button('Ghost', 'Keep the one you gave me'))]) }),
        screen('Date of birth', [content([col({ h: 24, name: 'Gap' }), large('How old are you?', 'MapMeet puts people in the same room, so we ask once. Nobody else sees your birthday.'),
                input('Date of birth', '14 May 1998', 'Focused'),
                notice('Neutral', 'Only you can read it', 'Stored apart from your profile. We use it to check your age and nothing else.')])], { over: footer([fill(button('Primary', 'Continue')), fill(button('Ghost', 'Sign out instead'))]) }),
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
            bubble('Outgoing', 'Hi! Loved the walk today.', '10:12', { w: 236 })
        ], 'Empty', col({ w: 402, gap: 12, pad: 16, name: 'Request bar' }, [
            notice('Brand', 'Waiting for Sofia', 'You can send more once your friend request is accepted.'), fill(button('Tinted', 'Requested', 'checkmark', 'Medium'))
        ])),
    ];
    const profile = (name, tab, body) => screen(name, [back('Profile'), content([
            col({ gap: 8, w: 'fill', align: 'CENTER', name: 'Identity' }, [avatar('Person', 88, 'M'), text('Marta Koval', 'Title'), text('@marta.k', 'Callout', 'text/tertiary')]),
            actions(button('Primary', 'Add friend', 'person-add-outline', 'Medium'), button('Secondary', 'Message', 'chatbubble-outline', 'Medium')),
            line({ gap: 12, pad: 16, radius: 'card', bg: 'bg/card', w: 'fill', name: 'Rating' }, [
                col({ w: 'fill', name: 'Score' }, [text('96%', 'Title'), text('48 ratings', 'Footnote', 'text/tertiary')]),
                iconButton('thumbs-up-outline'), iconButton('thumbs-down-outline')
            ]),
            segmented(['Upcoming', 'Past', 'Reviews'], tab), ...body
        ])]);
    const list = (children) => content([search('Search by @username'), segmented(['Friends', 'Requests'], children.tab || 0), ...children.body]);
    const people = [
        profile('Public profile', 0, [eventCard('Default', '🎷', 'Rooftop jazz & vinyl', 'Tonight 19:30 · 1.2 km', '14 going'), eventCard('Default', '🎺', 'Brass in the park', 'Sat 17:00 · 2.2 km', '31 going')]),
        profile('Public profile · reviews', 2, [
            input('', 'Share your experience. It’s posted anonymously', 'Empty', { area: true }), fill(button('Primary', 'Post anonymously', null, 'Medium')),
            col({ gap: 8, pad: 16, radius: 'card', bg: 'bg/card', w: 'fill', name: 'Review' }, [text('Anonymous', 'Callout Strong'), text('Warm host, great playlist, started on time.', 'Body', 'text/secondary', { fill: true })])
        ]),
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
                        listRow('Value', 'Language', '', 'globe-outline', 'English'), listRow('Value', 'Search radius', '', 'options-outline', '10 km')], 60)])
            ])]),
        screen('Settings · lower half', [back('Settings'), content([
                group('Appearance', [segmented(['Light', 'Dark', 'Auto'], 2), card([listRow('Value', 'Favourite reaction', '', 'happy-outline', '❤️')], 60)]),
                group('Moderation', [card([listRow('Chevron', 'Complaints & reports', 'Staff only', 'shield-checkmark-outline')], 60)]),
                group('Support', [card([listRow('Chevron', 'Help center', '', 'help-circle-outline'), listRow('Chevron', 'Send feedback', 'Attach photos or video', 'chatbubble-outline'), listRow('Chevron', 'Terms & privacy', '', 'document-text-outline')], 60)]),
                fill(button('Secondary', 'Sign out', 'log-out-outline')), centred(text('Delete account', 'Callout Strong', 'danger/text'))
            ])]),
        screen('Edit profile', [back('Edit profile'), content([
                centred(col({ gap: 8, align: 'CENTER', name: 'Photo' }, [avatar('Person', 88, 'N'), button('Tinted', 'Change photo', 'camera', 'Small')])),
                input('Display name', 'Nika Orlan'), input('Bio', 'Runs, records and too much coffee.', 'Filled', { area: true, helper: '34 of 240' }),
                card([listRow('Value', 'Phone', '', 'call-outline', 'Verified')], 60),
                group('Interests', [line({ gap: 8, w: 'fill', wrap: true, name: 'Chips' }, [chip('🎵 Music', 'Selected'), chip('🏃 Running', 'Selected'), chip('🎨 Art'), chip('🎲 Games'), chip('🍜 Food'), chip('🎬 Cinema', 'Selected')])])
            ])], { over: footer([fill(button('Primary', 'Save changes'))]) }),
        screen('Notifications', [back('Notifications'), content([
                card([listRow('Switch', 'Push notifications', 'Turn everything off without signing out', 'notifications-outline')], 60),
                group('What you hear about', [card([listRow('Switch', 'Messages', 'Events, groups and direct'), listRow('Switch', 'People joining', 'Your events and groups'), listRow('Switch', 'Your events', 'An hour before, or if plans change'), listRow('Switch', 'Friends', 'Requests and accepts'), listRow('Switch', 'New events near you', 'Every day or two')])]),
                notice('Neutral', 'What counts as your area', 'Events within 10 km of where you last opened the map.')
            ])]),
        screen('Privacy', [back('Privacy'), content([heading('Who can see the events I’m attending?', 'This controls the Upcoming list on your profile.'),
                card([listRow('None', 'Nobody', 'Only you can see them'), listRow('Radio', 'Friends only', 'People you’re friends with'), listRow('None', 'Everyone', 'Anyone who views your profile')])])]),
        screen('Premium', [back('Premium'), content([large('Make your pins yours', 'Cancel any time. You keep Premium until the paid period ends.'),
                card([['color-palette-outline', 'Any pin colour'], ['sparkles-outline', 'Animated pin effects'], ['location-outline', '25 pins a day instead of 5'], ['ribbon-outline', 'A badge on your profile']].map(([i, t]) => listRow('None', t, '', i)), 60),
                card([listRow('Radio', 'Monthly', 'Price from the App Store'), listRow('None', 'Yearly', 'Price from the App Store')])])], { over: footer([fill(button('Primary', 'Subscribe')), text('Renews automatically until you cancel.', 'Footnote', 'text/tertiary'), text('Restore  ·  Terms  ·  Privacy', 'Footnote Strong', 'brand/text')]) }),
        screen('Premium · active', [back('Premium'), content([col({ h: 40, name: 'Gap' }), empty('✨', 'Premium is active', 'Renews on 14 February.'),
                notice('Neutral', 'Manage or cancel', 'Settings, Apple Account, Subscriptions.')])]),
    ];
    const other = [
        screen('Moderation · reports', [back('Complaints & reports'), content([segmented(['Reports', 'Roles']),
                line({ gap: 8, name: 'Status' }, [chip('Open', 'Selected'), chip('Resolved'), chip('Dismissed')]),
                ...[['Event', 'Misleading description', '2 reports'], ['Person', 'Rude messages', '1 report']].map(([k, r, n]) => col({ gap: 12, pad: 16, radius: 'card', bg: 'bg/card', w: 'fill', name: 'Report card' }, [
                    line({ gap: 8, name: 'Tags' }, [badge('Neutral', k), badge('Warning', n)]), text(r, 'Headline'),
                    text('Sent today at 11:20. Tap to see the detail and act.', 'Callout', 'text/secondary', { fill: true }),
                    actions(button('Secondary', 'Dismiss', null, 'Medium'), button('Primary', 'Review', null, 'Medium'))
                ]))])]),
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
    for (const s of [access[0], rooms[0], people[0], settings[0], settings[5]])
        dark.push(await darkCopy(s));
    const y = sec.height;
    put(sec, text('Dark theme', 'Large Title'), 80, y);
    dark.forEach((f, i) => put(sec, f, 80 + i * STEP, y + 80));
    sec.resizeWithoutConstraints(sec.width, y + 80 + 874 + 100);
    return sec;
}
// Page 3: "05 — Modals & Components". Every sheet, dialog and state.
const sheetHeader = (title, body) => line({ gap: 12, w: 'fill', align: 'MIN', name: 'Sheet header' }, [heading(title, body), iconButton('close', 'Solid', '36')]);
const plain = (rowsList) => card(rowsList, 16);
const emojiGrid = (list, selected) => line({ gap: 8, w: 'fill', wrap: true, name: 'Emoji grid' }, list.map((e, i) => line({ w: 52, h: 52, radius: 'control', bg: i === selected ? 'brand/tint' : 'bg/card', stroke: i === selected ? 'brand/fill' : undefined, strokeWeight: 2, justify: 'CENTER', name: 'Emoji option' }, [text(e, 'Title')])));
function dialog(name, type, title, body, cancel, confirm, extra) {
    return screen(name, [], {
        over(f) {
            float(f, rect(402, 874, 'glass/scrim', 0, 'Scrim'), 0, 0);
            const d = use('Dialog', { Type: type, Title: title, Message: body });
            setProps(d.findOne((n) => n.name === 'Cancel'), { Label: cancel });
            setProps(d.findOne((n) => n.name === 'Confirm'), { Label: confirm });
            float(f, d, 40, 0);
            d.y = (874 - d.height) / 2;
            if (extra)
                extra(f, d);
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
    for (const s of [events[0], chat[2], account[0], dialogs[1]])
        dark.push(await darkCopy(s));
    const top = sec.height;
    put(sec, text('Dark theme', 'Large Title'), 80, top);
    dark.forEach((f, i) => put(sec, f, 80 + i * STEP, top + 80));
    sec.resizeWithoutConstraints(sec.width, top + 80 + 874 + 100);
    return sec;
}
// Entry point. Safe to run again: a section that already exists is left alone.
async function main() {
    await boot();
    const built = [];
    const skipped = [];
    const [first, second, third] = figma.root.children;
    const run = async (page, name, build) => {
        await page.loadAsync();
        if (page.children.some((n) => n.name === name)) {
            skipped.push(name);
            return;
        }
        await figma.setCurrentPageAsync(page);
        figma.notify('Building ' + name + '…', { timeout: 2000 });
        await new Promise((resolve) => setTimeout(resolve, 50)); // let the toast paint
        const before = new Set(page.children.map((n) => n.id));
        try {
            await build(page);
            await flushLinks();
        }
        catch (e) {
            // Leave nothing half-built behind, so the next run starts clean. Anything
            // that was on the page before is lifted back out first, never removed.
            links.length = 0;
            for (const n of page.children.filter((c) => !before.has(c.id))) {
                if ('children' in n)
                    n.children.filter((c) => before.has(c.id)).forEach((c) => page.appendChild(c));
                n.remove();
            }
            throw new Error(name + ': ' + (e && e.message ? e.message : e));
        }
        built.push(name);
    };
    await run(first, '01 — Design System', buildFoundations);
    await run(second, '02 — Navigation', buildNavigation);
    await run(third, '04 — Secondary Screens', buildSecondary);
    await run(third, '05 — Modals & Components', (page) => {
        const above = page.children.find((n) => n.name === '04 — Secondary Screens');
        return buildModals(page, above ? above.y + above.height + 400 : 0);
    });
    figma.closePlugin((built.length ? 'Built: ' + built.join(', ') + '. ' : 'Nothing to build. ') +
        (skipped.length ? 'Already there: ' + skipped.join(', ') + '.' : ''));
}
main().catch((e) => figma.closePlugin('Stopped. ' + (e && e.message ? e.message : e)));
