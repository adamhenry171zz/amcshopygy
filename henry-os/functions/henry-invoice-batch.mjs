import crypto from 'node:crypto';
import { getStore } from '@netlify/blobs';
import workflow from './invoice-workflow.js';
import { approvedCreditLb,usageBefore,applyQuota,memberForCustomer } from './henry-membership-pricing.mjs';

const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const digest=v=>crypto.createHash('sha256').update(String(v||'')).digest();
const safeEq=(a,b)=>crypto.timingSafeEqual(digest(a),digest(b));
const sign=(payload,secret)=>crypto.createHmac('sha256',secret).update(payload).digest('base64url');
const parseCookies=s=>Object.fromEntries(String(s||'').split(';').map(v=>v.trim()).filter(Boolean).map(v=>{const i=v.indexOf('=');return i<0?[v,'']:[v.slice(0,i),decodeURIComponent(v.slice(i+1))]}));
const authenticated=(req,secret,email)=>{const token=parseCookies(req.headers.get('cookie')).henry_session;if(!token)return false;const [payload,sig]=token.split('.');if(!payload||!sig||!safeEq(sign(payload,secret),sig))return false;try{const data=JSON.parse(Buffer.from(payload,'base64url').toString('utf8'));return data.email===email&&Number(data.exp)>Date.now()}catch{return false}};
const clean=(v,max=1200)=>String(v??'').trim().replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').slice(0,max);
const num=v=>Number(String(v??'').replace(/,/g,''))||0;
const round2=v=>Math.round((Number(v)||0)*100)/100;
const round4=v=>Math.round((Number(v)||0)*10000)/10000;
const safeId=v=>clean(v,140).toLowerCase().replace(/[^a-z0-9_-]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120);
const hash=v=>crypto.createHash('sha256').update(String(v)).digest('hex');
const readType=async(store,type)=>{const {blobs}=await store.list({prefix:`${type}/`});const rows=await Promise.all(blobs.map(async b=>{try{return await store.get(b.key,{type:'json'})}catch{return null}}));return rows.filter(Boolean)};
const plusFive=value=>{const d=new Date(value+'T12:00:00Z');if(!Number.isFinite(d.getTime()))throw Error('Invalid invoice date');d.setUTCDate(d.getUTCDate()+5);return d.toISOString().slice(0,10)};
const isMember=v=>/member/i.test(String(v||''));

function standardCharge(weight){
  const bill=Math.max(1,round4(weight));
  if(bill<=2)return {rate:0,total:2800,label:'GYD $2,800 flat 1–2 lb special',billWeight:bill};
  let rate=1500,label='GYD $1,500/lb · 1–10 lbs';
  if(bill>10&&bill<=25){rate=1300;label='GYD $1,300/lb · 11–25 lbs'}
  else if(bill>25&&bill<=55){rate=1200;label='GYD $1,200/lb · 26–55 lbs'}
  else if(bill>55&&bill<100){rate=1100;label='GYD $1,100/lb · 56–99 lbs'}
  else if(bill>=100){rate=1050;label='GYD $1,050/lb · 100+ lbs'}
  return {rate,total:round2(bill*rate),label,billWeight:bill};
}
function calculateCustomer(c){
  const weight=round4((Array.isArray(c.packages)?c.packages:[]).reduce((s,p)=>s+num(p.weightLb),0));
  const adjustment=round2(num(c.adjustment));
  const standard=standardCharge(weight);
  if(isMember(c.customerType)){
    const billWeight=Math.max(1,weight);
    const shipping=round2(billWeight*950);
    return {weight,billWeight,adjustment,shipping,total:round2(shipping+adjustment),rate:950,rateLabel:'GYD $950/lb · Members Club',standardEquivalent:round2(standard.total+adjustment),member:true};
  }
  return {weight,billWeight:standard.billWeight,adjustment,shipping:standard.total,total:round2(standard.total+adjustment),rate:standard.rate,rateLabel:standard.label,standardEquivalent:round2(standard.total+adjustment),member:false};
}
function nextNumber(rows,prefix,digits=4){
  let max=0;const re=new RegExp(`^${prefix}(\\d+)$`,'i');
  for(const row of rows){const m=String(row.invoiceNo||'').trim().match(re);if(m)max=Math.max(max,Number(m[1])||0)}
  return ()=>`${prefix}${String(++max).padStart(digits,'0')}`;
}
function validateCustomers(input){
  if(!Array.isArray(input)||!input.length)return 'No customers were supplied';
  if(input.length>120)return 'Batch is too large';
  const tracking=new Set();let packageCount=0;
  for(let i=0;i<input.length;i++){
    const c=input[i]||{};if(!clean(c.name,200))return `Customer ${i+1} is missing a name`;
    if(!Array.isArray(c.packages)||!c.packages.length)return `${clean(c.name,200)} has no packages`;
    for(const p of c.packages){
      packageCount++;if(packageCount>600)return 'Batch contains too many packages';
      const t=clean(p.tracking,220).toUpperCase();if(!t)return `${clean(c.name,200)} has a package without a tracking number`;
      if(tracking.has(t))return `Duplicate tracking number in batch: ${t}`;tracking.add(t);
      if(num(p.weightLb)<=0)return `Invalid weight for tracking ${t}`;
    }
  }
  return '';
}

