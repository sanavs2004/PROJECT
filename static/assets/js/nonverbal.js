

// ========== CONFIGURATION ==========
const TTS_API_URL = '/synthesize';
const ELEVEN_LABS_API_KEY = 'sk_8961d1650b936cbd8901ca0d134785e67f06016ccd071cf7';



// ========== STATE VARIABLES ==========
let emotionDetectionInterval;
let currentEmotion = "neutral";
let isCameraActive = false;
let faceDetector = null;
let objectDetector = null;
let isObjectDetectionRunning = false;
let objectDetectionInterval = null;
let isElevenLabsAvailable = true;

// Object to sentence database
const OBJECT_SENTENCES = {
    'bottle': [
        'Could you please pass me the bottle?',
        'Can you open this bottle for me?',
        'I need some water, please.',
        'Would you mind filling this bottle?'
    ],
    'cup': [
        'Could you pour me a drink, please?',
        'Can you pass me that cup?',
        'Would you mind washing this cup?',
        'I need a cup for my coffee.'
    ],
    'book': [
        'Could you hand me that book?',
        'Can you help me find this book?',
        'Would you read this to me?',
        'What page are we on?'
    ],
    'cell phone': [
        'Can you help me make a call?',
        'Could you dial this number for me?',
        'My phone battery is low, can you help?',
        'Would you show me how to send a text?'
    ],
    'chair': [
        'Could you pull out this chair for me?',
        'Can you help me move this chair?',
        'Is this seat taken?',
        'Would you mind adjusting this chair?'
    ],
    'keyboard': [
        'Can you help me type something?',
        'Could you press the enter key for me?',
        'Would you show me how to use this?',
        'My keyboard isn\'t working, can you help?'
    ],
    'mouse': [
        'Can you click on that for me?',
        'Could you help me navigate this?',
        'Would you show me how to use this mouse?',
        'My cursor is stuck, can you help?'
    ],
    'remote': [
        'Could you change the channel, please?',
        'Can you turn up the volume?',
        'Would you pass me the remote?',
        'The batteries are dead, can you help?'
    ],
    'scissors': [
        'Could you cut this for me?',
        'Can you hand me the scissors?',
        'Would you open this package for me?',
        'Be careful with these scissors.'
    ],
    'teddy bear': [
        'Could you hand me my teddy bear?',
        'Can you help me find my bear?',
        'Would you play with me?',
        'My bear needs a hug.'
    ],
    'toothbrush': [
        'Can you help me brush my teeth?',
        'Could you get my toothbrush?',
        'Where is the toothpaste?',
        'I need to brush my teeth.'
    ],
    'vase': [
        'Could you fill this vase with water?',
        'Can you hand me that vase?',
        'Would you arrange these flowers?',
        'Be careful, this vase is fragile.'
    ],
    // Default fallback for any other objects
    'default': [
        'Could you help me with this?',
        'What is this used for?',
        'Can you show me how this works?',
        'I need assistance with this.'
    ]
};

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', function() {
    console.log("Initializing Background Emotion Detection...");
    setupEventListeners();
    initBackgroundEmotionDetection();
    initObjectDetection();
    renderQuickPhrases();
    renderSuggestions();
    loadEmailJS();
    clearExistingGuardianInfo(); // Add this line
    // loadGuardianInfo(); // Add this line
});

// ========== SETUP EVENT LISTENERS ==========
function setupEventListeners() {
    document.getElementById('speak-btn').addEventListener('click', onSpeakButtonClick);
    document.getElementById('emergency-btn').addEventListener('click', triggerEmergencyAlert);
    document.getElementById('start-object-btn').addEventListener('click', showObjectDetectionScreen);
    document.getElementById('close-object-screen').addEventListener('click', hideObjectDetectionScreen);
    document.getElementById('image-upload').addEventListener('change', handleImageUpload);
    document.getElementById('back-home-btn').addEventListener('click', goBackHome);
    document.getElementById('btnResetPhrases').addEventListener('click', resetPhrases);
}

// ========== BACKGROUND EMOTION DETECTION ==========
async function initBackgroundEmotionDetection() {
    const video = document.getElementById('hidden-webcam');
    
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { width: 160, height: 120, facingMode: 'user' } 
        });
        
        video.srcObject = stream;
        isCameraActive = true;
        
        video.onloadedmetadata = async function() {
            const modelLoaded = await loadFaceModel();
            if (modelLoaded) {
                startEmotionDetection(video);
                setupPermissionHandler();
            }
        };
        
    } catch (error) {
        console.error("Background camera access error:", error);
    }
}

async function loadFaceModel() {
    try {
        faceDetector = await blazeface.load();
        return true;
    } catch (error) {
        console.error("Error loading model:", error);
        return false;
    }
}

