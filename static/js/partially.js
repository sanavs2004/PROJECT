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
let selectedWords = [];
let speechRecognizer = null;
let isRecognizing = false;
let currentVideoStream = null;

// Word banks for different categories
const WORD_BANKS = {
    common: ["I", "you", "the", "and", "to", "a", "is", "in", "that", "it", "for", "on", "with", "he", "she", "we", "they", "my", "your", "me"],
    needs: ["water", "food", "help", "bathroom", "rest", "medicine", "doctor", "sleep", "comfort", "air", "break", "stop", "go", "come", "wait"],
    feelings: ["happy", "sad", "angry", "scared", "tired", "pain", "good", "bad", "okay", "hungry", "thirsty", "cold", "hot", "sick", "better", "worse"],
    questions: ["what", "when", "where", "why", "how", "who", "which", "can", "will", "would", "could", "should", "may", "please", "thank you", "sorry"],
    actions: ["want", "need", "like", "love", "hate", "go", "come", "take", "give", "show", "look", "see", "hear", "talk", "listen", "wait", "help", "stop"]
};

// Next word prediction model (simplified NLTK-like functionality)
const NEXT_WORD_MODEL = {
    "I": ["want", "need", "am", "have", "like", "feel", "think", "know"],
    "you": ["are", "can", "have", "want", "need", "should", "will", "are"],
    "want": ["to", "a", "the", "some", "my", "your", "this", "that"],
    "need": ["to", "a", "the", "some", "help", "water", "food", "rest"],
    "where": ["is", "are", "can", "do", "the", "my", "your", "does"],
    "what": ["is", "are", "do", "can", "the", "time", "happened", "should"],
    "how": ["are", "do", "can", "is", "to", "much", "many", "about"],
    "can": ["you", "I", "we", "they", "he", "she", "it", "help"],
    "please": ["help", "give", "pass", "show", "tell", "explain", "call", "wait"]
};

// Sentence templates for word-based suggestions
const SENTENCE_TEMPLATES = {
    // Common words templates
    "I": ["I need {0}", "I want {0}", "I feel {0}", "I like {0}", "I don't like {0}", "I have {0}", "I am {0}"],
    "you": ["Can you help me with {0}", "Do you have {0}", "Would you {0}", "Thank you for {0}", "Can you please {0}"],
    
    // Needs templates
    "water": ["I need some water", "Can I have some water please", "I'm thirsty", "Please get me water"],
    "food": ["I'm hungry", "I would like some food", "Can I have something to eat", "When is food ready"],
    "help": ["I need help", "Can you help me please", "Please help me with this", "I require assistance"],
    
    // Feelings templates
    "happy": ["I'm feeling happy today", "This makes me happy", "I'm glad about {0}", "I'm enjoying this"],
    "sad": ["I'm feeling sad", "This makes me sad", "I'm upset about {0}", "I need some comfort"],
    "pain": ["I'm in pain", "I have pain in my {0}", "This hurts a lot", "Please help with the pain"],
    
    // Action templates
    "go": ["I want to go to {0}", "Can we go to {0}", "Let's go to {0}", "I need to go to {0}"],
    "come": ["Please come here", "Can you come with me", "I want you to come", "When will you come"],
    "want": ["I want {0}", "Do you want {0}", "I would like {0}", "What do you want to do"]
};

// Sentence prediction model
const SENTENCE_PREDICTION_MODEL = {
    "I want": ["to go home", "some water", "to eat something", "to rest", "to see a doctor"],
    "I need": ["help", "water", "food", "medicine", "to use the bathroom"],
    "Can you": ["help me", "pass me that", "explain that", "speak slower", "call someone"],
    "Where is": ["the bathroom", "my medicine", "the doctor", "my room", "the exit"],
    "I feel": ["sick", "tired", "happy", "sad", "pain"],
    "I have": ["a question", "pain", "a problem", "an idea", "something to say"]
};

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

// Common phrases for suggestions
const COMMON_PHRASES = [
    "I need help with this",
    "Can you explain that again?",
    "I don't understand",
    "I'm not feeling well",
    "Where is the bathroom?",
    "I'm in pain",
    "Can we take a break?",
    "I'm hungry",
    "I'm thirsty",
    "I'm tired",
    "I feel sick",
    "What time is it?",
    "Can you speak slower?",
    "I need my medicine",
    "Please call my doctor",
    "I want to go home",
    "Can you help me stand up?",
    "I need to sit down",
    "It's too loud in here",
    "I'm feeling anxious"
];