export default async (req,context)=>{
  const adminEmail=clean(process.env.HENRY_ADMIN_EMAIL,180).toLowerCase();
  const sessionSecret=String(process.env.HENRY_SESSION_SECRET||'');
  if(!adminEmail||sessionSecret.length<32)return json({error:'Henry OS is not configured'},503);
  if(!authenticated(req,sessionSecret,adminEmail))return json({error:'Unauthorized'},401);
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(context?.deploy?.context!=='production')return json({error:'Deployment previews are read-only.'},403);

  let body;try{body=await req.json()}catch{return json({error:'Invalid JSON'},400)}
  const customers=Array.isArray(body.customers)?body.customers:[];
  const validationError=validateCustomers(customers);if(validationError)return json({error:validationError},400);
  const rawBatchId=clean(body.batchId,140)||`shipment-${new Date().toISOString().replace(/[:.]/g,'-')}`;
  const batchKey=safeId(rawBatchId);if(!batchKey)return json({error:'Invalid batch ID'},400);
  const invoiceDate=/^\d{4}-\d{2}-\d{2}$/.test(clean(body.invoiceDate,20))?clean(body.invoiceDate,20):new Date().toISOString().slice(0,10);
  const dueDate=plusFive(invoiceDate);
  const canonical={batchId:batchKey,invoiceDate,customers:customers.map(c=>({name:clean(c.name,200),whatsapp:clean(c.whatsapp,80),mailboxCode:clean(c.mailboxCode,80),customerType:clean(c.customerType,40),notes:clean(c.notes,1800),adjustment:round2(num(c.adjustment)),packages:c.packages.map(p=>({tracking:clean(p.tracking,220),carrier:clean(p.carrier,120),sourceWeight:clean(p.sourceWeight,120),weightLb:round4(num(p.weightLb)),ref:clean(p.ref,120),status:clean(p.status,40)}))}))};
  const inputHash=hash(JSON.stringify(canonical));
  const store=getStore('henry-amc');
  let design=await store.get('settings/invoice-design-v1',{type:'json'}).catch(()=>null)||{version:'amc-premium-v1',festive:false,promoEnabled:true,preset:'members',title:'Save More With AMC Members Club',text:'Lower eligible shipping rates, waived package fees and member benefits.',cta:'amcshopping.com/members'};
  const markerKey=`invoice-batches/${batchKey}`;
  let marker=await store.get(markerKey,{type:'json'}).catch(()=>null);
  if(marker?.design)design=marker.design;
  if(marker?.done){
    if(marker.inputHash&&marker.inputHash!==inputHash)return json({error:'This batch ID was already used for different data. Use a new batch ID.'},409);
    return json({ok:true,reused:true,batchId:batchKey,invoiceDate:marker.invoiceDate||invoiceDate,results:marker.results||[]});
  }
  if(marker?.inputHash&&marker.inputHash!==inputHash)return json({error:'A pending batch already exists with this ID but different data. Use a new batch ID.'},409);

  let plan=Array.isArray(marker?.plan)?marker.plan:null;
  if(!plan){
    const [existingInvoices,existingCustomers,existingPackages]=await Promise.all([readType(store,'invoices'),readType(store,'customers'),readType(store,'packages')]);
    const existingTracking=new Map(existingPackages.filter(p=>p.tracking).map(p=>[String(p.tracking).trim().toUpperCase(),p]));
    for(const c of canonical.customers)for(const p of c.packages){const found=existingTracking.get(p.tracking.toUpperCase());if(found)return json({error:`Tracking number already exists in HENRY OS: ${p.tracking}`,tracking:p.tracking,existingCustomer:found.customer||''},409)}
    for(const c of canonical.customers){
      const match=workflow.matchCustomer(c,existingCustomers);
      if(match.ambiguous)return json({error:`${c.name}: multiple or conflicting customer records. Confirm a unique mailbox code before saving.`},409);
      if(match.customer&&workflow.phone(c.whatsapp)&&workflow.phone(match.customer.whatsapp)&&workflow.phone(c.whatsapp)!==workflow.phone(match.customer.whatsapp))
        return json({error:`${c.name}: the imported WhatsApp differs from the customer directory. Review the directory contact before saving.`},409);
    }
    const normalNo=nextNumber(existingInvoices,'INV',4),memberNo=nextNumber(existingInvoices,'MC',4);
    plan=canonical.customers.map((c,index)=>{
      const member=isMember(c.customerType);const invoiceNo=member?memberNo():normalNo();
      const existing=workflow.matchCustomer(c,existingCustomers).customer;
      let customerId=existing?.id||`factory-customer-${safeId(c.mailboxCode||c.name)||hash(c.name).slice(0,14)}`;
      // A normalized-name collision must never overwrite a different existing customer.
      if(!existing&&existingCustomers.some(x=>x.id===customerId))customerId+='-'+hash(JSON.stringify([c.name,c.mailboxCode,c.whatsapp])).slice(0,12);
      return {index,invoiceNo,invoiceId:`factory-${batchKey}-${invoiceNo.toLowerCase()}`,customerId,existingCustomerId:existing?.id||'',packageIds:c.packages.map(p=>`factory-package-${hash(`${batchKey}|${p.tracking.toUpperCase()}`).slice(0,24)}`)};
    });
    if(new Set(plan.map(x=>x.customerId)).size!==plan.length)return json({error:'Multiple rows resolve to the same customer. Combine their packages before saving.'},409);
    marker={id:batchKey,type:'invoice_batch',status:'pending',done:false,inputHash,invoiceDate,design,plan,createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
    await store.setJSON(markerKey,marker);
  }

  const membershipStore=getStore('henry-memberships');
  const [members,credits,priorInvoices]=await Promise.all([
    readType(membershipStore,'members'),
    readType(membershipStore,`allowance-credits/${invoiceDate.slice(0,7)}`),
    readType(store,'invoices')
  ]);
  const pendingWeights=new Map(),resolved=new Map(),batchInvoiceIds=new Set(plan.map(x=>x.invoiceId));
  // Check the whole batch before touching customer and package records.
  for(const item of plan){
    const customer=canonical.customers[item.index];
    if(!isMember(customer.customerType))continue;
    const matched=memberForCustomer(customer,members);
    if(!matched)return json({error:`${customer.name}: Members Club account not uniquely matched. Confirm the customer mailbox in HENRY OS before generating this invoice.`},409);
    resolved.set(item.invoiceId,matched);
  }
  const mailboxRows=await readType(getStore('amc-mailboxes'),'mailboxes');
  const now=new Date().toISOString();const results=[];
  for(const item of plan){
    const c=canonical.customers[item.index];let calc=calculateCustomer(c);
    const memberRecord=resolved.get(item.invoiceId);
    if(memberRecord){
      const previous=usageBefore(priorInvoices,memberRecord,invoiceDate.slice(0,7),batchInvoiceIds);
      const staged=pendingWeights.get(memberRecord.id)||0;
      const credit=approvedCreditLb(credits,memberRecord,invoiceDate.slice(0,7))+(memberRecord.id==='leah-casimero-amc203'&&invoiceDate.slice(0,7)==='2026-11'&&!credits.some(c=>c.memberId===memberRecord.id&&c.id==='missed-shipment-2026-11-amc203')?20:0);
      calc=applyQuota(calc,memberRecord,round4(previous+staged),credit);
      pendingWeights.set(memberRecord.id,round4(staged+calc.weight));
      calc.planName=memberRecord.planName;
      calc.memberId=memberRecord.id;
      calc.extraAllowanceLb=credit;
    }
    const trackingList=c.packages.map(p=>p.tracking).join('; ');
    const oldCustomer=await store.get(`customers/${item.customerId}`,{type:'json'}).catch(()=>null);
    const customerNotes=[clean(oldCustomer?.notes,3500),c.notes,`${calc.member?'AMC Members Club':'Regular AMC'} customer updated by Invoice Factory batch ${batchKey} on ${invoiceDate}.`].filter(Boolean).join(' ').slice(0,4000);
    const known=workflow.contact(c,oldCustomer?[oldCustomer]:[],mailboxRows);
    const savedPhone=c.whatsapp||oldCustomer?.whatsapp||(known.phone?'+'+known.phone:'');
    const customerRecord={id:item.customerId,type:'customers',name:c.name,whatsapp:savedPhone,email:oldCustomer?.email||'',mailboxCode:c.mailboxCode||oldCustomer?.mailboxCode||'',address:oldCustomer?.address||'',status:oldCustomer?.status||'active',source:oldCustomer?.source||'manual',notes:customerNotes,createdAt:oldCustomer?.createdAt||now,updatedAt:now};
    await store.setJSON(`customers/${item.customerId}`,customerRecord);

    const adjustmentText=calc.adjustment?` Manual adjustment: GYD $${calc.adjustment.toFixed(2)}.`:'';
    const invoiceNotes=`Invoice Factory batch ${batchKey}. Invoice date: ${invoiceDate}. ${c.mailboxCode?`Mailbox: ${c.mailboxCode}. `:''}${calc.member?'AMC Members Club pricing applied; package fees waived.':'Regular AMC customer; package fee GYD $0.'} Combined weight: ${calc.weight.toFixed(4)} lb. Billing: ${calc.rateLabel}.${adjustmentText} Tracking: ${trackingList}`.slice(0,4000);
    const invoiceRecord={id:item.invoiceId,type:'invoices',invoiceNo:item.invoiceNo,customer:c.name,customerId:item.customerId,whatsapp:customerRecord.whatsapp,amount:calc.total.toFixed(2),balance:calc.total.toFixed(2),status:'draft',invoiceDate,dueDate,sentAt:'',dispatchPreparedAt:'',invoiceSnapshot:{design,mailboxCode:c.mailboxCode||customerRecord.mailboxCode,customerType:calc.member?'member':'regular',packages:c.packages,calculation:calc},description:`${calc.member?'Members Club Shipping Invoice':'Shipping Invoice'} · ${c.packages.length} package${c.packages.length===1?'':'s'} · ${calc.weight.toFixed(4)} lb`,notes:invoiceNotes,createdAt:now,updatedAt:now};
    await store.setJSON(`invoices/${item.invoiceId}`,invoiceRecord);

    for(let pIndex=0;pIndex<c.packages.length;pIndex++){
      const p=c.packages[pIndex];const packageId=item.packageIds[pIndex];
      const packageRecord={id:packageId,type:'packages',customer:c.name,whatsapp:customerRecord.whatsapp,tracking:p.tracking,carrier:p.carrier||p.ref||'',weight:round4(p.weightLb).toFixed(4),packageCount:'1',status:p.status||'ready',arrivalDate:invoiceDate,amountDue:'',notes:`Invoice ${item.invoiceNo}. Invoice Factory batch ${batchKey}.${p.sourceWeight?` Source weight: ${p.sourceWeight}.`:''}${p.ref?` Ref: ${p.ref}.`:''}`.slice(0,4000),createdAt:now,updatedAt:now};
      await store.setJSON(`packages/${packageId}`,packageRecord);
    }
    results.push({design,calculation:calc,invoiceNo:item.invoiceNo,invoiceId:item.invoiceId,invoiceDate,dueDate,status:'draft',whatsapp:customerRecord.whatsapp,customer:c.name,customerId:item.customerId,customerType:calc.member?'member':'regular',amount:calc.total.toFixed(2),weight:calc.weight.toFixed(4),standardEquivalent:calc.standardEquivalent.toFixed(2),savings:calc.member?round2(calc.standardEquivalent-calc.total).toFixed(2):'0.00',packageCount:c.packages.length,packageIds:item.packageIds});
  }

  marker={...marker,status:'done',done:true,inputHash,invoiceDate,results,completedAt:now,updatedAt:now};
  await store.setJSON(markerKey,marker);
  return json({ok:true,reused:false,batchId:batchKey,invoiceDate,results});
};
