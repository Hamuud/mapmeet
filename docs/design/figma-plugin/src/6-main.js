// Entry point. Safe to run again: a section that already exists is left alone.

async function main() {
  await boot();
  const built = [];
  const skipped = [];
  const [first, second, third] = figma.root.children;
  const run = async (page, name, build) => {
    await page.loadAsync();
    if (page.children.some((n) => n.name === name)) { skipped.push(name); return; }
    await figma.setCurrentPageAsync(page);
    figma.notify('Building ' + name + '…', { timeout: 2000 });
    await new Promise((resolve) => setTimeout(resolve, 50)); // let the toast paint
    const before = new Set(page.children.map((n) => n.id));
    try {
      await build(page);
      await flushLinks();
    } catch (e) {
      // Leave nothing half-built behind, so the next run starts clean. Anything
      // that was on the page before is lifted back out first, never removed.
      links.length = 0;
      for (const n of page.children.filter((c) => !before.has(c.id))) {
        if ('children' in n) n.children.filter((c) => before.has(c.id)).forEach((c) => page.appendChild(c));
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
  figma.closePlugin(
    (built.length ? 'Built: ' + built.join(', ') + '. ' : 'Nothing to build. ') +
    (skipped.length ? 'Already there: ' + skipped.join(', ') + '.' : ''));
}

main().catch((e) => figma.closePlugin('Stopped. ' + (e && e.message ? e.message : e)));
