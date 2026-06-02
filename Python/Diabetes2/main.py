# main.py

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse, HTMLResponse
from fastapi.middleware.cors import CORSMiddleware
import matplotlib.pyplot as plt
import seaborn as sns
import io
import base64
from typing import List, Optional
import numpy as np
import os
from pathlib import Path
import json
import random
import asyncio
import httpx
from datetime import datetime, timedelta
from typing import List
import time
# 🔥 FIX: Change to the directory where this script is located
os.chdir(os.path.dirname(os.path.abspath(__file__)))
from schemas import PredictionInput, PredictionOutput, SeverityScale, GraphData, GlucometerReading, SimulationConfig, SimulationResult

from model import DiabetesModel

# ─── GROQ LLM Config ─────────────────────────────────────────────────
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_API_KEY = os.environ.get(
    "GROQ_API_KEY",
    "REDACTED_GROQ",
)
GROQ_MODEL = "openai/gpt-oss-120b"

# Verify model exists
print(f"📁 Working directory: {os.getcwd()}")
print(f"📄 Files in directory: {[f for f in os.listdir('.') if f.endswith('.pkl')]}")

# Initialize model
try:
    model = DiabetesModel('diabetes_model.pkl')
    print("✅ Model loaded successfully!")
except Exception as e:
    print(f"❌ Failed to load model: {e}")
    model = None

# Initialize FastAPI
app = FastAPI(
    title="Diabetes Prediction API",
    description="ML-powered diabetes risk assessment with severity visualization",
    version="2.0.0"
)

# Add CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/", response_class=HTMLResponse)
async def root():
    """Welcome page with API overview"""
    return """
    <html>
        <head>
            <title>Diabetes Prediction API</title>
            <style>
                body { font-family: Arial; max-width: 800px; margin: 50px auto; padding: 20px; }
                h1 { color: #2c3e50; }
                .endpoint { background: #f4f4f4; padding: 10px; margin: 10px 0; border-radius: 5px; }
                code { background: #e1e1e1; padding: 2px 5px; border-radius: 3px; }
            </style>
        </head>
        <body>
            <h1>🩺 Diabetes Prediction API</h1>
            <p>ML-powered diabetes risk assessment with 3-level severity classification</p>
            
            <h2>Available Endpoints:</h2>
            
            <div class="endpoint">
                <strong>POST /predict</strong> - Make diabetes prediction<br>
                <code>{
    "age": 45,
    "height": 170,
    "weight": 75,
    "glucose": 140,
    "pregnancies": 2,
    "family_diabetes": true
}</code>
            </div>
            
            <div class="endpoint">
                <strong>GET /severity-scale</strong> - Get severity levels information
            </div>
            
            <div class="endpoint">
                <strong>GET /graph/probability-gauge?probability=0.75</strong> - Get gauge chart
            </div>
            
            <div class="endpoint">
                <strong>GET /graph/risk-breakdown?age=45&bmi=28.5&glucose=140</strong> - Get risk visualization
            </div>
            
            <div class="endpoint">
                <strong>GET /health</strong> - Check API health
            </div>
            
            <p>📚 Visit <a href="/docs">/docs</a> for interactive Swagger documentation</p>
        </body>
    </html>
    """

