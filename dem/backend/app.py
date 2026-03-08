import os
from flask import Flask, request, jsonify, render_template, url_for
from flask_cors import CORS
from gtts import gTTS
from io import BytesIO
import speech_recognition as sr
from datetime import datetime
from dotenv import load_dotenv
from obj import object_detector

# Load environment variables
load_dotenv()

# Set template and static folders using the correct paths
base_dir = os.path.dirname(os.path.abspath(__file__))

# Templates are in the parent directory's templates folder
template_dir = os.path.join(base_dir, '..', 'templates')
template_dir = os.path.abspath(template_dir)

# Static files are in the parent directory's static folder
static_dir = os.path.join(base_dir, '..', 'static')
static_dir = os.path.abspath(static_dir)

print("=== FLASK APP STARTING ===")
print(f"Base directory: {base_dir}")
print(f"Template directory: {template_dir}")
print(f"Template exists: {os.path.exists(template_dir)}")
print(f"Static directory: {static_dir}")
print(f"Static exists: {os.path.exists(static_dir)}")

if os.path.exists(static_dir):
    print("Static folder contents:")
    for root, dirs, files in os.walk(static_dir):
        level = root.replace(static_dir, '').count(os.sep)
        indent = ' ' * 2 * level
        print(f"{indent}{os.path.basename(root)}/")
        subindent = ' ' * 2 * (level + 1)
        for file in files[:5]:  # Show first 5 files in each directory
            print(f"{subindent}{file}")

# Initialize Flask with both template and static folders
app = Flask(__name__, 
            template_folder=template_dir,
            static_folder=static_dir,
            static_url_path='/static')

CORS(app)

# Initialize Emotion Detector
try:
    from emotion_detector import EmotionDetector
    emotion_detector = EmotionDetector()  # ✅ FIX: Create instance
    print("✅ Emotion Detector initialized successfully")
except Exception as e:
    print(f"❌ Error initializing EmotionDetector: {e}")
    emotion_detector = None

# Initialize TTS system
ELEVEN_LABS_API_KEY = os.getenv('ELEVEN_LABS_API_KEY')
emotional_tts = None
if ELEVEN_LABS_API_KEY:
    try:
        from tts import EmotionalTTS
        emotional_tts = EmotionalTTS(ELEVEN_LABS_API_KEY)
        print("✅ ElevenLabs TTS initialized successfully")
    except Exception as e:
        print(f"❌ Error initializing EmotionalTTS: {e}")

# Test route to check static files
@app.route('/test-static')
def test_static():
    return f"""
    <!DOCTYPE html>
    <html>
    <head>
        <title>Static Files Test</title>
        <link rel="stylesheet" href="{url_for('static', filename='assets/css/main.css')}">
    </head>
    <body>
        <h1>Static Files Test</h1>
        <p>Static folder: {app.static_folder}</p>
        <p>Static URL path: {app.static_url_path}</p>
        <p>Static files exist: {os.path.exists(app.static_folder)}</p>
        
        <h2>Test Image:</h2>
        <img src="{url_for('static', filename='assets/img/hero-bg.jpg')}" width="300" alt="Test Image" 
             onerror="this.style.display='none'; document.getElementById('img-error').style.display='block';">
        <div id="img-error" style="display:none; color:red;">Image failed to load</div>
        
        <h2>Test CSS:</h2>
        <div style="padding: 10px; border: 1px solid #ccc;">
            <div id="css-test" style="color: green; font-weight: bold;">
                If this text is green and bold, CSS is loading correctly!
            </div>
        </div>
        
        <h2>Available Static Files:</h2>
        <ul>
            <li><a href="{url_for('static', filename='assets/css/main.css')}">Main CSS</a></li>
            <li><a href="{url_for('static', filename='assets/img/hero-bg.jpg')}">Hero Image</a></li>
            <li><a href="{url_for('static', filename='assets/vendor/bootstrap/css/bootstrap.min.css')}">Bootstrap CSS</a></li>
            <li><a href="{url_for('static', filename='assets/js/main.js')}">Main JS</a></li>
        </ul>
    </body>
    </html>
    """

# Your main routes
@app.route("/")
def home():
    return render_template("index.html")

@app.route("/nonverbal")
def nonverbal():
    return render_template("nonverbal.html")

@app.route("/partially-verbal")
def partially_verbal():
    return render_template("partially.html")

@app.route("/hearing-impaired")
def hearing_impaired():
    return render_template("hearing.html")

@app.route("/tts")
def tts():
    return render_template("tts.html")

@app.route("/objectdetection")
def objectdetection():
    return render_template("objectdetection.html")

@app.route("/uploadimg")
def uploadimg():
    return render_template("uploadimg.html")

@app.route("/guardianinfo")
def guardianinfo():
    return render_template("guardianinfo.html")

@app.route("/speechtherapy")
def speechtherapy():
    return render_template("speechtherapy.html")

