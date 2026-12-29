import fs from 'node:fs';
import path from 'node:path';
import type { Page } from '@playwright/test';
import { test } from '@fixtures/base';
import { findInspectRequest } from '@config/env';
import { project } from '@config/project';
import { redact } from '@utils/assertHelpers';

// The page inspector behind `npm run inspect:ui` (scripts/inspect-ui.mts), not a test: it runs only in the
// `inspect` project, which exists only while an inspection is requested. It opens a page as a role, makes
// the listed steps, and writes what a test writer needs: the accessibility tree and every element with the
// app's test-id attribute (`project.testIdAttribute`, here data-test). Read-only: the steps click, check filters
// and pick list options, which change only what the page shows; it never types or submits. The output is masked
// like reports, and so are the secrets the page itself shows (maskShownSecrets).

const OUTPUT_DIR = path.join('test-results', 'inspect');
const TEST_ID = project.testIdAttribute;
/** The attributes apps usually mark elements with for tests: looked for when a page has none of the project's. */
const COMMON_TEST_IDS = ['data-testid', 'data-test', 'data-test-id', 'data-qa', 'data-cy'];
const MAX_TEXT = 80;
/** Ids such as product-01JZ... (ULIDs) are collapsed to product-<id>, so a grid of cards is one row. */
const RECORD_ID = /-[0-9A-HJKMNP-TV-Z]{26}$/;
/** What redact puts in a secret's place. */
const MASK = '***';
/**
 * A test id, aria-label or title that names a secret: an element (not a link, button or field) named so shows one,
 * such as a two-factor setup secret, an API key or a one-time password.
 */
const SECRET_NAME = '(^|[^a-z])(secret|token|password|passwd|passcode|api[-_ ]?key|otp|totp|mfa|2fa)([^a-z]|$)';
/** A secret in a URL's query string, e.g. otpauth://totp/...?secret=<value> or a reset link's token=<value>. */
const SECRET_QUERY = /([?&](?:secret|token|key|code|password|otp)=)[^&#\s"'<>]+/gi;

interface TestIdElement {
  testId: string;
  element: string;
  role: string;
  text: string;
  visible: boolean;
  disabled: boolean;
  /** The full text of an element that shows a secret, to mask it wherever it appears; its `text` is masked. */
  secret?: string;
}

/**
 * Waits until the page stops loading and rendering: the network is idle, then the page's text and element
 * count stay the same for a second (the app may fetch data after the network first goes quiet). A page
 * that keeps changing is inspected as it is after about 10 s. This is a tool, so polling is fine here.
 */
async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => undefined);
  const snapshot = () => page.evaluate(() => `${document.querySelectorAll('*').length}:${document.body.innerText}`);
  let previous = await snapshot();
  for (let stableFor = 0, waited = 0; stableFor < 1_000 && waited < 10_000; waited += 250) {
    await page.waitForTimeout(250);
    const current = await snapshot();
    stableFor = current === previous ? stableFor + 250 : 0;
    previous = current;
  }
}

/**
 * One step of an inspection: `click:<data-test>`, `check:<label>` (found by its label, because filter
 * checkboxes have record ids) or `select:<data-test>=<option label>`.
 */
async function makeStep(page: Page, step: string): Promise<void> {
  const [kind, ...rest] = step.split(':');
  const target = rest.join(':');
  if (kind === 'click') {
    await page.getByTestId(target).first().click();
  } else if (kind === 'check') {
    await page.getByLabel(target, { exact: true }).first().check();
  } else if (kind === 'select') {
    const [testId, option] = [target.slice(0, target.indexOf('=')), target.slice(target.indexOf('=') + 1)];
    await page.getByTestId(testId).first().selectOption({ label: option });
  } else {
    throw new Error(`Unknown inspection step "${step}"`);
  }
}

