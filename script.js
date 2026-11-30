// BEATPAD keeps pad descriptions, patterns, and sound types together in one relation.
const PALETTE = ['#FFADAD','#FFD6A5','#FDFFB6','#CAFFBF','#9BF6FF','#A0C4FF','#BDB2FF','#FFC6FF','#FFADAD','#FFD6A5','#FDFFB6','#CAFFBF','#9BF6FF','#A0C4FF','#BDB2FF','#FFC6FF'];
const instruments = [
  {id:'kick',name:'KICK',icon:'◉',kind:'kick',steps:[0,8]}, {id:'snare',name:'SNARE',icon:'◌',kind:'snare',steps:[4,12]},
  {id:'hat',name:'HI-HAT',icon:'⌁',kind:'hat',steps:[0,2,4,6,8,10,12,14]}, {id:'clap',name:'CLAP',icon:'✳',kind:'clap',steps:[4,12]},
  {id:'perc1',name:'PERC 1',icon:'⊙',kind:'perc',steps:[3,11]}, {id:'perc2',name:'PERC 2',icon:'◍',kind:'percHigh',steps:[6,14]},
  {id:'tom',name:'TOM',icon:'◒',kind:'tom',steps:[2,10]}, {id:'rim',name:'RIM',icon:'⌖',kind:'rim',steps:[7,15]},
  {id:'bass1',name:'BASS 1',icon:'∿',kind:'bass',steps:[0,6,8,14]}, {id:'bass2',name:'BASS 2',icon:'∾',kind:'bassDeep',steps:[0,4,8,12]},
  {id:'sub',name:'SUB',icon:'⌣',kind:'sub',steps:[0,8]}, {id:'growl',name:'GROWL',icon:'≋',kind:'growl',steps:[3,7,11,15]},
  {id:'synth1',name:'SYNTH 1',icon:'✧',kind:'synth',steps:[0,4,8,12]}, {id:'synth2',name:'SYNTH 2',icon:'✦',kind:'synthHigh',steps:[2,6,10,14]},
  {id:'chord',name:'CHORD',icon:'◇',kind:'chord',steps:[0,8]}, {id:'lead',name:'LEAD',icon:'↗',kind:'lead',steps:[4,7,12,15]}
].map((instrument,index)=>({...instrument,color:PALETTE[index],index}));

const activePads = new Set(); // Set membership prevents duplicate active pads.
const padGrid = document.querySelector('#padGrid');
const activeCount = document.querySelector('#activeCount');
const status = document.querySelector('.status');
const statusText = document.querySelector('#statusText');
const audioMessage = document.querySelector('#audioMessage');
const tempoInput = document.querySelector('#tempo');
const volumeInput = document.querySelector('#volume');
const bpmValue = document.querySelector('#bpmValue');
const volumeValue = document.querySelector('#volumeValue');
let audioContext = null;
let masterGain = null;
let isPlaying = false;
let schedulerTimer = null;
let nextStepTime = 0;
let currentStep = 0;
const lookaheadMs = 25;
const scheduleAheadSeconds = 0.1;
const NOTE_FREQUENCIES = [55,65.41,73.42,82.41,98,110,130.81,146.83,164.81,196,220,261.63,293.66,329.63,392,440];

