import {createHash,randomBytes} from 'node:crypto';
import {z} from 'zod';
import {assertSafePublicUrl} from './network-guard.mjs';

export const GOOGLE_AUTH_ENDPOINT='https://accounts.google.com/o/oauth2/v2/auth';
export const GOOGLE_TOKEN_ENDPOINT='https://oauth2.googleapis.com/token';
export const GOOGLE_SEO_SCOPES=[
 'https://www.googleapis.com/auth/webmasters.readonly',
 'https://www.googleapis.com/auth/analytics.readonly'
];

export const googleOAuthConfigSchema=z.object({
 clientId:z.string().trim().min(10).max(240),
 clientSecret:z.string().trim().max(240).optional().default(''),
 scopes:z.array(z.string().trim().min(1)).max(10).optional()
});

function toBase64Url(buf){
 return Buffer.from(buf).toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}

export function createPkcePair(){
 const codeVerifier=toBase64Url(randomBytes(32));
 const codeChallenge=toBase64Url(createHash('sha256').update(codeVerifier).digest());
 return {codeVerifier,codeChallenge,method:'S256'};
}

export function createOAuthState(){
 return toBase64Url(randomBytes(24));
}

export function buildGoogleAuthUrl({clientId,redirectUri,state,codeChallenge,scopes=GOOGLE_SEO_SCOPES}={}){
 const cleanClientId=String(clientId||'').trim();
 if(!cleanClientId)throw Error('Google OAuth Client ID is required.');
 const cleanRedirect=String(redirectUri||'').trim();
 if(!cleanRedirect)throw Error('Google OAuth redirectUri is required.');
 const cleanState=String(state||'').trim();
 if(!cleanState)throw Error('Google OAuth state is required.');
 const cleanChallenge=String(codeChallenge||'').trim();
 if(!cleanChallenge)throw Error('Google OAuth codeChallenge is required.');
 const scopeList=(Array.isArray(scopes)&&scopes.length?scopes:GOOGLE_SEO_SCOPES)
  .map(s=>String(s||'').trim())
  .filter(Boolean);
 const url=new URL(GOOGLE_AUTH_ENDPOINT);
 url.searchParams.set('client_id',cleanClientId);
 url.searchParams.set('redirect_uri',cleanRedirect);
 url.searchParams.set('response_type','code');
 url.searchParams.set('scope',scopeList.join(' '));
 url.searchParams.set('state',cleanState);
 url.searchParams.set('code_challenge',cleanChallenge);
 url.searchParams.set('code_challenge_method','S256');
 url.searchParams.set('access_type','offline');
 url.searchParams.set('prompt','consent');
 return url.toString();
}

function normalizeTokenResponse(json,fallbackRefresh=''){
 const accessToken=String(json?.access_token||'').trim();
 if(!accessToken)throw Error('Google OAuth response did not include access_token.');
 const ttlSec=Math.max(60,Number(json?.expires_in||3600)||3600);
 const expiresAt=new Date(Date.now()+ttlSec*1000).toISOString();
 return {
  accessToken,
  refreshToken:String(json?.refresh_token||fallbackRefresh||'').trim(),
  scope:String(json?.scope||'').trim(),
  tokenType:String(json?.token_type||'Bearer').trim()||'Bearer',
  expiresAt
 };
}

export async function exchangeGoogleAuthCode({code,clientId,clientSecret='',redirectUri,codeVerifier}={},opts={}){
 const fetchImpl=opts?.fetchImpl||globalThis.fetch;
 const lookupAll=opts?.lookupAll;
 const cleanCode=String(code||'').trim();
 const cleanClientId=String(clientId||'').trim();
 const cleanRedirect=String(redirectUri||'').trim();
 const cleanVerifier=String(codeVerifier||'').trim();
 if(!cleanCode||!cleanClientId||!cleanRedirect||!cleanVerifier){
  throw Error('Missing code, clientId, redirectUri, or codeVerifier for Google OAuth exchange.');
 }
 await assertSafePublicUrl(GOOGLE_TOKEN_ENDPOINT,{lookupAll});
 const params=new URLSearchParams({
  code:cleanCode,
  client_id:cleanClientId,
  redirect_uri:cleanRedirect,
  code_verifier:cleanVerifier,
  grant_type:'authorization_code'
 });
 if(String(clientSecret||'').trim())params.set('client_secret',String(clientSecret).trim());
 const res=await fetchImpl(GOOGLE_TOKEN_ENDPOINT,{
  method:'POST',
  headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:params.toString(),
  signal:AbortSignal.timeout(15000),
  redirect:'error'
 });
 const raw=await res.text();
 let json={};
 try{json=raw?JSON.parse(raw):{};}catch{}
 if(!res.ok){
  throw Error(String(json?.error_description||json?.error||`Google OAuth exchange failed with HTTP ${res.status}`));
 }
 return normalizeTokenResponse(json);
}

export async function refreshGoogleOAuthToken({refreshToken,clientId,clientSecret=''}={},opts={}){
 const fetchImpl=opts?.fetchImpl||globalThis.fetch;
 const lookupAll=opts?.lookupAll;
 const cleanRefresh=String(refreshToken||'').trim();
 const cleanClientId=String(clientId||'').trim();
 if(!cleanRefresh||!cleanClientId){
  throw Error('Google OAuth refresh requires refreshToken and clientId.');
 }
 await assertSafePublicUrl(GOOGLE_TOKEN_ENDPOINT,{lookupAll});
 const params=new URLSearchParams({
  refresh_token:cleanRefresh,
  client_id:cleanClientId,
  grant_type:'refresh_token'
 });
 if(String(clientSecret||'').trim())params.set('client_secret',String(clientSecret).trim());
 const res=await fetchImpl(GOOGLE_TOKEN_ENDPOINT,{
  method:'POST',
  headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:params.toString(),
  signal:AbortSignal.timeout(15000),
  redirect:'error'
 });
 const raw=await res.text();
 let json={};
 try{json=raw?JSON.parse(raw):{};}catch{}
 if(!res.ok){
  throw Error(String(json?.error_description||json?.error||`Google OAuth refresh failed with HTTP ${res.status}`));
 }
 return normalizeTokenResponse(json,cleanRefresh);
}
