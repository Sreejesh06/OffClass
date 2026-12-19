import { test, expect, type Page, type Route } from '@playwright/test';
import fs from 'fs';
import path from 'path';

const SAMPLE_ID = '550e8400-e29b-41d4-a716-446655440000';
const SAMPLE_HASH =
  '0x4a7f2b91c8e3d05f6a1b2c3d4e5f60718293a4b5c6d7e8f90123456789abcdef';
const MISMATCH_HASH = `0x${'ff'.repeat(32)}`;
const SAMPLE_TX_HASH = `0x${'ab'.repeat(32)}`;
const SAMPLE_CONTRACT = '0x1234567890123456789012345678901234567890';
const ZERO_ADDRESS = '0x0000000000000000000000000000000000000000';
const SAMPLE_RPC_URL = 'https://rpc-amoy.polygon.technology';
const PROFILE_ID = 'e79e44a6-3e36-4db3-a675-5f6addf45014';

type VerifyMockRecord = Record<string, unknown>;

const SAMPLE_RECORD = {
  recordType: 'ACHIEVEMENT' as const,
  achievement: {
    id: SAMPLE_ID,
    title: 'BSCP Practical Certification',
    category: 'CERTIFICATION',
    student: 'Aarav Menon',
    house: 'RED',
    date: '2026-03-15T10:30:00.000Z',
  },
  expectedHash: SAMPLE_HASH,
  txHash: SAMPLE_TX_HASH,
  isAnchored: true,
  contractAddress: SAMPLE_CONTRACT,
  rpcUrl: SAMPLE_RPC_URL,
};

const DISALLOWED_JARGON = [
  'eth_call',
  'bytes32',
  'SHA-256 DIODE',
  'CAMPUS PII BOUNDARY',
  'RPC telemetry',
  'ethers.JsonRpcProvider',
];

const VIEWPORTS = [
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

type RpcBehavior = 'verified' | 'mismatch' | 'offline';
type ApiBehavior =
  | { kind: 'ok'; record?: VerifyMockRecord }
  | { kind: 'not_found'; status: 400 | 404; error: string }
  | { kind: 'offline_once_then_ok' }
  | { kind: 'network_error' };

interface JsonRpcRequest {
  jsonrpc?: string;
  id: number | string | null;
  method: string;
  params?: unknown[];
}

function encodeVerifyHashResult(anchored: boolean): string {
  const boolWord = anchored ? `${'0'.repeat(63)}1` : '0'.repeat(64);
  const addrWord = anchored
    ? `${'0'.repeat(24)}1111111111111111111111111111111111111111`
    : '0'.repeat(64);
  return `0x${boolWord}${addrWord}`;
}

function resolveJsonRpcItem(req: JsonRpcRequest, rpcBehavior: RpcBehavior) {
  switch (req.method) {
    case 'eth_chainId':
      return { jsonrpc: '2.0', id: req.id, result: '0x13882' };
    case 'net_version':
      return { jsonrpc: '2.0', id: req.id, result: '80002' };
    case 'eth_blockNumber':
      return { jsonrpc: '2.0', id: req.id, result: '0x123456' };
    case 'eth_call': {
      const firstParam = (req.params?.[0] ?? {}) as { data?: string };
      const calldata = (firstParam.data || '').toLowerCase();

      // CryptidRegistry.verifyHash(string) -> selector 0x86fb2813
      if (calldata.startsWith('0x86fb2813')) {
        return {
          jsonrpc: '2.0',
          id: req.id,
          result: encodeVerifyHashResult(rpcBehavior === 'verified'),
        };
      }

      // AchievementAnchor.achievementHashes(bytes32) -> selector 0x2d367e94
      if (calldata.startsWith('0x2d367e94')) {
        return {
          jsonrpc: '2.0',
          id: req.id,
          result: rpcBehavior === 'verified' ? SAMPLE_HASH : MISMATCH_HASH,
        };
      }

      return {
        jsonrpc: '2.0',
        id: req.id,
        result: encodeVerifyHashResult(rpcBehavior === 'verified'),
      };
    }
    default:
      return { jsonrpc: '2.0', id: req.id, result: '0x0' };
  }
}

async function setupVerifyMocks(
  page: Page,
  options: {
    api?: ApiBehavior;
    rpc?: RpcBehavior;
  } = {},
) {
  const apiBehavior: ApiBehavior = options.api ?? { kind: 'ok' };
  const rpcBehavior: RpcBehavior = options.rpc ?? 'verified';
  let verifyAttempts = 0;
  let rpcCalls = 0;

  // Keep AuthProvider quiet when running against static vite preview
  await page.route('**/api/auth/me', async (route: Route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: 'null',
    });
  });

  await page.route('**/api/integrations/verify/**', async (route: Route) => {
    verifyAttempts += 1;

    if (apiBehavior.kind === 'network_error') {
      await route.abort('failed');
      return;
    }

    if (apiBehavior.kind === 'offline_once_then_ok') {
      if (verifyAttempts === 1) {
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Database temporarily unavailable' }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(SAMPLE_RECORD),
      });
      return;
    }

    if (apiBehavior.kind === 'not_found') {
      await route.fulfill({
        status: apiBehavior.status,
        contentType: 'application/json',
        body: JSON.stringify({ error: apiBehavior.error }),
      });
      return;
    }

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(apiBehavior.record ?? SAMPLE_RECORD),
    });
  });

  await page.route('https://rpc-amoy.polygon.technology/**', async (route: Route) => {
    rpcCalls += 1;
    if (rpcBehavior === 'offline') {
      await route.abort('failed');
      return;
    }

    const postData = route.request().postData() || '{}';
    const parsed = JSON.parse(postData) as JsonRpcRequest | JsonRpcRequest[];

    const responseBody = Array.isArray(parsed)
      ? parsed.map((item) => resolveJsonRpcItem(item, rpcBehavior))
      : resolveJsonRpcItem(parsed, rpcBehavior);

    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(responseBody),
    });
  });

  return {
    getVerifyAttempts: () => verifyAttempts,
    getRpcCalls: () => rpcCalls,
  };
}

