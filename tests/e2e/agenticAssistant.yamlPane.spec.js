'use strict';
// YAML pane layout: the header and footer buttons stay on one line at drawer
// width, long lines wrap inside the pane (no horizontal scroll), and the
// designer layout/identity noise is not shown. Mock mode, both themes.

const { test, expect } = require('../../../../fortisoar-widget-harness/tests/e2e/_isolated');
const { resolveWidgetId, DEFAULT_ID } = require('../../../../fortisoar-widget-harness/tests/e2e/_widgetId');

let WIDGET_ID = DEFAULT_ID;
test.beforeAll(async ({ request }) => { WIDGET_ID = await resolveWidgetId(request); });

const LONG = "'{{ vars.input.records[0].destinationIp }}-and-a-very-long-template-that-cannot-fit-on-one-line-in-a-narrow-pane'";
const YAML = [
  'collection: 00 - Demo',
  "description: ''",
  'playbooks:',
  '- name: Agentic Investigation Of An Internet Session With A Long Name',
  '  uuid: f92857af-f627-4c27-83dc-cb46140240ef',
  '  trigger_step_id: start',
  '  steps:',
  '  - type: connector',
  '    name: Check Collector For Destination Host',
  '    pickFromTenant: false',
  '    params:',
  '      ips: ' + LONG,
  '    uuid: 27313afc-f396-50a1-a7a5-669c71685b11',
  "    top: '1030'",
  "    left: '200'",
].join('\n');

for (const theme of ['dark', 'light']) {
  test(`YAML pane at drawer width: no wrapped buttons, no cut-off lines, noise hidden (${theme})`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 560, height: 1000 });
    await page.addInitScript(([id, theme]) => {
      localStorage.setItem('harness.theme', theme);
      localStorage.setItem('harness:config:' + id, JSON.stringify({
        connectorName: 'fsr-playbook-builder', defaultIntent: 'build',
        maxTurns: 10, showUsage: true, seedFromEntity: false
      }));
      localStorage.setItem('harness.widget', id);
      localStorage.setItem('harness.ctx', 'dashboard');
      localStorage.removeItem('fsrPbSession');
      localStorage.removeItem('fsrPbYamlHidden');
    }, [WIDGET_ID, theme]);
    await page.goto(`/?widget=${WIDGET_ID}&context=Dashboard&mock=happy_path&fastmock=1`,
      { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(
      () => window.__agenticAssistant__ && typeof window.__agenticAssistant__.state === 'string',
      null, { timeout: 25000 });
    await page.evaluate((y) => {
      window.__agenticAssistant__.seedTriageDraft(y);
      window.__agenticAssistant__.openDraftInBuild();
    }, YAML);
    const pane = page.locator('[data-testid="yaml-pane"]');
    await expect(pane).toBeVisible();
    await expect(page.locator('[data-testid="yaml-push"]')).toBeVisible();

    await page.locator('.fsr-pb-widget').first().screenshot({ path: testInfo.outputPath(`yaml-pane-${theme}.png`) });

    // Noise hidden, content kept.
    const shown = await page.locator('[data-testid="yaml-panel"]').innerText();
    expect(shown).not.toMatch(/uuid|trigger_step_id|pickFromTenant|\btop:|\bleft:/);
    expect(shown).toContain('Check Collector For Destination Host');

    // The shortened heading still reads PLAYBOOK YAML to tools that find the pane by it.
    expect(await page.locator('.yaml-pane .yaml-head').innerText()).toMatch(/PLAYBOOK\s*YAML/);

    // A narrow pane shows the short label, but the full text stays in the DOM for tools that read it.
    await expect(page.locator('[data-testid="yaml-push"]')).toHaveText(/Create Playbook/);
    await expect(page.locator('[data-testid="yaml-push"] .yb-short')).toBeVisible();
    await expect(page.locator('[data-testid="yaml-push"] .yb-full')).toBeHidden();

    // No stray blank band above the first line (template whitespace must not render).
    const gap = await page.evaluate(() => {
      const b = document.querySelector('.yaml-body').getBoundingClientRect();
      return document.querySelector('.yaml-body .yl').getBoundingClientRect().top - b.top;
    });
    expect(gap).toBeLessThanOrEqual(20);

    // Every header and footer button, and the title, sits on one line.
    const oneLine = await page.evaluate(() => {
      const els = Array.from(document.querySelectorAll(
        '.yaml-pane .yaml-head-btn, .yaml-pane .yaml-actions button, .yaml-pane .yaml-title'));
      return els.map((el) => {
        const cs = getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.3;
        const inner = el.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
        return { id: el.getAttribute('data-testid') || el.className, inner, lh, clipped: el.scrollWidth > el.clientWidth + 1 };
      });
    });
    expect(oneLine.length).toBeGreaterThanOrEqual(6);
    for (const b of oneLine) {
      expect(b.inner, `${b.id} wrapped`).toBeLessThanOrEqual(b.lh * 1.6);
      expect(b.clipped, `${b.id} text cut off`).toBe(false);
    }

    // Long lines wrap inside the pane: no horizontal scroll.
    const overflow = await page.locator('[data-testid="yaml-panel"]').evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);

  });
}
