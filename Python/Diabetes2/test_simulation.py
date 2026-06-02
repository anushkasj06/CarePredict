"""
Simple test script to try out the simulation endpoints
"""

import requests
import json
import time

BASE_URL = "http://localhost:8000"

def test_quick_simulation():
    """Test the quick simulation button"""
    
    print("\n🧪 Testing Quick Simulation")
    print("="*50)
    
    # Test for each user
    for user_id in ['user_001', 'user_002', 'user_003']:
        print(f"\n👤 Simulating for {user_id}...")
        
        response = requests.get(f"{BASE_URL}/simulation/quick/{user_id}")
        
        if response.status_code == 200:
            result = response.json()
            print(f"✅ Success! {result['total_readings']} readings generated")
            print(f"📊 Avg Glucose: {result['summary']['avg_glucose']:.1f}")
            print(f"⚠️  High Risk Count: {result['summary']['high_risk_count']}")
        else:
            print(f"❌ Failed: {response.text}")
        
        time.sleep(2)

def test_single_reading():
    """Test single glucometer reading"""
    
    print("\n🧪 Testing Single Reading")
    print("="*50)
    
    reading = {
        "user_id": "user_001",
        "glucose": 142.5
    }
    
    response = requests.post(f"{BASE_URL}/glucometer/reading", json=reading)
    
    if response.status_code == 200:
        print("✅ Reading processed!")
        result = response.json()
        print(f"User: {result['user_name']}")
        print(f"Glucose: {result['glucose']}")
        print(f"Risk: {result['prediction']['severity'].upper()}")
    else:
        print(f"❌ Failed: {response.text}")

def test_custom_simulation():
    """Test custom simulation"""
    
    print("\n🧪 Testing Custom Simulation")
    print("="*50)
    
    config = {
        "user_id": "user_001",
        "readings_count": 3,
        "interval_seconds": 5,
        "glucose_min": 70,
        "glucose_max": 200
    }
    
    response = requests.post(f"{BASE_URL}/simulation/start", json=config)
    
    if response.status_code == 200:
        result = response.json()
        print(f"✅ Simulation started!")
        print(f"Simulation ID: {result['simulation_id']}")
        
        # Check status after a few seconds
        time.sleep(2)
        status = requests.get(f"{BASE_URL}/simulation/status/{result['simulation_id']}")
        print(f"Status: {status.json()}")
    else:
        print(f"❌ Failed: {response.text}")

if __name__ == "__main__":
    print("🚀 GLUCOMETER SIMULATION TEST")
    print("="*50)
    
    # Test health first
    health = requests.get(f"{BASE_URL}/health")
    print(f"API Health: {health.json()}")
    
    # Run tests
    test_single_reading()
    time.sleep(2)
    test_quick_simulation()
    time.sleep(2)
    test_custom_simulation()