function trackRuntimeErrors(page: Page) {
  const pageErrors: string[] = [];
  const consoleErrors: string[] = [];

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });

  return { pageErrors, consoleErrors };
}

async function assertNoHorizontalOverflow(page: Page) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);
}

async function assertNoJargonVisible(page: Page) {
  const visibleText = await page.locator('.verify-page').innerText();
  for (const term of DISALLOWED_JARGON) {
    expect(visibleText.toLowerCase()).not.toContain(term.toLowerCase());
  }
}

async function maybeSaveScreenshot(page: Page, filename: string) {
  const dir = process.env.VERIFY_SCREENSHOT_DIR;
  if (!dir) return;
  fs.mkdirSync(dir, { recursive: true });
  await page.screenshot({
    path: path.join(dir, filename),
    fullPage: true,
  });
}

test.describe('/verify page acceptance', () => {
  test('landing page keeps #site-footer while /verify and /verify/:id omit footer', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');
    await expect(page.locator('#site-footer')).toHaveCount(1);
    await expect(page.locator('#site-footer')).toBeVisible();

    await page.goto('/verify');
    await expect(page.locator('.verify-page')).toBeVisible();
    await expect(page.locator('#site-footer')).toHaveCount(0);
    await expect(page.locator('footer')).toHaveCount(0);

    await page.goto(`/verify/${SAMPLE_ID}`);
    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await expect(page.locator('#site-footer')).toHaveCount(0);
    await expect(page.locator('footer')).toHaveCount(0);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('renders Fraunces / Inter / JetBrains Mono typography and Cryptid palette in light & dark mode', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page);

    for (const mode of ['light', 'dark'] as const) {
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`/verify/${SAMPLE_ID}`);
      await page.evaluate((theme) => {
        window.localStorage.setItem('theme-mode', theme);
      }, mode);
      await page.reload();
      await expect(page.locator('.verify-page')).toBeVisible();
      await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();

      if (mode === 'dark') {
        await expect(page.locator('html')).toHaveClass(/dark/);
      } else {
        await expect(page.locator('html')).not.toHaveClass(/dark/);
      }

      const styles = await page.evaluate(() => {
        const root = document.querySelector('.verify-page');
        const h1 = root?.querySelector('h1');
        const header = root?.querySelector('header');
        const mono = root?.querySelector('.font-mono');

        const allNodes = root ? Array.from(root.querySelectorAll('*')) : [];
        const hasColor = (targetRgb: string) =>
          allNodes.some((el) => {
            const cs = getComputedStyle(el);
            return [
              cs.backgroundColor,
              cs.color,
              cs.borderTopColor,
              cs.borderRightColor,
              cs.borderBottomColor,
              cs.borderLeftColor,
              cs.outlineColor,
              cs.fill,
              cs.stroke,
            ].some((val) => val.includes(targetRgb));
          });

        return {
          bodyFont: root ? getComputedStyle(root).fontFamily : '',
          headingFont: h1 ? getComputedStyle(h1).fontFamily : '',
          monoFont: mono ? getComputedStyle(mono).fontFamily : '',
          headerBg: header ? getComputedStyle(header).backgroundColor : '',
          h1Color: h1 ? getComputedStyle(h1).color : '',
          hasObsidian: hasColor('rgb(11, 10, 9)'),
          hasParchment: hasColor('rgb(244, 239, 234)'),
          hasVermilion: hasColor('rgb(255, 84, 0)'),
        };
      });

      expect(styles.headingFont).toContain('Fraunces');
      expect(styles.bodyFont).toContain('Inter');
      expect(styles.monoFont).toContain('JetBrains Mono');
      expect(styles.hasObsidian).toBe(true);
      expect(styles.hasParchment).toBe(true);
      expect(styles.hasVermilion).toBe(true);
      expect(styles.headerBg).toBe('rgb(11, 10, 9)');
      expect(styles.h1Color).toBe('rgb(244, 239, 234)');
    }

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  for (const vp of VIEWPORTS) {
    test(`IDLE and VERIFIED flows across ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
      context,
    }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      const errors = trackRuntimeErrors(page);
      await setupVerifyMocks(page);

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/verify');

      await expect(page.locator('.verify-page')).toBeVisible();
      await expect(page.locator('#verify-credential-id')).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertNoJargonVisible(page);
      await maybeSaveScreenshot(page, `verify-idle-${vp.name}.png`);

      // Submit credential ID from IDLE state -> navigates to /verify/:id
      await page.fill('#verify-credential-id', SAMPLE_ID);
      await page.locator('#verify-credential-id').press('Enter');
      await expect(page).toHaveURL(new RegExp(`/verify/${SAMPLE_ID}$`));

      // Verify all primary credential details & VERIFIED status appear
      await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
      await expect(page.getByText(SAMPLE_RECORD.achievement.title)).toBeVisible();
      await expect(
        page.getByText(SAMPLE_RECORD.achievement.category, { exact: true }),
      ).toBeVisible();
      await expect(page.getByText(/Mar.*2026|15.*Mar/i)).toBeVisible();
      await expect(page.getByText(/verified/i).first()).toBeVisible();

      const polygonScanLink = page.locator(
        `a[href="https://amoy.polygonscan.com/tx/${SAMPLE_TX_HASH}"]`,
      );
      await expect(polygonScanLink).toBeVisible();

      await assertNoHorizontalOverflow(page);
      await assertNoJargonVisible(page);

      // Technical details collapsed by default; raw contract address hidden until opened
      await expect(page.getByText(SAMPLE_CONTRACT)).toBeHidden();

      // Copy verify link button
      const copyLinkBtn = page.getByRole('button', { name: /copy.*link/i });
      await expect(copyLinkBtn).toBeVisible();
      await copyLinkBtn.click();
      const copiedLinkBtn = page.getByRole('button', { name: /link copied/i });
      await expect(copiedLinkBtn).toBeVisible();
      await expect(copiedLinkBtn).toHaveAttribute('data-copied', 'true');

      // Download .txt summary
      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: /download/i }).click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/\.txt$/);
      const downloadPath = await download.path();
      if (downloadPath) {
        const content = fs.readFileSync(downloadPath, 'utf8');
        expect(content).toContain(SAMPLE_RECORD.achievement.student);
        expect(content).toContain(SAMPLE_RECORD.achievement.title);
      }

      await maybeSaveScreenshot(page, `verify-verified-${vp.name}.png`);

      // Expand Technical details -> reveals fingerprint and contract address
      await page.getByText(/technical details/i).click();
      await expect(page.getByText(SAMPLE_CONTRACT)).toBeVisible();
      await expect(page.getByText(SAMPLE_HASH)).toHaveCount(2);
      await expect(page.getByText(SAMPLE_HASH).first()).toBeVisible();
      await assertNoHorizontalOverflow(page);

      expect(errors.pageErrors).toEqual([]);
      expect(errors.consoleErrors).toEqual([]);
    });
  }

  test('/verify?id=<id> resolves identically to /verify/<id>', async ({ page }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify?id=${SAMPLE_ID}`);

    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await expect(page.getByText(SAMPLE_RECORD.achievement.title)).toBeVisible();
    await expect(page.getByText(/verified/i).first()).toBeVisible();
    await expect(page.locator('#verify-credential-id')).toHaveValue(SAMPLE_ID);

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  const notFoundCases = [
    {
      label: '404 missing credential',
      status: 404 as const,
      error: 'Achievement not found',
      expectedText: /not found|no approved credential/i,
    },
    {
      label: '400 pending faculty approval',
      status: 400 as const,
      error: 'Achievement is not yet approved',
      expectedText: /not yet approved|faculty approval|pending/i,
    },
  ];

  for (const tc of notFoundCases) {
    test(`NOT_FOUND state (${tc.label})`, async ({ page }) => {
      const errors = trackRuntimeErrors(page);
      await setupVerifyMocks(page, {
        api: { kind: 'not_found', status: tc.status, error: tc.error },
      });

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`/verify/${SAMPLE_ID}`);

      await expect(page.getByText(tc.expectedText).first()).toBeVisible();
      await assertNoHorizontalOverflow(page);
      await assertNoJargonVisible(page);
      expect(errors.pageErrors).toEqual([]);
    });
  }

  test('OFFLINE state (500 error) displays retry action and recovers on retry', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const tracker = await setupVerifyMocks(page, {
      api: { kind: 'offline_once_then_ok' },
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify/${SAMPLE_ID}`);

    const retryBtn = page.getByRole('button', { name: /try again|retry/i });
    await expect(retryBtn).toBeVisible();
    await assertNoHorizontalOverflow(page);

    await retryBtn.click();
    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await expect(page.getByText(/verified/i).first()).toBeVisible();
    expect(tracker.getVerifyAttempts()).toBe(2);
    expect(errors.pageErrors).toEqual([]);
  });

  test('OFFLINE state (network failure) displays offline fallback cleanly', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page, {
      api: { kind: 'network_error' },
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/verify/${SAMPLE_ID}`);

    await expect(
      page.getByRole('button', { name: /try again|retry/i }),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);
    expect(errors.pageErrors).toEqual([]);
  });

  test('FAILED state (hash mismatch on-chain) displays mismatch warning', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page, {
      api: { kind: 'ok' },
      rpc: 'mismatch',
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify/${SAMPLE_ID}`);

    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await expect(
      page.getByText(/mismatch|does not match/i).first(),
    ).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertNoJargonVisible(page);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('browser Back navigation syncs credential input and rapid switching does not leak stale errors', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const secondId = '660e8400-e29b-41d4-a716-446655440002';
    const slowId = '770e8400-e29b-41d4-a716-446655440003';

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
    });

    await page.route('**/api/integrations/verify/**', async (route) => {
      const url = route.request().url();
      if (url.includes(slowId)) {
        await new Promise((r) => setTimeout(r, 600));
        await route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Slow upstream error' }),
        });
        return;
      }
      if (url.includes(secondId)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ...SAMPLE_RECORD,
            achievement: {
              ...SAMPLE_RECORD.achievement,
              id: secondId,
              student: 'Diya Nair',
              title: 'OSCP Practical Exam',
            },
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(SAMPLE_RECORD),
      });
    });

    await page.route('https://rpc-amoy.polygon.technology/**', async (route) => {
      const postData = route.request().postData() || '{}';
      const parsed = JSON.parse(postData) as JsonRpcRequest | JsonRpcRequest[];
      const responseBody = Array.isArray(parsed)
        ? parsed.map((item) => resolveJsonRpcItem(item, 'verified'))
        : resolveJsonRpcItem(parsed, 'verified');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(responseBody),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify/${SAMPLE_ID}`);
    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await expect(page.locator('#verify-credential-id')).toHaveValue(SAMPLE_ID);

    await page.fill('#verify-credential-id', secondId);
    await page.locator('#verify-credential-id').press('Enter');
    await expect(page).toHaveURL(new RegExp(`/verify/${secondId}$`));
    await expect(page.getByText('Diya Nair')).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(new RegExp(`/verify/${SAMPLE_ID}$`));
    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await expect(page.locator('#verify-credential-id')).toHaveValue(SAMPLE_ID);

    // Rapid switch from slow failing ID to valid ID must not leak slow error
    await page.goto(`/verify/${slowId}`);
    await page.fill('#verify-credential-id', SAMPLE_ID);
    await page.locator('#verify-credential-id').press('Enter');
    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await page.waitForTimeout(700);
    await expect(page.getByText(/verification service offline/i)).toHaveCount(0);
    expect(errors.pageErrors).toEqual([]);
  });

  test('mobile viewport (390x844) avoids horizontal overflow with long unspaced metadata', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page, {
      api: {
        kind: 'ok',
        record: {
          ...SAMPLE_RECORD,
          achievement: {
            ...SAMPLE_RECORD.achievement,
            student: 'Venkatanarasimharajuvaripeta SubramanianChandrasekharamurthy',
            title:
              'SupercalifragilisticexpialidociousAdvancedOffensiveCybersecurityMasteryCertificate2026',
            category: 'EXTREMELYLONGCONTINUOUSCATEGORYNAMEWITHOUTSPACES',
          },
        },
      },
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/verify/${SAMPLE_ID}`);
    await expect(page.getByText(/this credential is authentic/i)).toBeVisible();
    await assertNoHorizontalOverflow(page);
    expect(errors.pageErrors).toEqual([]);
  });

  test('handles uppercase 0X hash prefix and empty expectedHash gracefully', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page, {
      api: {
        kind: 'ok',
        record: {
          ...SAMPLE_RECORD,
          expectedHash: `0X${SAMPLE_HASH.slice(2).toUpperCase()}`,
        },
      },
      rpc: 'verified',
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify/${SAMPLE_ID}`);
    await expect(page.getByText(/this credential is authentic/i)).toBeVisible();
    await page.getByText(/technical details/i).click();
    await expect(page.getByText(/^0x0X/i)).toHaveCount(0);

    // Empty expectedHash must not stall permanently in LOADING state
    await page.unroute('**/api/integrations/verify/**');
    await setupVerifyMocks(page, {
      api: {
        kind: 'ok',
        record: {
          ...SAMPLE_RECORD,
          expectedHash: '',
          txHash: null,
          isAnchored: false,
        },
      },
    });

    await page.goto(`/verify/${SAMPLE_ID}?empty=1`);
    await expect(page.getByText(SAMPLE_RECORD.achievement.student)).toBeVisible();
    await expect(page.getByText(/checking public record/i)).toHaveCount(0);
    expect(errors.pageErrors).toEqual([]);
  });

  test('free-tier ZERO_ADDRESS approved achievement and certificate verify via database hash without RPC or 0x0000...0000 leakage', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const certId = '880e8400-e29b-41d4-a716-446655440008';

    const freeTierCases = [
      {
        label: 'Achievement',
        id: SAMPLE_ID,
        record: {
          ...SAMPLE_RECORD,
          recordType: 'ACHIEVEMENT',
          txHash: null,
          isAnchored: false,
          contractAddress: null,
          onChainVerified: null,
          verificationMethod: 'DATABASE_HASH',
        },
      },
      {
        label: 'Certificate',
        id: certId,
        record: {
          recordType: 'CERTIFICATE',
          achievement: {
            id: certId,
            title: 'CompTIA Security+ SY0-701',
            category: 'CERTIFICATION',
            student: 'Sreejesh S',
            house: 'RED',
            date: '2026-04-01T00:00:00.000Z',
          },
          expectedHash: SAMPLE_HASH.slice(2),
          txHash: null,
          isAnchored: false,
          contractAddress: ZERO_ADDRESS,
          rpcUrl: SAMPLE_RPC_URL,
          network: 'polygon-amoy',
          onChainVerified: null,
          verificationMethod: 'DATABASE_HASH',
        },
      },
    ];

    for (const tc of freeTierCases) {
      await page.unroute('**/api/integrations/verify/**');
      await page.unroute('https://rpc-amoy.polygon.technology/**');
      const tracker = await setupVerifyMocks(page, {
        api: { kind: 'ok', record: tc.record },
      });

      await page.setViewportSize({ width: 1280, height: 800 });
      await page.goto(`/verify/${tc.id}`);

      await expect(page.getByText('Verified', { exact: true }).first()).toBeVisible();
      await expect(page.getByText('This credential is authentic.')).toBeVisible();
      await expect(page.getByText('Optional (not configured)')).toBeVisible();
      await expect(page.getByText(tc.label, { exact: true }).first()).toBeVisible();
      expect(tracker.getRpcCalls()).toBe(0);

      await page.getByText(/technical details/i).click();
      await expect(page.getByText(/not configured/i).first()).toBeVisible();
      await expect(page.getByText(ZERO_ADDRESS)).toHaveCount(0);

      const downloadPromise = page.waitForEvent('download');
      await page.getByRole('button', { name: /download summary/i }).click();
      const download = await downloadPromise;
      const downloadPath = await download.path();
      if (downloadPath) {
        const content = fs.readFileSync(downloadPath, 'utf8');
        expect(content).toContain('Optional (not configured)');
        expect(content).not.toContain(ZERO_ADDRESS);
      }

      // Clicking "Check again" refreshes API verification cleanly without RPC calls
      await page.getByRole('button', { name: /check again/i }).click();
      await expect(page.getByText('This credential is authentic.')).toBeVisible();
      expect(tracker.getVerifyAttempts()).toBeGreaterThanOrEqual(2);
      expect(tracker.getRpcCalls()).toBe(0);
      await assertNoJargonVisible(page);
    }

    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('configured contract with pending nightly anchor verifies via database with Pending nightly anchor status', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const tracker = await setupVerifyMocks(page, {
      api: {
        kind: 'ok',
        record: {
          ...SAMPLE_RECORD,
          txHash: null,
          isAnchored: false,
          contractAddress: SAMPLE_CONTRACT,
          verificationMethod: 'DATABASE_HASH',
        },
      },
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify/${SAMPLE_ID}`);

    await expect(page.getByText('Verified', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('This credential is authentic.')).toBeVisible();
    await expect(page.getByText('Pending nightly anchor')).toBeVisible();
    expect(tracker.getRpcCalls()).toBe(0);
    await assertNoJargonVisible(page);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('configured contract with anchored record and offline RPC remains non-blocking VERIFIED', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    await setupVerifyMocks(page, {
      api: { kind: 'ok', record: SAMPLE_RECORD },
      rpc: 'offline',
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify/${SAMPLE_ID}`);

    await expect(page.getByText('Verified', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('This credential is authentic.')).toBeVisible();
    await expect(page.getByText('Unavailable (RPC offline)')).toBeVisible();
    await assertNoHorizontalOverflow(page);
    await assertNoJargonVisible(page);
    expect(errors.pageErrors).toEqual([]);
  });

  test('PROFILE verification renders approved credentials with links and handles 0 approved credentials cleanly', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);
    const credAchId = '111e8400-e29b-41d4-a716-446655440001';
    const credCertId = '222e8400-e29b-41d4-a716-446655440002';

    const profileWithCreds = {
      recordType: 'PROFILE',
      achievement: {
        id: PROFILE_ID,
        title: 'Sreejesh S · Student Profile',
        category: 'PROFILE',
        student: 'Sreejesh S',
        house: 'RED',
        date: '2026-01-15T00:00:00.000Z',
      },
      profile: {
        id: PROFILE_ID,
        name: 'Sreejesh S',
        house: 'RED',
        points: 780,
        memberSince: '2026-01-15T00:00:00.000Z',
        approvedAchievementsCount: 1,
        approvedCertificatesCount: 1,
        linkedPlatformsCount: 2,
      },
      credentials: [
        {
          id: credAchId,
          recordType: 'ACHIEVEMENT',
          title: 'SECE Internal CTF Winner',
          category: 'CTF',
          date: '2026-10-10T00:00:00.000Z',
          expectedHash: SAMPLE_HASH.slice(2),
          txHash: null,
          isAnchored: false,
        },
        {
          id: credCertId,
          recordType: 'CERTIFICATE',
          title: 'AWS Cloud Practitioner',
          category: 'CERTIFICATION',
          date: '2026-09-05T00:00:00.000Z',
          expectedHash: MISMATCH_HASH.slice(2),
          txHash: null,
          isAnchored: false,
        },
      ],
      expectedHash: SAMPLE_HASH.slice(2),
      txHash: null,
      isAnchored: false,
      contractAddress: null,
      rpcUrl: SAMPLE_RPC_URL,
      network: 'polygon-amoy',
      onChainVerified: null,
      verificationMethod: 'DATABASE_HASH',
    };

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
    });

    await page.route('**/api/integrations/verify/**', async (route) => {
      const url = route.request().url();
      if (url.includes(credAchId)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ...SAMPLE_RECORD,
            achievement: {
              ...SAMPLE_RECORD.achievement,
              id: credAchId,
              title: 'SECE Internal CTF Winner',
              student: 'Sreejesh S',
            },
            txHash: null,
            isAnchored: false,
            contractAddress: null,
            verificationMethod: 'DATABASE_HASH',
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(profileWithCreds),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/verify/${PROFILE_ID}`);

    await expect(page.getByText('Verified', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Student profile verified.')).toBeVisible();
    await expect(page.getByText('Student Profile', { exact: true })).toBeVisible();
    await expect(page.getByText('Member since')).toBeVisible();
    await expect(page.getByText('Department account')).toBeVisible();
    await expect(page.getByText('Active', { exact: true })).toBeVisible();
    await expect(page.getByText('Not applicable (profile)')).toBeVisible();
    await expect(page.getByText('SECE Internal CTF Winner')).toBeVisible();
    await expect(page.getByText('AWS Cloud Practitioner')).toBeVisible();

    const verifyCredLinks = page.getByRole('link', { name: /verify credential/i });
    const verifyCredButtons = page.getByRole('button', { name: /verify credential/i });
    const linkCount = await verifyCredLinks.count();
    const buttonCount = await verifyCredButtons.count();
    expect(linkCount + buttonCount).toBe(2);

    if (linkCount > 0) {
      await verifyCredLinks.first().click();
    } else {
      await verifyCredButtons.first().click();
    }
    await expect(page).toHaveURL(new RegExp(`/verify/${credAchId}$`));
    await expect(page.getByText('This credential is authentic.')).toBeVisible();

    // Profile with 0 approved credentials
    await page.unroute('**/api/integrations/verify/**');
    await setupVerifyMocks(page, {
      api: {
        kind: 'ok',
        record: {
          ...profileWithCreds,
          profile: {
            ...profileWithCreds.profile,
            approvedAchievementsCount: 0,
            approvedCertificatesCount: 0,
          },
          credentials: [],
        },
      },
    });

    await page.goto(`/verify/${PROFILE_ID}?emptyProfile=1`);
    await expect(page.getByText('Student profile verified.')).toBeVisible();
    await expect(
      page.getByText(/no approved achievements or certificates submitted yet/i),
    ).toBeVisible();
    await assertNoJargonVisible(page);
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('extracts UUIDs from pasted full/scheme-less/query URLs on /verify and from / HeroLeaderboardMockup', async ({
    page,
  }) => {
    const errors = trackRuntimeErrors(page);

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
    });
    await page.route('**/api/leaderboard/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ leaderboard: [], houseStandings: [] }),
      });
    });
    await page.route('**/api/integrations/verify/**', async (route) => {
      const url = route.request().url();
      if (url.includes(PROFILE_ID)) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            recordType: 'PROFILE',
            achievement: {
              id: PROFILE_ID,
              title: 'Sreejesh S · Student Profile',
              category: 'PROFILE',
              student: 'Sreejesh S',
              house: 'RED',
              date: '2026-01-15T00:00:00.000Z',
            },
            profile: {
              id: PROFILE_ID,
              name: 'Sreejesh S',
              house: 'RED',
              points: 780,
              memberSince: '2026-01-15T00:00:00.000Z',
              approvedAchievementsCount: 0,
              approvedCertificatesCount: 0,
              linkedPlatformsCount: 1,
            },
            credentials: [],
            expectedHash: SAMPLE_HASH.slice(2),
            txHash: null,
            isAnchored: false,
            contractAddress: null,
            rpcUrl: SAMPLE_RPC_URL,
            network: 'polygon-amoy',
            onChainVerified: null,
            verificationMethod: 'DATABASE_HASH',
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...SAMPLE_RECORD,
          txHash: null,
          isAnchored: false,
          contractAddress: null,
          verificationMethod: 'DATABASE_HASH',
        }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    const pastedCases = [
      { input: `https://cryptid.sece.ac.in/verify/${SAMPLE_ID}`, expectedId: SAMPLE_ID },
      { input: `/profile/${PROFILE_ID}`, expectedId: PROFILE_ID },
      { input: `cryptid.sece.ac.in/profile/${PROFILE_ID}`, expectedId: PROFILE_ID },
      { input: `/verify?id=${SAMPLE_ID}`, expectedId: SAMPLE_ID },
    ];

    for (const tc of pastedCases) {
      await page.goto('/verify');
      await page.fill('#verify-credential-id', tc.input);
      await page.locator('#verify-credential-id').press('Enter');
      await expect(page).toHaveURL(new RegExp(`/verify/${tc.expectedId}$`));
      await expect(page.getByText('Verified', { exact: true }).first()).toBeVisible();
    }

    // HeroLeaderboardMockup Verify Credential tab on /
    await page.goto('/');
    await page.getByRole('tab', { name: /verify credential/i }).click();
    await page.fill('#hero-notary-uuid', `https://cryptid.sece.ac.in/profile/${PROFILE_ID}`);
    await page.locator('#hero-notary-uuid').press('Enter');

    await expect(page).toHaveURL(new RegExp(`/verify/${PROFILE_ID}$`));
    await expect(page.getByText('Student profile verified.')).toBeVisible();
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });

  test('student profile page exposes Verify proof links and Copy ID buttons for approved unanchored credentials', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    const errors = trackRuntimeErrors(page);
    const achId = '333e8400-e29b-41d4-a716-446655440003';
    const certId = '444e8400-e29b-41d4-a716-446655440004';

    await page.route('**/api/auth/me', async (route) => {
      await route.fulfill({ status: 200, contentType: 'application/json', body: 'null' });
    });

    await page.route(`**/api/users/${PROFILE_ID}/profile`, async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          id: PROFILE_ID,
          name: 'Sreejesh S',
          house: 'RED',
          points: 780,
          avatar: null,
          bio: 'Offensive Security',
          workDomain: 'Red Team',
          walletAddress: null,
          skills: ['AppSec', 'CTFs'],
          workExperiences: [],
          memberSince: '2026-01-15T00:00:00.000Z',
          rankOverall: 1,
          rankInHouse: 1,
          profileLinks: [],
          syncs: [],
          certificates: [
            {
              id: certId,
              name: 'CRTP Certified Red Team Professional',
              status: 'APPROVED',
              createdAt: '2026-03-01T00:00:00.000Z',
              mimeType: 'application/pdf',
              blockchainTxHash: null,
              isAnchored: false,
            },
          ],
          recentTransactions: [],
          badges: [],
          achievements: [
            {
              id: achId,
              title: 'National Cyber Range Winner',
              category: 'CTF',
              position: '1st Place',
              date: '2026-03-10T00:00:00.000Z',
              prize: null,
              status: 'APPROVED',
              pointsAwarded: 100,
              blockchainTxHash: null,
              isAnchored: false,
              images: [],
            },
          ],
          heatmap: [],
          activePlatforms: [],
        }),
      });
    });

    await page.route('**/api/integrations/verify/**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ...SAMPLE_RECORD,
          achievement: {
            ...SAMPLE_RECORD.achievement,
            id: achId,
            title: 'National Cyber Range Winner',
            student: 'Sreejesh S',
          },
          txHash: null,
          isAnchored: false,
          contractAddress: null,
          verificationMethod: 'DATABASE_HASH',
        }),
      });
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto(`/profile/${PROFILE_ID}`);

    await expect(page.getByText('National Cyber Range Winner')).toBeVisible();
    await expect(page.getByText('CRTP Certified Red Team Professional')).toBeVisible();

    const achVerifyLink = page.locator(`a[href="/verify/${achId}"]`);
    const certVerifyLink = page.locator(`a[href="/verify/${certId}"]`);
    await expect(achVerifyLink).toBeVisible();
    await expect(certVerifyLink).toBeVisible();
    await expect(achVerifyLink).toContainText(/verify proof/i);
    await expect(certVerifyLink).toContainText(/verify proof/i);

    // PolygonScan should NOT be shown when unanchored (blockchainTxHash: null)
    await expect(page.locator('a[href*="amoy.polygonscan.com"]')).toHaveCount(0);

    // Copy ID buttons exist for approved unanchored credentials and copy the UUID
    const copyIdButtons = page.getByRole('button', { name: /copy id/i });
    await expect(copyIdButtons).toHaveCount(2);
    await copyIdButtons.first().click();
    await expect(
      page.locator('[data-slot="copy-button"][data-copied="true"]').first(),
    ).toBeVisible();

    await achVerifyLink.click();
    await expect(page).toHaveURL(new RegExp(`/verify/${achId}$`));
    await expect(page.getByText('This credential is authentic.')).toBeVisible();
    expect(errors.pageErrors).toEqual([]);
    expect(errors.consoleErrors).toEqual([]);
  });
});