@app.post("/predict", response_model=PredictionOutput)
async def predict_diabetes(input_data: PredictionInput):
    """Make diabetes prediction with severity assessment"""
    
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    try:
        # Convert to dict and predict
        result = model.predict(input_data.dict())
        
        return PredictionOutput(
            probability=result['probability'],
            severity=result['severity'],
            prediction=result['prediction'],
            bmi=result['bmi'],
            risk_factors=result['risk_factors'],
            recommendations=result['recommendations']
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── GROQ LLM Analysis for Diabetes ──────────────────────────────────
async def get_diabetes_llm_analysis(input_data: dict, result: dict):
    """Call Groq LLM for detailed diabetes risk analysis with medication & avoidance advice."""
    patient_summary = f"""
Patient Profile:
- Age: {input_data.get('age')}, Gender: {input_data.get('gender', 'Not specified')}
- Height: {input_data.get('height')} cm, Weight: {input_data.get('weight')} kg
- BMI: {result.get('bmi')}
- Fasting Blood Glucose: {input_data.get('glucose')} mg/dL
- Blood Pressure: {input_data.get('blood_pressure_sys', 'N/A')}/{input_data.get('blood_pressure_dia', 'N/A')} mmHg
- Pregnancies: {input_data.get('pregnancies', 0)}
- Family History of Diabetes: {input_data.get('family_diabetes')}

ML Model Prediction:
- Risk Level: {result.get('severity', '').upper()}
- Probability: {result.get('probability', 0):.1%}
- Prediction: {'DIABETIC RISK' if result.get('prediction') == 1 else 'NON-DIABETIC'}

Risk Factors Identified:
{json.dumps(result.get('risk_factors', []), indent=2)}

Model Recommendations:
{json.dumps(result.get('recommendations', []), indent=2)}
"""

    messages = [
        {
            "role": "system",
            "content": (
                "You are a senior endocrinologist AI assistant. You have been given the output of an ML model "
                "for a patient's diabetes risk assessment. "
                "Provide a thorough, personalised analysis with medication suggestions and things to avoid. "
                "This is NOT a diagnosis — always encourage consulting a doctor.\n\n"
                "Return ONLY valid JSON with this exact structure:\n"
                "{\n"
                '  "riskLevel": "Low | Medium | High",\n'
                '  "riskPercentage": <number>,\n'
                '  "summary": "2-3 sentence overview of the patient\'s diabetes risk",\n'
                '  "detailedAnalysis": "A thorough 4-6 sentence clinical-style explanation of why the model assigned this risk level, referencing specific patient values",\n'
                '  "keyRiskFactors": ["factor 1 explanation", "factor 2 explanation", ...],\n'
                '  "protectiveFactors": ["positive factor 1", ...],\n'
                '  "medicationSuggestions": ["medication/supplement suggestion 1", "medication/supplement suggestion 2", ...],\n'
                '  "thingsToAvoid": ["thing to avoid 1", "thing to avoid 2", ...],\n'
                '  "dietRecommendations": ["diet tip 1", "diet tip 2", ...],\n'
                '  "exerciseRecommendations": ["exercise tip 1", ...],\n'
                '  "lifestyleChanges": ["lifestyle change 1", ...],\n'
                '  "monitoringPlan": ["what to monitor and how often", ...],\n'
                '  "whenToSeeDoctor": "paragraph about warning signs and when to seek care"\n'
                "}"
            ),
        },
        {"role": "user", "content": patient_summary},
    ]

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            resp = await client.post(
                GROQ_API_URL,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {GROQ_API_KEY}",
                },
                json={
                    "model": GROQ_MODEL,
                    "messages": messages,
                    "temperature": 0.3,
                },
            )
            resp.raise_for_status()
            data = resp.json()
            content = data["choices"][0]["message"]["content"]

            try:
                return json.loads(content)
            except json.JSONDecodeError:
                if "```json" in content:
                    json_str = content.split("```json")[1].split("```")[0].strip()
                    return json.loads(json_str)
                elif "```" in content:
                    json_str = content.split("```")[1].split("```")[0].strip()
                    return json.loads(json_str)
                return {"raw_response": content}
    except Exception as e:
        print(f"LLM call failed: {e}")
        return {"error": str(e)}


from pydantic import BaseModel as PydanticBaseModel

class LivePredictionInput(PydanticBaseModel):
    """Input for live prediction - all data comes from backend"""
    age: int
    gender: Optional[str] = "Not specified"
    height: float
    weight: float
    glucose: float
    pregnancies: Optional[int] = 0
    family_diabetes: bool = False
    blood_pressure_sys: Optional[int] = 120
    blood_pressure_dia: Optional[int] = 80


