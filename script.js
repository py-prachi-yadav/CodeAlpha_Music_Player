// Advanced Music Player Script
// Place audio files in a folder like /assets/audio/ or use File input to add local tracks.

// --- playlist initial sample (you can replace paths with your files) ---
const playlist = [
  // Example entries (replace these with your actual file paths or leave empty and add local files)
  { title: "Sample Track 1", artist: "Artist A", src: "assets/audio/sample1.mp3", cover: "assets/cover1.png" },
  { title: "Sample Track 2", artist: "Artist B", src: "assets/audio/sample2.mp3", cover: "assets/cover2.png" },
];

// --- DOM refs ---
const audio = document.getElementById('audio');
const playBtn = document.getElementById('play');
const prevBtn = document.getElementById('prev');
const nextBtn = document.getElementById('next');
const shuffleBtn = document.getElementById('shuffle');
const repeatBtn = document.getElementById('repeat');
const progress = document.getElementById('progress');
const currentTimeEl = document.getElementById('currentTime');
const durationEl = document.getElementById('duration');
const volumeEl = document.getElementById('volume');
const muteBtn = document.getElementById('mute');
const playlistEl = document.getElementById('playlist');
const titleEl = document.getElementById('title');
const artistEl = document.getElementById('artist');
const coverEl = document.getElementById('cover');
const fileInput = document.getElementById('fileInput');
const playlistCount = document.getElementById('playlist-count');
const visualizerCanvas = document.getElementById('visualizer');
const canvasCtx = visualizerCanvas.getContext('2d');

// --- state ---
let currentIndex = 0;
let isPlaying = false;
let shuffle = false;
let repeatMode = 'off'; // 'off', 'all', 'one'
let audioContext, analyser, sourceNode;
let tracks = [...playlist]; // working copy

// --- initialize ---
function init() {
  renderPlaylist();
  playlistCount.textContent = tracks.length;
  if (tracks.length) loadTrack(0, false);
  volumeEl.value = 0.8;
  audio.volume = 0.8;
  attachEvents();
  setupVisualizer();
}
init();

// --- render playlist ---
function renderPlaylist() {
  playlistEl.innerHTML = '';
  tracks.forEach((t, i) => {
    const li = document.createElement('li');
    li.className = 'track';
    if (i === currentIndex) li.classList.add('active');
    li.innerHTML = `
      <div class="meta">
        <div class="name">${t.title || 'Unknown'}</div>
        <div class="sub">${t.artist || 'Unknown artist'}</div>
      </div>
    `;
    li.onclick = () => { loadTrack(i); playAudio(); };
    playlistEl.appendChild(li);
  });
}

// --- load track ---
function loadTrack(index, play = true) {
  if (index < 0 || index >= tracks.length) return;
  currentIndex = index;
  const t = tracks[index];
  audio.src = t.src;
  titleEl.textContent = t.title || 'Unknown';
  artistEl.textContent = t.artist || '—';
  coverEl.src = t.cover || 'assets/cover-placeholder.png';
  highlightActive();
  if (play) playAudio();
}

// --- highlight active in playlist ---
function highlightActive() {
  [...playlistEl.children].forEach((li, i) => {
    li.classList.toggle('active', i === currentIndex);
  });
  playlistCount.textContent = tracks.length;
}

// --- play / pause ---
function playAudio() {
  audio.play().then(()=> {
    isPlaying = true;
    playBtn.textContent = '⏸';
    startVisualizer();
  }).catch(e=>{
    console.warn('Play prevented', e);
  });
}
function pauseAudio() {
  audio.pause();
  isPlaying = false;
  playBtn.textContent = '▶';
  stopVisualizer();
}
playBtn.addEventListener('click', ()=> isPlaying? pauseAudio(): playAudio());

// --- prev / next ---
prevBtn.addEventListener('click', prevTrack);
nextBtn.addEventListener('click', nextTrack);

function prevTrack(){
  if (audio.currentTime > 2) { audio.currentTime = 0; return; }
  if (shuffle) {
    currentIndex = Math.floor(Math.random()*tracks.length);
  } else {
    currentIndex = (currentIndex - 1 + tracks.length) % tracks.length;
  }
  loadTrack(currentIndex); playAudio();
}
function nextTrack(){
  if (repeatMode === 'one') { audio.currentTime = 0; playAudio(); return; }
  if (shuffle) {
    currentIndex = Math.floor(Math.random()*tracks.length);
  } else {
    currentIndex = (currentIndex + 1) % tracks.length;
  }
  // if repeat off and reached end, pause
  if (!shuffle && repeatMode === 'off' && currentIndex === 0 && audio.src && audio.ended) {
    pauseAudio(); return;
  }
  loadTrack(currentIndex); playAudio();
}

// --- audio time update ---
audio.addEventListener('timeupdate', ()=>{
  if (!audio.duration) return;
  const pct = (audio.currentTime / audio.duration) * 100;
  progress.value = pct;
  currentTimeEl.textContent = formatTime(audio.currentTime);
  durationEl.textContent = formatTime(audio.duration);
});

audio.addEventListener('ended', ()=>{
  if (repeatMode === 'one') { audio.currentTime = 0; playAudio(); }
  else if (shuffle || repeatMode === 'all') nextTrack();
  else { pauseAudio(); audio.currentTime = 0; }
});

