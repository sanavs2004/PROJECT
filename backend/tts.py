import requests  
import base64  
from datetime import datetime  
from gtts import gTTS
from io import BytesIO
import logging
from emotion_detector import emotion_detector

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Emotion to ElevenLabs Voice ID mapping
EMOTION_TO_VOICE = {
    'happy': 'pNInz6obpgDQGcFmaJgB',      # Adam - cheerful
    'sad': 'VR6AewLTigWG4xSOukaG',        # Arnold - emotional  
    'angry': 'TxGEqnHMrfWFIfGM9XjX',      # Dorothy - strong
    'surprised': 'MF3mGyFYC1.7XYMbV9V60', # Dorothy - expressive
    'fearful': 'EXAVITQu4vr4xnSDxMal',    # Sarah - soft
    'neutral': 'pNInz6obpgDQGcFmaJgB',    # Adam - balanced
    'disgust': 'TxGEqnHMrfWFIfGM9XjX',    # Dorothy - strong
}

class EmotionalTTS:
    def __init__(self, api_key):
        self.api_key = api_key
        self.base_url = "https://api.elevenlabs.io/v1"
        self.elevenlabs_available = bool(api_key)
        logger.info(f"EmotionalTTS initialized - ElevenLabs: {self.elevenlabs_available}")
        
    def detect_emotion_from_image(self, image_base64):
        """Detect emotion from base64 image using DeepFace"""
        try:
            if not image_base64:
                logger.info("No image provided, using neutral emotion")
                return 'neutral', 0.8
                
            logger.info("Detecting emotion with DeepFace...")
            result = emotion_detector.detect_emotion(image_base64)
            logger.info(f"Emotion detected: {result['emotion']} (confidence: {result['confidence']:.2f})")
            
            return result['emotion'], result['confidence']
            
        except Exception as e:
            logger.error(f"Emotion detection error: {e}")
            return 'neutral', 0.8
    
    def elevenlabs_tts(self, text, voice_id, emotion='neutral'):
        """Convert text to speech using ElevenLabs API with emotional settings"""
        try:
            if not self.elevenlabs_available:
                raise Exception("ElevenLabs API key not available")
                
            url = f"{self.base_url}/text-to-speech/{voice_id}"
            
            headers = {
                "Accept": "audio/mpeg",
                "Content-Type": "application/json",
                "xi-api-key": self.api_key
            }
            
            # Optimize voice settings for different emotions
            emotion_settings = {
                'happy': {'stability': 0.3, 'similarity_boost': 0.7, 'style': 0.7},
                'sad': {'stability': 0.6, 'similarity_boost': 0.5, 'style': 0.6},
                'angry': {'stability': 0.2, 'similarity_boost': 0.6, 'style': 0.8},
                'surprised': {'stability': 0.4, 'similarity_boost': 0.8, 'style': 0.7},
                'fearful': {'stability': 0.5, 'similarity_boost': 0.5, 'style': 0.7},
                'neutral': {'stability': 0.5, 'similarity_boost': 0.75, 'style': 0.4},
            }
            
            settings = emotion_settings.get(emotion, emotion_settings['neutral'])
            
            data = {
                "text": text,
                "model_id": "eleven_multilingual_v2",  # More expressive model
                "voice_settings": {
                    "stability": settings['stability'],
                    "similarity_boost": settings['similarity_boost'],
                    "style": settings['style'],
                    "use_speaker_boost": True
                }
            }
            
            logger.info(f"Calling ElevenLabs API for emotion: {emotion}")
            response = requests.post(url, json=data, headers=headers, timeout=30)
            response.raise_for_status()
            
            audio_base64 = base64.b64encode(response.content).decode('utf-8')
            logger.info("ElevenLabs TTS successful")
            return audio_base64
            
        except requests.exceptions.RequestException as e:
            logger.error(f"ElevenLabs API error: {e}")
            raise Exception(f"ElevenLabs API error: {e}")
        except Exception as e:
            logger.error(f"ElevenLabs TTS error: {e}")
            raise
    
    def gtts_fallback(self, text, language='en'):
        """Fallback to gTTS if ElevenLabs fails"""
        try:
            logger.info("Using gTTS fallback")
            
            # Create gTTS object
            tts = gTTS(text=text, lang=language, slow=False)
            
            # Save to bytes buffer
            audio_buffer = BytesIO()
            tts.write_to_fp(audio_buffer)
            audio_buffer.seek(0)
            
            # Convert to base64
            audio_base64 = base64.b64encode(audio_buffer.read()).decode('utf-8')
            logger.info("gTTS fallback successful")
            
            return audio_base64
            
        except Exception as e:
            logger.error(f"gTTS fallback error: {e}")
            raise Exception(f"gTTS fallback also failed: {e}")
    
    def speak_with_emotion(self, text, image_base64=None, emotion=None):
        """Convert text to speech with emotional tone - ElevenLabs primary, gTTS fallback"""
        try:
            logger.info(f"TTS Request: '{text[:100]}...'")
            
            # Validate input
            if not text or not text.strip():
                raise Exception("Text cannot be empty")
            
            text = text.strip()
            
            # Detect emotion if not provided
            if emotion is None:
                emotion, confidence = self.detect_emotion_from_image(image_base64)
            else:
                confidence = 0.8
            
            logger.info(f"Selected emotion: {emotion} (confidence: {confidence:.2f})")
            
            # Get appropriate voice for emotion
            voice_id = EMOTION_TO_VOICE.get(emotion, EMOTION_TO_VOICE['neutral'])
            logger.info(f"Using voice ID: {voice_id}")
            
            # Try ElevenLabs first
            audio_base64 = None
            tts_method = "elevenlabs"
            
            try:
                audio_base64 = self.elevenlabs_tts(text, voice_id, emotion)
            except Exception as e:
                logger.warning(f"ElevenLabs failed, trying gTTS fallback: {e}")
                try:
                    audio_base64 = self.gtts_fallback(text)
                    tts_method = "gtts"
                except Exception as fallback_error:
                    logger.error(f"All TTS methods failed: {fallback_error}")
                    raise Exception(f"All TTS methods failed: {fallback_error}")
            
            return {
                'audio_base64': audio_base64,
                'emotion': emotion,
                'confidence': confidence,
                'voice_id': voice_id,
                'tts_method': tts_method,
                'timestamp': datetime.now().isoformat(),
                'success': True
            }
            
        except Exception as e:
            logger.error(f"Emotional TTS Error: {e}")
            return {
                'success': False,
                'error': str(e),
                'emotion': emotion if 'emotion' in locals() else 'neutral',
                'timestamp': datetime.now().isoformat()
            }

