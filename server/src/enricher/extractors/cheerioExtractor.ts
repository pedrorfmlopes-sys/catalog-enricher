import * as cheerio from 'cheerio';
import { fetchText } from '../utils/http.js';

export async function loadCheerio(url: string): Promise<{ $: cheerio.CheerioAPI; html: string }> {
  const html = await fetchText(url);
  const $ = cheerio.load(html);
  return { $, html };
}
