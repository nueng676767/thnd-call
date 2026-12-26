const $=id=>document.getElementById(id);
let auth,db,me,other,pc,stream,incoming,callId,offs=[];
try{firebase.initializeApp(firebaseConfig);auth=firebase.auth();db=firebase.database();auth.onAuthStateChanged(u=>u?start(u):show(false))}
catch(e){$('err').textContent='ยังตั้งค่า Firebase ไม่ครบ หรือไม่มีอินเทอร์เน็ต: '+e.message}
function show(on){$('login').hidden=on;$('main').hidden=!on}
$('go').onclick=()=>{const n=$('user').value.trim().toLowerCase();
 auth.signInWithEmailAndPassword(n+'@thnd.app',$('pass').value).catch(e=>$('err').textContent='เข้าไม่ได้: '+e.code)};
function watch(ref,ev,fn){ref.on(ev,fn,e=>alert(e.message));offs.push(()=>ref.off(ev,fn))}
function start(u){
 me=u.email.split('@')[0].toUpperCase();other=me==='TH'?'ND':'TH';show(true);$('peer').textContent=other;$('log').textContent='';
 watch(db.ref('.info/connected'),'value',s=>{if(!s.val())return;const r=db.ref('status/'+me);r.onDisconnect().set(false).then(()=>r.set(true))});
 watch(db.ref('status/'+other),'value',s=>$('status').textContent=s.val()?'🟢 ออนไลน์':'⚪ ออฟไลน์');
 watch(db.ref('messages').limitToLast(100),'child_added',s=>{const v=s.val(),d=document.createElement('div');d.className='m'+(v.from===me?' me':'');d.textContent=v.text;$('log').append(d);$('log').scrollTop=1e9});
 watch(db.ref('call'),'value',onCall);
}
function send(){const t=$('msg').value.trim();if(!t)return;$('msg').value='';db.ref('messages').push({from:me,text:t}).catch(e=>alert(e.message))}
$('send').onclick=send;$('msg').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)send()};
$('out').onclick=async()=>{if(callId)hang();await db.ref('status/'+me).set(false);offs.forEach(f=>f());offs=[];auth.signOut()};
function bar(text,canAccept){$('bar').hidden=!text;$('ctext').textContent=text||'';$('accept').hidden=!canAccept}
async function peer(){
 stream=await navigator.mediaDevices.getUserMedia({audio:true});
 pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
 stream.getTracks().forEach(t=>pc.addTrack(t,stream));
 pc.ontrack=e=>$('audio').srcObject=e.streams[0];
 pc.onicecandidate=e=>e.candidate&&callId&&db.ref('call/ice/'+me).push(e.candidate.toJSON());
 pc.onconnectionstatechange=()=>{if(!pc)return;const s=pc.connectionState;if(s==='connected')bar('กำลังคุยกับ '+other);if(s==='failed')bar('ต่อสายไม่ติด (เครือข่ายอาจบล็อก)')};
}
function listenIce(){const r=db.ref('call/ice/'+other);r.on('child_added',s=>pc&&pc.addIceCandidate(s.val()).catch(console.warn))}
function cleanup(){db.ref('call/ice/'+other).off();if(pc)pc.close();if(stream)stream.getTracks().forEach(t=>t.stop());pc=stream=incoming=callId=null;bar()}
function hang(){db.ref('call').onDisconnect().cancel();db.ref('call').remove();cleanup()}
async function onCall(s){
 const c=s.val();
 if(!c||!c.offer){if(callId||incoming)cleanup();return}
 if(callId){if(c.id!==callId)cleanup();else if(c.from===me&&c.answer&&pc&&!pc.remoteDescription){await pc.setRemoteDescription(c.answer);listenIce()}return}
 if(c.from===other&&!c.answer){incoming=c;bar(other+' กำลังโทรมา',true);if(navigator.vibrate)navigator.vibrate([500,300,500])}
}
$('call').onclick=async()=>{if(pc||incoming)return;try{
 await peer();callId=String(Date.now());bar('กำลังโทรหา '+other);
 const offer=await pc.createOffer(),r=db.ref('call');
 const res=await r.transaction(c=>c?undefined:{id:callId,from:me,offer:{type:offer.type,sdp:offer.sdp}});
 if(!res.committed){cleanup();return alert('สายไม่ว่าง')}
 r.onDisconnect().remove();await pc.setLocalDescription(offer);
}catch(e){hang();alert('โทรไม่ได้: '+e.message)}};
$('accept').onclick=async()=>{const c=incoming;if(!c)return;$('accept').hidden=true;try{
 await peer();if(incoming!==c)return cleanup();callId=c.id;incoming=null;
 await pc.setRemoteDescription(c.offer);const a=await pc.createAnswer();await pc.setLocalDescription(a);
 db.ref('call').onDisconnect().remove();await db.ref('call/answer').set({type:a.type,sdp:a.sdp});listenIce();bar('กำลังเชื่อมต่อ');
}catch(e){hang();alert('รับสายไม่ได้: '+e.message)}};
$('end').onclick=hang;
