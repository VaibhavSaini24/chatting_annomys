'use strict';
const $=id=>document.getElementById(id);
const random=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
let room=location.hash.slice(1);if(!/^[a-f0-9]{32}$/.test(room)){room=random();history.replaceState(null,'','#'+room);}
window.addEventListener('hashchange',()=>location.reload());
const sender=random();const api='/api/rooms/'+room;let connected=false,toastTimer,mediaUrls=[];
const nickname=$('nickname');try{nickname.value=localStorage.getItem('whisper-name')||'Guest';}catch{nickname.value='Guest';}
nickname.addEventListener('input',()=>{try{localStorage.setItem('whisper-name',nickname.value);}catch{}});
document.querySelector('.room-heading').addEventListener('click',()=>{const n=prompt('Choose a display name (optional)',nickname.value);if(n!==null){nickname.value=n.slice(0,32);nickname.dispatchEvent(new Event('input'));}});
function toast(s){$('toast').textContent=s;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
async function invite(){const link=location.href;try{await navigator.clipboard.writeText(link);toast('Invitation link copied.');}catch{prompt('Copy this invitation link:',link);}}
$('share').onclick=invite;$('emptyShare').onclick=invite;
$('newRoom').onclick=()=>{if(confirm('Open a new room? The current room will remain separate.'))location.hash=random();};
function status(text,on){$('status').textContent=text;$('sideStatus').textContent=text;$('dot').classList.toggle('online',on);}
const events=new EventSource(api+'/events');events.onopen=()=>{connected=true;status('Connected',true);};events.onerror=()=>{connected=false;status('Reconnecting…',false);};
events.addEventListener('presence',e=>{const n=JSON.parse(e.data);status(n===1?'Waiting for someone':`${n} connections online`,true);});
function reset(){for(const u of mediaUrls)URL.revokeObjectURL(u);mediaUrls=[];for(const item of $('messages').querySelectorAll('.message'))item.remove();$('empty').hidden=false;}
events.addEventListener('history',e=>{reset();JSON.parse(e.data).forEach(render);});events.addEventListener('message',e=>render(JSON.parse(e.data)));events.addEventListener('clear',()=>{reset();toast('Chat cleared for everyone.');});
function element(tag,cls,text){const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;}
function mediaURL(m){const s=atob(m.data);const a=new Uint8Array(s.length);for(let i=0;i<s.length;i++)a[i]=s.charCodeAt(i);const url=URL.createObjectURL(new Blob([a],{type:m.mime}));mediaUrls.push(url);return url;}
function render(m){$('empty').hidden=true;const mine=m.sender===sender;const outer=element('div','message'+(mine?' mine':''));const time=new Date(m.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});outer.append(element('div','meta',(mine?'You':m.name)+' · '+time));const bubble=element('div','bubble');
if(m.kind==='text')bubble.textContent=m.text;else{const url=mediaURL(m);const type=m.mime.split(';')[0].toLowerCase();let preview;if(['image/png','image/jpeg','image/gif','image/webp','image/avif','image/bmp'].includes(type)){preview=element('img');preview.alt=m.filename;preview.loading='lazy';}else if(['audio/webm','audio/ogg','audio/mpeg','audio/wav','audio/mp4','audio/aac','audio/x-m4a'].includes(type)){preview=element('audio');preview.controls=true;preview.preload='metadata';}else if(['video/mp4','video/webm','video/ogg'].includes(type)){preview=element('video');preview.controls=true;preview.preload='metadata';}if(preview){preview.src=url;bubble.append(preview);}else bubble.append(element('div','', '📎 '+m.filename));const link=element('a','',m.kind==='voice'?'Save voice note':'Save '+m.filename);link.href=url;link.download=m.filename;bubble.append(link);}
outer.append(bubble);$('messages').append(outer);$('messages').scrollTop=$('messages').scrollHeight;}
async function post(action,payload){if(!connected)throw new Error('Not connected. Please try again.');const res=await fetch(api+'/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});if(!res.ok){let error;try{error=(await res.json()).error;}catch{}throw new Error(error||'Could not send.');}}
function send(payload){return post('messages',{...payload,sender,name:nickname.value.trim()||'Guest'});}
$('compose').onsubmit=async e=>{e.preventDefault();const input=$('input');const text=input.value.trim();if(!text)return;const btn=e.currentTarget.querySelector('[type=submit]');btn.disabled=true;try{await send({kind:'text',text});if(input.value.trim()===text){input.value='';input.style.height='';}}catch(e){toast(e.message);}finally{btn.disabled=false;input.focus();}};
$('input').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();$('compose').requestSubmit();}};
$('input').oninput=e=>{e.target.style.height='auto';e.target.style.height=Math.min(e.target.scrollHeight,130)+'px';};
$('clear').onclick=async()=>{if(!confirm('Clear all messages and attachments for EVERYONE in this room? Saved copies cannot be deleted.'))return;try{await post('clear',{});}catch(e){toast(e.message);}};
$('attach').onclick=()=>$('file').click();$('gif').onclick=()=>$('gifFile').click();
function toBase64(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=reject;r.readAsDataURL(file);});}
async function upload(file,kind='file'){if(!file)return;if(file.size>8*1024*1024||!file.size){toast('Choose a non-empty file up to 8 MB.');return;}try{toast('Sending attachment…');await send({kind,filename:file.name,mime:(file.type||'application/octet-stream').split(';')[0],data:await toBase64(file)});toast('Sent.');}catch(e){toast(e.message||'Upload failed.');}}
for(const id of ['file','gifFile'])$(id).onchange=e=>{const f=e.target.files[0];e.target.value='';upload(f);};
$('emoji').onclick=()=>$('panel').hidden=!$('panel').hidden;
for(const emoji of ['😀','😂','🥹','😍','❤️','👍','🔥','✨','😊','🙌','😎','😭','🤔','👋','🎉','🙏','😅','🫶','💯','🤍']){const b=element('button','',emoji);b.type='button';b.onclick=()=>{$('input').value+=emoji;$('input').focus();$('panel').hidden=true;};$('panel').append(b);}
let recorder,stream,tick,started,chunks=[],cancel=false,starting=false;
function stopRecording(discard=false){if(!recorder||recorder.state==='inactive')return;cancel=discard;recorder.stop();}
$('mic').onclick=async()=>{if(starting||recorder?.state==='recording')return;if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder){toast('Voice recording needs HTTPS or localhost and a supported browser.');return;}starting=true;try{stream=await navigator.mediaDevices.getUserMedia({audio:true});recorder=new MediaRecorder(stream);chunks=[];cancel=false;recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=()=>{clearInterval(tick);stream.getTracks().forEach(t=>t.stop());$('recording').hidden=true;if(!cancel){const mime=recorder.mimeType||'audio/webm';const ext=mime.includes('mp4')?'m4a':mime.includes('ogg')?'ogg':'webm';upload(new File(chunks,'voice-'+Date.now()+'.'+ext,{type:mime}),'voice');}};recorder.start();started=Date.now();$('recording').hidden=false;$('timer').textContent='Recording 0:00';tick=setInterval(()=>{const s=Math.floor((Date.now()-started)/1000);$('timer').textContent='Recording '+Math.floor(s/60)+':'+String(s%60).padStart(2,'0');if(s>=60)stopRecording();},250);}catch(e){stream?.getTracks().forEach(t=>t.stop());toast('Could not access microphone. Check browser permissions.');}finally{starting=false;}};
$('stopRecord').onclick=()=>stopRecording();$('cancelRecord').onclick=()=>stopRecording(true);
