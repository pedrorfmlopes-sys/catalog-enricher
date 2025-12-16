import { chromium } from 'playwright';

export interface PlaywrightOptions {
  headless: boolean;
}

export async function loadPlaywrightHtml(url: string, opts: PlaywrightOptions): Promise<string> {
  const browser = await chromium.launch({ headless: opts.headless });
  const page = await browser.newPage({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36'
  });
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45_000 });
    const html = await page.content();
    return html;
  } finally {
    await page.close().catch(()=>{});
    await browser.close().catch(()=>{});
  }
}
