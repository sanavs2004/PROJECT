# download_model.py
import os
import tensorflow as tf
import tarfile
import requests

def download_coco_ssd_model():
    # Create models directory if it doesn't exist
    model_dir = 'models'
    os.makedirs(model_dir, exist_ok=True)
    
    # URL for the COCO-SSD model (using a TensorFlow Hub model)
    model_url = "https://tfhub.dev/tensorflow/ssd_mobilenet_v2/2?tf-hub-format=compressed"
    
    # Local path to save the model
    model_path = os.path.join(model_dir, 'ssd_mobilenet_v2_2.tar.gz')
    extracted_path = os.path.join(model_dir, 'ssd_mobilenet_v2')
    
    # Download the model if it doesn't exist
    if not os.path.exists(extracted_path):
        print("Downloading COCO-SSD model...")
        response = requests.get(model_url, stream=True)
        with open(model_path, 'wb') as f:
            for chunk in response.iter_content(chunk_size=1024):
                if chunk:
                    f.write(chunk)
        
        # Extract the model
        print("Extracting model...")
        with tarfile.open(model_path, 'r:gz') as tar:
            tar.extractall(path=extracted_path)
        
        # Remove the tar file
        os.remove(model_path)
        print("Model downloaded and extracted successfully!")
    else:
        print("Model already exists!")
    
    return extracted_path

if __name__ == "__main__":
    download_coco_ssd_model()