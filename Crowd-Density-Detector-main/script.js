const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('densityStatus');
const voiceToggle = document.getElementById('voiceToggle');
const peopleDetailsList = document.getElementById('peopleDetails');

// Global Chart variables
let chart = null;
let crowdData = [];
let timeLabels = [];
let lastUpdateTime = Date.now();
let voiceEnabled = voiceToggle.checked;
let lastAnnouncement = "";

// Initialize logic
async function init() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true });
    video.srcObject = stream;
    
    video.onloadedmetadata = () => {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      initializeChart();
      runDetection();
    };
  } catch (err) {
    statusEl.textContent = "❌ Camera Error";
    console.error(err);
  }
}

// RESTORED: Logic from your first file to update the detailed list
function updatePeopleList(detections) {
  peopleDetailsList.innerHTML = "";
  let personIndex = 0;

  detections.forEach(pred => {
    if (pred.class === 'person') {
      personIndex++;
      // RESTORED: Precise coordinate logging (x, y, w, h)
      const [x, y, width, height] = pred.bbox.map(n => Math.round(n));
      const li = document.createElement('li');
      li.textContent = `Person #${personIndex}: (x: ${x}, y: ${y}, w: ${width}, h: ${height})`;
      peopleDetailsList.appendChild(li);
    }
  });

  if (personIndex === 0) {
    const li = document.createElement('li');
    li.textContent = "No people detected.";
    peopleDetailsList.appendChild(li);
  }
}

// RESTORED: Original density labeling logic
function updateDensityLabel(count) {
  let message = "";
  if (count === 0) {
    statusEl.textContent = '🚫 No people detected';
    statusEl.style.backgroundColor = '#616161';
    message = 'No one is here.';
  } else if (count === 1) {
    statusEl.textContent = '🟢 Low density';
    statusEl.style.backgroundColor = '#2e7d32';
    message = 'Low density detected.';
  } else if (count < 5) {
    statusEl.textContent = '🟡 Moderate density';
    statusEl.style.backgroundColor = '#fbc02d';
    message = 'Moderate crowd.';
  } else {
    statusEl.textContent = '🔴 Overcrowded';
    statusEl.style.backgroundColor = '#c62828';
    message = 'Warning: Overcrowded.';
  }
  // Optional: Speak function if you want the voice feedback back
  if (voiceEnabled && message !== lastAnnouncement) {
    const utterance = new SpeechSynthesisUtterance(message);
    speechSynthesis.speak(utterance);
    lastAnnouncement = message;
  }
}

async function runDetection() {
  const model = await cocoSsd.load();
  statusEl.textContent = '✅ Model Loaded';

  async function detectFrame() {
    const predictions = await model.detect(video);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    let personCount = 0;
    predictions.forEach(pred => {
      if (pred.class === 'person') {
        personCount++;
        const [x, y, width, height] = pred.bbox;

        // Visuals matching your blue shadow theme
        ctx.strokeStyle = '#4D79FF';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, width, height);

        // RESTORED: Mirrored text labeling logic
        ctx.save();
        ctx.fillStyle = '#4D79FF';
        ctx.font = 'bold 16px Roboto';
        let textX = x + width; 
        let textY = y > 10 ? y - 5 : 10;
        ctx.translate(textX, textY);
        ctx.scale(-1, 1);
        ctx.fillText('Person', 0, 0);
        ctx.restore();
      }
    });

    updateDensityLabel(personCount);
    updatePeopleList(predictions);

    if (Date.now() - lastUpdateTime >= 1000) {
      updateChart(personCount);
      lastUpdateTime = Date.now();
    }
    requestAnimationFrame(detectFrame);
  }
  detectFrame();
}

function initializeChart() {
  const chartCtx = document.getElementById('crowdChart').getContext('2d');
  chart = new Chart(chartCtx, {
    type: 'line',
    data: {
      labels: timeLabels,
      datasets: [{
        label: 'Crowd Count',
        data: crowdData,
        borderColor: '#4D79FF',
        backgroundColor: 'rgba(77, 121, 255, 0.1)',
        fill: true,
        tension: 0.3
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true, ticks: { stepSize: 1 } } }
    }
  });
}

function updateChart(personCount) {
  if (!chart) return;
  const timestamp = new Date().toLocaleTimeString().split(" ")[0];
  if (crowdData.length >= 60) {
    crowdData.shift();
    timeLabels.shift();
  }
  crowdData.push(personCount);
  timeLabels.push(timestamp);
  chart.update();
}

init();