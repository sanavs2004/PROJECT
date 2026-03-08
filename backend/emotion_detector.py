# emotion_detector.py
from deepface import DeepFace
import cv2
import numpy as np
import base64
import logging
from typing import Dict, Any

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class EmotionDetector:
    def __init__(self):
        print("DeepFace Emotion Detector initialized")
        self.backends = ['opencv', 'ssd', 'dlib', 'mtcnn', 'retinaface']
    
    def base64_to_image(self, image_base64: str) -> np.ndarray:
        """Convert base64 image string to OpenCV image"""
        try:
            # Remove data URL prefix if present
            if ',' in image_base64:
                image_base64 = image_base64.split(',')[1]
            
            # Decode base64
            image_data = base64.b64decode(image_base64)
            np_array = np.frombuffer(image_data, np.uint8)
            image = cv2.imdecode(np_array, cv2.IMREAD_COLOR)
            
            return image
        except Exception as e:
            logger.error(f"Error converting base64 to image: {e}")
            raise
    
    def detect_emotion(self, image_base64: str) -> Dict[str, Any]:
        """Detect emotion from base64 image using DeepFace"""
        try:
            if not image_base64:
                logger.warning("No image provided")
                return self._get_fallback_response()
            
            # Convert base64 to image
            image = self.base64_to_image(image_base64)
            
            if image is None:
                logger.error("Failed to decode image")
                return self._get_fallback_response()
            
            logger.info(f"Image shape: {image.shape}")
            
            # Analyze emotion using DeepFace
            # Try different backends if one fails
            for backend in self.backends:
                try:
                    logger.info(f"Trying backend: {backend}")
                    
                    analysis = DeepFace.analyze(
                        img_path=image,
                        actions=['emotion'],
                        detector_backend=backend,
                        enforce_detection=False,  # Don't fail if no face detected
                        silent=True  # Reduce verbose output
                    )
                    
                    if analysis:
                        # DeepFace returns a list, take the first face
                        face_analysis = analysis[0]
                        emotions = face_analysis['emotion']
                        
                        # Get the dominant emotion
                        dominant_emotion = max(emotions.items(), key=lambda x: x[1])[0]
                        confidence = emotions[dominant_emotion] / 100.0  # Convert to 0-1 scale
                        
                        logger.info(f"Emotion detected: {dominant_emotion} ({confidence:.2f})")
                        
                        return {
                            'emotion': dominant_emotion,
                            'confidence': confidence,
                            'face_detected': True,
                            'all_emotions': emotions,
                            'backend_used': backend
                        }
                        
                except Exception as e:
                    logger.warning(f"Backend {backend} failed: {e}")
                    continue
            
            # If all backends fail or no face detected
            logger.warning("No face detected or all backends failed")
            return self._get_fallback_response(face_detected=False)
            
        except Exception as e:
            logger.error(f"Emotion detection error: {e}")
            return self._get_fallback_response()
    
    def _get_fallback_response(self, face_detected: bool = False) -> Dict[str, Any]:
        """Return a fallback response when emotion detection fails"""
        return {
            'emotion': 'neutral',
            'confidence': 0.8,
            'face_detected': face_detected,
            'all_emotions': {'neutral': 80, 'happy': 10, 'sad': 10} if face_detected else {},
            'backend_used': 'fallback'
        }
    
    def detect_emotion_from_file(self, image_path: str) -> Dict[str, Any]:
        """Detect emotion from image file path (for testing)"""
        try:
            analysis = DeepFace.analyze(
                img_path=image_path,
                actions=['emotion'],
                enforce_detection=False,
                silent=True
            )
            
            if analysis:
                face_analysis = analysis[0]
                emotions = face_analysis['emotion']
                dominant_emotion = max(emotions.items(), key=lambda x: x[1])[0]
                confidence = emotions[dominant_emotion] / 100.0
                
                return {
                    'emotion': dominant_emotion,
                    'confidence': confidence,
                    'face_detected': True,
                    'all_emotions': emotions
                }
            
            return self._get_fallback_response(face_detected=False)
            
        except Exception as e:
            logger.error(f"File-based emotion detection error: {e}")
            return self._get_fallback_response()

# Create a global instance
emotion_detector = EmotionDetector()

# Test function
def test_emotion_detection():
    """Test the emotion detector with a sample image"""
    detector = EmotionDetector()
    
    # You can test with a local image file
    try:
        result = detector.detect_emotion_from_file("test_face.jpg")
        print("Test result:", result)
    except Exception as e:
        print("Test failed (no test image available):", e)

if __name__ == "__main__":
    test_emotion_detection()