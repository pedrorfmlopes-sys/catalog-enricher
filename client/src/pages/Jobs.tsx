import { useEffect, useState } from 'react';
import { getJob } from '../api/client';

export function JobsPage() {
  const [jobId, setJobId] = useState('');
  const [job, setJob] = useState<any>(null);
  const [err, setErr] = useState('');

  async function load() {
    setErr('');
    try {
      const j = await getJob(jobId);
      setJob(j);
    } catch (e: any) {
      setErr(String(e?.message || e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5">
        <div className="text-lg font-semibold">Jobs</div>
        <div className="text-sm text-neutral-400">Consulta rápida por ID (MVP).</div>
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
        <div className="flex gap-2">
          <input className="flex-1 rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" placeholder="jobId" value={jobId} onChange={(e)=>setJobId(e.target.value)} />
          <button className="rounded-xl bg-neutral-200 text-neutral-900 px-3 py-2 text-sm hover:bg-white" onClick={load}>Load</button>
        </div>
        {err && <div className="text-sm text-red-200">{err}</div>}
        {job && (
          <pre className="text-xs bg-neutral-950/40 border border-neutral-800 rounded-xl p-3 overflow-auto">{JSON.stringify(job, null, 2)}</pre>
        )}
      </div>
    </div>
  );
}
