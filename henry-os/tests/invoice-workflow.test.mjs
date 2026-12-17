import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import crypto from 'node:crypto';
import workflow from '../functions/invoice-workflow.js';

const customer={id:'customer-1',name:'Test Customer',mailboxCode:'AMC100',whatsapp:'+592 600 1234'};
const invoice={id:'factory-test-1',type:'invoices',invoiceNo:'INV100',customer:'Test Customer',customerId:customer.id,status:'draft',amount:'2800',balance:'2800',invoiceDate:'2026-12-16',dueDate:'2026-12-21',invoiceSnapshot:{mailboxCode:'AMC100'}};
test('contact lookup normalizes saved Guyana, international and spaced formats',()=>{
 assert.equal(workflow.phone('600-1234'),'5926001234');
 assert.equal(workflow.phone('+1 (212) 555-0123'),'12125550123');
 for(const bad of ['123','12345678','abc6001234','0000000000','592 600 1234 ext 22'])assert.equal(workflow.phone(bad),'');
 assert.equal(workflow.contact(invoice,[customer]).phone,'5926001234');
 assert.equal(workflow.contact({customer:' TEST  CUSTOMER '},[customer]).phone,'5926001234');
 assert.equal(workflow.contact({...invoice,whatsapp:'600-1234'},[customer]).phone,'5926001234');
});
test('mailbox lookup resolves exact codes, including mailbox-only customers',()=>{
 const registry=[{code:'AMC100',firstName:'Test',lastName:'Customer',whatsapp:'6001234'}];
 assert.equal(workflow.contact({customer:'Test Customer',mailboxCode:'amc100'},[],registry).phone,'5926001234');
 assert.equal(workflow.contact({customer:'Test Customer',mailboxCode:'AMC999'},[],registry).phone,'');
 assert.equal(workflow.matchCustomer({name:'Test Customer',mailboxCode:'AMC999'},[customer]).customer,null);
});
test('duplicate names and conflicting WhatsApp recipients never auto-select',()=>{
 const duplicate={...customer,id:'customer-2',mailboxCode:'AMC200',whatsapp:'6004321'};
 assert.equal(workflow.contact({customer:'Test Customer'},[customer,duplicate]).ambiguous,true);
 assert.equal(workflow.contact({customer:'Test Customer'},[customer,duplicate]).phone,'');
 assert.equal(workflow.contact({customer:'Test Customer',mailboxCode:'AMC200'},[customer,duplicate]).phone,'5926004321');
 assert.equal(workflow.contact({...invoice,whatsapp:'6004321'},[customer]).ambiguous,true);
 assert.equal(workflow.contact({...invoice,customerId:'unknown'},[customer]).phone,'');
 assert.equal(workflow.contact({...invoice,recipientReviewRequired:true,whatsapp:'6001234'},[customer]).phone,'');
});
test('invoice history sorts by issue date, not edits, with deterministic invoice number tie-break',()=>{
 const older={...invoice,id:'older',invoiceDate:'2026-12-09',updatedAt:'2026-12-17'};
 const legacy={id:'legacy',notes:'Invoice date: 2026-12-11.',createdAt:'2026-12-18'};
 const same={...invoice,id:'newer',invoiceNo:'INV101',updatedAt:'2026-12-01'};
 assert.deepEqual(workflow.newest([older,legacy,invoice,same]).map(r=>r.id),['newer',invoice.id,'legacy','older']);
});
test('drafts, prepared, sent, unpaid, overdue, part-paid and paid remain distinct',()=>{
 const today='2026-12-22';
 assert.equal(workflow.status(invoice,today),'draft');
 assert.equal(workflow.status({...invoice,dispatchPreparedAt:'2026-12-16'},today),'ready to send');
 assert.equal(workflow.owing(invoice,today),false);
 assert.equal(workflow.status({...invoice,status:'sent'},today),'overdue');
 assert.equal(workflow.status({...invoice,status:'sent'},'2026-12-21'),'sent');
 assert.equal(workflow.status({...invoice,status:'sent',balance:'1000'},'2026-12-21'),'part_paid');
 assert.equal(workflow.status({...invoice,status:'paid',balance:'1000'},today),'paid');
 assert.equal(workflow.balance({...invoice,status:'sent',balance:'0'}),0);
 assert.equal(workflow.balance({...invoice,balance:''}),2800);
 assert.equal(workflow.status({...invoice,status:'sent',dueDate:''},today),'review sent status');
 assert.equal(workflow.status({...invoice,status:'cancelled'},today),'cancelled');
});

