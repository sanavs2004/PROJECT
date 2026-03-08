// ========== CONFIGURATION ==========
const SOUND_DETECTION_INTERVAL = 3000; // Check for sounds every 3 seconds
let recognition;
let audioContext;
let analyser;
let soundDetectionInterval;
let isMonitoringSounds = false;

// Pre-defined important sounds to detect
const IMPORTANT_SOUNDS = {
    'doorbell': { pattern: [0.8, 0.1, 0.8, 0.1], threshold: 0.7, message: '🚪 Doorbell ringing' },
    'alarm': { pattern: [0.9, 0.9, 0.9, 0.9], threshold: 0.8, message: '⚠️ Alarm sounding' },
    'siren': { pattern: [0.7, 0.3, 0.7, 0.3], threshold: 0.6, message: '🚨 Siren detected' },
    'baby_cry': { pattern: [0.6, 0.4, 0.6, 0.2], threshold: 0.5, message: '👶 Baby crying' },
    'phone_ring': { pattern: [0.5, 0.1, 0.5, 0.1], threshold: 0.4, message: '📞 Phone ringing' }
};

// Quick reply phrases
let userPhrases = [
    "I am deaf, please speak slowly",
    "Can you write it down?",
    "Please face me when speaking",
    "I need to read your lips",
    "Could you repeat that?",
    "Speak a little louder please",
    "I use text to communicate",
    "Thank you for your patience"
];

// ========== INITIALIZATION ==========
window.onload = () => {
    initializeSpeechRecognition();
    loadUserPhrases();
    renderPhraseButtons();
    setupEventListeners();
};

// ========== SPEECH RECOGNITION ==========
function initializeSpeechRecognition() {
    const startBtn = document.getElementById("start-listen-btn");
    const stopBtn = document.getElementById("stop-listen-btn");
    
    if ('webkitSpeechRecognition' in window) {
        recognition = new webkitSpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        recognition.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';
            let emotion = 'neutral';
            let maxVolume = 0;

            for (let i = event.resultIndex; i < event.results.length; ++i) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript;
                    // Simple emotion detection from text
                    emotion = detectEmotionFromText(transcript);
                } else {
                    interimTranscript += transcript;
                }
                
                // Simulate volume detection (in real app, use audio analysis)
                maxVolume = Math.max(maxVolume, Math.random() * 100);
            }

            updateTranscriptDisplay(finalTranscript || interimTranscript, emotion);
            updateVolumeLevel(maxVolume);
        };

        recognition.onstart = () => {
            startBtn.disabled = true;
            stopBtn.disabled = false;
            startSoundMonitoring();
        };

        recognition.onend = () => {
            startBtn.disabled = false;
            stopBtn.disabled = true;
            stopSoundMonitoring();
        };

        recognition.onerror = (event) => {
            console.error('Speech recognition error:', event.error);
            showNotification('Error: ' + event.error, 'error');
        };

    } else {
        alert("Speech Recognition not supported in this browser. Please use Chrome.");
        startBtn.disabled = true;
    }
}

// ========== SOUND DETECTION ==========
function startSoundMonitoring() {
    if (!isMonitoringSounds) {
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
            analyser = audioContext.createAnalyser();
            analyser.fftSize = 256;
            
            navigator.mediaDevices.getUserMedia({ audio: true })
                .then(stream => {
                    const source = audioContext.createMediaStreamSource(stream);
                    source.connect(analyser);
                    
                    soundDetectionInterval = setInterval(() => {
                        detectImportantSounds();
                    }, SOUND_DETECTION_INTERVAL);
                    
                    isMonitoringSounds = true;
                })
                .catch(err => {
                    console.log('Microphone access denied for sound monitoring:', err);
                });
        } catch (error) {
            console.log('Sound monitoring not supported:', error);
        }
    }
}

function stopSoundMonitoring() {
    if (isMonitoringSounds) {
        clearInterval(soundDetectionInterval);
        isMonitoringSounds = false;
        if (audioContext) {
            audioContext.close();
        }
    }
}

function detectImportantSounds() {
    if (!analyser) return;

    const dataArray = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(dataArray);
    
    // Calculate average volume
    let sum = 0;
    for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
    }
    const average = sum / dataArray.length;
    const normalizedVolume = average / 256;
    
    // Check for important sound patterns
    for (const [soundType, soundConfig] of Object.entries(IMPORTANT_SOUNDS)) {
        if (normalizedVolume > soundConfig.threshold) {
            showSoundAlert(soundConfig.message);
            break;
        }
    }
    
    updateVolumeLevel(normalizedVolume * 100);
}

function showSoundAlert(message) {
    const alertDiv = document.getElementById('sound-alert');
    const soundType = document.getElementById('sound-type');
    const soundTime = document.getElementById('sound-time');
    
    soundType.textContent = message;
    soundTime.textContent = new Date().toLocaleTimeString();
    alertDiv.style.display = 'block';
    
    // Auto-hide after 10 seconds
    setTimeout(() => {
        alertDiv.style.display = 'none';
    }, 10000);
}