function startEmotionDetection(videoEl) {
    if (emotionDetectionInterval) clearInterval(emotionDetectionInterval);
    emotionDetectionInterval = setInterval(async () => {
        if (isCameraActive && faceDetector) await detectBackgroundEmotions(videoEl);
    }, 2000);
}

async function detectBackgroundEmotions(videoEl) {
    try {
        const predictions = await faceDetector.estimateFaces(videoEl, false);
        if (predictions.length > 0) {
            const face = predictions[0];
            const detectedEmotion = detectEmotionFromFacialFeatures(face);
            currentEmotion = detectedEmotion;
            
            // Update emotion display on screen
            const emotionDisplay = document.getElementById('current-emotion-display');
            if (emotionDisplay) {
                emotionDisplay.textContent = detectedEmotion;
                emotionDisplay.className = `emotion-display ${detectedEmotion}`;
            }
        } else {
            currentEmotion = "neutral";
            const emotionDisplay = document.getElementById('current-emotion-display');
            if (emotionDisplay) {
                emotionDisplay.textContent = "neutral";
                emotionDisplay.className = 'emotion-display neutral';
            }
        }
    } catch (error) {
        console.error("Background emotion detection error:", error);
    }
}

function detectEmotionFromFacialFeatures(face) {
    if (!face.landmarks || face.landmarks.length < 4) return "neutral";
    const landmarks = face.landmarks;
    const mouthOpenness = calculateMouthOpenness(landmarks);
    const eyebrowPosition = calculateEyebrowPosition(landmarks);
    const eyeOpenness = calculateEyeOpenness(landmarks);
    
    if (mouthOpenness > 0.3) return "surprised";
    if (mouthOpenness > 0.15 && eyebrowPosition > 0) return "happy";
    if (eyebrowPosition < -0.1 && eyeOpenness < 0.2) return "sad";
    if (eyebrowPosition < -0.2 && mouthOpenness < 0.1) return "angry";
    return "neutral";
}

function calculateEyeOpenness(landmarks) {
    if (landmarks.length >= 6) {
        const leftEyeHeight = Math.abs(landmarks[1][1] - landmarks[5][1]);
        const rightEyeHeight = Math.abs(landmarks[2][1] - landmarks[4][1]);
        return (leftEyeHeight + rightEyeHeight) / 100;
    }
    return 0;
}

function calculateMouthOpenness(landmarks) {
    if (landmarks.length >= 4) {
        const mouthHeight = Math.abs(landmarks[3][1] - landmarks[2][1]);
        return mouthHeight / 80;
    }
    return 0;
}

function calculateEyebrowPosition(landmarks) {
    if (landmarks.length >= 6) {
        const eyebrowAvg = (landmarks[3][1] + landmarks[4][1]) / 2;
        const eyeAvg = (landmarks[1][1] + landmarks[2][1]) / 2;
        return (eyebrowAvg - eyeAvg) / 40;
    }
    return 0;
}

function setupPermissionHandler() {
    const indicator = document.createElement('div');
    indicator.innerHTML = '🎭 Emotion detection active';
    indicator.style.cssText = 'position: fixed; bottom: 10px; right: 10px; background: #28a745; color: white; padding: 5px 10px; border-radius: 15px; font-size: 12px; z-index: 1000;';
    indicator.id = 'emotion-indicator';
    document.body.appendChild(indicator);
}

// ========== OBJECT DETECTION FUNCTIONS ==========
function showObjectDetectionScreen() {
    const screen = document.getElementById('object-detection-screen');
    screen.style.display = 'flex';
    startObjectDetection();
}

function hideObjectDetectionScreen() {
    const screen = document.getElementById('object-detection-screen');
    screen.style.display = 'none';
    stopObjectDetection();
}

async function startObjectDetection() {
    console.log("🎥 Starting object detection...");
    
    if (!objectDetector) {
        try {
            objectDetector = await cocoSsd.load();
        } catch (error) {
            alert("Object detection failed to load");
            hideObjectDetectionScreen();
            return;
        }
    }

    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { width: 640, height: 480, facingMode: 'user' } 
        });
        
        const processingVideo = document.createElement('video');
        processingVideo.srcObject = stream;
        processingVideo.autoplay = true;
        processingVideo.playsInline = true;
        
        processingVideo.onloadedmetadata = () => {
            isObjectDetectionRunning = true;
            objectDetectionInterval = setInterval(async () => {
                if (isObjectDetectionRunning) await detectAndDrawObjects(processingVideo);
            }, 1000);
        };
        
    } catch (error) {
        alert("Could not access camera for object detection");
        hideObjectDetectionScreen();
    }
}