// Speech therapy exercises
const THERAPY_EXERCISES = [
    {
        title: "Breathing Exercise",
        description: "Take a deep breath and exhale slowly. Repeat 5 times.",
        instructions: "Inhale through your nose for 4 seconds, hold for 2 seconds, exhale through mouth for 6 seconds."
    },
    {
        title: "Vowel Practice",
        description: "Practice saying long vowel sounds: A, E, I, O, U",
        instructions: "Hold each vowel sound for 5 seconds: 'AAAAA', 'EEEEE', 'IIIII', 'OOOOO', 'UUUUU'"
    },
    {
        title: "Tongue Twisters",
        description: "Practice these tongue twisters slowly at first",
        instructions: "Repeat 5 times: 'Red lorry, yellow lorry', 'Unique New York', 'She sells seashells'"
    },
    {
        title: "Word Articulation",
        description: "Practice these commonly difficult words",
        instructions: "Say each word clearly 5 times: 'Particular', 'Statistics', 'Regularly', 'Anonymity'"
    },
    {
        title: "Sentence Practice",
        description: "Read these sentences with clear articulation",
        instructions: "Say: 'The quick brown fox jumps over the lazy dog', 'How much wood would a woodchuck chuck'"
    },
    {
        title: "Pacing Exercise",
        description: "Practice speaking at a moderate pace",
        instructions: "Count from 1 to 10, pausing slightly between each number"
    }
];

// Words for pronunciation practice
const PRACTICE_WORDS = [
    "apple", "banana", "computer", "elephant", "guitar", 
    "hospital", "internet", "jasmine", "kangaroo", "lemon", 
    "mountain", "notebook", "orange", "pencil", "question",
    "rainbow", "strawberry", "tomato", "umbrella", "violin"
];

// ========== INITIALIZATION ==========
document.addEventListener('DOMContentLoaded', function() {
    console.log("Initializing Partially Verbal Mode...");
    setupEventListeners();
    initBackgroundEmotionDetection();
    initObjectDetection();
    loadWordBank('common');
    loadPhraseSuggestions();
    loadTherapyExercises();
    loadHistory();
    
    // Set up input event listener for sentence completion
    document.getElementById('user-text').addEventListener('input', function() {
        updateSentenceCompletion();
        updateNextWordSuggestions();
        updateSentencePredictions();
    });
    
    // Set up image upload listener
    document.getElementById('image-upload').addEventListener('change', handleImageUpload);
});

// ========== SETUP EVENT LISTENERS ==========
function setupEventListeners() {
    // Category tab clicks
    document.querySelectorAll('.category-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            loadWordBank(this.getAttribute('data-category'));
        });
    });
}