async function readTestIdElements(page: Page): Promise<TestIdElement[]> {
  return page.locator(`[${TEST_ID}]`).evaluateAll(
    (elements, { maxText, testIdAttribute, secretName, mask }) => {
      const implicitRole = (tag: string, type: string | null): string => {
        if (tag === 'a') return 'link';
        if (tag === 'button') return 'button';
        if (tag === 'select') return 'combobox';
        if (tag === 'textarea') return 'textbox';
        if (tag === 'img') return 'img';
        if (/^h[1-6]$/.test(tag)) return 'heading';
        if (tag === 'input') {
          if (type === 'checkbox' || type === 'radio') return type;
          if (type === 'range') return 'slider';
          if (type === 'submit' || type === 'button') return 'button';
          return 'textbox';
        }
        return '';
      };
      const shorten = (text: string): string => {
        const flat = text.replace(/\s+/g, ' ').trim();
        return flat.length > maxText ? `${flat.slice(0, maxText)}…` : flat;
      };

      return elements.map((el) => {
        const tag = el.tagName.toLowerCase();
        const type = el.getAttribute('type');
        // Fields show their label, never their value (it may hold a typed or prefilled secret).
        const isField = tag === 'input' || tag === 'textarea' || tag === 'select';
        const label = (el as HTMLInputElement).labels?.[0]?.innerText ?? '';
        const named = el.getAttribute('aria-label') || el.getAttribute('title') || '';
        let text = shorten(isField ? named || label || el.getAttribute('placeholder') || '' : (el as HTMLElement).innerText || named);
        if (tag === 'select') {
          // Options in full: tests pick them by label.
          const options = [...(el as HTMLSelectElement).options].map((option) => option.label.trim()).filter(Boolean);
          text = `${text ? `${text}; ` : ''}options: ${options.join(' / ')}`;
        }
        if (isField) {
          // Limits the HTML declares; validation done only in the app's code doesn't show here.
          const limits = ['required', 'minlength', 'maxlength', 'min', 'max', 'pattern']
            .filter((name) => el.hasAttribute(name))
            .map((name) => (name === 'required' ? name : `${name} ${el.getAttribute(name)}`));
          if (limits.length) text = `${text ? `${text}; ` : ''}limits: ${limits.join(', ')}`;
        }
        const role = el.getAttribute('role') ?? implicitRole(tag, type);
        // A field never shows its value here, and a link's or a button's text is a label ("Forgot your password?").
        const names = `${el.getAttribute(testIdAttribute) ?? ''} ${named}`.toLowerCase();
        const showsSecret = !isField && role !== 'link' && role !== 'button' && new RegExp(secretName).test(names);
        const shown = ((el as HTMLElement).innerText ?? '').trim();
        return {
          testId: el.getAttribute(testIdAttribute) ?? '',
          element: type ? `${tag}[${type}]` : tag,
          role,
          text: showsSecret && shown ? mask : text,
          visible: (el as HTMLElement).checkVisibility(),
          disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true',
          ...(showsSecret && shown ? { secret: shown } : {}),
        };
      });
    },
    { maxText: MAX_TEXT, testIdAttribute: TEST_ID, secretName: SECRET_NAME, mask: MASK }
  );
}

/**
 * The report with what the page shows of a secret masked everywhere, the accessibility tree included: the whole text
 * of each element that shows one (readTestIdElements), and each of its words that looks like a key or a code (12
 * characters or more, or 6 or more with a digit, so "Secret:" stays), longest first; then secrets in URLs' query
 * strings. The values reach no file.
 */
function maskShownSecrets(report: string, secrets: string[]): string {
  const values = new Set<string>();
  for (const secret of secrets) {
    if (secret.length >= 6) values.add(secret);
    for (const word of secret.split(/\s+/)) {
      if (word.length >= 12 || (word.length >= 6 && /\d/.test(word))) values.add(word);
    }
  }
  const masked = [...values].sort((a, b) => b.length - a.length).reduce((text, value) => text.replaceAll(value, MASK), report);
  return masked.replace(SECRET_QUERY, `$1${MASK}`);
}

/** How many different texts a row lists before "+N more". */
const MAX_TEXTS = 6;

