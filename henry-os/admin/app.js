const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));
const money=v=>`GYD $${(Number(v)||0).toLocaleString('en-US',{maximumFractionDigits:2})}`;
const today=()=>{const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/Guyana',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(v=>v.type===k)?.value).join('-')};
const monthKey=d=>String(d||'').slice(0,7);
const dateLabel=v=>{if(!v)return '—';const d=new Date(v.length===10?v+'T12:00:00':v);return Number.isNaN(d.getTime())?esc(v):d.toLocaleDateString('en-US',{year:'numeric',month:'short',day:'numeric'})};
const statusClass=v=>{const s=String(v||'').toLowerCase();if(/paid|verified|completed|delivered|active|live|done|closed|ready/.test(s))return 'good';if(/overdue|rejected|cancelled|held/.test(s))return 'bad';return /await|pending|due|review|quoted|scheduled|transit|progress|draft|sent|new/.test(s)?'warn':''};
const badge=v=>`<span class="badge ${statusClass(v)}">${esc(String(v||'—').replaceAll('_',' '))}</span>`;
const toast=(msg,error=false)=>{const t=$('toast');t.textContent=msg;t.className='toast'+(error?' error':'');setTimeout(()=>t.classList.add('hidden'),3200);t.classList.remove('hidden')};
const show=id=>{for(const key of ['setup','login','dashboard'])$(key).classList.toggle('hidden',key!==id)};
const authStatus=msg=>$('login-status').textContent=msg;

const schemas={
 customers:{title:'Customers',kicker:'AMC CUSTOMER DIRECTORY',singular:'Customer',columns:[['name','Customer'],['whatsapp','WhatsApp'],['mailboxCode','Mailbox'],['status','Status'],['source','Source']],fields:[['name','Customer name','text'],['whatsapp','WhatsApp number','tel'],['email','Email','email'],['mailboxCode','Mailbox code','text'],['address','Address / area','text','full'],['status','Status','select',['active','inactive','lead']],['source','Source','select',['manual','mailbox','website','referral','other']],['notes','Notes','textarea','full']]},
 packages:{title:'Packages',kicker:'SHIPMENT OPERATIONS',singular:'Package',columns:[['tracking','Tracking'],['customer','Customer'],['weight','Weight'],['status','Status'],['arrivalDate','Arrival'],['amountDue','Amount due']],fields:[['tracking','Tracking number','text'],['customer','Customer','text'],['whatsapp','WhatsApp','tel'],['carrier','Carrier / source','text'],['weight','Weight (lbs)','number'],['packageCount','Package count','number'],['status','Status','select',['warehouse','in_transit','arrived','ready','delivered','held']],['arrivalDate','Arrival date','date'],['amountDue','Amount due (GYD)','number'],['notes','Notes','textarea','full']]},
 deliveries:{title:'Deliveries',kicker:'LAST-MILE DELIVERY',singular:'Delivery',columns:[['customer','Customer'],['address','Address / area'],['preferredDate','Requested date'],['status','Status'],['quote','Quote'],['paymentStatus','Payment']],fields:[['requestType','Request type','select',['Request delivery','Check delivery cost']],['customer','Customer name','text'],['whatsapp','WhatsApp','tel'],['packageRef','Package / mailbox reference','text'],['weight','Weight (lbs)','number'],['address','Delivery address / area','text','full'],['landmark','Landmark / directions','textarea','full'],['mapLink','Map link','url','full'],['preferredDate','Preferred date','date'],['preferredTime','Preferred time','time'],['status','Status','select',['awaiting_review','quoted','awaiting_payment','scheduled','out_for_delivery','completed','cancelled']],['quote','Delivery quote (GYD)','number'],['paymentStatus','Payment status','select',['not_confirmed','pending','verified','not_required']],['source','Source','select',['website','manual','whatsapp']],['notes','Notes','textarea','full']]},
 invoices:{title:'Invoices',kicker:'BILLING & RECEIVABLES',singular:'Invoice',columns:[['invoiceNo','Invoice'],['customer','Customer'],['amount','Total'],['balance','Balance'],['dueDate','Due date'],['sentAt','Sent on'],['status','Status']],fields:[['invoiceNo','Invoice number','text'],['customer','Customer','text'],['whatsapp','WhatsApp','tel'],['amount','Total amount (GYD)','number'],['balance','Balance due (GYD)','number'],['status','Status','select',['draft','sent','part_paid','paid','overdue','cancelled']],['dueDate','Due date','date'],['description','Description','textarea','full'],['notes','Notes','textarea','full']]},
 payments:{title:'Payments',kicker:'CASH COLLECTION',singular:'Payment',columns:[['customer','Customer'],['amount','Amount'],['method','Method'],['reference','Reference'],['paymentDate','Date'],['status','Status']],fields:[['customer','Customer','text'],['whatsapp','WhatsApp','tel'],['amount','Amount (GYD)','number'],['method','Method','select',['MMG','Demerara Bank','GBTI','Cash','Other']],['reference','Payment reference','text'],['status','Status','select',['pending','verified','rejected']],['paymentDate','Payment date','date'],['relatedType','Related to','select',['invoice','shipping','delivery','streaming','shopping','other']],['relatedId','Related record / invoice','text'],['notes','Notes','textarea','full']]},
 streaming:{title:'Streaming',kicker:'SUBSCRIPTION MANAGER',singular:'Subscription',columns:[['customer','Customer'],['service','Service'],['amount','Amount'],['dueDate','Due date'],['status','Status']],fields:[['customer','Customer','text'],['whatsapp','WhatsApp','tel'],['service','Service (choose or type a new name)','service'],['plan','Plan / account type','text'],['amount','Amount due (GYD)','number'],['dueDate','Payment due date','date'],['status','Status','select',['active','due','overdue','paused','cancelled']],['accountEmail','Account email / label','text'],['notes','Notes','textarea','full']]},
 streaming_services:{title:'Streaming Services',kicker:'MANAGE SERVICE CATALOG',singular:'Service',columns:[['name','Service'],['status','Availability'],['subscriberCount','Subscribers']],fields:[['name','Service name','text'],['status','Availability','select',['planned','offered','paused']],['notes','Internal notes','textarea','full']]},
 inquiries:{title:'Inquiries',kicker:'WEBSITE & CUSTOMER LEADS',singular:'Inquiry',columns:[['customer','Customer'],['subject','Subject'],['channel','Channel'],['followUpDate','Follow-up'],['status','Status']],fields:[['customer','Customer name','text'],['whatsapp','WhatsApp','tel'],['email','Email','email'],['subject','Subject','text'],['channel','Channel','select',['Website','WhatsApp','Facebook','Instagram','TikTok','Phone','Other']],['status','Status','select',['new','contacted','waiting_customer','closed']],['message','Customer message','textarea','full'],['followUpDate','Follow-up date','date'],['notes','Notes','textarea','full']]},
 tasks:{title:'Tasks',kicker:'DAILY OPERATIONS',singular:'Task',columns:[['title','Task'],['module','Area'],['customer','Customer'],['dueDate','Due'],['priority','Priority'],['status','Status']],fields:[['title','Task title','text','full'],['module','Area','select',['General','Packages','Deliveries','Invoices','Payments','Streaming','Customers','Website']],['customer','Customer','text'],['dueDate','Due date','date'],['priority','Priority','select',['low','normal','high','urgent']],['status','Status','select',['pending','in_progress','done']],['notes','Notes','textarea','full']]},
 announcements:{title:'Announcements',kicker:'WEBSITE COMMUNICATIONS',singular:'Announcement',columns:[['title','Announcement'],['publishDate','Publish date'],['status','Status']],fields:[['title','Title','text','full'],['body','Announcement content','textarea','full'],['status','Status','select',['draft','scheduled','live','archived']],['publishDate','Publish date','date'],['notes','Internal notes','textarea','full']]},
 expenses:{title:'Expenses',kicker:'AMC COST TRACKER',singular:'Expense',columns:[['vendor','Vendor'],['category','Category'],['amount','Amount'],['date','Date'],['status','Status']],fields:[['vendor','Vendor / payee','text'],['category','Category','select',['Freight','Duty','Handling','Delivery','Advertising','Software','Supplies','Refund','Other']],['amount','Amount (GYD)','number'],['date','Expense date','date'],['status','Status','select',['planned','paid']],['notes','Notes','textarea','full']]}
};

const state={data:{},view:'dashboard',editing:null,search:''};
async function authApi(action,method='GET',body){const r=await fetch('/.netlify/functions/henry-auth?action='+encodeURIComponent(action),{method,credentials:'same-origin',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'});let data={};try{data=await r.json()}catch{}return {ok:r.ok,data,status:r.status}}
async function amcApi(action,method='GET',body){const r=await fetch('/.netlify/functions/henry-amc?action='+encodeURIComponent(action),{method,credentials:'same-origin',headers:{'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,cache:'no-store'});let data={};try{data=await r.json()}catch{}if(r.status===401){show('login');throw new Error('Session expired')}if(!r.ok)throw new Error(data.error||'Request failed');return data}
async function loadData(showMessage=false){$('sync-state').classList.remove('online');$('sync-state').innerHTML='<span></span>Syncing';try{state.data=await amcApi('bootstrap');$('sync-state').classList.add('online');$('sync-state').innerHTML='<span></span>Live';render();if(showMessage)toast('AMC data refreshed')}catch(e){$('sync-state').innerHTML='<span></span>Offline';toast(e.message,true)}}

function setView(view){state.view=view;state.search='';document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.view===view));document.querySelector('.sidebar').classList.remove('open');render()}
function list(type){return Array.isArray(state.data[type])?state.data[type]:[]}
function num(v){return Number(String(v??'').replace(/,/g,''))||0}
function pendingInvoice(r){return !['paid','cancelled'].includes(String(r.status||''))}
function dispatchedInvoice(r){return pendingInvoice(r)&&r.status!=='draft'&&!legacyUnsent(r)}
function invoiceDisplayStatus(r){if(legacyUnsent(r))return 'review sent status';if(r.status==='draft'&&r.dispatchPreparedAt)return 'ready to send';if(dispatchedInvoice(r)&&r.dueDate&&r.dueDate<today()&&Number(r.balance||r.amount)>0)return 'overdue';return r.status}
function renderDashboard(){
 const now=today(),mk=now.slice(0,7),payments=list('payments'),invoices=list('invoices'),streaming=list('streaming'),deliveries=list('deliveries'),packages=list('packages'),tasks=list('tasks');
 const outstanding=invoices.filter(pendingInvoice).reduce((s,i)=>s+num(i.balance||i.amount),0);
 const expectedToday=invoices.filter(i=>dispatchedInvoice(i)&&i.dueDate===now).reduce((s,i)=>s+num(i.balance||i.amount),0)+streaming.filter(s=>!['cancelled','paused'].includes(s.status)&&s.dueDate===now).reduce((a,s)=>a+num(s.amount),0);
 const expectedMonth=invoices.filter(i=>dispatchedInvoice(i)&&monthKey(i.dueDate)===mk).reduce((s,i)=>s+num(i.balance||i.amount),0)+streaming.filter(s=>!['cancelled','paused'].includes(s.status)&&monthKey(s.dueDate)===mk).reduce((a,s)=>a+num(s.amount),0);
 const activeDeliveries=deliveries.filter(d=>!['completed','cancelled'].includes(d.status)).length, readyPackages=packages.filter(p=>['arrived','ready','held'].includes(p.status)).length;
 const briefing=[];
 deliveries.filter(d=>d.preferredDate===now&&!['completed','cancelled'].includes(d.status)).forEach(d=>briefing.push(['➜',`${d.customer||'Customer'} delivery`,`${d.address||'No address'} · ${String(d.status||'awaiting_review').replaceAll('_',' ')}`]));
 tasks.filter(t=>t.dueDate===now&&t.status!=='done').forEach(t=>briefing.push(['✓',t.title||'Task',`${t.module||'General'} · ${t.priority||'normal'} priority`]));
 streaming.filter(s=>s.dueDate===now&&!['cancelled','paused'].includes(s.status)).forEach(s=>briefing.push(['▶',`${s.customer||'Customer'} · ${s.service||'Streaming'}`,`Due today · ${money(s.amount)}`]));
 invoices.filter(i=>dispatchedInvoice(i)&&i.dueDate&&i.dueDate<=now).slice(0,5).forEach(i=>briefing.push(['▤',`${i.invoiceNo||'Invoice'} · ${i.customer||'Customer'}`,`${i.dueDate<now?'Overdue':'Due today'} · ${money(i.balance||i.amount)}`]));
 const recent=[...deliveries,...packages,...payments,...invoices,...streaming,...tasks].sort((a,b)=>String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||''))).slice(0,7);
 return `<div class="kpi-grid"><div class="kpi" id="monthly-collected-kpi"><small>TOTAL COLLECTED THIS MONTH</small><strong>Checking…</strong><div class="sub">Reconciling both verified payment registers</div></div><div class="kpi"><small>OUTSTANDING BALANCES</small><strong>${money(outstanding)}</strong><div class="sub">Open invoices</div></div><div class="kpi"><small>EXPECTED TODAY</small><strong>${money(expectedToday)}</strong><div class="sub">Invoices + streaming due</div></div><div class="kpi"><small>EXPECTED THIS MONTH</small><strong>${money(expectedMonth)}</strong><div class="sub">Scheduled receivables</div></div></div>
 <div class="finance-strip"><div class="finance-box"><span>ACTIVE DELIVERIES</span><strong>${activeDeliveries}</strong></div><div class="finance-box"><span>PACKAGES TO CLEAR / DELIVER</span><strong>${readyPackages}</strong></div><div class="finance-box"><span>MAILBOX CUSTOMERS</span><strong>${list('mailboxes').length}</strong></div></div>
 <div class="grid-2"><section class="card"><div class="card-head"><div><h2>Today's owner briefing</h2><p>Items requiring your attention today.</p></div><button class="outline" data-go="tasks">View tasks</button></div><div class="briefing">${briefing.length?briefing.slice(0,9).map(x=>`<div class="brief-item"><div class="brief-icon">${x[0]}</div><div><strong>${esc(x[1])}</strong><p>${esc(x[2])}</p></div></div>`).join(''):'<div class="empty"><strong>No urgent items for today.</strong>Your briefing will populate from deliveries, invoices, subscriptions and tasks.</div>'}</div></section>
 <section class="card" id="member-collection-breakdown"><div class="card-head"><div><h2>Members Club collected</h2><p>November member payments — one clear breakdown.</p></div></div><p class="muted">Checking recorded collections…</p></section>
 <section class="card"><div class="card-head"><div><h2>Quick actions</h2><p>Log common AMC work fast.</p></div></div><div class="quick-grid"><button class="quick" data-new="packages"><b>+ Package</b><small>Track a shipment</small></button><button class="quick" data-new="deliveries"><b>+ Delivery</b><small>Schedule customer drop-off</small></button><button class="quick" data-new="payments"><b>+ Payment</b><small>Record collection</small></button><button class="quick" data-new="streaming"><b>+ Subscription</b><small>Track account due date</small></button><a class="quick" href="/admin/streaming-reminders.html?v=20261109n" style="text-decoration:none"><b>Netflix Renewal Planner</b><small>AMC account payments &amp; customer reminders</small></a><a class="quick" href="/admin/fragrance-manager.html" style="text-decoration:none"><b>Fragrance Manager</b><small>Private catalogue · 878 SKUs · Wholesale pricing</small></a><button class="quick" data-new="invoices"><b>+ Invoice</b><small>Track receivable</small></button><button class="quick" data-new="tasks"><b>+ Task</b><small>Add reminder</small></button></div></section></div>
 <section class="card"><div class="card-head"><div><h2>Recent activity</h2><p>Most recently updated AMC records.</p></div></div>${recent.length?`<div class="briefing">${recent.map(r=>`<div class="brief-item"><div class="brief-icon">${esc(({deliveries:'➜',packages:'◇',payments:'◈',invoices:'▤',streaming:'▶',tasks:'✓'})[r.type]||'•')}</div><div><strong>${esc(r.customer||r.title||r.invoiceNo||r.tracking||r.type)}</strong><p>${esc(String(r.type||'').replaceAll('_',' '))} · ${dateLabel(r.updatedAt||r.createdAt)}</p></div></div>`).join('')}</div>`:'<div class="empty">No activity yet.</div>'}</section>`;
}

function displayValue(type,key,v){if(['amount','balance','amountDue','quote'].includes(key))return `<span class="money">${money(v)}</span>`;if(['dueDate','sentAt','arrivalDate','paymentDate','followUpDate','preferredDate','publishDate','date'].includes(key))return dateLabel(v);if(key==='status'||key==='paymentStatus'||key==='priority')return badge(v);if(type==='streaming_services'&&key==='subscriberCount')return String(list('streaming').filter(s=>String(s.service||'').trim().toLowerCase()===String(v||'').trim().toLowerCase()).length);if(key==='mapLink'&&v)return `<a class="link" href="${esc(v)}" target="_blank" rel="noopener">Open map</a>`;return esc(v||'—')}

function legacyUnsent(r){return r.status==='sent'&&!r.dueDate&&!r.sentAt&&String(r.id).startsWith('factory-')}
function invoiceActions(r){const id=esc(r.id);return '<button class="table-btn" data-invoice-pdf="'+id+'">Download PDF</button>'+
 (legacyUnsent(r)?'<button class="table-btn" data-invoice-reset="'+id+'">Restore unsent</button>':'')+
 (r.status==='draft'&&!r.dispatchPreparedAt?'<button class="table-btn" data-invoice-prepare="'+id+'">Prepare WhatsApp</button>':'')+
 ((r.status==='draft'&&r.dispatchPreparedAt)||['sent','part_paid','overdue'].includes(r.status)?'<button class="table-btn" data-invoice-send="'+id+'">WhatsApp + PDF</button>':'')+
 (r.status==='draft'&&r.dispatchPreparedAt?'<button class="table-btn" data-invoice-confirm="'+id+'">Confirm sent</button>':'');}
function invoiceDoc(r){return window.HenryInvoicePDF.source(r,list('packages'),list('customers'))}
function invoiceById(id){return list('invoices').find(r=>r.id===id)}
async function invoicePDF(id){try{const r=invoiceById(id);if(!r)throw Error('Invoice not found');const f=await window.HenryInvoicePDF.makeFile(invoiceDoc(r));window.HenryInvoicePDF.download(f);toast('Invoice PDF downloaded')}catch(e){toast(e.message,true)}}
async function invoiceDispatch(id,command){const r=invoiceById(id);if(!r)return;try{
 let whatsapp=r.whatsapp||'';
 if(command==='prepare'){
   const matching=list('customers').filter(c=>c.name===r.customer&&c.whatsapp);
   if(!whatsapp&&matching.length===1)whatsapp=matching[0].whatsapp;
   whatsapp=prompt('Confirm WhatsApp number for '+r.customer+' (7-digit Guyana number or international country code):',whatsapp);
   if(whatsapp===null)return;
   if(!window.HenryInvoicePDF.phone(whatsapp))throw Error('Enter a valid WhatsApp number.');
 }else if(command==='confirm'){if(!confirm('Confirm that you actually sent the invoice PDF to '+r.customer+' on WhatsApp. This will mark the invoice sent.'))return;}
 else if(command==='reset'){if(!confirm('Confirm that '+r.invoiceNo+' was NOT sent. Restore it to draft and assign a new five-day deadline?'))return;}
 await amcApi('invoice_dispatch','POST',{id,command,whatsapp});await loadData();
 toast(command==='prepare'?'Ready: use WhatsApp + PDF, attach the downloaded file, then Confirm sent.':command==='reset'?'Invoice restored to draft.':'Invoice marked sent.');
 }catch(e){toast(e.message,true)}}
async function invoiceSend(id){const r=invoiceById(id);if(!r)return;const d=invoiceDoc(r);
 if(!d.due){toast('Set a payment due date or restore this invoice to draft before sending.',true);return;}
 let raw=d.whatsapp;let phone=window.HenryInvoicePDF.phone(raw);
 if(!phone){raw=prompt('Enter WhatsApp number for '+d.customer+':',raw||'');if(raw===null)return;phone=window.HenryInvoicePDF.phone(raw);if(!phone){toast('Enter a valid WhatsApp number.',true);return;}}
 const tab=window.open('https://wa.me/'+phone+'?text='+encodeURIComponent(window.HenryInvoicePDF.message(d)),'_blank','noopener,noreferrer');
 try{const file=await window.HenryInvoicePDF.makeFile(d);window.HenryInvoicePDF.download(file);toast('Attach the downloaded PDF in WhatsApp. Confirm sent only after sending.');}
 catch(e){toast('PDF could not be downloaded: '+e.message,true);}
}
async function resetTodayInvoices(){if(!confirm('Restore all factory invoices created today that were incorrectly marked Sent without a due date? Only continue if none of those invoices were actually sent.'))return;try{const result=await amcApi('invoice_dispatch','POST',{command:'reset_today',confirmed:true});await loadData();toast(result.count+' invoices restored to draft.')}catch(e){toast(e.message,true)}}

// Streaming uses the owner-only reminder overview, keyed by subscription ID.
let streamRequest=0;
const streamDefaults=()=>({service:'',payment:'',lifecycle:'',date:'',order:'latest',search:''});
let streamFilters=streamDefaults();
const serviceKey=s=>String(s.service||'').trim().toLowerCase();
function streamStatus(s,now){
 if(s.customerStatus!=='active')return '';
 if(!s.dueDate)return 'Review';
 if(s.owingConfirmed&&num(s.amount)>0)return s.dueDate<now?'Overdue':'Owing';
 if(s.lastPayment?.nextDueDate===s.dueDate&&s.dueDate>now)return 'Paid';
 return 'Review';
}
function streamView(data,f){
 const now=data.today, end=new Date(Date.parse(now+'T12:00:00Z')+6*86400000).toISOString().slice(0,10);
 const q=f.search.trim().toLowerCase(),digits=q.replace(/\D/g,'');
 const rows=data.subscriptions.filter(s=>{
  if(f.service&&serviceKey(s)!==f.service)return false;
  if(f.lifecycle&&s.customerStatus!==f.lifecycle)return false;
  if(q&&![s.customer,s.service,s.plan,s.whatsapp].some(v=>String(v||'').toLowerCase().includes(q))&&
   !(/^[+()\d\s-]+$/.test(q)&&digits&&String(s.whatsapp||'').replace(/\D/g,'').includes(digits)))return false;
  const status=streamStatus(s,now);
  if(f.payment&&status!==f.payment)return false;
  if(!f.date)return true;
  if(f.date==='missing')return !s.dueDate;
  if(!s.dueDate)return false;
  if(f.date==='today')return s.dueDate===now;
  if(f.date==='past')return s.dueDate<now;
  return s.dueDate>=now&&s.dueDate<=end;
 }).sort((a,b)=>(f.order==='latest'?String(b.revision||'').localeCompare(String(a.revision||'')):
  f.order==='due'?String(a.dueDate||'9999').localeCompare(String(b.dueDate||'9999')):0)||
  String(a.customer).localeCompare(String(b.customer))||a.id.localeCompare(b.id));
 const active=rows.filter(s=>s.customerStatus==='active');
 const confirmed=active.filter(s=>['Owing','Overdue'].includes(streamStatus(s,now)));
 return {rows,active:active.length,outstanding:confirmed.reduce((total,s)=>total+num(s.amount),0),
  overdue:confirmed.filter(s=>s.dueDate<now).length,
  upcoming:active.filter(s=>s.dueDate>=now&&s.dueDate<=end).length};
}
function streamResults(data,f){
 const {rows,active,outstanding,overdue,upcoming}=streamView(data,f);
 const stat=(title,value)=>'<div class="kpi"><small>'+title+'</small><strong>'+esc(value)+'</strong></div>';
 const action=(s,mode,label)=>'<a class="table-btn" href="/admin/streaming-reminders.html?view=customers#'+
  esc(new URLSearchParams({id:s.id,mode,revision:s.revision||''}).toString())+'">'+label+'</a>';
 const cell=(title,value)=>'<td data-label="'+title+'">'+value+'</td>';
 const table=rows.map(s=>{
  const pay=streamStatus(s,data.today),isActive=s.customerStatus==='active';
  const due=s.dueDate?(s.dueDate<data.today?'Past date':s.dueDate===data.today?'Today':''):'Date needed';
  const sent=data.logs.some(l=>l.subscriptionId===s.id&&l.dueDate===s.dueDate&&l.stage===s.stage);
  const tone={Overdue:'bad',Owing:'warn',Paid:'good',Review:''}[pay]||'';
  const phone=String(s.whatsapp||'').replace(/\D/g,'');
  const ready=s.stage&&/^(6\d{6}|\d{10,15})$/.test(phone);
  return '<tr>'+cell('Customer','<b>'+esc(s.customer||'Unnamed customer')+'</b><small>'+esc(s.whatsapp||'No phone')+'</small>')+
   cell('Service',esc(s.service)+'<small>'+esc(s.plan||'No plan')+'</small>')+
   cell('Status',isActive?'<span class="badge '+tone+'">'+pay+'</span>':'<span class="badge">'+esc(s.customerStatus)+'</span>')+
   cell('Due date',dateLabel(s.dueDate)+(isActive&&due?'<small class="stream-due">'+due+'</small>':''))+
   cell('Price',num(s.amount)>0?money(num(s.amount)):'—')+
   cell('Last paid',dateLabel(s.lastPayment?.paidOn))+
   cell('Actions','<div class="row-actions">'+action(s,'details','Edit')+(isActive?action(s,'payment','Record payment')+
    (sent?'<span class="badge good">Reminded</span>':ready?action(s,'reminder','WhatsApp'):'<small>Check date or phone</small>'):'')+'</div>')+'</tr>';
 }).join('');
 return '<div class="kpi-grid">'+stat('Active subscriptions',active)+stat('Confirmed outstanding',money(outstanding))+
  stat('Overdue subscriptions',overdue)+stat('Renewals in 7 days',upcoming)+'</div>'+
  '<p class="stream-note" role="status">'+rows.length+' of '+data.subscriptions.length+' subscriptions · Totals reflect filters. Seven days includes today.</p>'+
  '<section class="card table-card"><div class="table-scroll"><table class="data-table"><thead><tr>'+
  ['Customer','Service / plan','Status','Due date','Price','Last paid','Actions'].map(v=>'<th>'+v+'</th>').join('')+
  '</tr></thead><tbody>'+ (table||'<tr><td colspan="7" class="empty">No matches. Try clearing the filters.</td></tr>')+'</tbody></table></div></section>';
}
function streamControls(data,f){
 const services=new Map(data.subscriptions.map(s=>[serviceKey(s),String(s.service).trim()]));
 if(!services.has(f.service))f.service='';
 const select=(key,title,items)=>'<label class="field">'+title+'<select name="'+key+'">'+items.map(([keyValue,label])=>
  '<option value="'+esc(keyValue)+'"'+(keyValue===f[key]?' selected':'')+'>'+esc(label)+'</option>').join('')+'</select></label>';
 return '<div class="stream-filters"><label class="field">Search<input type="search" name="search" placeholder="Name, phone, service or plan" value="'+esc(f.search)+'"></label>'+
  select('service','Service',[['','All services'],...[...services].sort((a,b)=>a[0].localeCompare(b[0]))])+
  select('payment','Payment',[['','All payments'],...['Paid','Owing','Overdue','Review'].map(v=>[v,v])])+
  select('lifecycle','Subscription',[['','All accounts'],['active','Active'],['inactive','Inactive'],['archived','Archived']])+
  select('date','Due date',[['','Any date'],['past','Past dates'],['today','Today'],['week','Next 7 days'],['missing','Missing date']])+
  select('order','Sort by',[['latest','Latest update'],['due','Due date'],['name','Customer A–Z']])+
  '<button class="outline" type="button" data-clear>Clear filters</button></div>';
}
function mountStreaming(root,data){
 root.innerHTML=(data.readOnly?'<div class="notice">Preview only. Changes to customer records and payments are disabled.</div>':'')+'<div class="stream-links"><a href="/admin/streaming-reminders.html?view=customers">Manage reminders &amp; accounts</a>'+
  '<a href="/admin/streaming-reminders.html">Netflix provider dates</a></div>'+
  '<div id="stream-controls"></div><div id="stream-results"></div>'+
  '<p class="stream-note">Paid requires a verified renewal. Use Edit to confirm a balance. Review means payment needs checking. A past date alone does not count as a debt.</p>';
 const controls=root.querySelector('#stream-controls'),results=root.querySelector('#stream-results');
 const refresh=()=>{results.innerHTML=streamResults(data,streamFilters)};
 const reset=()=>{controls.innerHTML=streamControls(data,streamFilters);refresh()};
 controls.oninput=e=>{if(e.target.name==='search'){streamFilters.search=e.target.value;refresh()}};
 controls.onchange=e=>{if(e.target.tagName==='SELECT'){streamFilters[e.target.name]=e.target.value;refresh()}};
 controls.onclick=e=>{if(e.target.hasAttribute('data-clear')){streamFilters=streamDefaults();reset()}};
 reset();
}
function renderStreamingDashboard(){
 return '<div class="stream-dashboard" id="stream-dashboard"><p role="status">Checking renewals and payments…</p></div>';
}
async function loadStreamingDashboard(){
 const root=$('stream-dashboard'),request=++streamRequest;
 try{
  const r=await fetch('/.netlify/functions/henry-streaming-reminders?action=overview',{cache:'no-store',credentials:'same-origin'});
  if(request!==streamRequest||!root.isConnected)return;
  if(r.status===401){show('login');return}
  if(!r.ok)throw Error();
  const data=await r.json();
  if(root.isConnected&&request===streamRequest)mountStreaming(root,data);
 }catch{
  if(root.isConnected&&request===streamRequest){
   root.innerHTML='<p role="alert">Could not check payment records. <button class="outline">Try again</button></p>';
   root.querySelector('button').onclick=loadStreamingDashboard;
  }
 }
}
function renderTable(type){const s=schemas[type],all=list(type),q=state.search.toLowerCase(),items=q?all.filter(r=>JSON.stringify(r).toLowerCase().includes(q)):all;const rows=items.map(r=>`<tr>${s.columns.map(([k])=>`<td>${displayValue(type,k,type==='invoices'&&k==='status'?invoiceDisplayStatus(r):k==='subscriberCount'?r.name:r[k])}</td>`).join('')}<td><div class="row-actions">${type==='invoices'?invoiceActions(r):r.whatsapp?`<button class="table-btn" data-whatsapp="${esc(r.id)}">WhatsApp</button>`:''}<button class="table-btn" data-edit="${esc(r.id)}">Edit</button><button class="table-btn danger" data-delete="${esc(r.id)}">Delete</button></div></td></tr>`).join('');const related=type==='invoices'?'Generate invoices as drafts. Prepare WhatsApp to set a five-day deadline; download and attach the PDF in WhatsApp, then confirm sent. Restore unsent legacy factory invoices before dispatch.':type==='streaming'?'NETFLIX RENEWAL PLANNER: use AMC Account Updates for your provider payment dates, or Customer Payment Reminders for customer due dates. Open /admin/streaming-reminders.html.':type==='payments'?'Verified collections are summarized on the Overview. Review actual payment references here; do not duplicate entries.':' ';return `<div class="notice">${esc(related)}${type==='invoices'?` <a class="table-btn" href="/admin/invoice-factory-preview.html">Invoice design &amp; promotions</a>`:''}${type==='invoices'&&all.some(legacyUnsent)?` <button class="table-btn" id="invoice-reset-today">Restore today\'s unsent invoices</button>`:''} </div><div class="toolbar"><div class="search-wrap"><input id="table-search" class="searchbox" placeholder="Search ${esc(s.title.toLowerCase())}…" value="${esc(state.search)}"><span class="cell-muted">${items.length} record${items.length===1?'':'s'}</span></div></div><section class="card table-card"><div class="table-scroll"><table class="data-table"><thead><tr>${s.columns.map(c=>`<th>${esc(c[1])}</th>`).join('')}<th>Actions</th></tr></thead><tbody>${rows||`<tr><td colspan="${s.columns.length+1}"><div class="empty"><strong>No ${esc(s.title.toLowerCase())} yet.</strong>Use “New record” to add the first one.</div></td></tr>`}</tbody></table></div></section>`}
function renderServiceCatalog(){
 const catalog=list('streaming_services'),subscriptions=list('streaming');
 const activeServiceNames=new Map();
 for(const record of subscriptions){
  const name=String(record.service||'').trim();
  if(!name)continue;
  const key=name.toLowerCase();
  if(!activeServiceNames.has(key))activeServiceNames.set(key,{name,total:0,active:0});
  const entry=activeServiceNames.get(key);
  entry.total++;
  if(!['paused','cancelled','inactive'].includes(String(record.status||'').toLowerCase()))entry.active++;
 }
 const configured=new Set(catalog.map(x=>String(x.name||'').trim().toLowerCase()));
 const detected=[...activeServiceNames.values()].filter(x=>!configured.has(x.name.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
 const templates=['Netflix','Disney+','Prime Video','Crunchyroll','Spotify','IPTV'].filter(name=>!configured.has(name.toLowerCase())&&!activeServiceNames.has(name.toLowerCase()));
 const counts=service=>activeServiceNames.get(String(service||'').trim().toLowerCase())||{total:0,active:0};
 const n=v=>Number(v||0);
 const configuredRows=catalog.map(r=>{
  const count=counts(r.name);
  return '<tr><td><strong>'+esc(r.name||'Unnamed service')+'</strong></td><td>'+esc(r.status||'Not configured')+'</td><td>'+count.active+' active / '+count.total+' total</td><td>Managed catalog</td><td><div class="row-actions"><button type="button" class="table-btn" data-edit="'+esc(r.id)+'">Edit</button><button type="button" class="table-btn danger" data-delete="'+esc(r.id)+'">Delete</button></div></td></tr>';
 });
 const detectedRows=detected.map(r=>
  '<tr><td><strong>'+esc(r.name)+'</strong></td><td>Not configured</td><td>'+r.active+' active / '+r.total+' total</td><td>Detected from existing customer subscriptions</td><td><button type="button" class="table-btn" data-catalog-setup="'+esc(r.name)+'">Set up catalog entry</button></td></tr>'
 );
 const templateRows=templates.map(name=>
  '<tr><td><strong>'+esc(name)+'</strong></td><td>Not configured</td><td>0 active / 0 total</td><td>Optional template — no customers assumed</td><td><button type="button" class="table-btn" data-catalog-setup="'+esc(name)+'">Set up catalog entry</button></td></tr>'
 );
 const allRows=[...configuredRows,...detectedRows,...templateRows];
 return '<div class="notice"><strong>Streaming Services catalog is now connected to your existing customer list.</strong> Services found in imported subscriptions appear below as <em>Detected</em>, even if no catalog entry was previously created. Nothing is automatically marked “offered,” and no customers or charges are created. Select <strong>Set up catalog entry</strong> to configure each service.</div>'+
  '<div class="kpi-grid">'+[
   ['CONFIGURED',catalog.length,'Saved service catalog entries'],
   ['DETECTED',detected.length,'Customer service types not yet configured'],
   ['EXISTING SUBSCRIPTIONS',subscriptions.length,'Imported / current streaming records'],
   ['ACTIVE CUSTOMER RECORDS',[...activeServiceNames.values()].reduce((a,x)=>a+x.active,0),'From existing streaming status']
  ].map(([title,value,sub])=>'<div class="kpi"><small>'+esc(title)+'</small><strong>'+n(value)+'</strong><div class="sub">'+esc(sub)+'</div></div>').join('')+'</div>'+
  '<section class="card table-card"><div class="table-scroll"><table class="data-table"><thead><tr><th>Service</th><th>Catalog status</th><th>Subscribers</th><th>Source</th><th>Action</th></tr></thead><tbody>'+
  (allRows.join('')||'<tr><td colspan="5" class="empty">No services yet. Add a service with + New service.</td></tr>')+
  '</tbody></table></div></section>'+
  '<p class="muted">Subscriber counts reflect existing HENRY OS customer records. Catalog availability is managed separately; adding a catalog entry does not activate or renew subscriptions.</p>';
}
function renderMailboxes(){const all=list('mailboxes'),q=state.search.toLowerCase(),items=q?all.filter(r=>JSON.stringify(r).toLowerCase().includes(q)):all;return `<div class="notice"><strong>Live mailbox registry.</strong> This reads the same Netlify Blobs store used by AMC's instant mailbox generator. New mailbox signups should appear here automatically after refresh.</div><div class="toolbar"><div class="search-wrap"><input id="table-search" class="searchbox" placeholder="Search mailbox customers…" value="${esc(state.search)}"><span class="cell-muted">${items.length} mailbox${items.length===1?'':'es'}</span></div></div><section class="card table-card"><div class="table-scroll"><table class="data-table"><thead><tr><th>Code</th><th>Customer</th><th>WhatsApp</th><th>Email</th><th>Created</th><th>Action</th></tr></thead><tbody>${items.map(r=>`<tr><td><b>${esc(r.code)}</b></td><td>${esc(`${r.firstName||''} ${r.lastName||''}`.trim())}</td><td>${esc(r.whatsapp||'—')}</td><td>${esc(r.email||'—')}</td><td>${dateLabel(r.createdAt)}</td><td><button class="table-btn" data-mailbox-customer="${esc(r.code)}">Add to Customers</button></td></tr>`).join('')||'<tr><td colspan="6"><div class="empty"><strong>No mailbox records found.</strong>Records will appear when customers use the mailbox signup.</div></td></tr>'}</tbody></table></div></section>`}
function renderBackup(){const counts=Object.keys(schemas).map(k=>`<div class="finance-box"><span>${esc(schemas[k].title.toUpperCase())}</span><strong>${list(k).length}</strong></div>`).join('');return `<div class="notice"><strong>Backup Center.</strong> Henry OS stores AMC operational records in site-wide Netlify Blobs. Use this page to download a JSON snapshot to your device for an extra offline copy. The export contains customer information, so keep it private.</div><div class="finance-strip">${counts}</div><section class="card"><div class="card-head"><div><h2>Export AMC data</h2><p>Downloads the current dashboard data plus mailbox registry as JSON.</p></div></div><div class="backup-actions"><button id="download-backup" class="primary">Download JSON backup</button><button id="refresh-backup" class="outline">Refresh before export</button></div></section>`}

async function fillFinanceSnapshot(){
 const target=$('member-collection-breakdown');
 if(!target||state.view!=='dashboard')return;
 const main=$('monthly-collected-kpi');
 try{
  const response=await fetch('/.netlify/functions/henry-finance?action=bootstrap',{
   credentials:'same-origin',cache:'no-store'
  });
  if(!response.ok)throw Error('Collections could not be verified.');
  const finance=await response.json();
  if(!target.isConnected||state.view!=='dashboard')return;
  if(!globalThis.HenryFinanceReport?.monthlyCollected)throw Error('Collections report unavailable.');
  const month=globalThis.HenryFinanceReport.monthlyCollected(finance);
  if(main){
   // Keep the audit/deduplication calculation intact; technical reconciliation
   // metadata must not clutter the owner-facing overview card.
   main.innerHTML='<small>TOTAL COLLECTED THIS MONTH</small>'+
     '<strong>'+money(month.total)+'</strong>';
  }
  // This is the owner's one-time, confirmed November 2026 member breakdown,
  // not two new receipts or a recurring rule. Do not add 30k to cash again.
  if(month.month==='2026-11'&&month.total===30000){
   target.innerHTML='<div class="card-head"><div><h2>Members Club — November</h2>'+
     '<p>Breakdown of the GYD $30,000 already included above. Not additional collections.</p></div></div>'+
     '<div class="member-collected-line"><span>Leah Casimero</span><strong>GYD $15,000.00</strong></div>'+
     '<div class="member-collected-line"><span>Vishaal Boodhram</span><strong>GYD $15,000.00</strong></div>'+
     '<div class="member-collected-line member-collected-total"><span>Total</span><strong>GYD $30,000.00</strong></div>'+
     '<p class="muted">Owner-confirmed member breakdown; underlying payment records are preserved for reconciliation.</p>';
  }else{
   target.innerHTML='<div class="card-head"><div><h2>Members Club collections</h2>'+
    '<p>Previous November member breakdown is not carried into other periods. '+
    'Only the verified month-to-date total above is shown until a simpler financial layout is finalized.</p></div></div>';
  }
 }catch(error){
  if(main)main.innerHTML='<small>TOTAL COLLECTED THIS MONTH</small><strong>Unavailable</strong>'+
    '<div class="sub">The payment registers could not be reconciled. No guessed total displayed.</div>';
  if(target.isConnected&&state.view==='dashboard')target.innerHTML=
    '<div class="card-head"><div><h2>Member collections</h2><p>'+esc(error.message||'Cannot load collections')+'</p></div></div>';
 }
}

function render(){if(!$('dashboard')||$('dashboard').classList.contains('hidden'))return;const s=schemas[state.view];$('section-kicker').textContent=state.view==='dashboard'?'OWNER OVERVIEW':state.view==='mailboxes'?'INSTANT MAILBOX REGISTRY':state.view==='backup'?'DATA SAFETY':s?.kicker||'AMC SHOPPING';$('section-title').textContent=state.view==='dashboard'?'AMC Shopping Command Center':state.view==='mailboxes'?'Mailboxes':state.view==='backup'?'Backup Center':s?.title||'AMC Shopping';$('new-record').classList.toggle('hidden',!s);$('new-record').textContent=s?`+ New ${s.singular.toLowerCase()}`:'+ New record';$('content').innerHTML=state.view==='dashboard'?renderDashboard():state.view==='mailboxes'?renderMailboxes():state.view==='backup'?renderBackup():state.view==='streaming_services'?renderServiceCatalog():state.view==='streaming'?renderStreamingDashboard():renderTable(state.view);bindViewEvents();if(state.view==='streaming')void loadStreamingDashboard();if(state.view==='dashboard')void fillFinanceSnapshot()}

function makeDefault(type,key){if(type==='invoices'&&key==='dueDate')return window.HenryInvoicePDF.dayPlus(today());if(type==='invoices'&&key==='invoiceNo')return `INV${String(list('invoices').length+1).padStart(4,'0')}`;if(['paymentDate','date'].includes(key))return today();if(key==='status')return ({customers:'active',packages:'warehouse',deliveries:'awaiting_review',invoices:'draft',payments:'pending',streaming:'active',inquiries:'new',tasks:'pending',announcements:'draft',expenses:'planned'})[type]||'';if(type==='streaming_services'&&key==='status')return 'planned';if(type==='deliveries'&&key==='paymentStatus')return 'not_confirmed';if(type==='deliveries'&&key==='source')return 'manual';if(type==='customers'&&key==='source')return 'manual';if(type==='tasks'&&key==='priority')return 'normal';return ''}
function openModal(type,item=null,prefill={}){const s=schemas[type];if(!s)return;state.editing={type,id:item?.id||null};$('modal-title').textContent=item?`Edit ${s.singular}`:`New ${s.singular}`;$('form-fields').innerHTML=s.fields.map(([key,label,kind='text',extra])=>{const options=kind==='select'?extra:null,full=kind==='textarea'||extra==='full';const val=item?.[key]??prefill[key]??makeDefault(type,key);let control;if(kind==='select')control=`<select name="${key}">${options.map(o=>`<option value="${esc(o)}" ${String(val)===String(o)?'selected':''}>${esc(String(o).replaceAll('_',' '))}</option>`).join('')}</select>`;else if(kind==='textarea')control=`<textarea name="${key}">${esc(val)}</textarea>`;else if(kind==='service'){const names=['Netflix',...list('streaming_services').map(r=>r.name),...list('streaming').map(r=>r.service)].map(v=>String(v||'').trim()).filter(Boolean);const unique=[...new Map(names.map(v=>[v.toLowerCase(),v])).values()];control=`<input name="service" type="text" list="henry-service-choices" maxlength="80" required placeholder="Type Netflix or any new service" value="${esc(val)}"><datalist id="henry-service-choices">${unique.map(v=>`<option value="${esc(v)}"></option>`).join('')}</datalist>`}else control=`<input name="${key}" type="${kind}" value="${esc(val)}" ${kind==='number'?'step="0.01"':''}>`;return `<label class="field ${full?'full':''}"><span>${esc(label)}</span>${control}</label>`}).join('');$('modal').classList.remove('hidden');setTimeout(()=>$('record-form').querySelector('input,select,textarea')?.focus(),30)}
function closeModal(){state.editing=null;$('modal').classList.add('hidden');$('record-form').reset()}
async function saveRecord(e){e.preventDefault();if(!state.editing)return;const fd=new FormData(e.currentTarget),record={};for(const [k,v] of fd.entries())record[k]=v;if(state.editing.type==='streaming'&&!String(record.service||'').trim()){toast('Choose or enter a service name',true);return}if(state.editing.type==='streaming_services'&&!String(record.name||'').trim()){toast('Enter the service name first',true);return}try{await amcApi('save','POST',{type:state.editing.type,id:state.editing.id,record});closeModal();await loadData();toast('Record saved')}catch(err){toast(err.message,true)}}
async function deleteRecord(type,id){if(!confirm('Delete this record? This cannot be undone.'))return;try{await amcApi('delete','POST',{type,id});await loadData();toast('Record deleted')}catch(e){toast(e.message,true)}}
function whatsAppRecord(type,id){const r=list(type).find(x=>x.id===id);if(!r?.whatsapp)return;const phone=String(r.whatsapp).replace(/\D/g,'');let msg=`Hello ${r.customer||r.name||''}, this is AMC Shopping.`;if(type==='deliveries')msg+=` We are following up on your delivery request${r.preferredDate?' for '+r.preferredDate:''}.`;
 if(type==='streaming')msg+=` This is a reminder regarding your ${r.service||'streaming'} subscription${r.dueDate?' due '+r.dueDate:''}.`;
 if(type==='invoices')msg+=` This is a reminder regarding ${r.invoiceNo||'your invoice'}${r.balance?' with a balance of '+money(r.balance):''}.`;
 window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,'_blank','noopener,noreferrer')}
async function mailboxToCustomer(code){const m=list('mailboxes').find(x=>x.code===code);if(!m)return;const exists=list('customers').some(c=>c.mailboxCode===code);if(exists){toast('That mailbox is already in Customers');return}try{await amcApi('save','POST',{type:'customers',record:{name:`${m.firstName||''} ${m.lastName||''}`.trim(),whatsapp:m.whatsapp||'',email:m.email||'',mailboxCode:m.code||'',status:'active',source:'mailbox',notes:'Imported from instant mailbox registry'}});await loadData();toast(`${m.code} added to Customers`)}catch(e){toast(e.message,true)}}
function downloadBackup(){const blob=new Blob([JSON.stringify(state.data,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`AMC_HenryOS_Backup_${today()}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);toast('Backup downloaded')}
function bindViewEvents(){document.querySelectorAll('[data-invoice-pdf]').forEach(b=>b.onclick=()=>invoicePDF(b.dataset.invoicePdf));document.querySelectorAll('[data-invoice-prepare]').forEach(b=>b.onclick=()=>invoiceDispatch(b.dataset.invoicePrepare,'prepare'));document.querySelectorAll('[data-invoice-reset]').forEach(b=>b.onclick=()=>invoiceDispatch(b.dataset.invoiceReset,'reset'));document.querySelectorAll('[data-invoice-confirm]').forEach(b=>b.onclick=()=>invoiceDispatch(b.dataset.invoiceConfirm,'confirm'));document.querySelectorAll('[data-invoice-send]').forEach(b=>b.onclick=()=>invoiceSend(b.dataset.invoiceSend));if($('invoice-reset-today'))$('invoice-reset-today').onclick=resetTodayInvoices;document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>setView(b.dataset.go));document.querySelectorAll('[data-new]').forEach(b=>b.onclick=()=>openModal(b.dataset.new));const search=$('table-search');if(search)search.oninput=e=>{state.search=e.target.value;render()};document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openModal(state.view,list(state.view).find(x=>x.id===b.dataset.edit)));document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteRecord(state.view,b.dataset.delete));document.querySelectorAll('[data-whatsapp]').forEach(b=>b.onclick=()=>whatsAppRecord(state.view,b.dataset.whatsapp));document.querySelectorAll('[data-mailbox-customer]').forEach(b=>b.onclick=()=>mailboxToCustomer(b.dataset.mailboxCustomer));document.querySelectorAll('[data-catalog-setup]').forEach(b=>b.onclick=()=>{setView('streaming_services');openModal('streaming_services',null,{name:b.dataset.catalogSetup,status:'planned',notes:'Not configured yet. Review plan availability before publishing.'})});if($('download-backup'))$('download-backup').onclick=downloadBackup;if($('refresh-backup'))$('refresh-backup').onclick=()=>loadData(true)}

$('login-form').addEventListener('submit',async e=>{e.preventDefault();authStatus('Checking credentials…');$('sign-in').disabled=true;try{const r=await authApi('login','POST',{email:$('email').value,password:$('password').value});$('password').value='';if(!r.ok){authStatus(r.data.error||'Unable to sign in');return}authStatus('');show('dashboard');$('owner-name').textContent='Signed in as ahdesignai@gmail.com';await loadData()}catch{authStatus('Unable to sign in')}finally{$('sign-in').disabled=false}});
$('logout').addEventListener('click',async()=>{await authApi('logout','POST');state.data={};streamRequest++;streamFilters=streamDefaults();$('content').replaceChildren();show('login')});
$('refresh').addEventListener('click',()=>loadData(true));
$('new-record').addEventListener('click',()=>{if(schemas[state.view])openModal(state.view)});
$('record-form').addEventListener('submit',saveRecord);
$('modal-close').addEventListener('click',closeModal);$('modal-cancel').addEventListener('click',closeModal);$('modal').addEventListener('click',e=>{if(e.target===$('modal'))closeModal()});
$('menu-toggle').addEventListener('click',()=>document.querySelector('.sidebar').classList.toggle('open'));
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>{setView(b.dataset.view);if(b.hasAttribute('data-academy-shortcut')){state.search='Academy Enrollment';render()}}));

async function boot(){try{const r=await authApi('session');if(r.status===503){const detail=document.querySelector('#setup .muted');if(detail&&Array.isArray(r.data.missing)&&r.data.missing.length)detail.textContent='Netlify is not exposing these required runtime settings yet: '+r.data.missing.join(', ')+'. Check Functions/Runtime scope and redeploy.';show('setup');return}if(r.ok&&r.data.authenticated){show('dashboard');$('owner-name').textContent='Signed in as ahdesignai@gmail.com';await loadData();return}show('login')}catch{show('setup')}}
if(location.hash==='#streaming')setView('streaming');
window.addEventListener('pageshow',event=>{if(event.persisted&&state.view==='streaming')void loadData()});
boot();