// ========== SELECTED WORDS FUNCTIONS ==========
function updateSelectedWords() {
    const container = document.getElementById('selected-words-container');
    container.innerHTML = '';
    
    if (selectedWords.length === 0) {
        container.innerHTML = '<p>No words selected yet. Click on words from the word bank to select them.</p>';
        return;
    }
    
    selectedWords.forEach((word, index) => {
        const wordElement = document.createElement('div');
        wordElement.classList.add('selected-word');
        wordElement.innerHTML = `
            ${escapeHtml(word)}
            <span class="selected-word-remove" onclick="removeSelectedWord(${index})">×</span>
        `;
        container.appendChild(wordElement);
    });
    
    // Update word-based suggestions
    updateWordBasedSuggestions();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function addSelectedWord(word) {
    if (!selectedWords.includes(word)) {
        selectedWords.push(word);
        updateSelectedWords();
    }
}

function removeSelectedWord(index) {
    selectedWords.splice(index, 1);
    updateSelectedWords();
}

function updateWordBasedSuggestions() {
    const container = document.getElementById('word-based-suggestions');
    container.innerHTML = '';
    
    if (selectedWords.length === 0) {
        container.innerHTML = '<p>Select words from the word bank to see sentence suggestions.</p>';
        return;
    }
    
    // Generate suggestions based on selected words
    const suggestions = generateSentenceSuggestions();
    
    if (suggestions.length === 0) {
        container.innerHTML = '<p>No suggestions available for these words. Try selecting different words.</p>';
        return;
    }
    
    suggestions.forEach(suggestion => {
        const suggestionCard = document.createElement('div');
        suggestionCard.classList.add('suggestion-card');
        suggestionCard.textContent = suggestion;
        suggestionCard.addEventListener('click', function() {
            document.getElementById('user-text').value = suggestion;
            updateSentenceCompletion();
            updateNextWordSuggestions();
            updateSentencePredictions();
        });
        container.appendChild(suggestionCard);
    });
}

function generateSentenceSuggestions() {
    const suggestions = [];
    
    // For each selected word, find matching sentence templates
    selectedWords.forEach(word => {
        if (SENTENCE_TEMPLATES[word]) {
            SENTENCE_TEMPLATES[word].forEach(template => {
                // Replace placeholders with other selected words if available
                let sentence = template;
                for (let i = 0; i < selectedWords.length; i++) {
                    if (sentence.includes(`{${i}}`)) {
                        sentence = sentence.replace(`{${i}}`, selectedWords[i]);
                    }
                }
                
                // Remove any remaining placeholders
                sentence = sentence.replace(/\{.*?\}/g, 'something');
                
                if (!suggestions.includes(sentence)) {
                    suggestions.push(sentence);
                }
            });
        }
    });
    
    // If no specific templates found, use AI-based sentence generation
    if (suggestions.length === 0 && selectedWords.length > 0) {
        suggestions.push(...generateAISuggestions(selectedWords));
    }
    
    return suggestions.slice(0, 6); // Return up to 6 suggestions
}

function generateAISuggestions(words) {
    // Simple AI-based sentence generation
    const suggestions = [];
    
    // Subject-verb-object patterns
    const subjects = ["I", "You", "We", "They"];
    const verbs = ["want", "need", "like", "have", "see"];
    
    // Generate simple sentences
    subjects.forEach(subject => {
        verbs.forEach(verb => {
            suggestions.push(`${subject} ${verb} ${words.join(' ')}`);
        });
    });
    
    // Question patterns
    suggestions.push(`Can I have ${words.join(' ')}?`);
    suggestions.push(`Where is the ${words.join(' ')}?`);
    suggestions.push(`What is this ${words.join(' ')}?`);
    suggestions.push(`How do I use ${words.join(' ')}?`);
    
    return suggestions;
}

// ========== NEXT WORD SUGGESTION ==========
function updateNextWordSuggestions() {
    const container = document.getElementById('next-word-suggestions');
    container.innerHTML = '';
    
    const text = document.getElementById('user-text').value.trim();
    if (!text) {
        container.innerHTML = '<p>Start typing to get word suggestions.</p>';
        return;
    }
    
    // Get the last word from the text
    const words = text.split(/\s+/);
    const lastWord = words[words.length - 1].toLowerCase();
    
    // Get suggestions based on the last word
    let suggestions = NEXT_WORD_MODEL[lastWord] || [];
    
    // If no direct matches, find similar words
    if (suggestions.length === 0) {
        suggestions = Object.keys(NEXT_WORD_MODEL).filter(word => 
            word.startsWith(lastWord) || lastWord.startsWith(word)
        ).slice(0, 5);
    }
    
    if (suggestions.length === 0) {
        container.innerHTML = '<p>No suggestions available. Keep typing.</p>';
        return;
    }
    
    suggestions.forEach(word => {
        const suggestionCard = document.createElement('div');
        suggestionCard.classList.add('suggestion-card');
        suggestionCard.textContent = word;
        suggestionCard.addEventListener('click', function() {
            document.getElementById('user-text').value = text + ' ' + word;
            updateSentenceCompletion();
            updateNextWordSuggestions();
            updateSentencePredictions();
        });
        container.appendChild(suggestionCard);
    });
}

// ========== SENTENCE PREDICTION ==========
function updateSentencePredictions() {
    const container = document.getElementById('sentence-predictions');
    const section = document.getElementById('sentence-prediction-section');
    container.innerHTML = '';
    
    const text = document.getElementById('user-text').value.trim();
    if (!text) {
        section.style.display = 'none';
        return;
    }
    
    // Find matching sentence patterns
    const predictions = [];
    
    for (const [pattern, completions] of Object.entries(SENTENCE_PREDICTION_MODEL)) {
        if (text.toLowerCase().startsWith(pattern.toLowerCase())) {
            completions.forEach(completion => {
                predictions.push(text + ' ' + completion);
            });
        }
    }
    
    if (predictions.length === 0) {
        section.style.display = 'none';
        return;
    }
    
    section.style.display = 'block';
    
    predictions.forEach(prediction => {
        const suggestionCard = document.createElement('div');
        suggestionCard.classList.add('suggestion-card');
        suggestionCard.textContent = prediction;
        suggestionCard.addEventListener('click', function() {
            document.getElementById('user-text').value = prediction;
            updateSentenceCompletion();
            updateNextWordSuggestions();
            updateSentencePredictions();
        });
        container.appendChild(suggestionCard);
    });
}

// ========== WORD BANK FUNCTIONS ==========
function loadWordBank(category) {
    const wordBank = document.getElementById('word-bank');
    wordBank.innerHTML = '';
    
    if (WORD_BANKS[category]) {
        WORD_BANKS[category].forEach(word => {
            const wordBtn = document.createElement('button');
            wordBtn.classList.add('word-btn');
            if (selectedWords.includes(word)) {
                wordBtn.classList.add('selected');
            }
            wordBtn.textContent = word;
            wordBtn.addEventListener('click', function() {
                addSelectedWord(word);
                wordBtn.classList.add('selected');
            });
            wordBank.appendChild(wordBtn);
        });
    }
}

// ========== SPEECH THERAPY FUNCTIONS ==========
function loadTherapyExercises() {
    const container = document.getElementById('therapy-exercises');
    container.innerHTML = '';
    
    THERAPY_EXERCISES.forEach(exercise => {
        const exerciseCard = document.createElement('div');
        exerciseCard.classList.add('therapy-card');
        exerciseCard.innerHTML = `
            <h4>${exercise.title}</h4>
            <p>${exercise.description}</p>
            <div style="margin-top: 10px; font-size: 0.9em; color: #666;">
                <strong>Instructions:</strong> ${exercise.instructions}
            </div>
        `;
        exerciseCard.addEventListener('click', function() {
            // Speak the instructions for the exercise
            const text = `${exercise.title}. ${exercise.instructions}`;
            speakWithEmotion(text, currentEmotion);
        });
        container.appendChild(exerciseCard);
    });
}

// ========== PRONUNCIATION PRACTICE ==========
function startPronunciationPractice() {
    const modal = document.getElementById('practice-modal');
    const wordElement = document.getElementById('practice-word');
    
    // Select a random word for practice
    const randomWord = PRACTICE_WORDS[Math.floor(Math.random() * PRACTICE_WORDS.length)];
    wordElement.textContent = randomWord;
    
    // Reset score and feedback
    document.getElementById('score-display').textContent = 'Score: -/10';
    document.getElementById('practice-feedback').textContent = 
        'Click "Speak Now" and pronounce the word shown above.';
    
    // Reset visual feedback
    document.getElementById('feedback-bar').style.width = '0%';
    for (let i = 1; i <= 5; i++) {
        document.getElementById(`dot-${i}`).classList.remove('active');
    }
    
    // Show the modal
    modal.style.display = 'flex';
}

function closePracticeModal() {
    const modal = document.getElementById('practice-modal');
    modal.style.display = 'none';
    
    // Stop recognition if it's active
    if (isRecognizing && speechRecognizer) {
        speechRecognizer.stop();
        isRecognizing = false;
    }
}

function startSpeechRecognition() {
    if (isRecognizing) return;
    
    const wordToPronounce = document.getElementById('practice-word').textContent;
    const feedbackElement = document.getElementById('practice-feedback');
    
    feedbackElement.textContent = "Listening... Please say the word.";
    
    // Initialize speech recognition
    try {
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        if (!SpeechRecognition) {
            feedbackElement.textContent = "Speech recognition is not supported in this browser.";
            return;
        }
        
        speechRecognizer = new SpeechRecognition();
        speechRecognizer.continuous = false;
        speechRecognizer.interimResults = false;
        speechRecognizer.lang = 'en-US';
        
        speechRecognizer.onstart = function() {
            isRecognizing = true;
        };
        
        speechRecognizer.onresult = function(event) {
            const transcript = event.results[0][0].transcript.toLowerCase().trim();
            const score = calculatePronunciationScore(wordToPronounce, transcript);
            
            // Display score and feedback
            document.getElementById('score-display').textContent = `Score: ${score}/10`;
            
            // Update visual feedback
            updateVisualFeedback(score);
            
            if (score >= 8) {
                feedbackElement.innerHTML = `<span style="color: green;">Excellent! You pronounced "${wordToPronounce}" perfectly!</span>`;
            } else if (score >= 5) {
                feedbackElement.innerHTML = `<span style="color: orange;">Good try! You said "${transcript}". Try to emphasize each syllable clearly.</span>`;
            } else {
                feedbackElement.innerHTML = `<span style="color: red;">You said "${transcript}". Listen to the correct pronunciation and try again.</span>`;
            }
            
            // Speak the correct pronunciation
            speakWithEmotion(wordToPronounce, currentEmotion);
        };
        
        speechRecognizer.onerror = function(event) {
            feedbackElement.textContent = "Error occurred in recognition: " + event.error;
            isRecognizing = false;
        };
        
        speechRecognizer.onend = function() {
            isRecognizing = false;
        };
        
        speechRecognizer.start();
    } catch (error) {
        feedbackElement.textContent = "Error initializing speech recognition: " + error.message;
    }
}

function calculatePronunciationScore(expected, actual) {
    // Simple pronunciation scoring algorithm
    let score = 10;
    
    // Check if the words are exactly the same
    if (expected === actual) {
        return 10;
    }
    
    // Check length difference
    const lengthDiff = Math.abs(expected.length - actual.length);
    score -= lengthDiff * 0.5;
    
    // Check common mispronunciations
    const commonErrors = {
        "th": ["f", "v", "t", "d"],
        "r": ["w"],
        "l": ["w", "r"],
        "v": ["w", "b"],
        "w": ["v"]
    };
    
    // Check for specific sound errors
    for (let sound in commonErrors) {
        if (expected.includes(sound) && !actual.includes(sound)) {
            const alternatives = commonErrors[sound];
            if (alternatives.some(alt => actual.includes(alt))) {
                score -= 1;
            }
        }
    }
    
    // Ensure score is between 0 and 10
    return Math.max(0, Math.min(10, Math.round(score)));
}

function updateVisualFeedback(score) {
    // Update the feedback bar
    const feedbackBar = document.getElementById('feedback-bar');
    feedbackBar.style.width = `${score * 10}%`;
    
    // Update the color based on score
    if (score >= 8) {
        feedbackBar.style.background = 'linear-gradient(90deg, #4caf50, #2e7d32)';
    } else if (score >= 5) {
        feedbackBar.style.background = 'linear-gradient(90deg, #ffb74d, #f57c00)';
    } else {
        feedbackBar.style.background = 'linear-gradient(90deg, #ff4b4b, #c62828)';
    }
    
    // Update the dots
    const activeDots = Math.ceil(score / 2);
    for (let i = 1; i <= 5; i++) {
        const dot = document.getElementById(`dot-${i}`);
        if (i <= activeDots) {
            dot.classList.add('active');
        } else {
            dot.classList.remove('active');
        }
    }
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

async function initObjectDetection() {
    try {
        console.log("Loading object detection model...");
        objectDetector = await cocoSsd.load();
        console.log("✅ Object detection model loaded!");
        return true;
    } catch (error) {
        console.error("❌ Error loading object model:", error);
        return false;
    }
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
        
        currentVideoStream = stream;
        const video = document.getElementById('object-video');
        video.srcObject = stream;
        
        video.onloadedmetadata = () => {
            video.play();
            isObjectDetectionRunning = true;
            objectDetectionInterval = setInterval(async () => {
                if (isObjectDetectionRunning) await detectAndDrawObjects(video);
            }, 1000);
        };
        
    } catch (error) {
        console.error("Camera access error:", error);
        alert("Could not access camera for object detection. Please check permissions.");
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
    
    // Stop the video stream
    if (currentVideoStream) {
        currentVideoStream.getTracks().forEach(track => track.stop());
        currentVideoStream = null;
    }
    
    const video = document.getElementById('object-video');
    video.srcObject = null;
}

async function detectAndDrawObjects(videoEl) {
    if (videoEl.readyState < 2) return;
    
    try {
        const objectCanvas = document.getElementById('object-canvas');
        const objectCtx = objectCanvas.getContext('2d');
        const objectList = document.getElementById('object-list');
        
        // Draw video frame to canvas
        objectCtx.clearRect(0, 0, objectCanvas.width, objectCanvas.height);
        objectCtx.drawImage(videoEl, 0, 0, objectCanvas.width, objectCanvas.height);
        
        const predictions = await objectDetector.detect(objectCanvas);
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
        console.error("Object detection error:", error);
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
    resultCanvas.width = Math.min(originalImage.width, 800);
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
                }, 300);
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

// ========== PHRASE SUGGESTIONS ==========
function loadPhraseSuggestions() {
    const suggestionsContainer = document.getElementById('phrase-suggestions');
    suggestionsContainer.innerHTML = '';
    
    COMMON_PHRASES.forEach(phrase => {
        const suggestionCard = document.createElement('div');
        suggestionCard.classList.add('suggestion-card');
        suggestionCard.textContent = phrase;
        suggestionCard.addEventListener('click', function() {
            document.getElementById('user-text').value = phrase;
            updateSentenceCompletion();
            updateNextWordSuggestions();
            updateSentencePredictions();
        });
        suggestionsContainer.appendChild(suggestionCard);
    });
}

// ========== SENTENCE COMPLETION ==========
function updateSentenceCompletion() {
    // This function would be implemented similarly to the previous version
    // but is not the focus of these enhancements
}

// ========== HISTORY FUNCTIONS ==========
function loadHistory() {
    const historyList = document.getElementById('history-list');
    historyList.innerHTML = '';
    
    // Get history from localStorage or use default
    let history = [];
    try {
        history = JSON.parse(localStorage.getItem('evb_hist')) || [];
    } catch (e) {
        console.error("Error loading history:", e);
    }
    
    if (history.length === 0) {
        historyList.innerHTML = '<div class="history-item">No history yet</div>';
        return;
    }
    
    // Show recent items (max 5)
    history.slice(0, 5).forEach(item => {
        const historyItem = document.createElement('div');
        historyItem.classList.add('history-item');
        historyItem.textContent = item;
        historyItem.addEventListener('click', function() {
            document.getElementById('user-text').value = item;
            updateSentenceCompletion();
            updateNextWordSuggestions();
            updateSentencePredictions();
        });
        historyList.appendChild(historyItem);
    });
}

function addToHistory(text) {
    if (!text.trim()) return;
    
    let history = [];
    try {
        history = JSON.parse(localStorage.getItem('evb_hist')) || [];
    } catch (e) {
        console.error("Error loading history:", e);
    }
    
    // Add new text to beginning of history
    history.unshift(text);
    
    // Keep only the 10 most recent items
    history = history.slice(0, 10);
    
    try {
        localStorage.setItem('evb_hist', JSON.stringify(history));
    } catch (e) {
        console.error("Error saving history:", e);
    }
    
    // Reload history display
    loadHistory();
}

// ========== TTS FUNCTIONS ==========
async function onSpeakButtonClick() {
    const text = document.getElementById('user-text').value.trim();
    if (!text) {
        alert("Please enter text first!");
        return;
    }

    // Show speaking indicator
    const speakBtn = document.querySelector('.btn-speak');
    const originalText = speakBtn.textContent;
    speakBtn.textContent = "🔊 Speaking...";
    speakBtn.disabled = true;

    try {
        await speakWithEmotion(text, currentEmotion);
        addToHistory(text);
    } catch (error) {
        console.error("Speaking error:", error);
    } finally {
        // Restore button after a delay
        setTimeout(() => {
            speakBtn.textContent = originalText;
            speakBtn.disabled = false;
        }, 1000);
    }
}

async function speakWithEmotion(text, emotion) {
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
            throw new Error(`API error: ${response.status}`);
        }
        
        const audioBlob = await response.blob();
        const audioUrl = URL.createObjectURL(audioBlob);
        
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
        fallbackTTS(text, emotion);
    }
    function fallbackTTS(text, emotion) {
    console.log("Using fallback TTS for emotion:", emotion);
    
    // Use browser's built-in speech synthesis as fallback
    if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        
        // Adjust speech parameters based on emotion
        switch(emotion) {
            case 'happy':
                utterance.rate = 1.2;
                utterance.pitch = 1.1;
                break;
            case 'sad':
                utterance.rate = 0.9;
                utterance.pitch = 0.9;
                break;
            case 'angry':
                utterance.rate = 1.1;
                utterance.pitch = 1.0;
                utterance.volume = 1.0;
                break;
            case 'surprised':
                utterance.rate = 1.3;
                utterance.pitch = 1.2;
                break;
            case 'fearful':
                utterance.rate = 1.4;
                utterance.pitch = 0.8;
                break;
            default: // neutral
                utterance.rate = 1.0;
                utterance.pitch = 1.0;
        }
        
        window.speechSynthesis.speak(utterance);
    } else {
        alert("Your browser doesn't support speech synthesis. Please try Chrome or Edge.");
    }
}