/**
 * One row per data-test id (record ids collapsed), with the count, the first element's details and up to
 * MAX_TEXTS of the group's different texts (category names, product names).
 */
function testIdTable(elements: TestIdElement[]): string {
  const rows = new Map<string, { first: TestIdElement; count: number; visible: number; disabled: number; texts: string[] }>();
  for (const element of elements) {
    const key = element.testId ? element.testId.replace(RECORD_ID, '-<id>') : '(empty)';
    const row = rows.get(key) ?? { first: element, count: 0, visible: 0, disabled: 0, texts: [] };
    row.count += 1;
    if (element.visible) row.visible += 1;
    if (element.disabled) row.disabled += 1;
    if (element.text && !row.texts.includes(element.text)) row.texts.push(element.text);
    rows.set(key, row);
  }
  // Backslashes first, so a text ending in "\" can't turn the cell's closing "|" into a literal one.
  const cell = (text: string) => text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
  const lines = [`| ${TEST_ID} | count (visible) | element | role | text | disabled |`, '|---|---|---|---|---|---|'];
  for (const [key, { first, count, visible, disabled, texts }] of rows) {
    const shown = texts.slice(0, MAX_TEXTS).map((text) => (texts.length > 1 ? `"${text}"` : text)).join(', ');
    const more = texts.length > MAX_TEXTS ? ` … +${texts.length - MAX_TEXTS} more` : '';
    const disabledCell = disabled === 0 ? '' : disabled === count ? 'yes' : `${disabled} of ${count}`;
    lines.push(`| \`${key}\` | ${count} (${visible}) | ${first.element} | ${first.role} | ${cell(shown + more)} | ${disabledCell} |`);
  }
  return lines.join('\n');
}

/**
 * What to say when the page has no element with the project's test-id attribute: the common one it uses instead, if
 * any, and where to set it.
 */
async function otherTestIds(page: Page): Promise<string[]> {
  const found: { attribute: string; count: number }[] = [];
  for (const attribute of COMMON_TEST_IDS.filter((name) => name !== TEST_ID)) {
    const count = await page.locator(`[${attribute}]`).count();
    if (count > 0) found.push({ attribute, count });
  }
  if (found.length === 0) return [];
  const most = found.reduce((a, b) => (b.count > a.count ? b : a));
  const counts = found.map(({ attribute, count }) => `${count} with \`${attribute}\``).join(', ');
  return [
    `No elements with \`${TEST_ID}\`, but ${counts}. If the app marks its elements with \`${most.attribute}\`, set \`testIdAttribute: '${most.attribute}'\` in \`src/config/project.ts\`.`,
    '',
  ];
}

test('inspect page', async ({ page, role, authMode }) => {
  const request = findInspectRequest();
  if (!request) throw new Error('No inspection requested: run it with `npm run inspect:ui -- <path>`.');

  await page.goto(request.path);
  await settle(page);
  for (const step of request.steps) {
    await makeStep(page, step);
    await settle(page);
  }

  const elements = await readTestIdElements(page);
  const report = [
    `# ${request.path}`,
    '',
    `- URL: ${page.url()}`,
    `- Title: ${await page.title()}`,
    `- Logged in as: ${authMode === 'none' ? 'nobody (logged out)' : role}`,
    `- Steps: ${request.steps.length ? request.steps.map((step) => `\`${step}\``).join(' → ') : 'none'}`,
    '',
    `## ${TEST_ID} elements (${elements.length})`,
    '',
    ...(elements.length === 0 ? await otherTestIds(page) : []),
    testIdTable(elements),
    '',
    '## Accessibility tree',
    '',
    '```yaml',
    await page.locator('body').ariaSnapshot(),
    '```',
    '',
  ].join('\n');

  const slug = [request.path, request.role, ...request.steps].join('-').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'root';
  const secrets = elements.flatMap((element) => (element.secret ? [element.secret] : []));
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUTPUT_DIR, `${slug}.md`), redact(maskShownSecrets(report, secrets)) as string);
});
