const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:4010';

export async function uploadFile(file: File): Promise<{uploadId:string; filename:string}> {
  const form = new FormData();
  form.append('file', file);
  const res = await fetch(`${API_BASE}/api/upload`, { method: 'POST', body: form });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function analyze(payload: any) {
  const res = await fetch(`${API_BASE}/api/enrich/analyze`, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function runEnrich(payload: any) {
  const res = await fetch(`${API_BASE}/api/enrich/run`, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getJob(jobId: string) {
  const res = await fetch(`${API_BASE}/api/jobs/${jobId}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getJobItems(jobId: string, status?: string) {
  const url = new URL(`${API_BASE}/api/jobs/${jobId}/items`);
  if (status) url.searchParams.set('status', status);
  const res = await fetch(url.toString());
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export function downloadUrl(path: string) {
  return `${API_BASE}${path}`;
}

export async function exchangeHandoff(handoffToken: string) {
  const res = await fetch(`${API_BASE}/api/vault/handoff/exchange`, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ handoffToken })
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function runUpdate(payload: any) {
  const res = await fetch(`${API_BASE}/api/update/run`, {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify(payload)
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}
