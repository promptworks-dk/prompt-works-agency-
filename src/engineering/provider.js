// Copyright (c) PromptWorks — PromptWorks Dual License v1.0
// Dedicated local-only transport. Node HTTP ignores environment HTTP proxies.
import http from 'node:http';

export function localEndpoint(value) {
  const url = new URL(value);
  if (url.protocol !== 'http:' || url.hostname !== '127.0.0.1' || !url.port ||
      url.username || url.password || url.pathname !== '/v1' || url.search || url.hash)
    throw Error('Expected http://127.0.0.1:<port>/v1; no remote routes or redirects');
  return url.origin + '/v1';
}
function request(base, suffix, {body, signal, key} = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body);
    const headers = {accept:'application/json', ...(key ? {authorization:`Bearer ${key}`} : {}),
      ...(data ? {'content-type':'application/json','content-length':Buffer.byteLength(data)} : {})};
    const req = http.request(base + suffix, {method:data ? 'POST' : 'GET', headers, signal, agent:false}, res => {
      if (res.statusCode !== 200) { res.resume(); reject(Error(`Local endpoint HTTP ${res.statusCode} (no fallback)`)); return; }
      let size = 0; const chunks = [];
      res.on('data', chunk => { size += chunk.length; if (size > 1024*1024) { res.destroy(Error('Local response exceeds 1 MiB')); } else chunks.push(chunk); });
      res.on('error', reject);
      res.on('aborted', () => reject(Error('Local response interrupted')));
      res.on('end', () => { try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch { reject(Error('Malformed local HTTP response')); } });
    });
    req.on('error', reject); req.end(data);
  });
}
// The caller chooses a loopback endpoint. Never forward a credential via a redirect.
export async function discoverLocalModels({baseUrl='http://127.0.0.1:8080/v1',key=process.env.PWAF_LOCAL_API_KEY||'',signal}={}){
  const endpoint=localEndpoint(baseUrl);
  const r=await request(endpoint,'/models',{key,signal:AbortSignal.any([AbortSignal.timeout(5000),...(signal?[signal]:[])])});
  if(!Array.isArray(r.data))throw Error('Local endpoint returned an invalid model list');
  const models=[...new Set(r.data.map(m=>m?.id).filter(id=>typeof id==='string'&&id.trim()&&id.length<=200&&!/[\x00-\x1f\x7f]/.test(id)))].slice(0,100);
  if(!models.length)throw Error('Local server returned no usable model identifiers');
  return {endpoint,models};
}
export function createLocalEngineeringProvider({baseUrl, model, responseFormat='schema',key = process.env.PWAF_LOCAL_API_KEY || ''}) {
  const base = localEndpoint(baseUrl);
  if(!['schema','json-object'].includes(responseFormat))throw Error('Unsupported response format');
  if (typeof model !== 'string' || !model.trim() || model.length > 200) throw Error('Exact local model id required');
  return Object.freeze({
    async probe(signal) {
      const r = await request(base, '/models', {key,signal});
      if (!Array.isArray(r.data) || !r.data.some(m => m.id === model)) throw Error('Requested model not listed by local server; inspect /v1/models');
      return {model,endpoint:base};
    },
    async complete({system, prompt, schema, maxTokens, signal}) {
      const started = performance.now();
      const r = await request(base, '/chat/completions', {key,signal,body:{model,stream:false,temperature:0,
        max_tokens:maxTokens, messages:[{role:'system',content:system},{role:'user',content:prompt}],
        response_format:responseFormat==='json-object'?{type:'json_object'}:{type:'json_schema',json_schema:{name:'pwaf_engineering_edit',strict:true,schema}}}});
      if (r.model !== model) throw Error('Local response model identity mismatch');
      const choice = r.choices?.[0];
      if (choice?.finish_reason !== 'stop' || typeof choice.message?.content !== 'string') throw Error('Incomplete local generation');
      return {text:choice.message.content,usage:r.usage??null,elapsedMs:Math.round(performance.now()-started)};
    }
  });
}