@app.post("/predict-live")
async def predict_live(input_data: LivePredictionInput):
    """
    Live prediction endpoint - fetches all data from backend.
    Returns ML prediction + GROQ LLM detailed analysis.
    """
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")

    try:
        data_dict = input_data.dict()
        result = model.predict(data_dict)

        # Get LLM analysis
        llm_analysis = await get_diabetes_llm_analysis(data_dict, result)

        return {
            "probability": result['probability'],
            "severity": result['severity'],
            "prediction": result['prediction'],
            "bmi": result['bmi'],
            "risk_factors": result['risk_factors'],
            "recommendations": result['recommendations'],
            "model_used": result.get('model_used', 'Unknown'),
            "llm_analysis": llm_analysis,
            "input_summary": {
                "age": input_data.age,
                "gender": input_data.gender,
                "height": input_data.height,
                "weight": input_data.weight,
                "glucose": input_data.glucose,
                "bmi": result['bmi'],
                "blood_pressure": f"{input_data.blood_pressure_sys}/{input_data.blood_pressure_dia}",
                "family_diabetes": input_data.family_diabetes,
                "pregnancies": input_data.pregnancies,
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/severity-scale", response_model=List[SeverityScale])
async def get_severity_scale():
    """Get the severity scale definition"""
    if model is None:
        raise HTTPException(status_code=503, detail="Model not loaded")
    
    return model.get_severity_scale()

@app.get("/graph/probability-gauge")
async def get_probability_gauge(
    probability: float = Query(..., ge=0, le=1, description="Probability value 0-1")
):
    """Generate a gauge chart for probability visualization"""
    
    # Create gauge chart
    fig, ax = plt.subplots(figsize=(8, 4))
    
    # Define colors for severity levels
    colors = ['green', 'orange', 'red']
    levels = ['LOW', 'MEDIUM', 'HIGH']
    boundaries = [0, 0.3, 0.6, 1.0]
    
    # Create horizontal bar gauge
    for i in range(3):
        ax.barh(0, boundaries[i+1]-boundaries[i], left=boundaries[i], 
                color=colors[i], alpha=0.6, height=0.5, label=levels[i])
    
    # Add indicator
    ax.axvline(x=probability, color='black', linewidth=3, label=f'Your Risk: {probability:.1%}')
    
    # Customize
    ax.set_xlim(0, 1)
    ax.set_ylim(-0.5, 0.5)
    ax.set_xlabel('Probability')
    ax.set_title(f'Diabetes Risk Assessment: {probability:.1%}')
    ax.legend(loc='upper center', bbox_to_anchor=(0.5, -0.1), ncol=4)
    ax.set_yticks([])
    
    # Add percentage labels
    for i, boundary in enumerate(boundaries[:-1]):
        ax.text(boundary + 0.15, 0, f'{levels[i]}', 
                ha='center', va='center', fontweight='bold')
    
    # Convert to base64
    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight')
    plt.close()
    buf.seek(0)
    image_base64 = base64.b64encode(buf.getvalue()).decode()
    
    return JSONResponse({
        "image": f"data:image/png;base64,{image_base64}",
        "probability": probability,
        "severity": "LOW" if probability < 0.3 else "MEDIUM" if probability < 0.6 else "HIGH"
    })

@app.get("/graph/risk-breakdown")
async def get_risk_breakdown(
    age: int = Query(..., ge=0, le=120),
    bmi: float = Query(..., ge=10, le=50),
    glucose: float = Query(..., ge=50, le=400),
    pregnancies: int = Query(0, ge=0, le=20),
    family_diabetes: bool = Query(False)
):
    """Generate risk factor breakdown visualization"""
    
    # Calculate risk contributions
    risk_factors = {
        'Glucose > 125': 0.3 if glucose > 125 else 0,
        'BMI > 30': 0.25 if bmi > 30 else 0,
        'Age > 45': 0.2 if age > 45 else 0,
        'Family History': 0.15 if family_diabetes else 0,
        'Pregnancies > 4': 0.1 if pregnancies > 4 else 0
    }
    
    # Filter out zero contributions
    risk_factors = {k: v for k, v in risk_factors.items() if v > 0}
    
    if not risk_factors:
        risk_factors = {'No significant risk factors': 1.0}
    
    # Create pie chart
    fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 5))
    
    # Pie chart for risk factors
    colors = plt.cm.Set3(range(len(risk_factors)))
    wedges, texts, autotexts = ax1.pie(
        risk_factors.values(), 
        labels=risk_factors.keys(),
        autopct='%1.1f%%',
        colors=colors,
        startangle=90
    )
    ax1.set_title('Risk Factor Contribution')
    
    # Bar chart for comparison
    factors = list(risk_factors.keys())
    values = list(risk_factors.values())
    bars = ax2.bar(range(len(factors)), values, color=colors)
    ax2.set_title('Risk Factor Weights')
    ax2.set_ylabel('Weight')
    ax2.set_xticks(range(len(factors)))
    ax2.set_xticklabels(factors, rotation=45, ha='right')
    
    plt.tight_layout()
    
    # Convert to base64
    buf = io.BytesIO()
    plt.savefig(buf, format='png', bbox_inches='tight')
    plt.close()
    buf.seek(0)
    image_base64 = base64.b64encode(buf.getvalue()).decode()
    
    return JSONResponse({
        "image": f"data:image/png;base64,{image_base64}",
        "risk_factors": risk_factors
    })

# ============================================
# GLUCOMETER SIMULATION ENDPOINTS
# ============================================

# Store active simulations
active_simulations = {}

