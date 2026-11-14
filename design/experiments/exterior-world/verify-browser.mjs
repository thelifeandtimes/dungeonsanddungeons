// Optional browser integration check. Uses a local file, never starts a server.
import {readFile} from 'node:fs/promises';
const {chromium} = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  ...(process.env.CHROMIUM_PATH ? {executablePath: process.env.CHROMIUM_PATH} : {}),
  headless: true, args: ['--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({viewport: {width: 728, height: 900}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {if (message.type() === 'error') errors.push(message.text());});
  await page.addInitScript(await readFile(new URL('./browser-checks.mjs', import.meta.url), 'utf8'));
  await page.goto(new URL('./exterior.html', import.meta.url).href);
  await page.waitForFunction(() => window.exteriorTestResult, undefined, {timeout: 60_000});
  const result = await page.evaluate(() => window.exteriorTestResult);
  console.log(JSON.stringify({result, errors}, null, 2));
  if (!result.ok || errors.length) process.exitCode = 1;
} finally {
  await browser.close();
}
