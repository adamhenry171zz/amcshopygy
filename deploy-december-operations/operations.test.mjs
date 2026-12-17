import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {transformPage,estimateArrival,cleanRedirects,cleanSitemap,selectCurrentAnnouncement,apply} from './inject.mjs';

test('All confirmed warehouse receipt dates November 29 through December 5 inclusive are arrived, even after cutoff',()=>{
 for(const d of ['2026-11-29','2026-12-01','2026-12-05'])for(const t of ['','13:00','14:31','23:59']){
  const [e]=estimateArrival(d,t);assert.equal(e.status,'arrived');assert.equal(e.start,null);assert.equal(e.end,null);
 }
});
test('Outstanding warehouse receipts through the notice date expected week of December 21, no invented arrival day',()=>{
 for(const d of ['2026-12-06','2026-12-12','2026-12-13','2026-12-16']){
  const [e]=estimateArrival(d,'13:00');assert.equal(e.status,'expected');assert.equal(e.start,'2026-12-21');assert.equal(e.end,null);
 }
});
test('Future warehouse receipts use ordinary cutoff estimates; no blanket guarantee of Christmas delivery',()=>{
 const [e]=estimateArrival('2026-12-17','13:00');assert.equal(e.start,'2026-12-24');assert.equal(e.end,'2026-12-25');assert.equal(e.delayed,false);
 assert.equal(estimateArrival('2026-12-19','').length,2);
 assert.equal(estimateArrival('2026-12-19','14:31')[0].start,'2026-12-31');
});
test('Invalid date or time rejected',()=>{
 assert.equal(estimateArrival('2026-02-30','12:00'),null);
 assert.equal(estimateArrival('2026-12-05','25:00'),null);
 assert.equal(estimateArrival('nonsense','12:00'),null);
});
test('Private routes untouched',()=>{
 for(const name of ['delivery.html','admin/index.html','admin/invoice-factory-preview.html']){
  assert.equal(transformPage('<main>private records</main>',name),'<main>private records</main>');
 }
});
test('Retired URLs redirected; tracking route preserved',()=>{
 const s=cleanRedirects('/black-friday /black-friday.html 200\n/mega-sale /mega-sale.html 200\n/tracking /tracking.html 200');
 assert.ok(s.includes('/mega-sale /members 302!'));assert.ok(s.includes('/tracking /tracking.html 200'));
});
test('Sitemap strips old campaign links and records current announcement date',()=>{
 const s=cleanSitemap('<urlset><url><loc>https://amcshopping.com/mega-sale</loc></url></urlset>');
 assert.ok(!s.includes('mega-sale'));assert.ok(s.includes('<lastmod>2026-12-16</lastmod>'));
});
const sample='<html><head><title>Old</title></head><body><header><nav class="nav-links"></nav></header><main></main><footer></footer></body></html>';
test('Single updated notice and no duplicate Christmas ribbon on repeated builds',()=>{
 const s=transformPage(sample,'index.html'),twice=transformPage(s,'index.html');
 assert.equal(twice.split('id="amc-dec-shipment"').length,2);
 assert.equal(twice.split('CHRISTMAS WITH AMC').length,2);
 assert.ok(twice.includes('Black Friday cargo has arrived'));
 assert.ok(!twice.includes('Double shipment expected next week'));
});
test('Existing obsolete shipment banner is removed rather than duplicated',()=>{
 const s=transformPage(sample.replace('</header>','</header><aside id="amc-dec-shipment">Double shipment expected next week</aside>'),'rates.html');
 assert.ok(!s.includes('Double shipment expected next week'));assert.equal(s.split('id="amc-dec-shipment"').length,2);
});
test('Announcement replaces old main and hero, explains delay and qualifies Christmas delivery',()=>{
 const s=transformPage('<html><head><title>Old</title></head><header></header><section class="page-hero announcement-current-hero">Old flight</section><main>Old sale</main></html>','announcement.html');
 for(const phrase of ['Christmas shipment update','November 29 – December 5','week of December 21','Only one of the two anticipated shipments arrived','late deliveries after our regular routes','outside our control','wait for your invoice'])assert.ok(s.includes(phrase),phrase);
 assert.ok(!s.includes('Old sale'));assert.ok(!s.includes('Old flight'));assert.ok(!s.includes('Double shipment expected next week'));
});
test('Image embedded and WhatsApp social metadata added even if no previous OG tags',()=>{
 const s=transformPage(sample,'announcement.html');
 assert.ok(s.includes('<img src="/assets/christmas-cargo-update.jpg"'));
 assert.ok(s.includes('Illustration of peak-season air cargo handling'));
 assert.ok(s.includes('property="og:image" content="https://amcshopping.com/assets/christmas-cargo-update.jpg"'));
 assert.ok(s.includes('property="og:image:width" content="1200"'));
 const twice=transformPage(s,'announcement.html');
 assert.equal(twice.split('property="og:image"').length,2);
 assert.equal(twice.split('id="amc-shipment-visual"').length,2);
});
test('Image asset is a real JPEG',()=>{
 const bytes=fs.readFileSync(new URL('./christmas-cargo-update.jpg',import.meta.url));
 assert.deepEqual([...bytes.subarray(0,3)],[255,216,255]);assert.ok(bytes.length>10000);assert.ok(bytes.length<750000);
});
test('Tracking keeps original tracking fields, corrects stale note',()=>{
 const s=transformPage('<html><head></head><header></header><main><section data-arrival-estimator><input name="delivered-date"><iframe src="https://parcelsapp.com/widget"></iframe><p data-arrival-note>Previous estimate</p></section></main></html>','tracking.html');
 assert.ok(s.includes('name="delivered-date"'));assert.ok(s.includes('parcelsapp.com/widget'));assert.ok(s.includes('November 29–December 5 has arrived'));assert.ok(!s.includes('Previous estimate'));
});
test('All older live entries, same-day entries and invalid future dates keep approved December 16 notice',()=>{
 const items=[{title:'Old flight update',body:'Arrived',publishDate:'2026-12-09'},{title:'Double shipment expected',body:'Old',publishDate:'2026-12-15'},{title:'Earlier announcement',body:'Old',publishDate:'2026-12-16'},{title:'Future entry',body:'Wrong',publishDate:'2026-12-30'},{title:'Invalid entry',body:'Wrong',publishDate:'2026-12-32'}];
 assert.equal(selectCurrentAnnouncement(items,'2026-12-19'),null);
});
test('Future owner shipment update can mention Black Friday without matching the expired campaign',()=>{
 const items=[{title:'Shipment received',body:'Black Friday cargo is being cleared.',publishDate:'2026-12-22'},{title:'Black Friday giveaway',body:'Claim it',publishDate:'2026-12-23'},{title:'Mega sale',body:'50% off',publishDate:'2026-12-24'}];
 assert.equal(selectCurrentAnnouncement(items,'2026-12-24')?.title,'Shipment received');
});
test('Full injector stages JPEG, current metadata, scripts and public notices without touching private content',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'amc-ops-fixture-'));
 try{
  for(const name of ['index.html','quote.html','mailbox.html','tracking.html','rates.html','topups.html','streaming.html','accounts.html','fragrances.html','members.html','announcement.html','contact.html','thanks.html','404.html']){
   const special=name==='tracking.html'?'<section data-arrival-estimator></section>':name==='quote.html'||name==='mailbox.html'?'<form></form>':'';
   fs.writeFileSync(path.join(root,name),sample.replace('</main>',special+'</main>'));
  }
  fs.writeFileSync(path.join(root,'delivery.html'),'PRIVATE');
  fs.writeFileSync(path.join(root,'_redirects'),'/tracking /tracking.html 200\n');
  fs.writeFileSync(path.join(root,'sitemap.xml'),'<urlset></urlset>');
  apply(root);
  assert.equal(fs.readFileSync(path.join(root,'delivery.html'),'utf8'),'PRIVATE');
  assert.deepEqual(fs.readFileSync(path.join(root,'assets/christmas-cargo-update.jpg')),fs.readFileSync(new URL('./christmas-cargo-update.jpg',import.meta.url)));
  for(const f of ['arrival-estimator.js','december-live.js'])assert.ok(fs.statSync(path.join(root,'assets',f)).size>500);
  assert.ok(fs.readFileSync(path.join(root,'assets/december-operations.css'),'utf8').includes('.amc-dec-figure img'));
  assert.ok(fs.readFileSync(path.join(root,'announcement.html'),'utf8').includes('og:image'));
 }finally{fs.rmSync(root,{recursive:true,force:true})}
});
