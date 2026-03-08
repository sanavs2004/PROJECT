import requests  
import base64  
from datetime import datetime  
from gtts import gTTS
from io import BytesIO
import logging
import re

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Use ONLY the default voices that are available to everyone
EMOTION_TO_VOICE = {
    'happy': 'pNInz6obpgDQGcFmaJgB',      # Adam - default voice
    'sad': 'pNInz6obpgDQGcFmaJgB',        # Adam - but with sad settings
    'angry': 'pNInz6obpgDQGcFmaJgB',      # Adam - but with angry settings  
    'surprised': 'pNInz6obpgDQGcFmaJgB',  # Adam - but with surprised settings
    'fear': 'pNInz6obpgDQGcFmaJgB',       # Adam - but with fear settings
    'neutral': 'pNInz6obpgDQGcFmaJgB',    # Adam - default
    'disgust': 'pNInz6obpgDQGcFmaJgB',    # Adam - but with disgust settings
}

class EmotionalTTS:
    def __init__(self, api_key):
        self.api_key = api_key
        self.base_url = "https://api.elevenlabs.io/v1"
        self.elevenlabs_available = bool(api_key)
        
        if self.elevenlabs_available:
            # Test the API key and get available voices
            self.available_voices = self._get_available_voices()
        else:
            self.available_voices = []
            
        logger.info(f"EmotionalTTS initialized - ElevenLabs: {self.elevenlabs_available}")

    def _get_available_voices(self):
        """Get list of available voices from ElevenLabs"""
        try:
            headers = {"xi-api-key": self.api_key}
            response = requests.get(f"{self.base_url}/voices", headers=headers, timeout=10)
            response.raise_for_status()
            
            voices_data = response.json()
            voices = {voice['name']: voice['voice_id'] for voice in voices_data['voices']}
            
            logger.info(f"✅ Available voices: {list(voices.keys())}")
            return voices
            
        except Exception as e:
            logger.error(f"❌ Failed to get available voices: {e}")
            return {}

    def _get_best_voice(self, emotion):
        """Get the best available voice for the emotion"""
        # First try to find emotion-specific voices
        emotion_voice_patterns = {
            'happy': ['rachel', 'emma', 'charlotte', 'female'],
            'sad': ['matilda', 'sarah', 'female'],
            'angry': ['domi', 'dorothy', 'female'],
            'surprised': ['bella', 'emma', 'female'],
            'fear': ['sarah', 'matilda', 'female'],
            'neutral': ['adam', 'antoni', 'male'],
            'disgust': ['domi', 'dorothy', 'female']
        }
        
        patterns = emotion_voice_patterns.get(emotion, [])
        
        for pattern in patterns:
            for voice_name, voice_id in self.available_voices.items():
                if pattern.lower() in voice_name.lower():
                    logger.info(f"🎯 Selected voice '{voice_name}' for {emotion}")
                    return voice_id
        
        # Fallback to default voice
        default_voice = 'pNInz6obpgDQGcFmaJgB'  # Adam - always available
        logger.info(f"🎯 Using default voice for {emotion}")
        return default_voice

    def _clean_text_for_elevenlabs(self, text):
        """Clean text to be ElevenLabs compatible"""
        # Remove any brackets or special formatting that might cause issues
        cleaned = re.sub(r'\[.*?\]', '', text)  # Remove [bracketed content]
        cleaned = re.sub(r'[^\w\s\.\!\?,]', '', cleaned)  # Remove special chars except basic punctuation
        cleaned = re.sub(r'\s+', ' ', cleaned).strip()  # Normalize whitespace
        return cleaned

    def _neutralize_text_emotion(self, text, target_emotion):
        """Remove emotional words that conflict with target emotion"""
        # Words that strongly indicate specific emotions
        emotion_conflicts = {
            'sad': ['happy', 'happiest', 'wow', 'amazing', 'wonderful', 'great', 'love', 'excited', 'fantastic', 'awesome'],
            'happy': ['sad', 'terrible', 'awful', 'hate', 'disappointed', 'angry', 'horrible', 'disgusting'],
            'angry': ['happy', 'wonderful', 'love', 'calm', 'peaceful', 'beautiful'],
            'fear': ['confident', 'brave', 'fearless', 'courageous'],
        }
        
        if target_emotion in emotion_conflicts:
            original_text = text
            for word in emotion_conflicts[target_emotion]:
                # Replace conflicting words with neutral equivalents
                text = re.sub(r'\b' + re.escape(word) + r'\b', '', text, flags=re.IGNORECASE)
            
            # Remove multiple spaces and trim
            text = re.sub(r'\s+', ' ', text).strip()
            
            if text != original_text:
                logger.info(f"📝 Neutralized conflicting emotion words for {target_emotion}")
        
        return text

    def _rewrite_text_for_emotion(self, text, target_emotion):
        """Rewrite text to match target emotion"""
        emotion_rewrites = {
            'sad': {
                'wow': 'oh',
                'happy': 'content',
                'happiest': 'most memorable', 
                'amazing': 'notable',
                'wonderful': 'significant',
                'great': 'notable',
                'love': 'appreciate',
                'excited': 'thoughtful',
                'fantastic': 'memorable',
                'awesome': 'noteworthy',
                '!': '.',  # Remove exclamation marks
            },
            'happy': {
                'sad': 'thoughtful',
                'terrible': 'challenging',
                'awful': 'difficult',
                'hate': 'dislike',
                'angry': 'passionate',
            },
            'angry': {
                'happy': 'satisfied',
                'wonderful': 'acceptable', 
                'love': 'tolerate',
                'beautiful': 'adequate',
            }
        }
        
        if target_emotion in emotion_rewrites:
            original_text = text
            for original, replacement in emotion_rewrites[target_emotion].items():
                text = re.sub(r'\b' + re.escape(original) + r'\b', replacement, text, flags=re.IGNORECASE)
            
            if text != original_text:
                logger.info(f"📝 Rewrote text to better match {target_emotion} emotion")
        
        return text

    def elevenlabs_tts(self, text, emotion='neutral'):
        """Convert text to speech using ElevenLabs API - FORCE emotion"""
        try:
            if not self.elevenlabs_available:
                raise Exception("ElevenLabs API key not available")
            
            # Get the best voice for this emotion
            voice_id = self._get_best_voice(emotion)
            
            # Clean the text but DON'T analyze sentiment
            clean_text = self._clean_text_for_elevenlabs(text)
            
            if not clean_text:
                raise Exception("Text became empty after cleaning")
                
            url = f"{self.base_url}/text-to-speech/{voice_id}"
            
            headers = {
                "Accept": "audio/mpeg",
                "Content-Type": "application/json",
                "xi-api-key": self.api_key
            }

            # STRONGER emotion settings to FORCE the emotion
            emotion_settings = {
                'happy': {
                    'stability': 0.3,
                    'similarity_boost': 0.7,
                    'style': 0.7,
                },
                'sad': {
                    'stability': 0.8,      # Higher stability = more consistent sad tone
                    'similarity_boost': 0.6,
                    'style': 0.8,
                },
                'angry': {
                    'stability': 0.2,
                    'similarity_boost': 0.8,
                    'style': 0.9,
                },
                'surprised': {
                    'stability': 0.4,
                    'similarity_boost': 0.7,
                    'style': 0.7,
                },
                'fear': {
                    'stability': 0.7,
                    'similarity_boost': 0.6,
                    'style': 0.8,
                },
                'neutral': {
                    'stability': 0.5,
                    'similarity_boost': 0.75,
                    'style': 0.0,
                },
                'disgust': {
                    'stability': 0.6,
                    'similarity_boost': 0.6,
                    'style': 0.7,
                }
            }
            
            settings = emotion_settings.get(emotion, emotion_settings['neutral'])
            
            # Use a model that better respects emotion settings
            data = {
                "text": clean_text,
                "model_id": "eleven_multilingual_v2",  # Better for emotional control
                "voice_settings": {
                    "stability": settings['stability'],
                    "similarity_boost": settings['similarity_boost'],
                    "style": settings.get('style', 0.0),
                    "use_speaker_boost": True
                }
            }
            
            logger.info(f"🎭 FORCING ElevenLabs with emotion: {emotion}")
            logger.info(f"🔊 Voice ID: {voice_id}")
            logger.info(f"⚙️ Settings: stability={settings['stability']}, similarity={settings['similarity_boost']}")
            
            response = requests.post(url, json=data, headers=headers, timeout=30)
            
            if response.status_code == 400:
                error_detail = response.json()
                logger.error(f"❌ ElevenLabs 400 Error: {error_detail}")
                # Try with simpler settings
                data["voice_settings"].pop("style", None)
                data["voice_settings"].pop("use_speaker_boost", None)
                data["model_id"] = "eleven_monolingual_v1"
                response = requests.post(url, json=data, headers=headers, timeout=30)
                    
            response.raise_for_status()
            
            audio_base64 = base64.b64encode(response.content).decode('utf-8')
            logger.info(f"✅ ElevenLabs TTS successful with FORCED {emotion} emotion")
            return audio_base64
            
        except requests.exceptions.RequestException as e:
            logger.error(f"❌ ElevenLabs API error: {e}")
            if hasattr(e, 'response') and e.response is not None:
                logger.error(f"❌ Response details: {e.response.text}")
            raise Exception(f"ElevenLabs API error: {e}")
        except Exception as e:
            logger.error(f"❌ ElevenLabs TTS error: {e}")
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
        """Convert text to speech with STRONGLY FORCED emotional tone"""
        try:
            logger.info(f"🎯 TTS Request: '{text}'")
            
            # Validate input
            if not text or not text.strip():
                raise Exception("Text cannot be empty")
            
            text = text.strip()
            
            # Use the provided emotion
            if emotion is None:
                emotion = 'neutral'
            
            logger.info(f"🎭 FORCING emotion: {emotion}")
            
            # NEUTRALIZE text that conflicts with target emotion
            neutralized_text = self._neutralize_text_emotion(text, emotion)
            if neutralized_text != text:
                logger.info(f"📝 Neutralized text: '{neutralized_text}'")
                text = neutralized_text
            
            # REWRITE text to better match target emotion
            rewritten_text = self._rewrite_text_for_emotion(text, emotion)
            if rewritten_text != text:
                logger.info(f"📝 Rewritten text: '{rewritten_text}'")
                text = rewritten_text
            
            # Try ElevenLabs first
            audio_base64 = None
            tts_method = "elevenlabs"
            
            try:
                audio_base64 = self.elevenlabs_tts(text, emotion)
            except Exception as e:
                logger.warning(f"❌ ElevenLabs failed, trying gTTS fallback: {e}")
                try:
                    audio_base64 = self.gtts_fallback(text)
                    tts_method = "gTTS"
                except Exception as fallback_error:
                    logger.error(f"❌ All TTS methods failed: {fallback_error}")
                    raise Exception(f"All TTS methods failed: {fallback_error}")
            
            return {
                'audio_base64': audio_base64,
                'emotion': emotion,
                'confidence': 0.9,
                'tts_method': tts_method,
                'timestamp': datetime.now().isoformat(),
                'success': True,
                'message': f'Text spoken with FORCED {emotion} emotion using {tts_method}'
            }
            
        except Exception as e:
            logger.error(f"❌ Emotional TTS Error: {e}")
            return {
                'success': False,
                'error': str(e),
                'emotion': emotion if emotion else 'neutral',
                'timestamp': datetime.now().isoformat()
            }