function stopObjectDetection() {
    isObjectDetectionRunning = false;
    const objectCanvas = document.getElementById('object-canvas');
    const objectCtx = objectCanvas.getContext('2d');
    objectCtx.clearRect(0, 0, objectCanvas.width, objectCanvas.height);
    document.getElementById('object-list').innerHTML = '<p style="color: #666; margin: 0;">No objects detected yet...</p>';
    document.getElementById('sentence-section').style.display = 'none';
    
    if (objectDetectionInterval) clearInterval(objectDetectionInterval);
    document.querySelectorAll('video').forEach(video => {
        if (video.srcObject) video.srcObject.getTracks().forEach(track => track.stop());
    });
}

async function detectAndDrawObjects(video) {
    if (video.readyState < 2) return;
    
    try {
        const objectCanvas = document.getElementById('object-canvas');
        const objectCtx = objectCanvas.getContext('2d');
        const objectList = document.getElementById('object-list');
        
        objectCtx.clearRect(0, 0, objectCanvas.width, objectCanvas.height);
        objectCtx.drawImage(video, 0, 0, objectCanvas.width, objectCanvas.height);
        
        const predictions = await objectDetector.detect(video);
        objectList.innerHTML = '';
        
        if (predictions.length > 0) {
            let detectedObjects = [];
            predictions.forEach(prediction => {
                if (prediction.score > 0.5) {
                    const [x, y, width, height] = prediction.bbox;
                    const label = `${prediction.class} (${Math.round(prediction.score * 100)}%)`;
                    
                    objectCtx.strokeStyle = '#00ff00';
                    objectCtx.lineWidth = 3;
                    objectCtx.strokeRect(x, y, width, height);
                    
                    objectCtx.fillStyle = '#00ff00';
                    objectCtx.fillRect(x, y - 25, objectCtx.measureText(label).width + 10, 25);
                    
                    objectCtx.fillStyle = '#000';
                    objectCtx.font = '16px Arial';
                    objectCtx.fillText(label, x + 5, y - 8);
                    
                    detectedObjects.push(prediction.class.toLowerCase());
                    
                    const objectItem = document.createElement('div');
                    objectItem.style.cssText = 'background: #e8f5e8; padding: 8px; margin: 5px; border-radius: 5px; border-left: 4px solid #28a745;';
                    objectItem.textContent = `✅ ${prediction.class} (${Math.round(prediction.score * 100)}% confidence)`;
                    objectList.appendChild(objectItem);
                }
            });
            
            if (detectedObjects.length > 0) showPredictedSentences(detectedObjects[0]);
        } else {
            objectList.innerHTML = '<div style="background: #fff3cd; padding: 10px; border-radius: 5px; border-left: 4px solid #ffc107;">🔍 No objects detected. Try moving closer or pointing different objects.</div>';
            document.getElementById('sentence-section').style.display = 'none';
        }
    } catch (error) {
        document.getElementById('object-list').innerHTML = '<div style="background: #f8d7da; padding: 10px; border-radius: 5px; border-left: 4px solid #dc3545;">❌ Detection error. Please try again.</div>';
    }
}

function showPredictedSentences(objectName) {
    const sentenceSection = document.getElementById('sentence-section');
    const sentenceButtons = document.getElementById('sentence-buttons');
    
    // Get sentences for the detected object or use default ones
    const sentences = OBJECT_SENTENCES[objectName] || OBJECT_SENTENCES['default'];
    
    sentenceButtons.innerHTML = '';
    sentences.forEach((sentence) => {
        const button = document.createElement('button');
        button.style.cssText = 'background: #28a745; color: white; border: none; padding: 12px; margin: 5px; border-radius: 8px; cursor: pointer; font-size: 14px;';
        button.textContent = sentence;
        button.onclick = () => {
            document.getElementById('user-text').value = sentence;
            hideObjectDetectionScreen();
            // AUTO-SPEAK THE SELECTED SENTENCE
            setTimeout(() => {
                onSpeakButtonClick();
            }, 300); // Small delay to ensure screen is closed
        };
        sentenceButtons.appendChild(button);
    });
    
    sentenceSection.style.display = 'block';
}

// ========== TTS FUNCTIONS ==========
async function onSpeakButtonClick() {
    const text = document.getElementById('user-text').value.trim();
    if (!text) {
        alert("Please enter text first!");
        return;
    }

    // Show speaking indicator
    const speakBtn = document.getElementById('speak-btn');
    const originalText = speakBtn.textContent;
    speakBtn.textContent = "🔊 Speaking...";
    speakBtn.disabled = true;

    try {
        await speakWithEmotion(text, currentEmotion);
        addToHistory(text);
    } catch (error) {
        console.error("Speaking error:", error);
        // Fallback to browser TTS if ElevenLabs fails
        fallbackTTS(text, currentEmotion);
    } finally {
        // Restore button after a delay
        setTimeout(() => {
            speakBtn.textContent = originalText;
            speakBtn.disabled = false;
        }, 1000);
    }
}