@app.post("/glucometer/reading")
async def receive_glucometer_reading(reading: GlucometerReading):
    """
    Endpoint that simulates real glucometer sending data
    This is what the actual device would call
    """
    try:
        # Load user data
        if not os.path.exists('user_data.json'):
            raise HTTPException(status_code=500, detail="User database not found")
            
        with open('user_data.json', 'r') as f:
            users = json.load(f)
        
        # Check if user exists
        if reading.user_id not in users:
            raise HTTPException(status_code=404, detail=f"User {reading.user_id} not found")
        
        user = users[reading.user_id]
        
        # Prepare complete data for prediction
        prediction_data = {
            "age": user['age'],
            "height": user['height'],
            "weight": user['weight'],
            "glucose": reading.glucose,
            "pregnancies": user['pregnancies'],
            "family_diabetes": user['family_diabetes'],
            # Use user's stored BP values (Option 1)
            "blood_pressure_sys": user.get('blood_pressure_sys', 120),
            "blood_pressure_dia": user.get('blood_pressure_dia', 80)
            # OR use default values (Option 2) - uncomment below if you prefer
            # "blood_pressure_sys": 120,
            # "blood_pressure_dia": 80
        }
        
        # Make prediction
        result = model.predict(prediction_data)
        
        # Log the reading
        print(f"\n{'='*60}")
        print(f"📟 GLUCOMETER READING - {reading.timestamp.strftime('%H:%M:%S')}")
        print(f"{'='*60}")
        print(f"User: {user['name']} ({reading.user_id})")
        print(f"Glucose: {reading.glucose} mg/dL")
        print(f"Blood Pressure: {prediction_data['blood_pressure_sys']}/{prediction_data['blood_pressure_dia']}")
        print(f"{'-'*60}")
        print(f"Risk Level: {result['severity'].upper()}")
        print(f"Probability: {result['probability']:.1%}")
        print(f"Prediction: {'DIABETIC' if result['prediction'] == 1 else 'NON-DIABETIC'}")
        print(f"{'-'*60}")
        print("Recommendations:")
        for rec in result['recommendations'][:3]:  # Show top 3
            print(f"  • {rec}")
        print(f"{'='*60}")
        
        # Save to history
        save_reading_to_history(reading.user_id, reading.glucose, reading.timestamp, result)
        
        return {
            "success": True,
            "timestamp": reading.timestamp,
            "user_id": reading.user_id,
            "user_name": user['name'],
            "glucose": reading.glucose,
            "prediction": result,
            "message": f"Reading processed successfully"
        }
        
    except FileNotFoundError:
        raise HTTPException(status_code=500, detail="User database not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/simulation/start")