function createPads(){
  instruments.forEach((instrument)=>{
    const button=document.createElement('button');
    button.type='button'; button.className='pad'; button.dataset.id=instrument.id; button.dataset.light=instrument.index;
    button.style.setProperty('--pad-color',instrument.color); button.setAttribute('aria-pressed','false');
    button.setAttribute('aria-label',`${instrument.name} loop, inactive`);
    button.innerHTML=`<span class="pad-top"><span class="pad-icon" aria-hidden="true">${instrument.icon}</span><span class="pad-number">${String(instrument.index+1).padStart(2,'0')}</span></span><span class="pad-name">${instrument.name}</span>`;
    button.addEventListener('click',()=>togglePad(instrument.id)); padGrid.append(button);
  });
}
async function ensureAudio(){
  if(!audioContext){
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass) throw new Error('Web Audio is not supported in this browser. Try a recent version of Chrome, Safari, or Firefox.');
    audioContext=new AudioContextClass(); masterGain=audioContext.createGain(); masterGain.gain.value=Number(volumeInput.value)/100; masterGain.connect(audioContext.destination);
  }
  if(audioContext.state==='suspended') await audioContext.resume();
  audioMessage.textContent=''; return audioContext;
}
function updateActiveCount(){activeCount.textContent=String(activePads.size).padStart(2,'0');}
function setPadVisual(id,enabled){
  const button=padGrid.querySelector(`[data-id="${id}"]`); if(!button)return;
  button.classList.toggle('active',enabled); button.setAttribute('aria-pressed',String(enabled));
  const instrument=instruments.find(item=>item.id===id); button.setAttribute('aria-label',`${instrument.name} loop, ${enabled?'active':'inactive'}`);
}
async function togglePad(id){
  const instrument=instruments.find(item=>item.id===id); if(!instrument)return;
  if(activePads.has(id)){activePads.delete(id);setPadVisual(id,false);updateActiveCount();return;}
  activePads.add(id);setPadVisual(id,true);updateActiveCount();
  if(!isPlaying){try{await ensureAudio();playPadSound(instrument,audioContext.currentTime+0.015,0.55);}catch(error){audioMessage.textContent=error.message;}}
}
function makeGain(time,peak,duration){const gain=audioContext.createGain();gain.gain.setValueAtTime(0.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(0.0002,peak),time+0.006);gain.gain.exponentialRampToValueAtTime(0.0001,time+duration);gain.connect(masterGain);return gain;}
function playTone(time,{frequency=220,type='sine',duration=.18,peak=.18,slideTo=null,filter=null,detune=0}={}){
  const oscillator=audioContext.createOscillator();const gain=makeGain(time,peak,duration);
  oscillator.type=type;oscillator.frequency.setValueAtTime(frequency,time);if(slideTo)oscillator.frequency.exponentialRampToValueAtTime(Math.max(1,slideTo),time+duration*.82);if(detune)oscillator.detune.setValueAtTime(detune,time);
  if(filter){const biquad=audioContext.createBiquadFilter();biquad.type=filter.type||'lowpass';biquad.frequency.setValueAtTime(filter.frequency,time);biquad.Q.value=filter.q||1;oscillator.connect(biquad);biquad.connect(gain);}else oscillator.connect(gain);
  oscillator.start(time);oscillator.stop(time+duration+.02);
}
function createNoiseBuffer(seconds){
  const frameCount=Math.max(1,Math.floor(audioContext.sampleRate*seconds));const buffer=audioContext.createBuffer(1,frameCount,audioContext.sampleRate);const data=buffer.getChannelData(0);
  for(let i=0;i<frameCount;i++)data[i]=Math.random()*2-1;return buffer;
}
function playNoise(time,{duration=.12,peak=.12,filterType='highpass',frequency=7000,q=.7,repeat=1,spacing=.025}={}){
  for(let n=0;n<repeat;n++){
    const start=time+n*spacing;const source=audioContext.createBufferSource();source.buffer=createNoiseBuffer(duration);
    const filter=audioContext.createBiquadFilter();filter.type=filterType;filter.frequency.setValueAtTime(frequency,start);filter.Q.value=q;
    const gain=makeGain(start,peak/(n===0?1:1.5),duration);source.connect(filter);filter.connect(gain);source.start(start);source.stop(start+duration+.01);
  }
}
function playPadSound(instrument,time,velocity=1){
  const f=NOTE_FREQUENCIES[instrument.index];const v=velocity;
  switch(instrument.kind){
    case'kick': playTone(time,{frequency:155,slideTo:45,type:'sine',duration:.32,peak:.52*v});break;
    case'snare': playNoise(time,{duration:.16,peak:.22*v,filterType:'bandpass',frequency:2100,q:.8});playTone(time,{frequency:185,slideTo:95,duration:.1,peak:.1*v});break;
    case'hat': playNoise(time,{duration:.045,peak:.105*v,filterType:'highpass',frequency:8500});break;
    case'clap': playNoise(time,{duration:.07,peak:.13*v,filterType:'bandpass',frequency:1500,repeat:3,spacing:.018});break;
    case'perc': playTone(time,{frequency:480,slideTo:210,type:'triangle',duration:.12,peak:.19*v});break;
    case'percHigh': playTone(time,{frequency:950,slideTo:410,type:'sine',duration:.08,peak:.16*v});break;
    case'tom': playTone(time,{frequency:190,slideTo:82,type:'sine',duration:.22,peak:.24*v});break;
    case'rim': playTone(time,{frequency:1450,slideTo:720,type:'square',duration:.045,peak:.12*v});break;
    case'bass': playTone(time,{frequency:82.41,slideTo:78,type:'square',duration:.25,peak:.17*v,filter:{frequency:600,q:2}});break;
    case'bassDeep': playTone(time,{frequency:65.41,slideTo:58,type:'triangle',duration:.3,peak:.2*v,filter:{frequency:380,q:1.5}});break;
    case'sub': playTone(time,{frequency:55,slideTo:48,type:'sine',duration:.35,peak:.24*v});break;
    case'growl': playTone(time,{frequency:82.41,slideTo:55,type:'sawtooth',duration:.22,peak:.13*v,filter:{type:'lowpass',frequency:520,q:5}});break;
    case'synth': playTone(time,{frequency:f, type:'triangle',duration:.24,peak:.13*v,filter:{frequency:1700,q:.8}});break;
    case'synthHigh': playTone(time,{frequency:f*1.25,type:'square',duration:.16,peak:.095*v,filter:{frequency:2200,q:1}});break;
    case'chord': [1,1.25,1.5].forEach((ratio)=>playTone(time,{frequency:196*ratio,type:'triangle',duration:.48,peak:.075*v,filter:{frequency:1500,q:.7}}));break;
    case'lead': playTone(time,{frequency:440,slideTo:660,type:'sawtooth',duration:.19,peak:.105*v,filter:{frequency:2600,q:1.2}});break;
  }
}
function getStepDuration(){return 60/Number(tempoInput.value)/4;}
function scheduleStep(step,time){
  instruments.forEach(instrument=>{if(activePads.has(instrument.id)&&instrument.steps.includes(step))playPadSound(instrument,time);});
  // A light playhead marker helps show that the sequencer is moving.
  const buttons=padGrid.querySelectorAll('.pad');buttons.forEach(button=>button.classList.toggle('step-flash',isPlaying&&step%4===0&&activePads.has(button.dataset.id)));
  window.setTimeout(()=>buttons.forEach(button=>button.classList.remove('step-flash')),70);
}
function scheduler(){
  if(!isPlaying||!audioContext)return;
  while(nextStepTime<audioContext.currentTime+scheduleAheadSeconds){
    scheduleStep(currentStep,nextStepTime);nextStepTime+=getStepDuration();currentStep=(currentStep+1)%16;
  }
}
async function startPlayback(){
  if(isPlaying)return;
  try{await ensureAudio();isPlaying=true;currentStep=0;nextStepTime=audioContext.currentTime+.05;schedulerTimer=window.setInterval(scheduler,lookaheadMs);scheduler();status.classList.add('playing');statusText.textContent='PLAYING';}
  catch(error){audioMessage.textContent=error.message;}
}
function stopPlayback(){
  isPlaying=false;if(schedulerTimer!==null){window.clearInterval(schedulerTimer);schedulerTimer=null;}
  status.classList.remove('playing');statusText.textContent='READY';padGrid.querySelectorAll('.step-flash').forEach(button=>button.classList.remove('step-flash'));
}
function clearAllPads(){stopPlayback();activePads.clear();instruments.forEach(instrument=>setPadVisual(instrument.id,false));updateActiveCount();}
function updateRangeFill(input){const min=Number(input.min),max=Number(input.max),percent=((Number(input.value)-min)/(max-min))*100;input.style.background=`linear-gradient(to right,#bdb2ff 0%,#bdb2ff ${percent}%,#e8e6eb ${percent}%,#e8e6eb 100%)`;}
tempoInput.addEventListener('input',()=>{bpmValue.textContent=tempoInput.value;updateRangeFill(tempoInput);});
volumeInput.addEventListener('input',()=>{volumeValue.textContent=volumeInput.value;updateRangeFill(volumeInput);if(masterGain&&audioContext)masterGain.gain.setTargetAtTime(Number(volumeInput.value)/100,audioContext.currentTime,.02);});
document.querySelector('#playButton').addEventListener('click',startPlayback);
document.querySelector('#stopButton').addEventListener('click',stopPlayback);
document.querySelector('#clearButton').addEventListener('click',clearAllPads);
createPads();updateActiveCount();updateRangeFill(tempoInput);updateRangeFill(volumeInput);