async function speakWithEmotion(text, emotion) {
    // If ElevenLabs is not available (due to previous errors), use fallback
    if (!isElevenLabsAvailable) {
        fallbackTTS(text, emotion);
        return;
    }

    const EMOTION_TO_VOICE = {
        'happy': 'pNInz6obpgDQGcFmaJgB', 
        'sad': 'EXAVITQu4vr4xnSDxMaL',
        'angry': 'TxGEqnHWrfWFTfGW9XjX', 
        'surprised': 'MF3mGyEYCl7XYWbV9V6O',
        'fearful': 'EXAVITQu4vr4xnSDxMaL', 
        'neutral': 'pNInz6obpgDQGcFmaJgB'
    };

    const voiceId = EMOTION_TO_VOICE[emotion] || EMOTION_TO_VOICE.neutral;

    try {
        console.log("Using ElevenLabs TTS with voice:", voiceId);
        
        const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
            method: 'POST',
            headers: {
                'Accept': 'audio/mpeg', 
                'Content-Type': 'application/json',
                'xi-api-key': ELEVEN_LABS_API_KEY
            },
            body: JSON.stringify({ 
                text: text, 
                model_id: "eleven_monolingual_v1", 
                voice_settings: { 
                    stability: 0.4, 
                    similarity_boost: 0.7 
                } 
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            console.error("ElevenLabs API error:", errorData);
            
            // If it's an authentication error, disable ElevenLabs for this session
            if (response.status === 401 || response.status === 403) {
                isElevenLabsAvailable = false;
                console.warn("ElevenLabs authentication failed. Switching to browser TTS.");
            }
            
            throw new Error(`API error: ${response.status} - ${errorData.detail || 'Unknown error'}`);
        }
        
        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        
        // Create audio element if it doesn't exist
        let audioElement = document.getElementById('emotional-audio');
        if (!audioElement) {
            audioElement = document.createElement('audio');
            audioElement.id = 'emotional-audio';
            audioElement.style.display = 'none';
            document.body.appendChild(audioElement);
        }
        
        audioElement.src = audioUrl;
        
        // Play the audio
await new Promise((resolve, reject) => {
    audioElement.onended = resolve;
    audioElement.onerror = reject;
    audioElement.play().catch(reject);
});

        
    } catch (error) {
        console.error("ElevenLabs TTS error:", error);
        
        // If ElevenLabs fails, fall back to browser TTS
        isElevenLabsAvailable = false;
        fallbackTTS(text, emotion);
        
        // Show a message if this is the first failure
        if (isElevenLabsAvailable === false) {
            setTimeout(() => {
                alert("ElevenLabs TTS is not available. Using browser text-to-speech instead.");
            }, 500);
        }
    }
}

function fallbackTTS(text, emotion) {
    if (!('speechSynthesis' in window)) {
        alert("Text-to-speech is not supported in this browser.");
        return;
    }
    
    // Stop any ongoing speech
    window.speechSynthesis.cancel();
    
    const utterance = new SpeechSynthesisUtterance(text);
    
    // Adjust speech parameters based on emotion
    const emotionSettings = {
        'happy': { rate: 1.2, pitch: 1.1, volume: 1.0 }, 
        'sad': { rate: 0.8, pitch: 0.9, volume: 0.9 },
        'angry': { rate: 0.9, pitch: 0.8, volume: 1.1 }, 
        'surprised': { rate: 1.3, pitch: 1.4, volume: 1.0 },
        'fearful': { rate: 1.1, pitch: 1.2, volume: 0.8 }, 
        'neutral': { rate: 1.0, pitch: 1.0, volume: 1.0 }
    };
    
    const settings = emotionSettings[emotion] || emotionSettings.neutral;
    utterance.rate = settings.rate;
    utterance.pitch = settings.pitch;
    utterance.volume = settings.volume;
    
    // Try to use a pleasant voice if available
    const voices = window.speechSynthesis.getVoices();
    const preferredVoices = voices.filter(voice => 
        voice.lang.includes('en') && 
        (voice.name.includes('Google') || voice.name.includes('Samantha') || voice.name.includes('Alex'))
    );
    
    if (preferredVoices.length > 0) {
        utterance.voice = preferredVoices[0];
    }
    
    window.speechSynthesis.speak(utterance);
}

// Initialize speech synthesis voices when they become available
if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = function() {
        console.log("Voices loaded:", window.speechSynthesis.getVoices().length);
    };
}

// ========== IMAGE UPLOAD FUNCTIONALITY ==========
function handleImageUpload(event) {
    const file = event.target.files[0];
    if (file && file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = function(e) {
            const preview = document.getElementById('image-preview');
            const previewContainer = document.getElementById('uploaded-image-preview');
            
            preview.src = e.target.result;
            previewContainer.style.display = 'block';
        };
        reader.readAsDataURL(file);
    }
}

