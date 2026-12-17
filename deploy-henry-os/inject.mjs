import fs from 'node:fs';
import path from 'node:path';
const site=path.resolve(process.argv[2]||'');
if(!fs.existsSync(site))throw Error('Site directory not found');
const root=new URL('../henry-os/admin/',import.meta.url);
const dest=path.join(site,'admin');
fs.mkdirSync(dest,{recursive:true});
for(const name of ['index.html','styles.css','app.js','henry-live-sync.js','membership-tracker.js','membership-tracker.css','invoice-factory-preview.html','invoice-factory-preview.css','invoice-factory-workspace.css','invoice-factory-fixes.css','invoice-factory-preview.js','invoice-factory-handoff.js','invoice-pdf.js','streaming-migration-preview.html','streaming-migration-preview.js','streaming-migration-preview.css','henry-finance-report.js','henry-finance.js','henry-finance.css','streaming-reminders.html','streaming-reminders.js','streaming-reminders.css','netflix-account-planner.js','fragrance-manager.html','fragrance-manager.js','fragrance-manager.css'])fs.copyFileSync(new URL(name,root),path.join(dest,name));
// The standalone Finance screen is retired; retain its API and stored records for future redesign.
fs.rmSync(path.join(dest,'henry-finance.html'),{force:true});
const invoiceFactoryJs=path.join(dest,'invoice-factory-preview.js');
if(fs.existsSync(invoiceFactoryJs))fs.writeFileSync(invoiceFactoryJs,fs.readFileSync(invoiceFactoryJs,'utf8').replace(/300 lbs/g,'220 lbs'));
const fnDir=path.resolve(site,'../netlify/functions');
fs.mkdirSync(fnDir,{recursive:true});
for(const name of ['henry-auth.mjs','henry-delivery-submit.mjs','henry-inquiry-submit.mjs','henry-track-status.mjs','henry-announcements.mjs','henry-invoice-batch.mjs','henry-membership.mjs','henry-membership-pricing.mjs','henry-streaming-reminders.mjs'])fs.copyFileSync(new URL('../henry-os/functions/'+name,import.meta.url),path.join(fnDir,name));
// Keep pricing logic outside the publicly served website. Supplier SKU costs
// are imported by the owner into Netlify Blobs, never checked into GitHub.
const fragranceLibDir=path.resolve(site,'../netlify/henry-fragrance-lib');
fs.mkdirSync(fragranceLibDir,{recursive:true});
for(const name of ['henry-fragrance-logic.mjs'])
  fs.copyFileSync(new URL('../henry-os/functions/'+name,import.meta.url),path.join(fragranceLibDir,name));
let fragranceFn=fs.readFileSync(new URL('../henry-os/functions/henry-fragrance.mjs',import.meta.url),'utf8');
fragranceFn=fragranceFn.replace("'./henry-fragrance-logic.mjs'","'../henry-fragrance-lib/henry-fragrance-logic.mjs'");
fs.writeFileSync(path.join(fnDir,'henry-fragrance.mjs'),fragranceFn);
const invoiceLibraryDir=path.resolve(site,'../netlify/henry-invoice-lib');
fs.mkdirSync(invoiceLibraryDir,{recursive:true});
fs.copyFileSync(new URL('../henry-os/functions/invoice-workflow.js',import.meta.url),path.join(invoiceLibraryDir,'invoice-workflow.js'));
for(const [source,target] of [['henry-amc.mjs','henry-amc-core.mjs'],['henry-invoice-batch.mjs','henry-invoice-batch.mjs']]){
  const code=fs.readFileSync(new URL('../henry-os/functions/'+source,import.meta.url),'utf8').replace("'./invoice-workflow.js'","'../henry-invoice-lib/invoice-workflow.js'");
  fs.writeFileSync(path.join(fnDir,target),code);
}
fs.copyFileSync(new URL('../henry-os/functions/henry-amc-wrapper.mjs',import.meta.url),path.join(fnDir,'henry-amc.mjs'));
fs.copyFileSync(new URL('../henry-os/functions/invoice-workflow.js',import.meta.url),path.join(dest,'invoice-workflow.js'));
const financeLibraryDir=path.resolve(site,'../netlify/henry-finance-lib');
fs.mkdirSync(financeLibraryDir,{recursive:true});
fs.copyFileSync(new URL('../henry-os/functions/henry-finance-logic.mjs',import.meta.url),path.join(financeLibraryDir,'henry-finance-logic.mjs'));
const financeFn=fs.readFileSync(new URL('../henry-os/functions/henry-finance.mjs',import.meta.url),'utf8').replace("'./henry-finance-logic.mjs'","'../henry-finance-lib/henry-finance-logic.mjs'");
fs.writeFileSync(path.join(fnDir,'henry-finance.mjs'),financeFn);
const assets=path.join(site,'assets');fs.mkdirSync(assets,{recursive:true});
fs.copyFileSync(new URL('../henry-os/public/henry-public.js',import.meta.url),path.join(assets,'henry-public.js'));
fs.copyFileSync(new URL('../henry-os/public/henry-tracking.js',import.meta.url),path.join(assets,'henry-tracking.js'));
fs.copyFileSync(new URL('../henry-os/public/henry-announcements.js',import.meta.url),path.join(assets,'henry-announcements.js'));
for(const name of fs.readdirSync(site).filter(n=>n.endsWith('.html'))){const p=path.join(site,name);let html=fs.readFileSync(p,'utf8');if(html.includes('data-netlify="true"')&&!html.includes('assets/henry-public.js'))html=html.replace(/<\/body>/i,'<script src="/assets/henry-public.js"></script></body>');if(name==='tracking.html'){html=html.replace(/<section\s+id="henry-amc-track"[\s\S]*?<\/section>\s*/gi,'');html=html.replace(/<script\s+src="\/assets\/henry-tracking\.js"><\/script>\s*/gi,'')}if(name==='announcement.html'&&!html.includes('id="henry-live-announcements"')){html=html.replace(/<\/main>/i,'<section id="henry-live-announcements" style="padding:20px 0 50px"></section></main>');html=html.replace(/<\/body>/i,'<script src="/assets/henry-announcements.js"></script></body>')}if(name==='members.html'){html=html.replace(/<h3>300 lbs<\/h3>/g,'<h3>220 lbs</h3>').replace(/Up to 300 lbs monthly allowance/g,'Up to 220 lbs monthly allowance')}fs.writeFileSync(p,html)}
console.log('HENRY OS AMC command center, Invoice Factory, Members Club monthly usage tracking, 220 lb Enterprise plan, live dashboard sync, inquiries, internal tracking and announcements staged');

