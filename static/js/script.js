/* SmartCoach: browser-side pose analysis. The joint-angle approach builds on the
   original repository's exercise modules and angle_calculation.py. */
const exercises = {
  squat: {points: [23,25,27], low: 100, high: 155, lowName: 'Lower position', highName: 'Standing', tip: 'Side view · Keep your feet visible and sit back with control.', cue: 'Lower with control, then stand tall.'},
  curl: {points: [11,13,15], low: 55, high: 150, lowName: 'Curled', highName: 'Arm extended', tip: 'Side view · Keep your elbow near your side as you curl.', cue: 'Keep your elbow close and move slowly.'},
  pushup: {points: [11,13,15], low: 95, high: 155, lowName: 'Lower position', highName: 'Arms extended', tip: 'Side view · Keep your shoulders, hips and feet in view.', cue: 'Keep your body in a straight line.'},
  press: {points: [11,13,15], low: 95, high: 155, lowName: 'Lower position', highName: 'Arms extended', tip: 'Front or side view · Keep your arm visible throughout the movement.', cue: 'Press steadily without leaning back.'},
  lunge: {points: [23,25,27], low: 105, high: 155, lowName: 'Lower position', highName: 'Standing', tip: 'Side view · Keep your front leg visible and lower with control.', cue: 'Keep your front foot planted as you lower.'}
};
const $ = id => document.getElementById(id);
let stream, pose, running = false, busy = false, count = 0, phase = 'waiting', smooth = null, lastVoice = 0, generation = 0, videoUrl = null, source = null;
const video = $('video'), canvas = $('overlay'), ctx = canvas.getContext('2d');
function angle(a,b,c) {
  const ratio = (video.videoWidth || 1) / (video.videoHeight || 1);
  const u = Math.atan2(a.y-b.y,(a.x-b.x)*ratio), v = Math.atan2(c.y-b.y,(c.x-b.x)*ratio);
  let d = Math.abs((u-v)*180/Math.PI); return d > 180 ? 360-d : d;
}
function reset() {count=0; phase='waiting'; smooth=null; $('reps').textContent='00'; $('angle').textContent='—'; $('feedback').textContent=running ? 'Step into view to begin.' : 'Start your camera or choose a video.';}
function speakCue(message, force=false) {
  if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
    $('voice-status').textContent='Voice is unavailable in this browser.'; return;
  }
  if (!force && (!$('voice').checked || Date.now()-lastVoice < 2500)) return;
  try {
    const utterance = new SpeechSynthesisUtterance(message);
    utterance.onstart = () => { $('voice-status').textContent='Speaking…'; };
    utterance.onend = () => { $('voice-status').textContent='Voice ready'; };
    utterance.onerror = () => { $('voice-status').textContent='Voice could not play. Check sound and browser settings.'; };
    speechSynthesis.cancel(); speechSynthesis.speak(utterance); lastVoice=Date.now();
    $('voice-status').textContent='Voice requested';
  } catch (error) { $('voice-status').textContent='Voice could not start. Try Chrome or Edge.'; }
}
function feedback(message, speak=false) {
  $('feedback').textContent=message;
  if (speak) speakCue(message);
}
const connections = [[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28],[27,29],[29,31],[28,30],[30,32]];
function drawPose(lm) {
  ctx.lineWidth=3; ctx.strokeStyle='rgba(201,243,105,.8)';
  for (const [a,b] of connections) {
    if ((lm[a].visibility ?? 0) < 0.25 || (lm[b].visibility ?? 0) < 0.25) continue;
    ctx.beginPath(); ctx.moveTo(lm[a].x*canvas.width,lm[a].y*canvas.height); ctx.lineTo(lm[b].x*canvas.width,lm[b].y*canvas.height); ctx.stroke();
  }
  for (const p of lm) {
    if ((p.visibility ?? 0) < 0.25) continue;
    ctx.beginPath(); ctx.arc(p.x*canvas.width,p.y*canvas.height,4,0,2*Math.PI); ctx.fillStyle='#fff'; ctx.fill();
    ctx.lineWidth=2; ctx.strokeStyle='#8fcf42'; ctx.stroke();
  }
}
function onResults(results) {
  if (!running) return;
  const w=video.videoWidth || 640, h=video.videoHeight || 480;
  if(canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
  ctx.clearRect(0,0,canvas.width,canvas.height);
  // Display the exact camera frame used for inference, keeping joints aligned.
  if(source==='camera' && results.image) ctx.drawImage(results.image,0,0,w,h);
  const lm=results.poseLandmarks, config=exercises[$('exercise').value];
  if (!lm) { $('tracking').textContent='NO PERSON DETECTED'; $('angle').textContent='—'; phase='waiting'; smooth=null; feedback('Step back until your body is visible.'); return; }
  drawPose(lm);
  const left=config.points, right=left.map(n=>n+1);
  const visibility = ids => Math.min(...ids.map(i=>lm[i].visibility ?? 0));
  const ids=visibility(left)>=visibility(right)?left:right;
  if (visibility(ids)<0.35) { $('tracking').textContent='MOVE INTO VIEW'; $('angle').textContent='—'; phase='waiting'; smooth=null; feedback('Person detected. Move back so the exercise joints are visible.'); return; }
  $('tracking').textContent='POSE DETECTED';
  const value=angle(...ids.map(i=>lm[i])); smooth=smooth===null?value:0.55*smooth+0.45*value;
  $('angle').textContent=Math.round(smooth)+'°';
  // A full low-to-high cycle counts once; selecting a movement resets the state.
  if (smooth < config.low) phase='low';
  if (smooth > config.high && phase==='low') { count++; phase='high'; $('reps').textContent=String(count).padStart(2,'0'); feedback(`${count} reps. ${config.cue}`,true); }
  else if (phase==='waiting' && smooth>config.high) phase='high';
  else if (smooth < config.low) feedback(`${config.lowName}. Return with control.`);
  else if (smooth > config.high) feedback(`${config.highName}. ${config.cue}`);
  ctx.lineWidth=4;ctx.strokeStyle='#c9f369';ctx.fillStyle='#c9f369';ctx.beginPath();ids.forEach((i,n)=>{const p=lm[i]; if(n)ctx.lineTo(p.x*canvas.width,p.y*canvas.height);else ctx.moveTo(p.x*canvas.width,p.y*canvas.height)});ctx.stroke();
  ids.forEach(i=>{ctx.beginPath();ctx.arc(lm[i].x*canvas.width,lm[i].y*canvas.height,6,0,2*Math.PI);ctx.fill()});
}
async function loop(token) {
  if (!running || token !== generation) return;
  if (!busy && video.readyState >= 2 && !video.paused && !video.ended) {
    busy = true;
    try { await pose.send({image:video}); }
    catch (e) {
      console.error(e);
      if (token === generation) {
        stop(); pose = null;
        showError('Pose model could not start. Check your internet connection and try again.');
      }
      return;
    } finally { busy = false; }
  }
  if (running && token === generation) requestAnimationFrame(() => loop(token));
}
function showError(message) { feedback(message); $('camera-message').textContent = message; }
function initPose() {
  if (typeof Pose === 'undefined') throw new Error('Pose library could not load. Check your internet connection and refresh.');
  if (!pose) {
    pose = new Pose({locateFile:file=>`https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}`});
    pose.setOptions({modelComplexity:0,smoothLandmarks:false,minDetectionConfidence:0.5,minTrackingConfidence:0.5});
    pose.onResults(onResults);
  } else { pose.reset(); }
}
function begin(token, type) {
  if (token !== generation) return;
  source=type; running=true; $('empty').hidden=true; $('stop').disabled=false;
  $('camera-status').textContent=type === 'camera' ? 'CAMERA ON' : 'VIDEO';
  $('tracking').textContent='LOADING POSE MODEL';
  video.classList.toggle('unmirrored',type === 'file'); canvas.classList.toggle('unmirrored',type === 'file');
  reset(); loop(token);
}
function errorMessage(e) {
  if (e.name === 'NotAllowedError' || e.name === 'SecurityError') return 'Camera permission was denied. Allow camera access in your browser settings and try again.';
  if (e.name === 'NotFoundError' || e.name === 'OverconstrainedError') return 'No compatible camera was found. Connect a camera or choose a video.';
  if (e.name === 'NotReadableError') return 'The camera is busy or unavailable. Close other apps using it and try again.';
  return e.message || 'Could not open the camera. Check permissions or choose a video.';
}
async function start() {
  stop(); const token = generation;
  $('start').disabled=true; $('start').textContent='Waiting for camera…';
  showError('Allow camera access if your browser asks. You can also choose a video.');
  let timer, expired = false;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access needs localhost or HTTPS in a supported browser.');
    initPose();
    const pending = navigator.mediaDevices.getUserMedia({video:{width:{ideal:640},height:{ideal:480},frameRate:{ideal:24,max:30}},audio:false});
    pending.then(s => { if (expired || token !== generation) s.getTracks().forEach(t=>t.stop()); },()=>{});
    const acquired = await Promise.race([pending, new Promise((_, reject)=>{timer=setTimeout(()=>{expired=true;reject(new Error('Camera request timed out. Check the browser permission prompt or try Chrome or Edge.'));},15000);})]);
    if (token !== generation) { acquired.getTracks().forEach(t=>t.stop()); return; }
    stream=acquired; video.controls=false; video.srcObject=stream; await video.play();
    begin(token,'camera');
  } catch(e) { if (token === generation) { stop(); showError(errorMessage(e)); } }
  finally {clearTimeout(timer); $('start').disabled=false; $('start').innerHTML='Start camera <span aria-hidden="true">●</span>';}
}
async function openVideo(file) {
  if (!file) return;
  stop(); const token=generation;
  try {
    initPose(); videoUrl=URL.createObjectURL(file); video.srcObject=null; video.src=videoUrl; video.controls=true;
    await video.play();
    begin(token,'file');
  } catch(e) { if(token===generation){stop();showError('Could not play this video. Try an MP4 or WebM file in Chrome or Edge.');} }
}
function stop() {
  running=false; generation++; source=null;
  if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
  video.pause();video.srcObject=null;video.removeAttribute('src');video.load();video.controls=false;
  if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=null;
  ctx.clearRect(0,0,canvas.width,canvas.height);$('empty').hidden=false;$('stop').disabled=true;
  $('camera-status').textContent='CAMERA OFF';$('tracking').textContent='WAITING FOR INPUT';
  if('speechSynthesis' in window)speechSynthesis.cancel();
}
$('test-voice').addEventListener('click',()=>{ $('voice').checked=true; speakCue('Voice coach is ready. Let’s get moving.',true); });
$('voice').addEventListener('change',()=>{ if(!$('voice').checked){if('speechSynthesis' in window)speechSynthesis.cancel(); $('voice-status').textContent='Voice off';} else {speakCue('Voice coach is ready.',true);} });
$('start').addEventListener('click',start);$('stop').addEventListener('click',stop);$('reset').addEventListener('click',reset);
$('video-upload').addEventListener('change', event => {const file=event.target.files[0];event.target.value='';openVideo(file);});
video.addEventListener('seeking',()=>{if(running && source==='file') reset();});
video.addEventListener('ended',()=>{if(source==='file'){$('tracking').textContent='VIDEO COMPLETE';feedback('Video complete. Replay it or stop the session.');}});
$('exercise').addEventListener('change',()=>{$('tip').textContent=exercises[$('exercise').value].tip;reset();});
$('tip').textContent=exercises.squat.tip;
window.addEventListener('beforeunload',stop);
