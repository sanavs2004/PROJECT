import requests
import base64
import json

# Test the backend endpoints
BASE_URL = "http://localhost:5000/api"

def test_health():
    response = requests.get(f"{BASE_URL}/health")
    print("Health check:", response.json())

def test_tts():
    data = {
        "text": "Hello, this is a test message",
        "emotion": "happy"
    }
    response = requests.post(f"{BASE_URL}/tts/speak", json=data)
    print("TTS response status:", response.status_code)
    if response.status_code == 200:
        result = response.json()
        print("TTS success:", result['success'])
        if 'error' in result:
            print("Error:", result['error'])
    else:
        print("TTS failed:", response.text)

if __name__ == "__main__":
    test_health()
    test_tts()