async function initObjectDetection() {
    try {
        console.log("Loading object detection model...");
        objectDetector = await cocoSsd.load();
        console.log("✅ Object detection model loaded for both webcam and images!");
        return true;
    } catch (error) {
        console.error("❌ Error loading object model:", error);
        return false;
    }
}

function clearImage() {
    document.getElementById('image-upload').value = '';
    document.getElementById('uploaded-image-preview').style.display = 'none';
    document.getElementById('image-preview').src = '';
}

async function detectObjectsFromImage() {
    const image = document.getElementById('image-preview');
    if (!image.src || image.src === '') {
        alert("Please upload an image first!");
        return;
    }

    // Show loading state
    const detectBtn = document.querySelector('button[onclick="detectObjectsFromImage()"]');
    const originalText = detectBtn.textContent;
    detectBtn.textContent = "⏳ Detecting...";
    detectBtn.disabled = true;

    try {
        // Ensure object detector is loaded
        if (!objectDetector) {
            objectDetector = await cocoSsd.load();
        }

        // Create new image element for processing
        const img = new Image();
        
        img.onload = async function() {
            try {
                console.log("Detecting objects in uploaded image...");
                
                // Detect objects in the uploaded image
                const predictions = await objectDetector.detect(img);
                console.log("Predictions:", predictions);
                
                if (predictions.length > 0) {
                    showImageDetectionResults(predictions, img);
                } else {
                    // Show no objects detected
                    const modal = document.createElement('div');
                    modal.style.cssText = `
                        position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
                        background: rgba(0,0,0,0.9); z-index: 10000; 
                        display: flex; justify-content: center; align-items: center;
                    `;
                    
                    const resultsDiv = document.createElement('div');
                    resultsDiv.style.cssText = `
                        background: white; padding: 30px; border-radius: 15px; 
                        text-align: center; max-width: 400px;
                    `;
                    
                    resultsDiv.innerHTML = `
                        <h3 style="color: #dc3545; margin-bottom: 15px;">🔍 No Objects Detected</h3>
                        <p>No objects were detected in this image. Please try:</p>
                        <ul style="text-align: left; margin: 15px 0;">
                            <li>A clearer image with better lighting</li>
                            <li>An image with common objects (cup, phone, book, etc.)</li>
                            <li>An image where objects are clearly visible</li>
                        </ul>
                        <button onclick="document.body.removeChild(this.parentElement.parentElement)" 
                                style="background: #dc3545; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer;">
                            Try Another Image
                        </button>
                    `;
                    
                    modal.appendChild(resultsDiv);
                    document.body.appendChild(modal);
                }
                
            } catch (error) {
                console.error("Detection error:", error);
                alert("Error detecting objects: " + error.message);
            } finally {
                // Restore button
                detectBtn.textContent = originalText;
                detectBtn.disabled = false;
            }
        };
        
        img.onerror = function() {
            alert("Error loading image. Please try another image file.");
            detectBtn.textContent = originalText;
            detectBtn.disabled = false;
        };
        
        img.src = image.src;
        
    } catch (error) {
        console.error("Image detection error:", error);
        alert("Error detecting objects in image. Please try another image.");
        detectBtn.textContent = originalText;
        detectBtn.disabled = false;
    }
}

