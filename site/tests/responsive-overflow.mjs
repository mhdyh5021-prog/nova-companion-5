import { chromium } from 'playwright';

const url = 'http://127.0.0.1:4173/site/nova-v2/index.html';
const viewports = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
];

const browser = await chromium.launch({ headless: true });
let failed = false;

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(1200);

    const result = await page.evaluate(() => {
      const root = document.documentElement;
      const body = document.body;
      const offenders = [...document.querySelectorAll('body *')]
        .map((element) => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            tag: element.tagName.toLowerCase(),
            id: element.id || '',
            className: typeof element.className === 'string' ? element.className.slice(0, 100) : '',
            left: Math.round(rect.left),
            right: Math.round(rect.right),
            width: Math.round(rect.width),
            position: style.position,
            transform: style.transform === 'none' ? '' : style.transform,
          };
        })
        .filter((item) => item.width > 0 && (item.right > innerWidth + 1 || item.left < -innerWidth))
        .sort((a, b) => b.right - a.right)
        .slice(0, 12);

      return {
        viewport: innerWidth,
        documentWidth: Math.max(root.scrollWidth, body.scrollWidth),
        rootClientWidth: root.clientWidth,
        offenders,
      };
    });

    const overflow = result.documentWidth > result.rootClientWidth + 1;
    console.log(JSON.stringify({ ...result, status: overflow ? 'FAIL' : 'PASS' }, null, 2));
    if (overflow) failed = true;
    await page.close();
  }
} finally {
  await browser.close();
}

if (failed) process.exitCode = 1;