# Test the TTS system with forced emotions
def test_forced_emotions():
    """Test the TTS system with forced emotions on conflicting text"""
    api_key = "YOUR_ELEVENLABS_API_KEY"  # Replace with your actual key
    
    if not api_key or api_key == "YOUR_ELEVENLABS_API_KEY":
        print("❌ Please set your ElevenLabs API key in the code")
        return
    
    tts = EmotionalTTS(api_key)
    
    # This text is naturally happy/excited
    happy_text = "Oh wow, I can't believe this is really happening! This is the happiest day of my life!"
    
    # Test forcing different emotions on happy text
    test_cases = [
        ('sad', happy_text),
        ('angry', happy_text),
        ('fear', happy_text),
        ('neutral', happy_text),
    ]
    
    print("🧪 TESTING FORCED EMOTIONS ON HAPPY TEXT")
    print("=" * 60)
    
    for emotion, text in test_cases:
        print(f"\n🎭 Testing FORCED '{emotion}' emotion:")
        print(f"📝 Original text: {text}")
        
        try:
            result = tts.speak_with_emotion(text, emotion=emotion)
            
            if result['success']:
                print(f"✅ SUCCESS: {result['message']}")
                
                # Save audio file
                filename = f"forced_{emotion}.mp3"
                with open(filename, 'wb') as f:
                    f.write(base64.b64decode(result['audio_base64']))
                print(f"💾 Saved as: {filename}")
                
                # Show text processing
                print(f"🔧 Text processing applied for {emotion}")
            else:
                print(f"❌ FAILED: {result.get('error', 'Unknown error')}")
                
        except Exception as e:
            print(f"💥 ERROR: {e}")

if __name__ == "__main__":
    test_forced_emotions()