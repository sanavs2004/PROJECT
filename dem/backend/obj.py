# obj.py - Object Detection using EfficientDet
import tensorflow as tf
import cv2
import numpy as np
import base64
from PIL import Image
import logging
from typing import Dict, List, Any
import os

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

class EfficientDetObjectDetector:
    def __init__(self, model_name='efficientdet_d0'):
        """
        Initialize EfficientDet model for object detection
        Available models: efficientdet_d0 to efficientdet_d7
        d0 is fastest, d7 is most accurate
        """
        self.model_name = model_name
        self.model = None
        self.load_model()
        
        # COCO class labels (91 classes)
        self.coco_labels = {
            1: 'person', 2: 'bicycle', 3: 'car', 4: 'motorcycle', 5: 'airplane',
            6: 'bus', 7: 'train', 8: 'truck', 9: 'boat', 10: 'traffic light',
            11: 'fire hydrant', 13: 'stop sign', 14: 'parking meter', 15: 'bench',
            16: 'bird', 17: 'cat', 18: 'dog', 19: 'horse', 20: 'sheep',
            21: 'cow', 22: 'elephant', 23: 'bear', 24: 'zebra', 25: 'giraffe',
            27: 'backpack', 28: 'umbrella', 31: 'handbag', 32: 'tie', 33: 'suitcase',
            34: 'frisbee', 35: 'skis', 36: 'snowboard', 37: 'sports ball', 38: 'kite',
            39: 'baseball bat', 40: 'baseball glove', 41: 'skateboard', 42: 'surfboard',
            43: 'tennis racket', 44: 'bottle', 46: 'wine glass', 47: 'cup', 48: 'fork',
            49: 'knife', 50: 'spoon', 51: 'bowl', 52: 'banana', 53: 'apple',
            54: 'sandwich', 55: 'orange', 56: 'broccoli', 57: 'carrot', 58: 'hot dog',
            59: 'pizza', 60: 'donut', 61: 'cake', 62: 'chair', 63: 'couch',
            64: 'potted plant', 65: 'bed', 67: 'dining table', 70: 'toilet', 72: 'tv',
            73: 'laptop', 74: 'mouse', 75: 'remote', 76: 'keyboard', 77: 'cell phone',
            78: 'microwave', 79: 'oven', 80: 'toaster', 81: 'sink', 82: 'refrigerator',
            84: 'book', 85: 'clock', 86: 'vase', 87: 'scissors', 88: 'teddy bear',
            89: 'hair drier', 90: 'toothbrush'
        }
        
        logger.info(f"EfficientDet Object Detector initialized with {model_name}")
    
    def load_model(self):
        """Load EfficientDet model from TensorFlow Hub"""
        try:
            import tensorflow_hub as hub
            
            model_url = f"https://tfhub.dev/tensorflow/{self.model_name}/1"
            logger.info(f"Loading model from: {model_url}")
            
            self.model = hub.load(model_url)
            logger.info("Model loaded successfully")
            
        except ImportError:
            logger.error("TensorFlow Hub not available. Using fallback mode.")
            self.model = None
        except Exception as e:
            logger.error(f"Error loading model: {e}")
            self.model = None
    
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
            
            if image is None:
                raise ValueError("Failed to decode image")
                
            return image
        except Exception as e:
            logger.error(f"Error converting base64 to image: {e}")
            raise
    
    def image_to_base64(self, image: np.ndarray) -> str:
        """Convert OpenCV image to base64 string"""
        try:
            _, buffer = cv2.imencode('.jpg', image)
            image_base64 = base64.b64encode(buffer).decode('utf-8')
            return image_base64
        except Exception as e:
            logger.error(f"Error converting image to base64: {e}")
            raise
    
    def draw_detections(self, image: np.ndarray, detections: Dict) -> np.ndarray:
        """Draw bounding boxes and labels on image"""
        try:
            output_image = image.copy()
            boxes = detections['detection_boxes'][0].numpy()
            classes = detections['detection_classes'][0].numpy().astype(int)
            scores = detections['detection_scores'][0].numpy()
            
            height, width = image.shape[:2]
            
            for i in range(len(scores)):
                if scores[i] > 0.5:  # Confidence threshold
                    box = boxes[i]
                    class_id = classes[i]
                    score = scores[i]
                    
                    if class_id in self.coco_labels:
                        # Convert normalized coordinates to pixel coordinates
                        y1, x1, y2, x2 = box
                        x1 = int(x1 * width)
                        y1 = int(y1 * height)
                        x2 = int(x2 * width)
                        y2 = int(y2 * height)
                        
                        # Draw bounding box
                        cv2.rectangle(output_image, (x1, y1), (x2, y2), (0, 255, 0), 2)
                        
                        # Draw label
                        label = f"{self.coco_labels[class_id]}: {score:.2f}"
                        label_size = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 2)[0]
                        
                        cv2.rectangle(output_image, (x1, y1 - label_size[1] - 10), 
                                    (x1 + label_size[0], y1), (0, 255, 0), -1)
                        cv2.putText(output_image, label, (x1, y1 - 5), 
                                  cv2.FONT_HERSHEY_SIMPLEX, 0.5, (0, 0, 0), 2)
            
            return output_image
            
        except Exception as e:
            logger.error(f"Error drawing detections: {e}")
            return image
    
    def detect_objects(self, image_base64: str, draw_boxes: bool = True) -> Dict[str, Any]:
        """Detect objects in image using EfficientDet"""
        try:
            if self.model is None:
                logger.warning("Model not loaded, using fallback detection")
                return self._get_fallback_detection()
            
            # Convert base64 to image
            image = self.base64_to_image(image_base64)
            original_image = image.copy()
            
            # Convert BGR to RGB
            image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            image_tensor = tf.convert_to_tensor(image_rgb, dtype=tf.uint8)
            image_tensor = tf.expand_dims(image_tensor, 0)
            
            # Run detection
            logger.info("Running object detection...")
            detections = self.model(image_tensor)
            
            # Process results
            boxes = detections['detection_boxes'][0].numpy()
            classes = detections['detection_classes'][0].numpy().astype(int)
            scores = detections['detection_scores'][0].numpy()
            
            detected_objects = []
            object_count = {}
            
            for i in range(len(scores)):
                if scores[i] > 0.5:  # Confidence threshold
                    class_id = classes[i]
                    if class_id in self.coco_labels:
                        object_name = self.coco_labels[class_id]
                        detected_objects.append({
                            'object': object_name,
                            'confidence': float(scores[i]),
                            'class_id': int(class_id)
                        })
                        
                        # Count objects
                        object_count[object_name] = object_count.get(object_name, 0) + 1
            
            # Create annotated image if requested
            annotated_image_base64 = None
            if draw_boxes and len(detected_objects) > 0:
                annotated_image = self.draw_detections(original_image, detections)
                annotated_image_base64 = self.image_to_base64(annotated_image)
            
            logger.info(f"Detected {len(detected_objects)} objects: {list(object_count.keys())}")
            
            return {
                'success': True,
                'objects_detected': detected_objects,
                'object_count': object_count,
                'total_objects': len(detected_objects),
                'annotated_image': annotated_image_base64,
                'detection_model': self.model_name
            }
            
        except Exception as e:
            logger.error(f"Object detection error: {e}")
            return self._get_fallback_detection()
    
    def _get_fallback_detection(self) -> Dict[str, Any]:
        """Return fallback response when detection fails"""
        return {
            'success': False,
            'objects_detected': [],
            'object_count': {},
            'total_objects': 0,
            'annotated_image': None,
            'detection_model': 'fallback',
            'error': 'Object detection unavailable'
        }
    
    def generate_description(self, object_count: Dict) -> str:
        """Generate natural language description of detected objects"""
        if not object_count:
            return "I don't see any objects in the image."
        
        items = []
        for obj, count in object_count.items():
            if count == 1:
                items.append(f"a {obj}")
            else:
                items.append(f"{count} {obj}s")
        
        if len(items) == 1:
            return f"I see {items[0]} in the image."
        elif len(items) == 2:
            return f"I see {items[0]} and {items[1]} in the image."
        else:
            return f"I see {', '.join(items[:-1])}, and {items[-1]} in the image."

# Create a global instance
object_detector = EfficientDetObjectDetector()

# Test function
def test_object_detection():
    """Test the object detector with a sample image"""
    detector = EfficientDetObjectDetector()
    
    # You can test with a local image file
    try:
        # Convert local image to base64 for testing
        with open("test_image.jpg", "rb") as f:
            image_base64 = base64.b64encode(f.read()).decode('utf-8')
        
        result = detector.detect_objects(image_base64)
        print("Detection result:", result)
        
        if result['success']:
            description = detector.generate_description(result['object_count'])
            print("Description:", description)
            
    except FileNotFoundError:
        print("Test image not available, but detector is ready")
    except Exception as e:
        print(f"Test failed: {e}")

if __name__ == "__main__":
    test_object_detection()