function showImageDetectionResults(predictions, originalImage) {
    // Create a modal for image detection results
    const modal = document.createElement('div');
    modal.style.cssText = `
        position: fixed; top: 0; left: 0; width: 100%; height: 100%; 
        background: rgba(0,0,0,0.9); z-index: 10000; 
        display: flex; justify-content: center; align-items: center;
    `;
    
    const resultsDiv = document.createElement('div');
    resultsDiv.style.cssText = `
        background: white; padding: 25px; border-radius: 15px; 
        max-width: 90%; max-height: 90%; overflow-y: auto;
        text-align: center;
    `;
    
    resultsDiv.innerHTML = '<h3 style="color: #28a745; margin-bottom: 15px;">✅ Objects Detected</h3>';
    
    // Create canvas with bounding boxes
    const resultCanvas = document.createElement('canvas');
    resultCanvas.width = Math.min(originalImage.width, 800); // Limit size for display
    resultCanvas.height = Math.min(originalImage.height, 600);
    const resultCtx = resultCanvas.getContext('2d');
    
    // Scale and draw original image
    const scale = Math.min(800 / originalImage.width, 600 / originalImage.height, 1);
    resultCanvas.width = originalImage.width * scale;
    resultCanvas.height = originalImage.height * scale;
    
    resultCtx.drawImage(originalImage, 0, 0, resultCanvas.width, resultCanvas.height);
    
    let detectedObjects = [];
    
    // Draw bounding boxes
    predictions.forEach(prediction => {
        if (prediction.score > 0.5) {
            const [x, y, width, height] = prediction.bbox.map(val => val * scale);
            const label = `${prediction.class} (${Math.round(prediction.score * 100)}%)`;
            
            resultCtx.strokeStyle = '#00ff00';
            resultCtx.lineWidth = 3;
            resultCtx.strokeRect(x, y, width, height);
            
            resultCtx.fillStyle = '#00ff00';
            const textWidth = resultCtx.measureText(label).width;
            resultCtx.fillRect(x, y - 25, textWidth + 10, 25);
            
            resultCtx.fillStyle = '#000';
            resultCtx.font = '14px Arial';
            resultCtx.fillText(label, x + 5, y - 8);
            
            detectedObjects.push({
                name: prediction.class.toLowerCase(),
                confidence: Math.round(prediction.score * 100)
            });
        }
    });
    
    // Show detected objects list
    if (detectedObjects.length > 0) {
        const objectList = document.createElement('div');
        objectList.innerHTML = '<h4>📋 Detected Objects:</h4>';
        objectList.style.margin = '15px 0';
        
        detectedObjects.forEach(obj => {
            objectList.innerHTML += `
                <div style="background: #e8f5e8; padding: 10px; margin: 8px; border-radius: 8px; border-left: 4px solid #28a745;">
                    ✅ <strong>${obj.name}</strong> (${obj.confidence}% confidence)
                </div>
            `;
        });
        
        resultsDiv.appendChild(objectList);
        
        // Show sentence suggestions for the most confident object
        const mainObject = detectedObjects[0].name;
        const sentences = OBJECT_SENTENCES[mainObject] || [
            `I see this ${mainObject}`,
            `What is this ${mainObject}?`,
            `I need help with this ${mainObject}`
        ];
        
        const sentenceSection = document.createElement('div');
        sentenceSection.innerHTML = '<h4>💬 Suggested Sentences:</h4>';
        const sentenceButtons = document.createElement('div');
        sentenceButtons.style.cssText = 'display: grid; grid-template-columns: 1fr; gap: 10px; margin: 15px 0;';
        
        sentences.forEach(sentence => {
            const button = document.createElement('button');
            button.textContent = sentence;
            button.style.cssText = 'background: #28a745; color: white; border: none; padding: 12px; border-radius: 8px; cursor: pointer; font-size: 14px;';
            button.onclick = function() {
                document.getElementById('user-text').value = sentence;
                document.body.removeChild(modal);
                // AUTO-SPEAK THE SELECTED SENTENCE
                setTimeout(() => {
                    onSpeakButtonClick();
                }, 300); // Small delay to ensure modal is closed
            };
            sentenceButtons.appendChild(button);
        });
        
        sentenceSection.appendChild(sentenceButtons);
        resultsDiv.appendChild(sentenceSection);
    }
    
    // Add canvas to results
    resultsDiv.appendChild(resultCanvas);
    resultCanvas.style.margin = '15px 0';
    resultCanvas.style.border = '2px solid #007bff';
    resultCanvas.style.borderRadius = '8px';
    resultCanvas.style.maxWidth = '100%';
    resultCanvas.style.height = 'auto';
    
    // Add close button
    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕ Close';
    closeBtn.style.cssText = 'background: #6c757d; color: white; border: none; padding: 10px 20px; border-radius: 5px; cursor: pointer; margin-top: 15px;';
    closeBtn.onclick = function() {
        document.body.removeChild(modal);
    };
    
    resultsDiv.appendChild(closeBtn);
    modal.appendChild(resultsDiv);
    document.body.appendChild(modal);
}

// ========== EMAILJS CONFIGURATION ==========
const EMAILJS_PUBLIC_KEY = 'Ql2ElP3m_ay5UBl1p'; // Your Public Key
const EMAILJS_SERVICE_ID = "service_p3ewsdq";
const EMAILJS_TEMPLATE_ID = "template_legcxgi"; // Use your correct template ID

// ========== EMAILJS FUNCTIONS ==========
function loadEmailJS() {
    // Load EmailJS script if not already loaded
    if (typeof emailjs === 'undefined') {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/emailjs-com@3.2.0/dist/email.min.js';
        script.onload = function() {
            emailjs.init(EMAILJS_PUBLIC_KEY);
            console.log("EmailJS loaded successfully with Public Key:", EMAILJS_PUBLIC_KEY);
        };
        document.head.appendChild(script);
    } else {
        emailjs.init(EMAILJS_PUBLIC_KEY);
        console.log("EmailJS initialized with Public Key:", EMAILJS_PUBLIC_KEY);
    }
}

// Initialize EmailJS
loadEmailJS();