async def start_simulation(config: SimulationConfig):
    """
    Start a simulation that generates multiple readings
    This is your "simulation button" endpoint
    """
    try:
        # Verify user exists
        with open('user_data.json', 'r') as f:
            users = json.load(f)
        
        if config.user_id not in users:
            raise HTTPException(status_code=404, detail=f"User {config.user_id} not found")
        
        # Create simulation task
        simulation_id = f"sim_{config.user_id}_{datetime.now().strftime('%Y%m%d_%H%M%S')}"
        
        # Store simulation config
        active_simulations[simulation_id] = {
            "config": config,
            "status": "running",
            "started_at": datetime.now(),
            "readings": []
        }
        
        # Start simulation in background
        asyncio.create_task(run_simulation(simulation_id, config))
        
        return {
            "success": True,
            "simulation_id": simulation_id,
            "message": f"Simulation started for user {config.user_id}",
            "details": {
                "user_id": config.user_id,
                "readings_count": config.readings_count,
                "interval_seconds": config.interval_seconds,
                "glucose_range": f"{config.glucose_min}-{config.glucose_max} mg/dL"
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/simulation/status/{simulation_id}")
async def get_simulation_status(simulation_id: str):
    """Check status of running simulation"""
    if simulation_id not in active_simulations:
        raise HTTPException(status_code=404, detail="Simulation not found")
    
    sim = active_simulations[simulation_id]
    
    return {
        "simulation_id": simulation_id,
        "status": sim["status"],
        "started_at": sim["started_at"],
        "readings_completed": len(sim["readings"]),
        "total_expected": sim["config"].readings_count,
        "recent_readings": sim["readings"][-5:]  # Last 5 readings
    }

@app.post("/simulation/stop/{simulation_id}")
async def stop_simulation(simulation_id: str):
    """Stop a running simulation"""
    if simulation_id in active_simulations:
        active_simulations[simulation_id]["status"] = "stopped"
        return {"success": True, "message": "Simulation stopped"}
    raise HTTPException(status_code=404, detail="Simulation not found")

@app.get("/simulation/quick/{user_id}")
async def quick_simulation(user_id: str):
    """
    Quick one-click simulation - generates 3 readings with 5 second intervals
    This is your simple "Simulate" button
    """
    try:
        # Load user data
        with open('user_data.json', 'r') as f:
            users = json.load(f)
        
        if user_id not in users:
            raise HTTPException(status_code=404, detail=f"User {user_id} not found")
        
        user = users[user_id]
        results = []
        
        print(f"\n{'#'*60}")
        print(f"🚀 QUICK SIMULATION STARTED for {user['name']}")
        print(f"{'#'*60}")
        
        # Generate 3 readings with realistic patterns
        patterns = [
            {"time": "Fasting (Morning)", "glucose": random.uniform(70, 100)},
            {"time": "After Breakfast", "glucose": random.uniform(100, 160)},
            {"time": "After Lunch", "glucose": random.uniform(100, 170)}
        ]
        
        for i, pattern in enumerate(patterns, 1):
            print(f"\n📊 Reading {i}/3 - {pattern['time']}")
            
            # Prepare prediction data
            prediction_data = {
                "age": user['age'],
                "height": user['height'],
                "weight": user['weight'],
                "glucose": round(pattern['glucose'], 1),
                "pregnancies": user['pregnancies'],
                "family_diabetes": user['family_diabetes'],
                "blood_pressure_sys": user.get('blood_pressure_sys', 120),
                "blood_pressure_dia": user.get('blood_pressure_dia', 80)
            }
            
            # Make prediction
            result = model.predict(prediction_data)
            
            results.append({
                "reading_number": i,
                "scenario": pattern['time'],
                "glucose": prediction_data['glucose'],
                "prediction": result
            })
            
            print(f"   Glucose: {prediction_data['glucose']} mg/dL")
            print(f"   Risk: {result['severity'].upper()} ({result['probability']:.1%})")
            
            # Save to history
            save_reading_to_history(
                user_id, 
                prediction_data['glucose'], 
                datetime.now(), 
                result
            )
            
            # Wait between readings (for demo effect)
            if i < len(patterns):
                print("   ⏱️  Waiting 3 seconds...")
                await asyncio.sleep(3)
        
        print(f"\n{'#'*60}")
        print(f"✅ QUICK SIMULATION COMPLETE")
        print(f"{'#'*60}")
        
        return {
            "success": True,
            "user_id": user_id,
            "user_name": user['name'],
            "total_readings": len(results),
            "readings": results,
            "summary": {
                "avg_glucose": sum(r['glucose'] for r in results) / len(results),
                "high_risk_count": sum(1 for r in results if r['prediction']['prediction'] == 1)
            }
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Helper function for background simulation
async def run_simulation(simulation_id: str, config: SimulationConfig):
    """Run simulation in background"""
    
    sim = active_simulations[simulation_id]
    
    try:
        for i in range(config.readings_count):
            if sim["status"] == "stopped":
                break
            
            # Generate random glucose
            glucose = random.uniform(config.glucose_min, config.glucose_max)
            
            # Create reading
            reading = GlucometerReading(
                user_id=config.user_id,
                glucose=round(glucose, 1)
            )
            
            # Process reading
            result = await receive_glucometer_reading(reading)
            
            # Store result
            sim["readings"].append({
                "reading_number": i + 1,
                "timestamp": datetime.now(),
                "glucose": glucose,
                "result": result
            })
            
            # Wait for next reading
            if i < config.readings_count - 1:
                await asyncio.sleep(config.interval_seconds)
        
        sim["status"] = "completed"
        sim["completed_at"] = datetime.now()
        
    except Exception as e:
        sim["status"] = "error"
        sim["error"] = str(e)

# Keep your existing helper functions
def save_reading_to_history(user_id, glucose, timestamp, prediction):
    """Save reading to CSV history"""
    import csv
    
    filename = f'readings_{user_id}.csv'
    file_exists = os.path.isfile(filename)
    
    with open(filename, 'a', newline='') as f:
        writer = csv.writer(f)
        if not file_exists:
            writer.writerow(['timestamp', 'glucose', 'probability', 'severity', 'prediction'])
        
        writer.writerow([
            timestamp,
            glucose,
            prediction['probability'],
            prediction['severity'],
            prediction['prediction']
        ])

@app.get("/health")
async def health_check():
    """Check if API is healthy"""
    return {
        "status": "healthy",
        "model_loaded": model is not None,
        "model_name": model.model_name if model else None,
        "version": "2.0.0"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8003)