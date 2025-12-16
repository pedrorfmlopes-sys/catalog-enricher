import { useState } from 'react';
import { runUpdate, uploadFile, downloadUrl } from '../api/client';

export function UpdateWizard() {
  const [file, setFile] = useState<File|null>(null);
  const [newUploadId, setNewUploadId] = useState('');
  const [previousExecId, setPreviousExecId] = useState('');
  const [siteBaseUrl, setSiteBaseUrl] = useState('https://example.com');
  const [keyColumn, setKeyColumn] = useState('REF');
  const [chosenStrategyId, setChosenStrategyId] = useState('downloads_indexed_by_code');
  const [jobId, setJobId] = useState('');
  const [err, setErr] = useState('');

  async function doUpload() {
    if (!file) return;
    const u = await uploadFile(file);
    setNewUploadId(u.uploadId);
  }

  async function doRun() {
    setErr('');
    try {
      const r = await runUpdate({ previousExecId, newUploadId, siteBaseUrl, keyColumn, chosenStrategyId });
      setJobId(r.jobId);
    } catch (e:any) {
      setErr(String(e?.message||e));
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5">
        <div className="text-lg font-semibold">Update</div>
        <div className="text-sm text-neutral-400">Compara execução anterior com um novo Excel e gera relatórios.</div>
      </div>

      {err && <div className="rounded-xl border border-red-800 bg-red-950/30 p-4 text-red-200 text-sm">{err}</div>}

      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
        <div className="font-medium">1) Upload novo Excel</div>
        <input type="file" accept=".xlsx,.csv" onChange={(e)=>setFile(e.target.files?.[0]||null)} />
        <button className="rounded-xl bg-sky-600 px-3 py-2 text-sm hover:bg-sky-500 disabled:opacity-50" disabled={!file} onClick={doUpload}>Upload</button>
        {newUploadId && <div className="text-xs text-neutral-400">newUploadId: <span className="text-neutral-200">{newUploadId}</span></div>}
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
        <div className="font-medium">2) Config</div>
        <label className="block text-xs text-neutral-400">previousExecId</label>
        <input className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" value={previousExecId} onChange={(e)=>setPreviousExecId(e.target.value)} />
        <label className="block text-xs text-neutral-400">siteBaseUrl</label>
        <input className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" value={siteBaseUrl} onChange={(e)=>setSiteBaseUrl(e.target.value)} />
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs text-neutral-400">keyColumn</label>
            <input className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" value={keyColumn} onChange={(e)=>setKeyColumn(e.target.value)} />
          </div>
          <div>
            <label className="block text-xs text-neutral-400">strategyId</label>
            <input className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" value={chosenStrategyId} onChange={(e)=>setChosenStrategyId(e.target.value)} />
          </div>
        </div>
        <button className="rounded-xl bg-emerald-600 px-3 py-2 text-sm hover:bg-emerald-500 disabled:opacity-50" disabled={!newUploadId || !previousExecId} onClick={doRun}>Run update</button>
        {jobId && (
          <div className="text-sm text-neutral-300">
            jobId: <span className="text-neutral-100">{jobId}</span><br/>
            Depois descarrega reports: <a href={downloadUrl(`/api/export/${jobId}/reports.zip`)}>reports.zip</a>
          </div>
        )}
      </div>
    </div>
  );
}