// ========== EMOTION DETECTION ==========
function initBackgroundEmotionDetection() {
    console.log("Initializing background emotion detection...");
    
    // Check if faceapi is available
    if (typeof faceapi === 'undefined') {
        console.warn("FaceAPI not loaded, emotion detection disabled");
        return;
    }
    
    // Load models
    Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri('/models'),
        faceapi.nets.faceLandmark68Net.loadFromUri('/models'),
        faceapi.nets.faceExpressionNet.loadFromUri('/models')
    ]).then(() => {
        console.log("✅ FaceAPI models loaded");
        startEmotionDetection();
    }).catch(error => {
        console.error("❌ Error loading FaceAPI models:", error);
    });
}

function startEmotionDetection() {
    if (emotionDetectionInterval) {
        clearInterval(emotionDetectionInterval);
    }
    
    emotionDetectionInterval = setInterval(async () => {
        if (!isCameraActive) return;
        
        try {
            const video = document.getElementById('object-video');
            if (!video || video.readyState < 2) return;
            
            const detections = await faceapi.detectAllFaces(
                video, 
                new faceapi.TinyFaceDetectorOptions()
            ).withFaceLandmarks().withFaceExpressions();
            
            if (detections.length > 0) {
                // Get the dominant emotion from the first face
                const expressions = detections[0].expressions;
                let maxEmotion = "neutral";
                let maxProbability = 0;
                
                for (const [emotion, probability] of Object.entries(expressions)) {
                    if (probability > maxProbability) {
                        maxProbability = probability;
                        maxEmotion = emotion;
                    }
                }
                
                // Update current emotion if confidence is high enough
                if (maxProbability > 0.6) {
                    currentEmotion = maxEmotion;
                    updateEmotionIndicator();
                }
            }
        } catch (error) {
            console.error("Emotion detection error:", error);
        }
    }, 3000); // Check every 3 seconds
}