async function sendEmergencyEmail() {
    try {
        // Get guardian information from your form
        const guardianName = document.getElementById('guardian-name').value;
        const guardianEmail = document.getElementById('guardian-email').value;
        const userLocation = document.getElementById('user-location').value;
        
        // Validate required fields
        if (!guardianName || !guardianEmail) {
            alert("Please set up guardian information first!");
            return;
        }
        
        // Create template parameters that match your EmailJS template
        const templateParams = {
            title: "EMERGENCY ALERT",
            name: guardianName,
            message: `Emergency! I need help immediately! Location: ${userLocation || 'Not specified'}. Time: ${new Date().toLocaleString()}`,
            email: guardianEmail
        };
        
        console.log("Sending email with params:", templateParams);
        
        // Send email using EmailJS
        const response = await emailjs.send(
            EMAILJS_SERVICE_ID,
            EMAILJS_TEMPLATE_ID,
            templateParams
        );
        
        console.log('Emergency email sent successfully', response);
        alert('Emergency alert sent successfully to ' + guardianEmail + '!');
        
    } catch (error) {
        console.error('Failed to send emergency email:', error);
        alert('Failed to send emergency alert. Error: ' + (error.text || error.message));
    }
}

function testEmail() {
    const guardianName = document.getElementById('guardian-name').value;
    const guardianEmail = document.getElementById('guardian-email').value;
    
    if (!guardianName || !guardianEmail) {
        alert("Please set up guardian information first!");
        return;
    }
    
    if (confirm("Send a test email to " + guardianEmail + "?")) {
        const templateParams = {
            title: "TEST ALERT",
            name: guardianName,
            message: 'TEST MESSAGE: This is a test message from the Nonverbal Communication App.',
            email: guardianEmail
        };
        
        emailjs.send(EMAILJS_SERVICE_ID, EMAILJS_TEMPLATE_ID, templateParams)
            .then(function(response) {
                console.log('Test email sent successfully', response);
                alert('Test email sent successfully! Check your inbox.');
            }, function(error) {
                console.error('Failed to send test email:', error);
                alert('Failed to send test email. Error: ' + (error.text || error.message));
            });
    }
}

// Make sure to call this function when your emergency button is clicked
document.getElementById('emergencyBtn').addEventListener('click', sendEmergencyEmail);

// ========== EMERGENCY ALERT FUNCTION ==========
async function triggerEmergencyAlert() {
    if (confirm("Send emergency alert to your guardian?")) {
        const emergencyText = "Emergency! I need help immediately!";
        document.getElementById('user-text').value = emergencyText;
        currentEmotion = "fearful";
        
        // Update emotion display
        const emotionDisplay = document.getElementById('current-emotion-display');
        if (emotionDisplay) {
            emotionDisplay.textContent = "fearful";
            emotionDisplay.className = 'emotion-display fearful';
        }
        
        // Speak the emergency message
        onSpeakButtonClick();
        
        // Send email alert
        await sendEmergencyEmail();
        
        alert("Emergency alert has been sent!");
    }
}
// ========== GUARDIAN INFO FUNCTIONS ==========
function saveGuardianInfo() {
    const guardianName = document.getElementById('guardian-name').value;
    const guardianEmail = document.getElementById('guardian-email').value;
    const userLocation = document.getElementById('user-location').value;
    
    if (!guardianName || !guardianEmail) {
        alert("Please fill in guardian's name and email address");
        return;
    }
    
    // For this session only - don't save to storage
    const displayElement = document.getElementById('display-guardian-info');
    const infoDisplay = document.getElementById('guardian-info-display');
    
    if (displayElement && infoDisplay) {
        displayElement.textContent = `${guardianName} - ${guardianEmail}${userLocation ? ` - ${userLocation}` : ''}`;
        infoDisplay.style.display = 'block';
    }
    
    alert("Guardian information saved for this session!");
}

function clearExistingGuardianInfo() {
    // Clear any previously saved guardian info from storage
    localStorage.removeItem('guardianInfo');
    
    // Ensure form fields are empty
    document.getElementById('guardian-name').value = '';
    document.getElementById('guardian-email').value = '';
    document.getElementById('user-location').value = '';
    
    // Hide guardian info display
    const infoDisplay = document.getElementById('guardian-info-display');
    if (infoDisplay) {
        infoDisplay.style.display = 'none';
    }
}


function saveGuardianInfo() {
    const guardianName = document.getElementById('guardian-name').value;
    const guardianEmail = document.getElementById('guardian-email').value;
    const userLocation = document.getElementById('user-location').value;
    
    if (!guardianName || !guardianEmail) {
        alert("Please fill in guardian's name and email address");
        return;
    }
    
    // Save to localStorage
    localStorage.setItem('guardianInfo', JSON.stringify({
        name: guardianName,
        email: guardianEmail,
        location: userLocation
    }));
    
    // Update display
    const displayElement = document.getElementById('display-guardian-info');
    const infoDisplay = document.getElementById('guardian-info-display');
    
    if (displayElement && infoDisplay) {
        displayElement.textContent = `${guardianName} - ${guardianEmail}${userLocation ? ` - ${userLocation}` : ''}`;
        infoDisplay.style.display = 'block';
    }
    
    alert("Guardian information saved successfully!");
}