# Test function
def test_tts_system():
    """Test the TTS system with both ElevenLabs and fallback"""
    api_key = "your_elevenlabs_api_key_here"  # Replace with your key
    
    tts = EmotionalTTS(api_key)
    
    # Test with ElevenLabs
    print("Testing ElevenLabs TTS...")
    try:
        result = tts.speak_with_emotion("Hello! This is a test of emotional text to speech.")
        if result['success']:
            print(f"✓ TTS successful using {result['tts_method']}")
            print(f"  Emotion: {result['emotion']}")
            print(f"  Audio data length: {len(result['audio_base64'])}")
        else:
            print(f"✗ TTS failed: {result['error']}")
    except Exception as e:
        print(f"✗ Test failed: {e}")
    
    # Test fallback by temporarily disabling ElevenLabs
    print("\nTesting gTTS fallback...")
    tts_fallback = EmotionalTTS(None)  # No API key to force fallback
    try:
        result = tts_fallback.speak_with_emotion("This should use gTTS fallback.")
        if result['success']:
            print(f"✓ Fallback successful using {result['tts_method']}")
        else:
            print(f"✗ Fallback failed: {result['error']}")
    except Exception as e:
        print(f"✗ Fallback test failed: {e}")

if __name__ == "__main__":
    test_tts_system()