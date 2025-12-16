import { request } from 'undici';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36';

export async function fetchText(url: string, maxBytes = 2_000_000): Promise<string> {
  const res = await request(url, {
    headers: {
      'user-agent': UA,
      'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'
    }
  });
  const body = await res.body.text();
  return body.slice(0, maxBytes);
}

export async function fetchBuffer(url: string): Promise<Buffer> {
  const res = await request(url, {
    headers: { 'user-agent': UA, 'accept': '*/*' }
  });
  const arr = await res.body.arrayBuffer();
  return Buffer.from(arr);
}