const appSource=(await fs.readFile(new URL('../admin/app.js',import.meta.url),'utf8')).split("$('login-form').addEventListener")[0];
function simulate({record=invoice,blocked=false,apiFail=false,pdfFail=false,confirmedNumber=null}={}){
 const actions=[],el={};
 const makeEl=()=>({classList:{toggle(){},add(){},remove(){},contains(){return false}},replaceChildren(...children){this.children=children},innerHTML:'',textContent:'',hidden:false,style:{}});
 const doc={getElementById:id=>el[id]??(el[id]=makeEl()),querySelectorAll:()=>[],querySelector:()=>makeEl(),createElement:()=>makeEl()};
 const tab={closed:false,document:{body:{}},location:{replace:url=>actions.push(['navigate',url])},close(){this.closed=true;actions.push(['close'])}};
 const ctx=vm.createContext({document:doc,location:{search:'?view=invoices'},URLSearchParams,Intl,Date,Map,Set,console,setTimeout:()=>0,window:{HenryInvoiceWorkflow:workflow,open:()=>{actions.push(['popup']);return blocked?null:tab},HenryInvoicePDF:{source:r=>({...r,due:r.dueDate}),makeFile:async r=>{actions.push(['pdf',r.whatsapp,r.due]);if(pdfFail)throw Error('PDF failed');return {}},download:()=>actions.push(['download']),message:()=> 'Invoice test'}},prompt:()=>{actions.push(['prompt']);return confirmedNumber},fetch:async (url,opts)=>{actions.push(['api',JSON.parse(opts.body)]);return apiFail?{ok:false,status:409,json:async()=>({error:'No dispatch'})}:{ok:true,status:200,json:async()=>({item:{...record,whatsapp:'+5926001234',dueDate:'2026-12-21',dispatchPreparedAt:'2026-12-16'}})}},encodeURIComponent});
 vm.runInContext(appSource+'\n globalThis.api={state,invoiceSend,renderInvoices};',ctx);
 ctx.api.state.data={customers:[customer],invoices:[record],mailboxes:[],packages:[]};
 return {api:ctx.api,actions,el};
}
test('one click reserves a tab, prepares server draft, downloads same PDF, then navigates without a prompt',async()=>{
 const {api,actions}=simulate();
 await api.invoiceSend(invoice.id,true);
 assert.deepEqual(actions.map(x=>x[0]),['popup','api','pdf','download','navigate']);
 assert.equal(actions[1][1].command,'prepare');
 assert.equal(actions[1][1].whatsappConfirmed,false);
 assert.match(actions[4][1],/^https:\/\/wa\.me\/5926001234\?text=/);
 assert.equal(api.state.data.invoices[0].status,'draft');
});
test('popup blocker exposes a direct fallback instead of losing the WhatsApp link',async()=>{
 const {api,actions,el}=simulate({blocked:true});
 await api.invoiceSend(invoice.id,true);
 assert.deepEqual(actions.map(x=>x[0]),['popup','api','pdf','download']);
 assert.equal(el['invoice-fallback'].hidden,false);
 assert.match(el['invoice-fallback'].children[0].href,/wa\.me\/5926001234/);
});
test('API or PDF failure never opens a recipient chat',async()=>{
 for(const opt of [{apiFail:true},{pdfFail:true}]){
   const {api,actions}=simulate(opt);await api.invoiceSend(invoice.id,true);
   assert.equal(actions.some(a=>a[0]==='navigate'),false);
   assert.equal(actions.some(a=>a[0]==='download'),false);
   assert.equal(actions.at(-1)[0],'close');
 }
});
test('ambiguous recipient requires explicit confirmation; cancelling creates no tab, API request or download',async()=>{
 const {api,actions}=simulate({record:{...invoice,whatsapp:'6009999'}});
 await api.invoiceSend(invoice.id,true);
 assert.deepEqual(actions,[['prompt']]);
});
test('invoice UI exposes statuses, customer number, invoice date and a single prepare action',()=>{
 const {api}=simulate();const html=api.renderInvoices();
 for(const label of ['Owing','Overdue','Paid','Ready to send','Prepare &amp; open WhatsApp','+5926001234','Invoice / date'])assert.ok(html.includes(label),label);
 assert.ok(!html.includes('Resend WhatsApp + PDF'));
});

