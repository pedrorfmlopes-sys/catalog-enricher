import { useEffect, useMemo, useState } from 'react';
import { analyze, exchangeHandoff, runEnrich, uploadFile, getJob, getJobItems, downloadUrl } from '../api/client';

function cls(...xs: Array<string|false|undefined|null>) { return xs.filter(Boolean).join(' '); }

export function EnrichWizard() {
  const [file, setFile] = useState<File|null>(null);
  const [uploadId, setUploadId] = useState<string>('');
  const [baseUrl, setBaseUrl] = useState<string>('https://example.com');
  const [keyColumn, setKeyColumn] = useState<string>('REF');
  const [sampleSize, setSampleSize] = useState<number>(20);
  const [ignoreThumbs, setIgnoreThumbs] = useState(true);
  const [downloadAssets, setDownloadAssets] = useState(false);

  const [handoffDone, setHandoffDone] = useState(false);

  const [analyzeResp, setAnalyzeResp] = useState<any>(null);
  const [chosenStrategyId, setChosenStrategyId] = useState<string>('downloads_indexed_by_code');

  const [jobId, setJobId] = useState<string>('');
  const [job, setJob] = useState<any>(null);
  const [items, setItems] = useState<any>(null);
  const [err, setErr] = useState<string>('');

  useEffect(() => {
    // handoff exchange if present
    const params = new URLSearchParams(window.location.search);
    const handoff = params.get('handoff');
    if (handoff && !handoffDone) {
      exchangeHandoff(handoff).then(() => setHandoffDone(true)).catch(()=>setHandoffDone(true));
    }
  }, [handoffDone]);

  async function doUpload() {
    setErr('');
    if (!file) return;
    const u = await uploadFile(file);
    setUploadId(u.uploadId);
  }

  async function doAnalyze() {
    setErr('');
    if (!uploadId) return;
    const resp = await analyze({
      uploadId,
      site: { baseUrl },
      match: { keyColumn, normalize: true },
      assetPrefs: { kinds: ['image_gallery','techsheet_pdf','instructions_pdf','cad_2d','cad_3d','dwg','zip','catalog_pdf','other'], minConfidence: 0.0, ignoreThumbnails: ignoreThumbs, downloadAssets },
      sampleSize
    });
    setAnalyzeResp(resp);
    setChosenStrategyId(resp.strategies?.[0]?.id || 'downloads_indexed_by_code');
  }

  async function doRun() {
    setErr('');
    if (!uploadId) return;
    const resp = await runEnrich({
      uploadId,
      site: { baseUrl },
      match: { keyColumn, normalize: true },
      assetPrefs: { kinds: ['image_gallery','techsheet_pdf','instructions_pdf','cad_2d','cad_3d','dwg','zip','catalog_pdf','other'], minConfidence: 0.0, ignoreThumbnails: ignoreThumbs, downloadAssets },
      chosenStrategyId
    });
    setJobId(resp.jobId);
  }

  useEffect(() => {
    if (!jobId) return;
    let alive = true;
    const tick = async () => {
      try {
        const j = await getJob(jobId);
        if (!alive) return;
        setJob(j);
        if (j.status === 'completed' || j.status === 'failed') {
          const it = await getJobItems(jobId);
          if (!alive) return;
          setItems(it);
          return;
        }
      } catch {}
      setTimeout(tick, 1200);
    };
    tick();
    return () => { alive = false; };
  }, [jobId]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5">
        <div className="text-lg font-semibold">Enrich</div>
        <div className="text-sm text-neutral-400">Upload → Analyze (amostra) → Validar strategy → Run → Export</div>
      </div>

      {err && <div className="rounded-xl border border-red-800 bg-red-950/30 p-4 text-red-200 text-sm">{err}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
          <div className="font-medium">1) Upload</div>
          <input type="file" accept=".xlsx,.csv" onChange={(e)=>setFile(e.target.files?.[0] || null)} />
          <button className="rounded-xl bg-sky-600 px-3 py-2 text-sm hover:bg-sky-500 disabled:opacity-50" disabled={!file} onClick={async()=>{try{await doUpload()}catch(e:any){setErr(String(e?.message||e))}}}>
            Upload
          </button>
          {uploadId && <div className="text-xs text-neutral-400">uploadId: <span className="text-neutral-200">{uploadId}</span></div>}
        </div>

        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
          <div className="font-medium">2) Site + Match</div>
          <label className="block text-xs text-neutral-400">Base URL</label>
          <input className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" value={baseUrl} onChange={(e)=>setBaseUrl(e.target.value)} />
          <label className="block text-xs text-neutral-400">Key column</label>
          <input className="w-full rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" value={keyColumn} onChange={(e)=>setKeyColumn(e.target.value)} />
          <div className="flex items-center gap-3 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={ignoreThumbs} onChange={(e)=>setIgnoreThumbs(e.target.checked)} />
              ignorar thumbnails
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={downloadAssets} onChange={(e)=>setDownloadAssets(e.target.checked)} />
              descarregar assets
            </label>
          </div>
          <label className="block text-xs text-neutral-400">Sample size</label>
          <input className="w-28 rounded-xl bg-neutral-950 border border-neutral-800 px-3 py-2 text-sm" type="number" value={sampleSize} onChange={(e)=>setSampleSize(Number(e.target.value))} />
        </div>
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
        <div className="font-medium">3) Analyze (amostra)</div>
        <button className="rounded-xl bg-neutral-200 text-neutral-900 px-3 py-2 text-sm hover:bg-white disabled:opacity-50" disabled={!uploadId} onClick={async()=>{try{await doAnalyze()}catch(e:any){setErr(String(e?.message||e))}}}>
          Analyze
        </button>
        {analyzeResp && (
          <div className="text-sm text-neutral-300 space-y-2">
            <div className="text-neutral-400">Probe: access <span className="text-neutral-200">{analyzeResp.probe.access}</span> | rendering <span className="text-neutral-200">{analyzeResp.probe.rendering}</span></div>
            <div className="flex flex-wrap gap-2">
              {(analyzeResp.strategies || []).map((s:any)=>(
                <button key={s.id} className={cls("rounded-xl border px-3 py-2 text-sm",
                  chosenStrategyId===s.id ? "border-sky-500 bg-sky-950/40" : "border-neutral-800 bg-neutral-950/30")}
                  onClick={()=>setChosenStrategyId(s.id)}
                >
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-neutral-400">{s.id}</div>
                </button>
              ))}
            </div>

            <div className="overflow-auto border border-neutral-800 rounded-xl">
              <table className="min-w-full text-sm">
                <thead className="bg-neutral-950">
                  <tr>
                    <th className="text-left p-2">row</th>
                    <th className="text-left p-2">key</th>
                    <th className="text-left p-2">status</th>
                    <th className="text-left p-2">confidence</th>
                    <th className="text-left p-2">assets</th>
                  </tr>
                </thead>
                <tbody>
                  {(analyzeResp.previews?.[chosenStrategyId] || []).slice(0, 25).map((r:any)=>(
                    <tr key={r.rowId} className="border-t border-neutral-800">
                      <td className="p-2 text-neutral-400">{r.rowId}</td>
                      <td className="p-2">{r.keyValue}</td>
                      <td className="p-2">{r.status}</td>
                      <td className="p-2">{Number(r.confidence).toFixed(2)}</td>
                      <td className="p-2 text-xs text-neutral-400">{(r.assets||[]).slice(0,4).map((a:any)=>a.kind).join(', ')}{(r.assets||[]).length>4?'…':''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

          </div>
        )}
      </div>

      <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
        <div className="font-medium">4) Run full</div>
        <button className="rounded-xl bg-emerald-600 px-3 py-2 text-sm hover:bg-emerald-500 disabled:opacity-50"
          disabled={!uploadId || !chosenStrategyId}
          onClick={async()=>{try{await doRun()}catch(e:any){setErr(String(e?.message||e))}}}
        >
          Start job
        </button>

        {jobId && <div className="text-xs text-neutral-400">jobId: <span className="text-neutral-200">{jobId}</span></div>}

        {job && (
          <div className="text-sm text-neutral-300 space-y-2">
            <div>Status: <span className="text-neutral-100">{job.status}</span></div>
            <div className="w-full h-2 bg-neutral-800 rounded">
              <div className="h-2 bg-sky-500 rounded" style={{ width: `${Math.round((job.progress||0)*100)}%`}} />
            </div>
            <div className="text-xs text-neutral-400">
              processed {job.counters.processed}/{job.counters.total} — ok {job.counters.ok} — not_found {job.counters.not_found} — error {job.counters.error}
            </div>

            {job.status === 'completed' && (
              <div className="flex flex-wrap gap-2 pt-2">
                <a className="rounded-xl border border-neutral-700 bg-neutral-950/30 px-3 py-2 text-sm" href={downloadUrl(`/api/export/${jobId}/excel`)}>Download Excel</a>
                <a className="rounded-xl border border-neutral-700 bg-neutral-950/30 px-3 py-2 text-sm" href={downloadUrl(`/api/export/${jobId}/assets.zip`)}>Assets ZIP</a>
                <a className="rounded-xl border border-neutral-700 bg-neutral-950/30 px-3 py-2 text-sm" href={downloadUrl(`/api/export/${jobId}/reports.zip`)}>Reports ZIP</a>
              </div>
            )}
          </div>
        )}
      </div>

      {items && (
        <div className="rounded-2xl border border-neutral-800 bg-neutral-900/40 p-5 space-y-3">
          <div className="font-medium">Resultados (amostra de itens do job)</div>
          <div className="text-xs text-neutral-400">Mostra os últimos itens persistidos.</div>
          <div className="overflow-auto border border-neutral-800 rounded-xl">
            <table className="min-w-full text-sm">
              <thead className="bg-neutral-950">
                <tr>
                  <th className="text-left p-2">key</th>
                  <th className="text-left p-2">status</th>
                  <th className="text-left p-2">confidence</th>
                  <th className="text-left p-2">assets</th>
                </tr>
              </thead>
              <tbody>
                {(items.items || []).slice(0, 50).map((it:any)=>(
                  <tr key={it.rowId} className="border-t border-neutral-800">
                    <td className="p-2">{it.keyValue}</td>
                    <td className="p-2">{it.status}</td>
                    <td className="p-2">{Number(it.confidence).toFixed(2)}</td>
                    <td className="p-2 text-xs text-neutral-400">{(it.assets||[]).slice(0,4).map((a:any)=>a.kind).join(', ')}{(it.assets||[]).length>4?'…':''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