@app.route("/parttts")
def parttts():
    return render_template("parttts.html")

@app.route("/speechtotext")
def speechtotext():
    return render_template("speechtotext.html")

@app.route("/visual")
def visual():
    return render_template("visual.html")

# Your API routes

@app.route('/api/emotion-and-speak', methods=['POST'])
def emotion_and_speak():
    """Detect emotion from face and speak with THAT emotion (priority to facial emotion)"""
    try:
        data = request.get_json()
        if not data or 'text' not in data or 'image' not in data:
            return jsonify({
                'success': False,
                'error': 'Both text and image data are required'
            }), 400
        
        text = data['text']
        image_base64 = data['image']
        
        print("🔍 Detecting emotion from image...")
        
        # First detect facial emotion
        emotion_result = emotion_detector.detect_emotion(image_base64)
        detected_emotion = emotion_result['emotion']
        confidence = emotion_result['confidence']
        
        print(f"🎭 Detected FACIAL emotion: {detected_emotion} (confidence: {confidence:.2f})")
        print(f"📝 Text to speak: '{text}'")
        print(f"🎯 SPEAKING with {detected_emotion} emotion (ignoring text sentiment)")
        
        # Then speak with DETECTED facial emotion (override text sentiment)
        tts_result = emotional_tts.speak_with_emotion(text, emotion=detected_emotion)
        
        # Combine results
        return jsonify({
            'success': True,
            'detected_emotion': detected_emotion,
            'emotion_confidence': confidence,
            'face_detected': emotion_result['face_detected'],
            'audio_data': tts_result.get('audio_base64'),
            'tts_method': tts_result.get('tts_method'),
            'spoken_emotion': detected_emotion,  # This is the emotion used for speech
            'message': f'Spoke with your facial emotion: {detected_emotion}'
        })
        
    except Exception as e:
        logger.error(f"❌ Combined emotion and TTS error: {e}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/api/tts/speak-with-detected-emotion', methods=['POST'])
def tts_speak_with_detected_emotion():
    """Convert text to speech using DETECTED facial emotion (not forced emotion)"""
    try:
        data = request.get_json()
        
        if not data or 'text' not in data or 'image' not in data:
            return jsonify({'error': 'Text and image both required', 'success': False}), 400
        
        text = data.get('text', '').strip()
        image_base64 = data.get('image')
        
        if not text:
            return jsonify({'error': 'Text cannot be empty', 'success': False}), 400
        
        if not emotional_tts:
            return jsonify({'error': 'TTS system not initialized', 'success': False}), 500
        
        # Detect facial emotion first
        emotion_result = emotion_detector.detect_emotion(image_base64)
        detected_emotion = emotion_result['emotion']
        
        print(f"🎯 TTS Request: '{text}'")
        print(f"🎭 Using DETECTED facial emotion: {detected_emotion}")
        
        # Generate speech with DETECTED facial emotion
        result = emotional_tts.speak_with_emotion(text, emotion=detected_emotion)
        
        if result['success']:
            return jsonify({
                'success': True,
                'audio_data': result['audio_base64'],
                'detected_emotion': detected_emotion,  # The emotion from your face
                'spoken_emotion': detected_emotion,    # The emotion used for speech
                'confidence': emotion_result['confidence'],
                'face_detected': emotion_result['face_detected'],
                'tts_method': result.get('tts_method', 'unknown'),
                'timestamp': result['timestamp'],
                'message': f'Spoke with your {detected_emotion} emotion'
            })
        else:
            return jsonify({
                'success': False,
                'error': result.get('error', 'Unknown error'),
                'timestamp': result['timestamp']
            }), 500
        
    except Exception as e:
        print(f"❌ TTS with Detected Emotion Error: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500
@app.route('/api/emotion/detect', methods=['POST'])
def detect_emotion():       
    """Detect emotion from base64 image using DeepFace"""
    try:
        # ✅ FIX: Check if emotion_detector is available
        if emotion_detector is None:
            return jsonify({
                'success': False,
                'error': 'Emotion detector not initialized',
                'emotion': 'neutral',
                'confidence': 0.0,
                'face_detected': False
            }), 500
            
        data = request.get_json()
        if not data or 'image' not in data:
            return jsonify({'error': 'No image provided', 'success': False}), 400
        
        image_base64 = data.get('image')
        print("🔍 Detecting emotion from webcam image...")
        
        # Use the emotion detector
        result = emotion_detector.detect_emotion(image_base64)  # ✅ Now this works
        print(f"✅ Emotion detection result: {result}")
        
        return jsonify({
            'success': True,
            'emotion': result['emotion'],
            'confidence': result['confidence'],
            'face_detected': result['face_detected'],
            'all_emotions': result['all_emotions'],
            'backend_used': result.get('backend_used', 'unknown')
        })
        
    except Exception as e:
        print(f"❌ Emotion detection error: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e),
            'emotion': 'neutral',
            'confidence': 0.0,
            'face_detected': False
        }), 500

@app.route('/api/tts/speak', methods=['POST'])
def tts_speak():
    """Convert text to speech with FORCED emotion"""
    try:
        data = request.get_json()
        
        if not data or 'text' not in data:
            return jsonify({'error': 'No text provided', 'success': False}), 400
        
        text = data.get('text', '').strip()
        emotion = data.get('emotion', 'neutral')  # Get emotion from request
        
        if not text:
            return jsonify({'error': 'Text cannot be empty', 'success': False}), 400
        
        if not emotional_tts:
            return jsonify({'error': 'TTS system not initialized', 'success': False}), 500
        
        print(f"🎯 TTS Request: '{text}' with FORCED emotion: {emotion}")
        
        # Generate emotional speech with FORCED emotion
        result = emotional_tts.speak_with_emotion(text, emotion=emotion)
        
        if result['success']:
            return jsonify({
                'success': True,
                'audio_data': result['audio_base64'],
                'emotion': result['emotion'],  # The emotion that was FORCED
                'confidence': result['confidence'],
                'voice_id': result.get('voice_id', ''),
                'tts_method': result.get('tts_method', 'unknown'),
                'timestamp': result['timestamp'],
                'message': result.get('message', '')
            })
        else:
            return jsonify({
                'success': False,
                'error': result.get('error', 'Unknown error'),
                'timestamp': result['timestamp']
            }), 500
        
    except Exception as e:
        print(f"❌ TTS Endpoint Error: {str(e)}")
        return jsonify({
            'success': False,
            'error': f'Server error: {str(e)}'
        }), 500

@app.route('/api/speech-to-text', methods=['POST'])
def speech_to_text():
    try:
        r = sr.Recognizer()
        audio_file = request.files['audio']
        audio_file.save("temp_audio.wav")
        with sr.AudioFile("temp_audio.wav") as source:
            audio = r.record(source)
            text = r.recognize_google(audio)
        os.remove("temp_audio.wav")
        return jsonify({'text': text, 'success': True})
    
    except sr.UnknownValueError:
        return jsonify({'error': 'Could not understand audio', 'success': False})
    except sr.RequestError as e:
        return jsonify({'error': f'Speech recognition error: {e}', 'success': False})
    except Exception as e:
        return jsonify({'error': f'Unexpected error: {e}', 'success': False})
    
@app.route('/api/object/detect', methods=['POST'])
def detect_objects():
    """Detect objects in image and return description"""
    try:
        data = request.get_json()
        
        if not data or 'image' not in data:
            return jsonify({'error': 'No image provided'}), 400
        
        image_base64 = data.get('image')
        draw_boxes = data.get('draw_boxes', True)
        
        print("Received object detection request")
        
        # Detect objects
        result = object_detector.detect_objects(image_base64, draw_boxes)
        
        # Generate description
        description = object_detector.generate_description(result['object_count'])
        result['description'] = description
        
        return jsonify(result)
        
    except Exception as e:
        print(f"Object detection API error: {e}")
        return jsonify({
            'success': False,
            'error': str(e),
            'objects_detected': [],
            'object_count': {},
            'total_objects': 0
        }), 500

@app.route('/api/object/describe', methods=['POST'])
def describe_objects():
    """Detect objects and return audio description"""
    try:
        data = request.get_json()
        
        if not data or 'image' not in data:
            return jsonify({'error': 'No image provided'}), 400
        
        image_base64 = data.get('image')
        
        print("Received object description request")
        
        # Detect objects
        detection_result = object_detector.detect_objects(image_base64, draw_boxes=False)
        
        # Generate description
        description = object_detector.generate_description(detection_result['object_count'])
        
        # Convert description to speech
        tts_result = emotional_tts.speak_with_emotion(description, image_base64, emotion='neutral')
        
        return jsonify({
            'success': True,
            'description': description,
            'detection_result': detection_result,
            'audio_data': tts_result['audio_base64'],
            'emotion': tts_result['emotion']
        })
        
    except Exception as e:
        print(f"Object description API error: {e}")
        return jsonify({'error': str(e)}), 500
    


@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({
        'status': 'healthy',
        'service': 'Empathetic Voice Bridge',
        'elevenlabs_configured': bool(ELEVEN_LABS_API_KEY),
        'emotion_detector_configured': emotion_detector is not None,  # ✅ Added this
        'timestamp': datetime.now().isoformat()
    })

if __name__ == "__main__":
    print("Starting Empathetic Voice Bridge Backend...")
    print(f"ElevenLabs configured: {'Yes' if ELEVEN_LABS_API_KEY else 'No'}")
    print(f"Emotion Detector configured: {'Yes' if emotion_detector else 'No'}")
    app.run(debug=True, host='0.0.0.0', port=5000)