// function loadGuardianInfo() {
//     const savedInfo = localStorage.getItem('guardianInfo');
//     if (savedInfo) {
//         const info = JSON.parse(savedInfo);
//         document.getElementById('guardian-name').value = info.name || '';
//         document.getElementById('guardian-email').value = info.email || '';
//         document.getElementById('user-location').value = info.location || '';
        
//         // Update display
//         const displayElement = document.getElementById('display-guardian-info');
//         const infoDisplay = document.getElementById('guardian-info-display');
        
//         if (displayElement && infoDisplay) {
//             displayElement.textContent = `${info.name} - ${info.email}${info.location ? ` - ${info.location}` : ''}`;
//             infoDisplay.style.display = 'block';
//         }
//     }
// }

// ========== QUICK PHRASES FUNCTIONS ==========
const DEFAULT_PHRASES = [
  'I need help', 'I want water', 'I am hungry', 'Please wait', 'Thank you',
  'I am tired', 'Yes', 'No', 'I need the restroom', 'Call my guardian'
];

function getPhrases() { 
    try {
        const item = localStorage.getItem('evb_phrases');
        return item ? JSON.parse(item) : DEFAULT_PHRASES;
    } catch (e) {
        return DEFAULT_PHRASES;
    }
}

function setPhrases(arr) { 
    try {
        localStorage.setItem('evb_phrases', JSON.stringify(arr));
        renderQuickPhrases(); 
    } catch (e) {
        console.error("Error saving to localStorage", e);
    }
}

function renderQuickPhrases() {
    const box = document.getElementById('quickPhrases');
    if (!box) return;
    
    box.innerHTML = '';
    getPhrases().forEach((p, idx) => {
        const chip = document.createElement('button');
        chip.className = 'quick-phrase-btn';
        chip.textContent = p;
        chip.onclick = () => { 
            document.getElementById('user-text').value = p; 
            onSpeakButtonClick(); 
            addToHistory(p); 
        };
        box.appendChild(chip);
    });
}

function resetPhrases() {
    if (confirm("Reset quick phrases to default?")) {
        setPhrases(DEFAULT_PHRASES);
    }
}

function addPhrase(text) {
    if (!text?.trim()) return;
    const phrases = getPhrases();
    if (!phrases.includes(text)) { 
        phrases.unshift(text); 
        setPhrases(phrases.slice(0, 24)); 
    }
}

function addToHistory(text) {
    try {
        const hist = localStorage.getItem('evb_hist');
        const history = hist ? JSON.parse(hist) : [];
        history.unshift(text);
        localStorage.setItem('evb_hist', JSON.stringify(history.slice(0, 50)));
        renderSuggestions();
    } catch (e) {
        console.error("Error saving history", e);
    }
}

function renderSuggestions() {
    const box = document.getElementById('suggestions');
    if (!box) return;
    
    const txt = document.getElementById('user-text').value.trim();
    let hist = [];
    try {
        hist = JSON.parse(localStorage.getItem('evb_hist') || '[]');
    } catch (e) {
        console.error("Error loading history", e);
    }
    
    const common = ['I am okay','I need medicine','I feel pain','I am cold','I am hot','Please repeat','I didn\'t understand'];

    const last = txt.split(/\s+/).pop()?.toLowerCase() || '';
    const next = { 
        i: ['am','need','want','feel'], 
        need: ['help','water','food','rest'], 
        want: ['to go','water','food'], 
        please: ['help','wait','call'] 
    };
    const nextOps = next[last] || [];

    const pool = [...new Set([...nextOps.map(w => (txt? txt + ' ' : '') + w), ...hist.slice(0,8), ...common])].slice(0,10);

    box.innerHTML = '';
    pool.forEach(s => {
        const b = document.createElement('button');
        b.className = 'suggestion-btn';
        b.textContent = s;
        b.onclick = () => { 
            document.getElementById('user-text').value = s; 
            onSpeakButtonClick(); 
            addToHistory(s); 
        };
        box.appendChild(b);
    });
}

function goBackHome() {
    window.location.href = 'index.html'; // Change to your home page URL
}

// Cleanup
window.addEventListener('beforeunload', function() {
    if (emotionDetectionInterval) clearInterval(emotionDetectionInterval);
    if (objectDetectionInterval) clearInterval(objectDetectionInterval);
    
    const video = document.getElementById('hidden-webcam');
    if (video && video.srcObject) video.srcObject.getTracks().forEach(track => track.stop());
    
    const indicator = document.getElementById('emotion-indicator');
    if (indicator) indicator.remove();
});