// Run real handlers against an in-memory blob adapter only. No live requests.
const stores=new Map();
function memoryStore(name){if(!stores.has(name))stores.set(name,new Map());const m=stores.get(name);return {get:async key=>m.has(key)?structuredClone(m.get(key)):null,setJSON:async(k,v)=>m.set(k,structuredClone(v)),list:async({prefix})=>({blobs:[...m.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))})}}
globalThis.__invoiceTestStore=memoryStore;
const loadHandler=async file=>{
 const url=new URL('../functions/'+file,import.meta.url);
 let s=await fs.readFile(url,'utf8');
 s=s.replace("import { getStore } from '@netlify/blobs';","const getStore=globalThis.__invoiceTestStore;").replace("'./invoice-workflow.js'",JSON.stringify(new URL('../functions/invoice-workflow.js',import.meta.url).href)).replace("'./henry-membership-pricing.mjs'",JSON.stringify(new URL('../functions/henry-membership-pricing.mjs',import.meta.url).href));
 return (await import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'))).default;
};
const email='owner@example.invalid',secret='test-only-secret-123456789012345678901';
process.env.HENRY_ADMIN_EMAIL=email;process.env.HENRY_SESSION_SECRET=secret;
const tokenPayload=Buffer.from(JSON.stringify({email,exp:Date.now()+3600000})).toString('base64url');
const token=tokenPayload+'.'+crypto.createHmac('sha256',secret).update(tokenPayload).digest('base64url');
const request=(action,body)=>new Request('https://example.invalid/?action='+action,{method:'POST',headers:{cookie:'henry_session='+token,'content-type':'application/json'},body:JSON.stringify(body)});
const production={deploy:{context:'production'}};
test('real dispatch handler resolves live customer, retains payment state, and requires explicit sent confirmation',async()=>{
 stores.clear();const st=memoryStore('henry-amc');
 await st.setJSON('customers/'+customer.id,customer);await st.setJSON('invoices/'+invoice.id,invoice);
 const handler=await loadHandler('henry-amc.mjs');
 const before=await handler(request('invoice_dispatch',{id:invoice.id,command:'prepare',expectedPhone:'5926009999'}),production);assert.equal(before.status,409);
 assert.equal((await st.get('invoices/'+invoice.id)).dispatchPreparedAt,undefined);
 const preview=await handler(request('invoice_dispatch',{id:invoice.id,command:'prepare'}),{deploy:{context:'deploy-preview'}});assert.equal(preview.status,403);
 const prepared=await handler(request('invoice_dispatch',{id:invoice.id,command:'prepare',expectedPhone:'5926001234'}),production);
 assert.equal(prepared.status,200);const {item}=await prepared.json();assert.equal(item.whatsapp,'+5926001234');assert.equal(item.status,'draft');assert.equal(item.balance,invoice.balance);
 const again=await handler(request('invoice_dispatch',{id:invoice.id,command:'prepare',expectedPhone:'5926001234'}),production);
 assert.equal((await again.json()).item.dueDate,item.dueDate);
 const sent=await handler(request('invoice_dispatch',{id:invoice.id,command:'confirm'}),production);
 assert.equal((await sent.json()).item.status,'sent');
 assert.equal((await st.get('invoices/'+invoice.id)).balance,invoice.balance);
});
test('batch handler links existing customer and copies contact to invoice and package without changing price or marking sent; retry is idempotent',async()=>{
 stores.clear();const st=memoryStore('henry-amc');await st.setJSON('customers/'+customer.id,customer);
 const handler=await loadHandler('henry-invoice-batch.mjs');
 const body={batchId:'automated-fixture',invoiceDate:'2026-12-16',customers:[{name:customer.name,mailboxCode:customer.mailboxCode,customerType:'regular',packages:[{tracking:'TRACKING-FIXTURE',weightLb:1}]}]};
 const result=await handler(request('batch',body),production);assert.equal(result.status,200);const data=await result.json();const row=data.results[0];
 const saved=await st.get('invoices/'+row.invoiceId);assert.equal(saved.customerId,customer.id);assert.equal(saved.whatsapp,customer.whatsapp);assert.equal(saved.amount,'2800.00');assert.equal(saved.status,'draft');
 assert.equal((await st.get('packages/'+row.packageIds[0])).whatsapp,customer.whatsapp);
 const retry=await handler(request('batch',body),production);assert.equal((await retry.json()).reused,true);
});
