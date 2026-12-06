import crypto from 'node:crypto';
import {getStore,getDeployStore} from '@netlify/blobs';
import photo0 from './private-assets/encrypted-photo-0.mjs';
import photo1 from './private-assets/encrypted-photo-1.mjs';
import photo2 from './private-assets/encrypted-photo-2.mjs';
import photo3 from './private-assets/encrypted-photo-3.mjs';
import photo4 from './private-assets/encrypted-photo-4.mjs';
import photo5 from './private-assets/encrypted-photo-5.mjs';
import photo6 from './private-assets/encrypted-photo-6.mjs';
import photo7 from './private-assets/encrypted-photo-7.mjs';
const headers={'cache-control':'no-store','x-robots-tag':'noindex, nofollow, noarchive','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
const json=(data,status=200,extra={})=>new Response(JSON.stringify(data),{status,headers:{...headers,'content-type':'application/json; charset=utf-8',...extra}});
const cfgKey='anniversary/settings-v1',idOk=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const digest=s=>crypto.createHash('sha256').update(s).digest('hex');
const str=(v,n)=>String(v??'').trim().slice(0,n);
const read=(s,k)=>s.get(k,{type:'json'});
const initial={version:0,photos:[],date:'',letter:"Happy first anniversary, my love.\n\nI wanted to do something a little different for you, something that you could keep and return to whenever you want. So I made this little corner of the internet just for us.\n\nAs we mark our first year of marriage, I want you to know how much I appreciate the moments we have shared, the memories we have made, and the opportunity to keep growing together.\n\nThank you for being you. Today, I celebrate you, and the story we are still writing. There is one more little surprise waiting for you below.",signature:'Your husband',note:'',private:true,published:false};
function cookie(req,name){return (req.headers.get('cookie')||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1)||''}
function same(a,b){return typeof a==='string'&&typeof b==='string'&&crypto.timingSafeEqual(Buffer.from(digest(a),'hex'),Buffer.from(digest(b),'hex'))}
function owner(req){const secret=process.env.HENRY_SESSION_SECRET||'',email=(process.env.HENRY_ADMIN_EMAIL||'').trim().toLowerCase();if(secret.length<32||!email)return false;try{const [p,s,...rest]=cookie(req,'henry_session').split('.');if(!p||!s||rest.length)return false;return same(s,crypto.createHmac('sha256',secret).update(p).digest('base64url'))&&JSON.parse(Buffer.from(p,'base64url')).email===email&&Number(JSON.parse(Buffer.from(p,'base64url')).exp)>Date.now()}catch{return false}}
function hashPass(pass){if(typeof pass!=='string'||pass.length<6||pass.length>128)throw Error('Passcodes must have 6–128 characters.');const salt=crypto.randomBytes(16).toString('hex');return {salt,hash:crypto.scryptSync(pass,salt,32).toString('hex')}}
function checkPass(pass,record){return !!record&&typeof pass==='string'&&pass.length<=128&&same(crypto.scryptSync(pass,record.salt,32).toString('hex'),record.hash)}
function signSession(cfg){const p=Buffer.from(JSON.stringify({v:cfg.version,exp:Date.now()+8*3600000})).toString('base64url');return p+'.'+crypto.createHmac('sha256',process.env.HENRY_SESSION_SECRET||'').update('anniversary:'+p).digest('base64url')}
function canView(req,cfg){if(!cfg.private)return true;if((process.env.HENRY_SESSION_SECRET||'').length<32)return false;try{const [p,s,...rest]=cookie(req,'anniversary_session').split('.');if(!p||!s||rest.length||!same(s,crypto.createHmac('sha256',process.env.HENRY_SESSION_SECRET).update('anniversary:'+p).digest('base64url')))return false;const v=JSON.parse(Buffer.from(p,'base64url'));return v.v===cfg.version&&v.exp>Date.now()}catch{return false}}
async function rate(s,req,action){const ip=digest(req.headers.get('x-nf-client-connection-ip')||'unknown'),key='anniversary/rate/'+action+'/'+ip+'/'+new Date().toISOString().slice(0,13);for(let i=0;i<5;i++){const old=await s.getWithMetadata(key,{type:'json'}),n=old?.data?.n||0;if(n>=8)return false;const x=await s.setJSON(key,{n:n+1},old?{onlyIfMatch:old.etag}:{onlyIfNew:true});if(x?.modified!==false)return true}return false}
function safeSettings(c,preview){return {version:c.version,photos:c.photos,date:c.date,letter:c.letter,signature:c.signature,note:c.note,private:c.private,privateConfigured:!!c.entryHash,giftConfigured:!!c.giftHash,published:c.published,preview}}
export default async(req,context)=>{
 const production=context?.deploy?.context==='production',store=production?getStore({name:'anniversary-surprise-private',consistency:'strong'}):getDeployStore({name:'anniversary-surprise-preview',consistency:'strong'}),url=new URL(req.url),action=url.searchParams.get('action')||'';
 if(action.startsWith('admin_')&&!owner(req))return json({error:'Owner login required.'},401);
 if(req.method==='POST'&&req.headers.get('origin')&&req.headers.get('origin')!==url.origin)return json({error:'Invalid origin.'},403);
 try{
 const cfg=await read(store,cfgKey)||initial;
 if(action==='admin_get'&&req.method==='GET')return json(safeSettings(cfg,!production));
 if(action==='page'&&req.method==='GET'){if(!cfg.published)return json({state:'unpublished'});if(!canView(req,cfg))return json({state:'locked'});return json({state:'ready',photos:cfg.photos,date:cfg.date,letter:cfg.letter,signature:cfg.signature})}
 if(action==='photo'&&req.method==='GET'){const id=url.searchParams.get('id');if(!cfg.published||!canView(req,cfg)||!idOk(id)||!cfg.photos.some(p=>p.id===id))return json({error:'Not found.'},404);const p=await read(store,'anniversary/photo/'+id);if(!p)return json({error:'Not found.'},404);return new Response(Buffer.from(p.data,'base64'),{headers:{...headers,'content-type':'image/webp'}})}
 if(req.method!=='POST')return json({error:'Not found.'},404);
 const raw=await req.text();if(Buffer.byteLength(raw)>1500000)return json({error:'Request too large.'},413);const b=JSON.parse(raw);
 if(action==='admin_import'){
  if(typeof b.key!=='string'||!/^[a-f0-9]{64}$/.test(b.key))throw Error('Invalid photo import link.');
  const old=await store.getWithMetadata(cfgKey,{type:'json'}),current=old?.data||initial;
  if(current.photos.length===8)return json({ok:true,alreadyImported:true,published:current.published});
  const staged=[photo0,photo1,photo2,photo3,photo4,photo5,photo6,photo7],decoded=[];
  try{for(const p of staged){const d=crypto.createDecipheriv('chacha20-poly1305',Buffer.from(b.key,'hex'),Buffer.from(p.nonce,'hex'),{authTagLength:16});d.setAuthTag(Buffer.from(p.tag,'hex'));const bytes=Buffer.concat([d.update(Buffer.from(p.cipher,'base64')),d.final()]);if(bytes.length>1050000||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP')throw Error('Invalid photograph.');decoded.push({id:digest(bytes),wide:p.wide,caption:p.caption,data:bytes.toString('base64')})}}catch{throw Error('Invalid photo import key.')}
  await Promise.all(decoded.map(p=>store.setJSON('anniversary/photo/'+p.id,{data:p.data},{onlyIfNew:true})));
  const photos=decoded.map(({id,wide,caption})=>({id,wide,caption})),published=!!(current.giftHash&&current.reward);
  const next={...current,version:current.version+1,photos,private:false,published};
  const saved=await store.setJSON(cfgKey,next,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});if(saved?.modified===false)return json({error:'Settings changed. Refresh and reopen the import link.'},409);
  return json({ok:true,published});
 }
 if(action==='admin_photo'){if(b.mime!=='image/webp'||typeof b.data!=='string'||b.data.length>1400000||!/^[A-Za-z0-9+/]+={0,2}$/.test(b.data))throw Error('Invalid WebP photo.');const p=Buffer.from(b.data,'base64');if(p.length<12||p.length>1050000||p.toString('ascii',0,4)!=='RIFF'||p.toString('ascii',8,12)!=='WEBP')throw Error('Invalid WebP photo.');const id=digest(p);await store.setJSON('anniversary/photo/'+id,{data:p.toString('base64')},{onlyIfNew:true});return json({id},201)}
 if(action==='admin_save'){
  const old=await store.getWithMetadata(cfgKey,{type:'json'}),current=old?.data||initial;if(b.version!==current.version)return json({error:'Settings changed. Reload and try again.'},409);
  if(!Array.isArray(b.photos)||b.photos.length>8||b.photos.some(p=>!idOk(p.id)))throw Error('Invalid photos.');const photos=b.photos.map(p=>({id:p.id,wide:!!p.wide,caption:str(p.caption,100)}));for(const p of photos)if(!await read(store,'anniversary/photo/'+p.id))throw Error('A photo is missing. Upload the pack again.');
  let giftHash=current.giftHash,reward=current.reward,entryHash=current.entryHash;
  if(b.reward||b.gift){reward=str(b.reward,500);if(!reward)throw Error('Enter the redeemable code.');giftHash=hashPass(b.gift)}
  if(b.entry)entryHash=hashPass(b.entry);
  const priv=b.private===true,published=b.published===true,letter=str(b.letter,6000),signature=str(b.signature,80);
  if(!letter||!signature)throw Error('Enter a letter and signature.');if(priv&&!entryHash)throw Error('Set the page access passcode.');
  if(priv&&((b.entry&&checkPass(b.entry,giftHash))||(b.gift&&checkPass(b.gift,entryHash))))throw Error('Choose different page and gift passcodes.');
  if(published&&(!giftHash||!reward||photos.length!==8))throw Error('Upload all eight photos and set the gift code and unlock passcode before publishing.');
  const next={version:current.version+1,photos,date:str(b.date,100),letter,signature,note:str(b.note,1000),private:priv,published,giftHash:giftHash||null,reward:reward||'',entryHash:entryHash||null};
  const saved=await store.setJSON(cfgKey,next,old?{onlyIfMatch:old.etag}:{onlyIfNew:true});if(saved?.modified===false)return json({error:'Settings changed. Reload and try again.'},409);return json(safeSettings(next,!production));
 }
 if(action==='enter'||action==='reveal'){
  if(!cfg.published)return json({error:'The surprise is not available.'},404);if(!await rate(store,req,action))return json({error:'Too many attempts. Please try again later.'},429);
  if(action==='enter'){if(!cfg.private||!checkPass(b.passcode,cfg.entryHash))return json({error:'That passcode isn’t quite right.'},403);if((process.env.HENRY_SESSION_SECRET||'').length<32)throw Error('Private access is not configured.');return json({ok:true},200,{'set-cookie':'anniversary_session='+signSession(cfg)+'; Path=/; Max-Age=28800; Secure; HttpOnly; SameSite=Strict'})}
  if(!canView(req,cfg)||!checkPass(b.passcode,cfg.giftHash))return json({error:'That passcode isn’t quite right.'},403);return json({code:cfg.reward,note:cfg.note});
 }
 return json({error:'Not found.'},404)
 }catch(e){return json({error:e instanceof Error?e.message:'Unable to complete request.'},400)}
};