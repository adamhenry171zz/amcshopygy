/* Shared invoice contact and receivables rules. No network or storage access. */
(function(root,factory){
  const workflow=factory();
  if(typeof module==='object'&&module.exports)module.exports=workflow;
  else root.HenryInvoiceWorkflow=workflow;
})(globalThis,function(){
  'use strict';
  const name=v=>String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
  const code=v=>String(v??'').trim().toUpperCase().replace(/\s+/g,'');
  const phone=v=>{
    const raw=String(v??'').trim();
    if(!/^\+?[\d\s().-]+$/.test(raw))return '';
    let s=raw.replace(/\D/g,'');
    if(s.length===7)s='592'+s;
    return /^[1-9]\d{9,14}$/.test(s)?s:'';
  };
  const mailbox=r=>code(r.invoiceSnapshot?.mailboxCode||r.mailboxCode||String(r.notes||'').match(/(?:Mailbox|Customer code):\s*(AMC\d+)/i)?.[1]);
  const customerName=r=>name(r.customer||r.name);
  function matchCustomer(r,customers=[]){
    const id=r.customerId, m=mailbox(r), n=customerName(r);
    const byId=id?customers.filter(c=>c.id===id):[];
    if(byId.length===1)return {customer:byId[0],ambiguous:false};
    if(id)return {customer:null,ambiguous:true};
    const byMailbox=m?customers.filter(c=>code(c.mailboxCode)===m):[];
    if(byMailbox.length===1)return {customer:byMailbox[0],ambiguous:false};
    if(byMailbox.length>1)return {customer:null,ambiguous:true};
    const byName=n?customers.filter(c=>name(c.name)===n):[];
    const eligible=byName.filter(c=>!m||!code(c.mailboxCode)||code(c.mailboxCode)===m);
    if(eligible.length===1&&byName.length===1)return {customer:eligible[0],ambiguous:false};
    if(eligible.length>1||byName.length&&(!m||eligible.length))return {customer:null,ambiguous:true};
    return {customer:null,ambiguous:false};
  }
  function contact(r,customers=[],mailboxes=[]){
    if(r.recipientReviewRequired)return {phone:'',suggested:phone(r.whatsapp),ambiguous:true,customer:null};
    const match=matchCustomer(r,customers),m=mailbox(r)||code(match.customer?.mailboxCode),n=customerName(r);
    const possible=m?mailboxes.filter(x=>code(x.code)===m):mailboxes.filter(x=>n&&name([x.firstName,x.lastName].filter(Boolean).join(' '))===n);
    const choices=[r.whatsapp,match.customer?.whatsapp,...possible.map(x=>x.whatsapp)].map(phone).filter(Boolean);
    const distinct=[...new Set(choices)];
    const explicit=phone(r.whatsapp);
    const ambiguous=match.ambiguous||possible.length>1||distinct.length>1;
    return {phone:!ambiguous&&distinct.length===1?distinct[0]:'',suggested:explicit||distinct[0]||'',ambiguous,customer:match.customer};
  }
  const numeric=v=>{const n=Number(String(v??'').replace(/,/g,''));return Number.isFinite(n)?n:0};
  const balance=r=>r.status==='paid'?0:Math.max(0,r.balance==null||String(r.balance).trim()===''?numeric(r.amount):numeric(r.balance));
  const legacy=r=>r.status==='sent'&&!r.dueDate&&!r.sentAt&&String(r.id).startsWith('factory-');
  const issued=r=>String(r.invoiceDate||String(r.notes||'').match(/Invoice date:\s*(\d{4}-\d{2}-\d{2})/i)?.[1]||r.createdAt||'').slice(0,10);
  function status(r,today){
    if(r.status==='cancelled')return 'cancelled';
    if(r.status==='paid'||(r.status!=='draft'&&numeric(r.amount)>0&&balance(r)===0))return 'paid';
    if(legacy(r))return 'review sent status';
    if(r.status==='draft'||!r.status)return r.dispatchPreparedAt?'ready to send':'draft';
    if(balance(r)>0&&r.dueDate&&r.dueDate<today)return 'overdue';
    if(r.status==='part_paid'||(balance(r)>0&&balance(r)<numeric(r.amount)))return 'part_paid';
    return r.status==='overdue'?'overdue':'sent';
  }
  function newest(rows){return [...rows].sort((a,b)=>issued(b).localeCompare(issued(a))||String(b.createdAt||'').localeCompare(String(a.createdAt||''))||String(b.invoiceNo||'').localeCompare(String(a.invoiceNo||''),undefined,{numeric:true})||String(b.id||'').localeCompare(String(a.id||'')))}
  const owing=(r,today)=>['sent','part_paid','overdue'].includes(status(r,today))&&balance(r)>0;
  return {phone,matchCustomer,contact,balance,legacy,issued,status,newest,owing};
});
