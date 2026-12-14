// Takes phone screenshots of the hub's page for the Google Play store listing.
// The page runs as the Play edition, with every app shown as installed.
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
const page = await (await chromium.launch()).newPage({
  viewport: { width: 411, height: 731 }, deviceScaleFactor: 2.625, locale: 'he-IL',
});
await page.addInitScript(() => {
  window.Hub = { isPlay: () => true, installed: () => '1', fetch() {}, open() {}, openStore() {}, install() {} };
});
await page.goto(pathToFileURL('android/app/src/main/assets/index.html').href);
await page.waitForTimeout(800);
await page.screenshot({ path: 'screens/1-riki.png' });
await page.getByText('יואל', { exact: true }).first().click();
await page.waitForTimeout(500);
await page.screenshot({ path: 'screens/2-yoel.png' });
await page.getByText('ריקי', { exact: true }).first().click();
await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
await page.waitForTimeout(500);
await page.screenshot({ path: 'screens/3-links.png' });
process.exit(0);
