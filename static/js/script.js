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
let stream, pose, running = false, busy = false, count = 0, phase = 'waiting', smooth = null, lastVoice = 0, generation = 0;
const video = $('video'), canvas = $('overlay'), ctx = canvas.getContext('2d');
function angle(a,b,c) {
  const u = Math.atan2(a.y-b.y,a.x-b.x), v = Math.atan2(c.y-b.y,c.x-b.x);
  let d = Math.abs((u-v)*180/Math.PI); return d > 180 ? 360-d : d;
}
function reset() {count=0; phase='waiting'; smooth=null; $('reps').textContent='00'; $('angle').textContent='—'; $('feedback').textContent=running ? 'Step into view to begin.' : 'Start the camera and step into view.';}
function feedback(message, speak=false) {
  $('feedback').textContent=message;
  if (speak && $('voice').checked && 'speechSynthesis' in window && Date.now()-lastVoice>9000) {
    speechSynthesis.cancel(); speechSynthesis.speak(new SpeechSynthesisUtterance(message)); lastVoice=Date.now();
  }
}
function onResults(results) {
  if (!running) return;
  canvas.width=video.videoWidth || 640; canvas.height=video.videoHeight || 480;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const lm=results.poseLandmarks, config=exercises[$('exercise').value];
  if (!lm) { $('tracking').textContent='NO PERSON DETECTED'; $('angle').textContent='—'; phase='waiting'; smooth=null; feedback('Step back until your body is visible.'); return; }
  const left=config.points, right=left.map(n=>n+1);
  const visibility = ids => Math.min(...ids.map(i=>lm[i].visibility ?? 0));
  const ids=visibility(left)>=visibility(right)?left:right;
  if (visibility(ids)<0.6) { $('tracking').textContent='MOVE INTO VIEW'; $('angle').textContent='—'; phase='waiting'; smooth=null; feedback('Keep the working joints visible to the camera.'); return; }
  $('tracking').textContent='POSE DETECTED';
  const value=angle(...ids.map(i=>lm[i])); smooth=smooth===null?value:0.75*smooth+0.25*value;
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
async function loop(token) { if (!running || token!==generation) return; if (!busy && video.readyState>=2) {busy=true;try {await pose.send({image:video});} catch(e){stop();feedback('Pose tracking stopped. Please try again.');console.error(e);return;} finally{busy=false;}} if(running && token===generation) requestAnimationFrame(()=>loop(token)); }
async function start() {
  $('start').disabled=true; $('start').textContent='Starting…';
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('Camera access needs localhost or HTTPS in a supported browser.');
    if (typeof Pose==='undefined') throw new Error('Pose library could not load. Check your internet connection and refresh.');
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user',width:{ideal:1280},height:{ideal:720}},audio:false});
    video.srcObject=stream; await video.play();
    if (!pose) {pose=new Pose({locateFile:file=>`https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}`});pose.setOptions({modelComplexity:1,smoothLandmarks:true,minDetectionConfidence:0.5,minTrackingConfidence:0.5});pose.onResults(onResults);}
    running=true;const token=++generation; $('empty').hidden=true; $('stop').disabled=false; $('camera-status').textContent='CAMERA ON'; $('tracking').textContent='LOOKING FOR YOU'; reset(); loop(token);
  } catch(e) {if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;feedback(e.message || 'Camera access failed. Check your browser permissions.');}
  finally {$('start').disabled=false;$('start').innerHTML='Start camera <span aria-hidden="true">●</span>';}
}
function stop() {running=false;generation++;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;ctx.clearRect(0,0,canvas.width,canvas.height);$('empty').hidden=false;$('stop').disabled=true;$('camera-status').textContent='CAMERA OFF';$('tracking').textContent='WAITING FOR CAMERA';if('speechSynthesis' in window)speechSynthesis.cancel();}
$('start').addEventListener('click',start);$('stop').addEventListener('click',stop);$('reset').addEventListener('click',reset);
$('exercise').addEventListener('change',()=>{$('tip').textContent=exercises[$('exercise').value].tip;reset();});
$('tip').textContent=exercises.squat.tip;
window.addEventListener('beforeunload',stop);
