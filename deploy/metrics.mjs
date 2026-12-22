export async function snapshot(config) {
  const auth = Buffer.from(config.publicKey+':'+config.secretKey).toString('base64');
  async function read(path) {
    const response = await fetch(config.baseUrl+'/api/public/'+path,{
      headers:{Authorization:'Basic '+auth},redirect:'error',signal:AbortSignal.timeout(10000)
    });
    if (!response.ok) throw Error('Langfuse HTTP '+response.status);
    return response.json();
  }
  const traces = (await read('traces?limit=1')).meta.totalItems;
  const groups = new Map();
  const ids = new Set();
  let scores;
  for (let page=1; ; page++) {
    const {data,meta} = await read('scores?limit=100&page='+page);
    scores ??= meta.totalItems;
    for (const item of data) {
      if (ids.has(item.id)) throw Error('Scores changed during pagination.');
      ids.add(item.id);
      const values = groups.get(item.name) ?? new Map();
      const key = String(item.stringValue ?? item.value);
      values.set(key,(values.get(key) ?? 0)+1);
      groups.set(item.name,values);
    }
    if (page>=meta.totalPages) break;
  }
  if (ids.size!==scores) throw Error('Incomplete score page.');
  // The dashboard rejects the full payload if one name or value is outside its contract.
  const accepted = ([name,values])=>/^[a-z-]{1,64}$/.test(name) && [...values.keys()].every(key=>/^[A-Z_01]{1,32}$/.test(key));
  const skipped = [...groups].filter(group=>!accepted(group)).map(([name])=>name);
  if (skipped.length) console.warn('Left out of the dashboard: '+skipped.join(', '));
  const breakdown = [...groups].filter(accepted).map(([name,values])=>({name,values:Object.fromEntries(values)}));
  return {updatedAt:new Date().toISOString(),traces,scores,breakdown};
}
