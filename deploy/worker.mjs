// The deployment script embeds the static dashboard.
const html = "__DASHBOARD__";
const headers = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'};
export default {
  async fetch(request,env) {
    const path = new URL(request.url).pathname;
    const auth = request.headers.get('authorization');
    if (path === '/' || path === callback) return dashboard(request,env);
    if (path === '/metrics') {
      if (request.method === 'GET') return dashboard(request,env);
      if (request.method !== 'PUT' || !env.METRICS_KEY || auth !== 'Bearer '+env.METRICS_KEY) {
        return new Response(null,{status:403});
      }
      const data = await request.json().catch(()=>null);
      const count = n=>Number.isSafeInteger(n) && n>=0;
      const valid = data && count(data.traces) && count(data.scores) &&
        Number.isFinite(Date.parse(data.updatedAt)) && Array.isArray(data.breakdown) &&
        data.breakdown.every(row=>typeof row?.name==='string' && /^[a-z-]{1,64}$/.test(row.name) && row.values &&
          Object.entries(row.values).every(([k,v])=>/^[A-Z_01]{1,32}$/.test(k) && count(v)));
      if (!valid) return new Response(null,{status:400});
      await env.RUNS.put('metrics',JSON.stringify(data),{expirationTtl:1800});
      return new Response(null,{status:204});
    }
    const write = request.method==='PUT';
    const key = write ? env.WRITE_KEY : env.READ_KEY;
    if (!key || auth!=='Bearer '+key) return new Response(null,{status:403});
    if (request.method==='GET' && path==='/runs') {
      const {keys}=await env.RUNS.list({prefix:'run-'});
      return Response.json(keys.map(item=>item.name),{headers});
    }
    if (!/^\/run-[0-9]+-[0-9]+$/.test(path)) return new Response(null,{status:404});
    const name=path.slice(1);
    if(write){
      const size=Number(request.headers.get('content-length'));
      if(!size || size>1000000) return new Response(null,{status:413});
      const data=await request.json().catch(()=>null);
      if(!Array.isArray(data)||!data.length||data.length>5) return new Response(null,{status:400});
      await env.RUNS.put(name,JSON.stringify(data),{expirationTtl:604800});
      return new Response(null,{status:201});
    }
    if(request.method==='GET'){
      const value=await env.RUNS.get(name);
      return new Response(value,{status:value?200:404,headers});
    }
    return new Response(null,{status:405});
  }
};
const encoder = new TextEncoder();
const decoder = new TextDecoder();
function toBase64Url(bytes) {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromBase64Url(input) {
  try {
    const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - input.length % 4) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}
function constantTimeEqualStrings(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
async function importHmacKey(secret) {
  return crypto.subtle.importKey("raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
}
async function signPayload(payload, secret) {
  const encoded = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const key = await importHmacKey(secret);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(encoded)));
  return `${encoded}.${toBase64Url(sig)}`;
}
async function verifyPayload(raw, secret) {
  if (!raw || !secret) return null;
  const parts = raw.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const key = await importHmacKey(secret);
  const expected = toBase64Url(new Uint8Array(await crypto.subtle.sign("HMAC", key, encoder.encode(encoded))));
  if (!constantTimeEqualStrings(sig, expected)) return null;
  const decoded = fromBase64Url(encoded);
  if (!decoded) return null;
  try {
    const parsed = JSON.parse(decoder.decode(decoded));
    if (typeof parsed.exp !== "number" || parsed.exp <= Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}
function randomBase64Url(bytes = 32) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return toBase64Url(buf);
}
async function sha256Base64Url(input) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(input));
  return toBase64Url(new Uint8Array(digest));
}
function getCookie(cookieHeader, name) {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return part.slice(idx + 1).trim();
    }
  }
  return null;
}
function serializeCookie(name, value, maxAge) {
  return `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
const callback = '/auth/sso/callback';
const origin = 'https://zapp-qa-dashboard.juancruzmunozalbelo.workers.dev';
const txCookie = '__Host-zapp_tx';
const sessionCookie = '__Host-zapp_session';
async function dashboard(request,env) {
  const url = new URL(request.url);
  const secret = env.GATE_SESSION_SECRET;
  if (url.origin !== origin || request.method !== 'GET' || !secret) return new Response(null,{status:403});
  const cookies = request.headers.get('cookie');
  const redirectUri = origin + callback;
  const redirect = new Headers(headers);
  if (url.pathname === callback) {
    const tx = await verifyPayload(getCookie(cookies,txCookie),secret);
    const code = url.searchParams.get('code');
    if (tx?.purpose !== 'tx' || !code || tx.state !== url.searchParams.get('state')) {
      return new Response('Ingreso vencido. Volvé a abrir el dashboard.',{status:400,headers});
    }
    const result = await env.AUTH_SSO.exchangeAuthorizationCode({
      code, clientId:'nod', redirectUri, codeVerifier:tx.codeVerifier
    });
    const claims = result.claims;
    if (!result.ok || claims?.identityId !== 'id_juancruz' ||
        claims.membership?.clientId !== 'nod' || claims.membership.role !== 'owner') {
      return new Response('Acceso denegado.',{status:403,headers});
    }
    const session = await signPayload({purpose:'owner',exp:Date.now()+28800000},secret);
    redirect.append('Set-Cookie',serializeCookie(sessionCookie,session,28800));
    redirect.append('Set-Cookie',serializeCookie(txCookie,'',0));
    redirect.set('Location',origin+'/');
  } else {
    const session = await verifyPayload(getCookie(cookies,sessionCookie),secret);
    if (url.pathname === '/metrics') {
      if (session?.purpose !== 'owner') return new Response(null,{status:401,headers});
      const data = await env.RUNS.get('metrics');
      return new Response(data,{status:data?200:503,headers:{...headers,'Content-Type':'application/json'}});
    }
    if (session?.purpose === 'owner') {
      return new Response(html,{headers:{...headers,'Content-Type':'text/html; charset=utf-8'}});
    }
    const state=randomBase64Url(24);
    const codeVerifier=randomBase64Url(48);
    const tx=await signPayload({purpose:'tx',state,codeVerifier,exp:Date.now()+300000},secret);
    const params=new URLSearchParams({client_id:'nod',redirect_uri:redirectUri,response_type:'code',
      state,code_challenge:await sha256Base64Url(codeVerifier),code_challenge_method:'S256'});
    redirect.set('Location','https://id.juancruzalbelo.com.ar/authorize?'+params);
    redirect.append('Set-Cookie',serializeCookie(txCookie,tx,300));
  }
  return new Response(null,{status:302,headers:redirect});
}