progress.addEventListener('input', (e)=>{
  if (!audio.duration) return;
  const pct = e.target.value;
  audio.currentTime = (pct/100) * audio.duration;
});

// --- volume & mute ---
volumeEl.addEventListener('input', (e)=> {
  audio.volume = parseFloat(e.target.value);
});
muteBtn.addEventListener('click', ()=>{
  audio.muted = !audio.muted;
  muteBtn.textContent = audio.muted ? '🔇' : '🔊';
});

// --- shuffle / repeat ---
shuffleBtn.addEventListener('click', ()=>{
  shuffle = !shuffle;
  shuffleBtn.style.opacity = shuffle? '1' : '0.6';
});
repeatBtn.addEventListener('click', ()=>{
  if (repeatMode === 'off') repeatMode = 'all';
  else if (repeatMode === 'all') repeatMode = 'one';
  else repeatMode = 'off';
  repeatBtn.textContent = repeatMode === 'one' ? '🔂' : '🔁';
  repeatBtn.style.opacity = repeatMode === 'off' ? '0.6' : '1';
});

// --- add local files ---
fileInput.addEventListener('change', async (e) => {
  const files = [...e.target.files];
  await addFiles(files);
});

// drag & drop
document.addEventListener('dragover',(e)=> e.preventDefault());
document.addEventListener('drop', async (e)=>{
  e.preventDefault();
  const items = [...e.dataTransfer.files].filter(f => f.type.startsWith('audio/'));
  if (items.length) await addFiles(items);
});

async function addFiles(fileList){
  for (const f of fileList) {
    const url = URL.createObjectURL(f);
    tracks.push({
      title: f.name.replace(/\.[^/.]+$/, ""),
      artist: 'Local file',
      src: url,
      cover: 'assets/cover-placeholder.png'
    });
  }
  renderPlaylist();
  // if nothing loaded, load first
  if (!audio.src) loadTrack(0,false);
}

// --- helper: format time ---
function formatTime(sec){
  if (!sec || !isFinite(sec)) return '00:00';
  const m = Math.floor(sec/60);
  const s = Math.floor(sec%60);
  return `${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
}

// --- keyboard shortcuts ---
function attachEvents(){
  document.addEventListener('keydown', (e)=>{
    if (e.code === 'Space') { e.preventDefault(); isPlaying? pauseAudio() : playAudio(); }
    if (e.key === 'ArrowRight') { audio.currentTime += 5; }
    if (e.key === 'ArrowLeft') { audio.currentTime -= 5; }
    if (e.key === 'ArrowUp') { audio.volume = Math.min(1, audio.volume + 0.05); volumeEl.value = audio.volume; }
    if (e.key === 'ArrowDown') { audio.volume = Math.max(0, audio.volume - 0.05); volumeEl.value = audio.volume; }
    if (e.key.toLowerCase() === 'n') nextTrack();
    if (e.key.toLowerCase() === 'p') prevTrack();
    if (e.key.toLowerCase() === 's') { shuffle = !shuffle; shuffleBtn.style.opacity = shuffle? '1':'0.6'; }
    if (e.key.toLowerCase() === 'r') {
      if (repeatMode === 'off') repeatMode = 'all';
      else if (repeatMode === 'all') repeatMode = 'one';
      else repeatMode = 'off';
    }
  });
}

// --- Visualizer (Web Audio API) ---
function setupVisualizer() {
  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    sourceNode = audioContext.createMediaElementSource(audio);
    sourceNode.connect(analyser);
    analyser.connect(audioContext.destination);
  } catch(e){
    console.warn('Visualizer not available:', e);
  }
}

let visRunning = false;
function startVisualizer(){
  if (!analyser) return;
  if (audioContext.state === 'suspended') audioContext.resume();
  visRunning = true;
  drawVisualizer();
}
function stopVisualizer(){ visRunning = false; }

function drawVisualizer(){
  if (!visRunning) {
    canvasCtx.clearRect(0,0,visualizerCanvas.width, visualizerCanvas.height);
    return;
  }
  requestAnimationFrame(drawVisualizer);
  const bufferLength = analyser.frequencyBinCount;
  const dataArray = new Uint8Array(bufferLength);
  analyser.getByteFrequencyData(dataArray);

  const width = visualizerCanvas.width;
  const height = visualizerCanvas.height;
  canvasCtx.fillStyle = 'rgba(0,0,0,0)';
  canvasCtx.clearRect(0,0,width,height);

  const barWidth = (width / bufferLength) * 1.5;
  let x = 0;
  for (let i=0;i<bufferLength;i++){
    const v = dataArray[i] / 255.0;
    const h = v * height;
    const gradient = canvasCtx.createLinearGradient(0,0,0,height);
    gradient.addColorStop(0, '#9b8cff');
    gradient.addColorStop(1, '#4fb6ff');
    canvasCtx.fillStyle = gradient;
    canvasCtx.fillRect(x, height - h, barWidth, h);
    x += barWidth + 1;
  }
}

// --- initial playlist load of sample paths if present ---
function safeCheckAndLoad() {
  // If tracks entries refer to assets that don't exist (when you didn't add samples),
  // we keep the playlist but won't attempt to auto-play remote src until user adds files.
  if (tracks.length && tracks[0].src) {
    // Try to set first src, but don't autoplay in some browsers
    loadTrack(0,false);
  }
}
safeCheckAndLoad();