function updateEmotionIndicator() {
    const indicator = document.getElementById('emotion-indicator');
    if (!indicator) return;
    
    const emotionText = currentEmotion.charAt(0).toUpperCase() + currentEmotion.slice(1);
    indicator.textContent = `Detected Emotion: ${emotionText}`;
    
    // Change color based on emotion
    const emotionColors = {
        'happy': '#4caf50',
        'sad': '#2196f3',
        'angry': '#f44336',
        'surprised': '#ff9800',
        'fearful': '#9c27b0',
        'neutral': '#9e9e9e'
    };
    
    indicator.style.color = emotionColors[currentEmotion] || '#9e9e9e';
}

// ========== CAMERA FUNCTIONS ==========
function toggleCamera() {
    const cameraBtn = document.getElementById('camera-btn');
    
    if (isCameraActive) {
        // Stop camera
        stopCamera();
        cameraBtn.textContent = '📷 Start Camera';
        cameraBtn.classList.remove('active');
    } else {
        // Start camera
        startCamera();
        cameraBtn.textContent = '📷 Stop Camera';
        cameraBtn.classList.add('active');
    }
    
    isCameraActive = !isCameraActive;
}

async function startCamera() {
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ 
            video: { width: 640, height: 480, facingMode: 'user' } 
        });
        
        const video = document.getElementById('object-video');
        video.srcObject = stream;
        
        video.onloadedmetadata = () => {
            video.play();
            isCameraActive = true;
        };
        
    } catch (error) {
        console.error("Camera access error:", error);
        alert("Could not access camera. Please check permissions.");
        isCameraActive = false;
    }
}

