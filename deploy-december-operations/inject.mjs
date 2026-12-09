import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const publicPages=["index.html","quote.html","mailbox.html","tracking.html","rates.html","topups.html","streaming.html","accounts.html","fragrances.html","members.html","announcement.html","contact.html","thanks.html","404.html"];
const links=[["index.html","Home"],["quote.html","Shop &amp; Quote"],["mailbox.html","Free Mailbox"],["tracking.html","Track"],["rates.html","Rates"],["topups.html","Gaming"],["streaming.html","Streaming"],["accounts.html","Accounts"],["fragrances.html","Fragrances"],["members.html","Members"],["announcement.html","Updates"]];
const notice="<aside class=\"amc-dec-notice\" id=\"amc-dec-shipment\" aria-label=\"Shipment update\"><div class=\"wrap\"><strong>✈ Shipment delayed · Double shipment expected next week</strong><span>High cargo volume · Week of December 14, 2026</span><a href=\"/announcement\">Read update</a></div></aside>";
const ribbon="<div class=\"amc-dec-christmas\" aria-label=\"Christmas with AMC\">🎄 CHRISTMAS WITH AMC · Shop · Ship · Stream · Gift 🎁</div>";
const announcement="<main><section class=\"amc-dec-section\"><div class=\"wrap\"><article class=\"amc-dec-panel\"><p class=\"amc-dec-kicker\">AMC SHOPPING · DECEMBER 9, 2026</p><h1>Important shipment update</h1><span class=\"amc-dec-status\">Flight delayed</span><p>Due to an unusually high volume of cargo, this week’s scheduled flight has been delayed.</p><h2>Double shipment expected next week</h2><p>We expect a double shipment during the week of December 14, accommodating both the delayed cargo and the upcoming shipment. Arrival remains subject to airline operations, warehouse processing and clearance.</p><p>Customers will be notified once their packages arrive and are processed. Please wait for your invoice and delivery or collection confirmation.</p><p>We sincerely apologize for the inconvenience and appreciate your patience and continued support during the busy Christmas season.</p><p><strong>AMC Shopping</strong><br>Your Package. Our Priority. Always.</p><div class=\"amc-dec-actions\"><a class=\"btn primary\" href=\"/tracking\">Track a package</a><a class=\"btn ghost\" href=\"https://wa.me/5926042826\">Contact AMC</a></div></article></div></section></main>";
const faq="<section class=\"amc-dec-section\" id=\"amc-delivery-faq\"><div class=\"wrap\"><h2>Delivery &amp; frequently asked questions</h2><div class=\"amc-dec-faq\"><details><summary>When is the warehouse cutoff?</summary><p>Saturday at 2:30 PM New York time. Later deliveries normally roll to the next shipment cycle.</p></details><details><summary>When do shipments normally arrive?</summary><p>Normally Thursday–Friday in Guyana, subject to airline operations and clearance. Check <a href=\"/announcement\">Updates</a> for any disruption.</p></details><details><summary>Does carrier delivery mean my package is ready?</summary><p>No. Warehouse receipt, shipment, customs clearance, sorting and invoicing happen before handover. Wait for AMC to confirm readiness.</p></details><details><summary>Can I have my packages delivered?</summary><p>AMC offers door-to-door delivery, including free delivery within central Georgetown. Countrywide delivery is available through Zippy Couriers; applicable fees depend on the destination. <a href=\"https://wa.me/5926042826?text=Hi%20AMC%2C%20please%20confirm%20delivery%20availability%20and%20fees%20for%20my%20location.\">Confirm delivery arrangements</a>.</p></details><details><summary>What happens if I exceed my membership allowance?</summary><p>Eligible pounds within your remaining monthly allowance use the member rate; excess pounds use the regular shipping rate. See <a href=\"/members\">Members Club</a> for the same-day invoice upgrade policy.</p></details><details><summary>What should I send when asking about a package?</summary><p>Send your name, AMC mailbox code and carrier tracking number so our team can assist. If collection is delayed, ask AMC about the applicable storage policy.</p></details></div></div></section>";
const css=".amc-dec-christmas{background:linear-gradient(100deg,#153c2c,#205a3b,#153c2c);color:#ffe7a5;text-align:center;font-size:12px;font-weight:750;letter-spacing:.04em;padding:9px 12px;line-height:1.45}\n.amc-dec-notice{background:#fff1cf;color:#392d16;border-bottom:1px solid #dfc58d;padding:11px 0}.amc-dec-notice .wrap{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:6px 16px}.amc-dec-notice strong{font-size:14px}.amc-dec-notice span,.amc-dec-notice a{font-size:13px}.amc-dec-notice a{color:#69400c;text-decoration:underline;font-weight:750}\n.amc-dec-section{padding:clamp(24px,5vw,54px) 0}.amc-dec-panel{max-width:780px;margin:auto;padding:clamp(22px,5vw,44px);border:1px solid #d7e2ed;background:white;color:#18304c;border-radius:20px;box-shadow:0 10px 35px #0d315a0d}.amc-dec-panel h1{font-size:clamp(30px,5vw,48px);line-height:1.12;color:#0c315a;margin:10px 0}.amc-dec-panel h2{font-size:clamp(22px,3vw,29px);color:#0c315a}.amc-dec-panel p{line-height:1.7;margin:14px 0}.amc-dec-kicker{color:#526982;font-size:12px;font-weight:750;letter-spacing:.08em}.amc-dec-status{display:inline-block;background:#fff1cf;color:#67430b;padding:7px 12px;border-radius:8px;font-size:13px;font-weight:750}.amc-dec-actions{display:flex;flex-wrap:wrap;gap:10px}.amc-dec-panel .btn.ghost{background:#edf3fa;color:#0c315a;border-color:#c5d7e8}\n.amc-dec-faq{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:18px}.amc-dec-faq details{background:#fff;color:#18304c;border:1px solid #d7e2ed;border-radius:12px;padding:15px}.amc-dec-faq summary{font-weight:750;cursor:pointer}.amc-dec-faq p{line-height:1.6;margin:10px 0 0}.amc-dec-faq a{color:#075aa2;text-decoration:underline}.amc-dec-footer{text-align:center;padding:12px}.amc-dec-footer a{text-decoration:underline}\n.site-header .nav-links{gap:12px;font-size:12px}\n@media(max-width:1350px){.site-header .nav{position:relative}.site-header .nav-links{display:none;position:absolute;top:100%;left:12px;right:12px;z-index:100;flex-direction:column;align-items:stretch;gap:0;padding:14px;background:#040b2e;color:#dcecff;border:1px solid #26355a;border-radius:15px;max-height:65vh;overflow:auto}.site-header .nav-links.open,.site-header .nav-links.show{display:flex}.site-header .nav-links a{display:block;padding:10px 8px}.site-header .nav-links a:after{display:none}.site-header .menu-btn{display:block}.site-header .nav-actions>.btn.ghost{display:none}}\n@media(max-width:650px){.amc-dec-faq{grid-template-columns:1fr}.amc-dec-notice .wrap{flex-direction:column;text-align:center}.amc-dec-actions .btn{width:100%;text-align:center}}";
function transformPage(html,name){
 if(!publicPages.includes(name))return html;
 if(name==="announcement.html"){
  html=html.replace(/<section\b[^>]*class=["'][^"']*announcement-current-hero[^"']*["'][^>]*>[\s\S]*?<\/section>/gi,"");
  if(!/<main\b[^>]*>[\s\S]*?<\/main>/i.test(html))throw Error("Announcement main missing");
  html=html.replace(/<main\b[^>]*>[\s\S]*?<\/main>/i,()=>announcement);
  html=html.replace(/<title>[\s\S]*?<\/title>/i,"<title>Shipment Update | AMC Shopping</title>");
  html=html.replace(/<meta name="description" content="[^"]*"\s*\/?>/i,'<meta name="description" content="December 9 AMC shipment delay due to high cargo volume; double shipment expected the week of December 14, 2026.">');
  html=html.replace(/<meta property="og:title" content="[^"]*"\s*\/?>/i,'<meta property="og:title" content="Shipment Update | AMC Shopping">');
  html=html.replace(/<meta property="og:description" content="[^"]*"\s*\/?>/i,'<meta property="og:description" content="AMC shipment delay; double shipment expected next week.">');
 }
 html=html.replace(/<script\b[^>]*src=["']\/?assets\/(?:promo|henry-announcements)\.js["'][^>]*>\s*<\/script>/gi,"");
 html=html.replace(/<div class="amc-current-arrival-notice"[^>]*>[\s\S]*?<\/div>/gi,"");
 html=html.replace(/<div class="frag-site-banner"[^>]*><div class="wrap">[\s\S]*?<\/div><\/div>/gi,"");
 html=html.replace(/New all-in standard rates take effect October 28, 2026/gi,"All-in standard rates have been in effect since October 28, 2026").replace(/Updated standard shipping rates take effect October 28, 2026/gi,"Updated standard shipping rates have been in effect since October 28, 2026");
 if(/<nav\b[^>]*class=["'][^"']*\bnav-links\b[^"']*["'][^>]*>/i.test(html)){
  html=html.replace(/(<nav\b[^>]*class=["'][^"']*\bnav-links\b[^"']*["'][^>]*>)[\s\S]*?<\/nav>/i,(_,open)=>open+links.map(([file,label])=>'<a href="/'+(file==="index.html"?"":file.replace(/\.html$/,""))+'"'+(file===name?' class="active" aria-current="page"':'')+'>'+label+'</a>').join("")+"</nav>");
 }
 if(/<footer\b/i.test(html)&&!/<a\b[^>]*href=["']\/?announcement(?:\.html)?["'][^>]*>[\s\S]*?<\/a>/i.test(html.match(/<footer\b[\s\S]*?<\/footer>/i)?.[0]||"")){
  html=html.replace(/<\/footer>/i,'<div class="amc-dec-footer"><a href="/announcement">Updates &amp; Announcements</a></div></footer>');
 }
 if(!/CHRISTMAS WITH AMC/i.test(html)){
  html=html.replace(/<header\b[^>]*>/i,m=>ribbon+"\n"+m);
 }
 if(name!=="announcement.html"&&!html.includes('id="amc-dec-shipment"')){
  html=html.replace(/<\/header>/i,m=>m+"\n"+notice);
 }
 if(name==="index.html"||name==="contact.html"){
  if(!html.includes('id="amc-delivery-faq"'))html=html.replace(/<\/main>/i,()=>faq+"</main>");
 }
 if(name==="tracking.html"){
  html=html.replace(/<p data-arrival-note>[\s\S]*?<\/p>/i,'<p data-arrival-note>The normal estimate is adjusted for the December 5 shipment cycle. <a href="/announcement">See the shipment update.</a></p>');
 }
 if(!html.includes("/assets/december-operations.css"))html=html.replace(/<\/head>/i,'<link rel="stylesheet" href="/assets/december-operations.css"></head>');
 if((name==="announcement.html"||html.includes('id="amc-dec-shipment"'))&&!html.includes("/assets/december-live.js"))html=html.replace(/<\/body>/i,'<script src="/assets/december-live.js" defer></script></body>');
 return html;
}
function estimateArrival(delivered,time){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(delivered||""))return null;
 const dt=new Date(delivered+"T00:00:00Z");
 if(!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==delivered)return null;
 if(time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))return null;
 const add=(d,n)=>new Date(d.getTime()+86400000*n);
 const iso=d=>d.toISOString().slice(0,10);
 const days=(6-dt.getUTCDay()+7)%7;
 const saturday=add(dt,days);
 const cutoffs=dt.getUTCDay()===6&&!time?[saturday,add(saturday,7)]:[add(saturday,dt.getUTCDay()===6&&time>"14:30"?7:0)];
 return cutoffs.map(d=>{
  const delayed=iso(d)==="2026-12-05";
  const flightCycle=delayed?add(d,7):d;
  return {cutoff:iso(d),start:iso(add(flightCycle,5)),end:iso(add(flightCycle,6)),delayed};
 });
}
function bindEstimator(){
 const root=document.querySelector("[data-arrival-estimator]");if(!root)return;
 const date=root.querySelector('[name="delivered-date"]'),time=root.querySelector('[name="delivered-time"]'),result=root.querySelector("[data-arrival-result]"),cycle=root.querySelector("[data-arrival-cycle]"),note=root.querySelector("[data-arrival-note]");if(!date||!time||!result||!cycle||!note)return;
 const fmt=s=>new Intl.DateTimeFormat("en-US",{weekday:"short",month:"short",day:"numeric",year:"numeric",timeZone:"UTC"}).format(new Date(s+"T00:00:00Z"));
 const update=()=>{
  const estimates=estimateArrival(date.value,time.value);
  if(!estimates){result.textContent="Choose a delivery date";cycle.textContent="AMC will estimate the weekly cycle.";note.textContent="The December 5 shipment cycle is adjusted for the flight delay. Estimates are not guaranteed.";return;}
  const windows=[...new Set(estimates.map(e=>fmt(e.start)+" – "+fmt(e.end)))];
  result.textContent=windows.join(" OR ");
  cycle.textContent=estimates.length>1?"Saturday delivery — cutoff depends on delivery time.":"Likely shipment cutoff: "+fmt(estimates[0].cutoff)+" · 2:30 PM New York time";
  note.textContent=estimates.some(e=>e.delayed)?"The December 5 cycle is delayed due to high cargo volume. A double shipment is expected the week of December 14; the displayed window is a normal-cycle estimate, not a confirmed flight or delivery date.":"Normal weekly estimate only. Warehouse processing, airline delays and customs can affect arrival. Arrival does not mean ready for delivery.";
  if(estimates.length>1)note.textContent+=" Enter the delivery time to identify the applicable cutoff.";
 };
 date.addEventListener("input",update);time.addEventListener("input",update);
 root.querySelector("[data-set-today]")?.addEventListener("click",()=>{const p=new Intl.DateTimeFormat("en-CA",{timeZone:"America/New_York",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());date.value=["year","month","day"].map(t=>p.find(x=>x.type===t).value).join("-");update();});
 update();
}
function cleanRedirects(text){
 const retired=/^\/(?:black-friday|mega-sale)(?:\.html)?(?:\/)?(?:\s|$)/;
 const existing=text.split(/\r?\n/).filter(l=>!retired.test(l.trim())&&!/^\/announcement(?:\s|$)/.test(l.trim()));
 return ["/black-friday /announcement 302!","/black-friday.html /announcement 302!","/mega-sale /members 302!","/mega-sale.html /members 302!","/announcement /announcement.html 200",...existing].join("\n").trimEnd()+"\n";
}
function cleanSitemap(text){
 text=text.replace(/<url>\s*<loc>https:\/\/amcshopping\.com\/(?:black-friday|mega-sale|announcement)(?:\.html)?\/?<\/loc>[\s\S]*?<\/url>/gi,"");
 if(!/<\/urlset>/i.test(text))throw Error("Sitemap closing element missing");
 return text.replace(/<\/urlset>/i,"<url><loc>https://amcshopping.com/announcement</loc><lastmod>2026-12-09</lastmod></url>\n</urlset>");
}
function selectCurrentAnnouncement(items){
 if(!Array.isArray(items))return null;
 const valid=items.filter(x=>x&&typeof x.title==="string"&&typeof x.body==="string"&&x.title.trim()&&x.body.trim()&&/^\d{4}-\d{2}-\d{2}$/.test(x.publishDate||"")&&x.publishDate>"2026-12-09"&&!/\b(?:black friday|mega sale|giveaway|flash sale|% off|promotion|promo code)\b/i.test(x.title+" "+x.body));
 return valid.sort((a,b)=>b.publishDate.localeCompare(a.publishDate))[0]||null;
}
function bindLiveAnnouncement(){
 const panel=document.querySelector(".amc-dec-panel"),banner=document.getElementById("amc-dec-shipment");
 if(!panel&&!banner)return;
 fetch("/.netlify/functions/henry-announcements",{cache:"no-store"}).then(r=>{if(!r.ok)throw Error("Announcement fetch failed");return r.json()}).then(data=>{
  const item=selectCurrentAnnouncement(data.items);if(!item)return;
  if(banner){
   banner.querySelector("strong").textContent=item.title;
   banner.querySelector("span").textContent="AMC Shopping update · "+item.publishDate;
  }
  if(panel){
   const date=document.createElement("p");date.className="amc-dec-kicker";date.textContent="AMC SHOPPING · "+item.publishDate;
   const title=document.createElement("h1");title.textContent=item.title;
   const body=document.createElement("p");body.style.whiteSpace="pre-wrap";body.textContent=item.body;
   const actions=panel.querySelector(".amc-dec-actions");
   panel.replaceChildren(date,title,body);
   if(actions)panel.append(actions);
  }
 }).catch(()=>{});
}
export {transformPage,estimateArrival,cleanRedirects,cleanSitemap,selectCurrentAnnouncement};

export function apply(site){
 const assets=path.join(site,'assets');fs.mkdirSync(assets,{recursive:true});
 for(const name of publicPages){const file=path.join(site,name);if(!fs.existsSync(file))throw Error('Expected public page missing: '+name);const html=transformPage(fs.readFileSync(file,'utf8'),name);fs.writeFileSync(file,html);}
 for(const name of ['black-friday.html','mega-sale.html'])fs.rmSync(path.join(site,name),{force:true});
 fs.writeFileSync(path.join(assets,'december-operations.css'),css);
 fs.writeFileSync(path.join(assets,'december-live.js'),selectCurrentAnnouncement.toString()+'\n('+bindLiveAnnouncement.toString()+')();\n');
 fs.writeFileSync(path.join(assets,'arrival-estimator.js'),estimateArrival.toString()+'\n('+bindEstimator.toString()+')();\n');
 const redirects=path.join(site,'_redirects');fs.writeFileSync(redirects,cleanRedirects(fs.readFileSync(redirects,'utf8')));
 const sitemap=path.join(site,'sitemap.xml');fs.writeFileSync(sitemap,cleanSitemap(fs.readFileSync(sitemap,'utf8')));
 for(const name of publicPages){const html=fs.readFileSync(path.join(site,name),'utf8');if(/data-amc-bf|data-mega-clock|amc-bf-current-announcement|Black Friday Shipping Giveaway|BLACK FRIDAY MEGA SALE|Revised arrival: Thursday, November 12/i.test(html))throw Error('Expired campaign remains in '+name);if(/<header\b/i.test(html)&&!html.includes('CHRISTMAS WITH AMC'))throw Error('Christmas ribbon missing: '+name);}
 if(!fs.readFileSync(path.join(site,'tracking.html'),'utf8').includes('data-arrival-estimator'))throw Error('Tracking estimator removed');
 if(!fs.readFileSync(path.join(site,'quote.html'),'utf8').includes('<form'))throw Error('Quotation form missing');
 if(!fs.readFileSync(path.join(site,'mailbox.html'),'utf8').includes('<form'))throw Error('Mailbox form missing');
 console.log('December operations cleanup applied; public-page smoke checks passed.');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){if(!process.argv[2])throw Error('Site directory required');apply(path.resolve(process.argv[2]));}