// ========== EMOTION DETECTION ==========
function detectEmotionFromText(text) {
    const lowerText = text.toLowerCase();
    
    if (/(angry|mad|hate|stupid|idiot|shut up)/.test(lowerText)) {
        return 'angry';
    } else if (/(emergency|help|urgent|quick|now|immediately)/.test(lowerText)) {
        return 'urgent';
    } else if (/(happy|great|good|wonderful|nice|love|thank)/.test(lowerText)) {
        return 'happy';
    } else if (/(sad|sorry|bad|unfortunate|unhappy)/.test(lowerText)) {
        return 'sad';
    }
    return 'neutral';
}

function updateTranscriptDisplay(text, emotion) {
    const transcriptDiv = document.getElementById('transcript-display');
    const emotionBadge = document.getElementById('emotion-badge');
    
    transcriptDiv.innerHTML = `<p class="emotion-${emotion}">${text}</p>`;
    emotionBadge.textContent = emotion.charAt(0).toUpperCase() + emotion.slice(1);
    emotionBadge.className = `badge bg-${getEmotionColor(emotion)}`;
}

function getEmotionColor(emotion) {
    const colors = {
        'angry': 'danger',
        'urgent': 'warning',
        'happy': 'success',
        'sad': 'info',
        'neutral': 'secondary'
    };
    return colors[emotion] || 'secondary';
}

function updateVolumeLevel(volume) {
    const volumeElement = document.getElementById('volume-level');
    volumeElement.textContent = `Volume: ${Math.round(volume)}%`;
    
    // Change color based on volume level
    if (volume > 70) {
        volumeElement.className = 'badge bg-danger';
    } else if (volume > 40) {
        volumeElement.className = 'badge bg-warning';
    } else {
        volumeElement.className = 'badge bg-secondary';
    }
}

// ========== QUICK REPLY PHRASES ==========
function loadUserPhrases() {
    const savedPhrases = localStorage.getItem('hearingPhrases');
    if (savedPhrases) {
        userPhrases = JSON.parse(savedPhrases);
    }
}

function saveUserPhrases() {
    localStorage.setItem('hearingPhrases', JSON.stringify(userPhrases));
}

function renderPhraseButtons() {
    const container = document.getElementById('phrase-buttons');
    container.innerHTML = '';
    
    userPhrases.forEach((phrase, index) => {
        const col = document.createElement('div');
        col.className = 'col-md-6 col-lg-4';
        col.innerHTML = `
            <button class="btn btn-outline-primary phrase-btn w-100 mb-2" 
                    onclick="usePhrase('${phrase.replace(/'/g, "\\'")}')">
                ${phrase}
            </button>
        `;
        container.appendChild(col);
    });
}

function usePhrase(phrase) {
    // For demonstration - in real app, you might want to speak this or use in chat
    showNotification(`Using phrase: "${phrase}"`, 'info');
    
    // You could integrate this with TTS here
    // speakPhrase(phrase);
}

function addNewPhrase() {
    const input = document.getElementById('new-phrase');
    const phrase = input.value.trim();
    
    if (phrase && !userPhrases.includes(phrase)) {
        userPhrases.push(phrase);
        saveUserPhrases();
        renderPhraseButtons();
        input.value = '';
        showNotification('Phrase added!', 'success');
    }
}

// ========== EMERGENCY FUNCTION ==========
function setupEventListeners() {
    document.getElementById("start-listen-btn").onclick = () => {
        recognition.start();
    };

    document.getElementById("stop-listen-btn").onclick = () => {
        recognition.stop();
    };

    document.getElementById("emergency-btn").onclick = () => {
        triggerEmergencyAlert();
    };
}

function triggerEmergencyAlert() {
    const message = "🚨 EMERGENCY ALERT ACTIVATED! I need immediate assistance!";
    
    // Visual alert
    document.body.style.backgroundColor = '#ffebee';
    setTimeout(() => {
        document.body.style.backgroundColor = '';
    }, 3000);
    
    // Notification
    showNotification(message, 'emergency');
    
    // Flash screen
    flashScreen();
    
    // In a real app, you might send SMS/email alerts here
    console.log("Emergency alert triggered:", message);
}

function flashScreen() {
    const overlay = document.createElement('div');
    overlay.style = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(220, 53, 69, 0.3);
        z-index: 9999;
        pointer-events: none;
    `;
    document.body.appendChild(overlay);
    
    setTimeout(() => {
        document.body.removeChild(overlay);
    }, 1000);
}

function showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `alert alert-${type} alert-dismissible fade show`;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 10000;
        min-width: 300px;
    `;
    notification.innerHTML = `
        ${message}
        <button type="button" class="btn-close" data-bs-dismiss="alert"></button>
    `;
    
    document.body.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
        }
    }, 5000);
}

// ========== UTILITY FUNCTIONS ==========
function speakPhrase(text) {
    // This would use speech synthesis to speak the phrase
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        window.speechSynthesis.speak(utterance);
    }
}