function stopCamera() {
    const video = document.getElementById('object-video');
    if (video.srcObject) {
        video.srcObject.getTracks().forEach(track => track.stop());
        video.srcObject = null;
    }
    isCameraActive = false;
}

// ========== UI/UX ENHANCEMENTS ==========
function toggleSection(sectionId) {
    const section = document.getElementById(sectionId);
    const button = document.querySelector(`[onclick="toggleSection('${sectionId}')"]`);
    
    if (section.style.display === 'none' || !section.style.display) {
        section.style.display = 'block';
        button.classList.add('active');
    } else {
        section.style.display = 'none';
        button.classList.remove('active');
    }
}

function clearText() {
    document.getElementById('user-text').value = '';
    selectedWords = [];
    updateSelectedWords();
    updateSentenceCompletion();
    updateNextWordSuggestions();
    updateSentencePredictions();
}

// ========== ACCESSIBILITY FUNCTIONS ==========
function increaseFontSize() {
    changeFontSize(2);
}

function decreaseFontSize() {
    changeFontSize(-2);
}

function changeFontSize(delta) {
    const container = document.getElementById('partially-verbal-container');
    const currentSize = parseInt(window.getComputedStyle(container).fontSize) || 16;
    const newSize = Math.max(12, Math.min(24, currentSize + delta));
    
    container.style.fontSize = newSize + 'px';
    
    // Update buttons and other elements if needed
    document.querySelectorAll('.btn, .word-btn, .suggestion-card').forEach(el => {
        const btnSize = parseInt(window.getComputedStyle(el).fontSize) || 14;
        const newBtnSize = Math.max(12, Math.min(20, btnSize + delta));
        el.style.fontSize = newBtnSize + 'px';
    });
}

