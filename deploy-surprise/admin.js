(()=>{const $=id=>document.getElementById(id),base='/.netlify/functions/anniversary-surprise';let settings=null;
async function api(action,body){const r=await fetch(base+'?action='+action,{cache:'no-store',credentials:'same-origin',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});let d;try{d=await r.json()}catch{throw Error('Surprise service unavailable. Please refresh and try again.')}if(!r.ok)throw Error(d.error||'Request failed');return d}
async function load(){settings=await api('admin_get');$('photo-status').textContent=settings.photos.length+' photos saved. '+(settings.photos.length===8?'Leave the photo field blank to keep them.':'Select all eight original pictures at once.');$('status').textContent=(settings.preview?'PREVIEW — use test codes only. ':'')+(settings.published?'Published.':'Not published.');$('setup').hidden=false}
const asData=blob=>new Promise((resolve,reject)=>{const reader=new FileReader();reader.onerror=()=>reject(Error('Could not read photograph.'));reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.readAsDataURL(blob)});
async function photo(file){
 if(!['image/webp','image/jpeg','image/png'].includes(file.type)||file.size>25000000)throw Error('Choose WebP, JPEG or PNG photos under 25 MB.');
 const url=URL.createObjectURL(file),img=new Image();try{await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('Could not open '+file.name));img.src=url});const wide=img.naturalWidth>=img.naturalHeight;
 if(file.type==='image/webp'&&file.size<=1050000)return {mime:'image/webp',data:await asData(file),wide};
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw Error('Image conversion unavailable.');
 for(const [max,quality] of [[2200,.92],[1900,.88],[1600,.84],[1200,.8]]){const scale=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));ctx.drawImage(img,0,0,canvas.width,canvas.height);const blob=await new Promise(r=>canvas.toBlob(r,'image/webp',quality));if(blob?.type==='image/webp'&&blob.size<=1050000)return {mime:blob.type,data:await asData(blob),wide}}
 throw Error('Unable to resize '+file.name+'. Try a smaller WebP file.');
 }finally{URL.revokeObjectURL(url)}}
$('photos').onchange=()=>{$('photo-status').textContent=$('photos').files.length+' photos selected.'};
$('setup').onsubmit=async e=>{e.preventDefault();if(!settings)return;const btn=$('save');btn.disabled=true;try{
 const reward=$('reward').value,gift=$('gift').value,files=[...$('photos').files];
 if((reward||gift||!settings.giftConfigured)&&(!reward.trim()||gift.length<6))throw Error('Enter the gift code and an unlock passcode of at least 6 characters.');
 if(files.length!==0&&files.length!==8||!files.length&&settings.photos.length!==8)throw Error('Select all eight photos.');
 let photos=settings.photos;if(files.length){photos=[];files.sort((a,b)=>b.name.localeCompare(a.name,undefined,{numeric:true}));for(const [i,file] of files.entries()){$('save-status').textContent='Uploading photo '+(i+1)+' of 8…';const p=await photo(file),d=await api('admin_photo',{mime:p.mime,data:p.data});photos.push({id:d.id,wide:p.wide,caption:'A moment to remember'})}}
 $('save-status').textContent='Publishing…';await api('admin_save',{version:settings.version,photos,date:settings.date,letter:settings.letter,signature:settings.signature,note:settings.note,reward,gift,entry:'',private:false,published:true});$('reward').value=$('gift').value=$('photos').value='';await load();$('save-status').textContent='Published! Your surprise is ready at amcshopping.com/surprise.';
 }catch(err){$('save-status').textContent=err.message}finally{btn.disabled=false}};
load().catch(e=>$('status').textContent=e.message+' Sign in to HENRY OS first.')})();