function toggleHighContrast() {
    document.body.classList.toggle('high-contrast');
    
    const contrastBtn = document.querySelector('.contrast-btn');
    if (document.body.classList.contains('high-contrast')) {
        contrastBtn.textContent = '🎨 Normal Contrast';
    } else {
        contrastBtn.textContent = '🎨 High Contrast';
    }
}

// ========== EXPORT FUNCTIONS ==========
function exportText() {
    const text = document.getElementById('user-text').value;
    if (!text) {
        alert("No text to export!");
        return;
    }
    
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = 'evb-text.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

function printText() {
    const text = document.getElementById('user-text').value;
    if (!text) {
        alert("No text to print!");
        return;
    }
    
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
        <html>
            <head>
                <title>EVB Text</title>
                <style>
                    body { font-family: Arial, sans-serif; font-size: 18px; padding: 20px; }
                    .text-content { border: 1px solid #ccc; padding: 20px; margin: 20px 0; }
                    @media print {
                        button { display: none; }
                    }
                </style>
            </head>
            <body>
                <h1>EVB Generated Text</h1>
                <div class="text-content">${text}</div>
                <button onclick="window.print()">Print</button>
                <button onclick="window.close()">Close</button>
            </body>
        </html>
    `);
    printWindow.document.close();
}

// ========== KEYBOARD SHORTCUTS ==========
document.addEventListener('keydown', function(e) {
    // Ctrl+Enter to speak
    if (e.ctrlKey && e.key === 'Enter') {
        e.preventDefault();
        onSpeakButtonClick();
    }
    
    // Ctrl+Space to toggle camera
    if (e.ctrlKey && e.key === ' ') {
        e.preventDefault();
        toggleCamera();
    }
    
    // Ctrl+C to clear text
    if (e.ctrlKey && e.key === 'c') {
        e.preventDefault();
        clearText();
    }
});

// ========== ERROR HANDLING ==========
window.addEventListener('error', function(e) {
    console.error("Global error:", e.error);
});

// Initialize when page loads
window.onload = function() {
    console.log("EVB Partially Verbal Mode initialized");
    
    // Check for browser compatibility
    if (!('speechSynthesis' in window)) {
        alert("Note: Your browser has limited speech synthesis capabilities. For best results, use Chrome or Edge.");
    }
    
    // Initialize with common words
    loadWordBank('common');
    
    // Set up tab functionality
    document.querySelectorAll('.category-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.category-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            loadWordBank(this.getAttribute('data-category'));
        });
    });
    
    // Set up initial emotion indicator
    updateEmotionIndicator();
};
}
