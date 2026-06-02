"""
Heart Disease Risk Prediction – FastAPI Server
================================================
- Loads the trained XGBoost model
- Accepts patient features, returns risk level (Low/Medium/High) with probability %
- Generates SHAP-based explainability
- Calls Groq LLM (openai/gpt-oss-120b) for detailed analysis & recommendations
"""

import os
import json
import numpy as np
import pandas as pd
import joblib
import shap
import httpx
from contextlib import asynccontextmanager
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from typing import Optional

# ─── paths ───────────────────────────────────────────────────────────
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODEL_DIR = os.path.join(BASE_DIR, "model_artifacts")

# ─── globals loaded at startup ────────────────────────────────────────
ensemble_model = None
xgb_model = None
scaler = None
label_encoders = None
feature_cols = None
explainer = None

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_API_KEY = os.environ.get(
    "GROQ_API_KEY",
    "REDACTED_GROQ",
)
GROQ_MODEL = "openai/gpt-oss-120b"


# ─── lifespan ─────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    global ensemble_model, xgb_model, scaler, label_encoders, feature_cols, explainer
    ensemble_model = joblib.load(os.path.join(MODEL_DIR, "ensemble_model.pkl"))
    xgb_model = joblib.load(os.path.join(MODEL_DIR, "xgb_heart_model.pkl"))
    scaler = joblib.load(os.path.join(MODEL_DIR, "scaler.pkl"))
    label_encoders = joblib.load(os.path.join(MODEL_DIR, "label_encoders.pkl"))
    feature_cols = joblib.load(os.path.join(MODEL_DIR, "feature_cols.pkl"))
    explainer = shap.TreeExplainer(xgb_model)
    print("✅  Ensemble model, XGBoost, and SHAP explainer loaded")
    yield


app = FastAPI(title="Heart Disease Risk Prediction API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── request / response schemas ──────────────────────────────────────
class PatientInput(BaseModel):
    age: int = Field(..., ge=1, le=120)
    sex: str = Field(..., description="Male or Female")
    cholesterol: float = Field(..., ge=50, le=600)
    systolic_bp: float = Field(..., ge=60, le=250)
    diastolic_bp: float = Field(..., ge=30, le=180)
    heart_rate: float = Field(default=72, ge=30, le=200)
    diabetes: bool = False
    family_history: bool = False
    smoking: bool = False
    obesity: bool = False
    alcohol_consumption: bool = False
    exercise_hours_per_week: float = Field(default=2.0, ge=0, le=40)
    diet: str = Field(default="Average", description="Healthy / Average / Unhealthy")
    previous_heart_problems: bool = False
    medication_use: bool = False
    stress_level: int = Field(default=5, ge=1, le=10)
    sedentary_hours_per_day: float = Field(default=6.0, ge=0, le=24)
    bmi: float = Field(default=25.0, ge=10, le=60)
    triglycerides: float = Field(default=150.0, ge=30, le=1000)
    physical_activity_days_per_week: int = Field(default=3, ge=0, le=7)
    sleep_hours_per_day: float = Field(default=7.0, ge=0, le=24)


class PredictionResponse(BaseModel):
    risk_level: str
    risk_percentage: float
    risk_probabilities: dict
    shap_explanation: list
    top_risk_factors: list
    top_protective_factors: list
    llm_analysis: Optional[dict] = None


# ─── helpers ──────────────────────────────────────────────────────────
FEATURE_DISPLAY_NAMES = {
    "Age": "Age",
    "Sex_enc": "Sex",
    "Cholesterol": "Cholesterol",
    "Systolic_BP": "Systolic Blood Pressure",
    "Diastolic_BP": "Diastolic Blood Pressure",
    "Heart Rate": "Heart Rate",
    "Diabetes": "Diabetes",
    "Family History": "Family History",
    "Smoking": "Smoking",
    "Obesity": "Obesity",
    "Alcohol Consumption": "Alcohol Consumption",
    "Exercise Hours Per Week": "Exercise Hours/Week",
    "Diet_enc": "Diet Quality",
    "Previous Heart Problems": "Previous Heart Problems",
    "Medication Use": "Medication Use",
    "Stress Level": "Stress Level",
    "Sedentary Hours Per Day": "Sedentary Hours/Day",
    "BMI": "BMI",
    "Triglycerides": "Triglycerides",
    "Physical Activity Days Per Week": "Physical Activity Days/Week",
    "Sleep Hours Per Day": "Sleep Hours/Day",
    # Engineered features
    "Age_x_Chol": "Age × Cholesterol",
    "Age_x_SBP": "Age × Blood Pressure",
    "BMI_x_Sedentary": "BMI × Sedentary Hours",
    "Chol_Trig_ratio": "Cholesterol / Triglycerides Ratio",
    "BP_product": "Blood Pressure Product",
    "Exercise_deficit": "Exercise Deficit",
    "Age_squared": "Age² (Non-linear Age Effect)",
    "BMI_squared": "BMI² (Non-linear BMI Effect)",
    "Risk_factor_count": "Cumulative Risk Factors",
    "HR_x_Stress": "Heart Rate × Stress",
}


def build_feature_vector(inp: PatientInput) -> np.ndarray:
    """Convert user input ➜ scaled feature vector matching training order."""
    sex_enc = label_encoders["Sex"].transform([inp.sex.capitalize()])[0]
    diet_val = inp.diet.capitalize()
    if diet_val not in label_encoders["Diet"].classes_:
        diet_val = "Average"
    diet_enc = label_encoders["Diet"].transform([diet_val])[0]

    raw = {
        # Original features
        "Age": inp.age,
        "Sex_enc": sex_enc,
        "Cholesterol": inp.cholesterol,
        "Systolic_BP": inp.systolic_bp,
        "Diastolic_BP": inp.diastolic_bp,
        "Heart Rate": inp.heart_rate,
        "Diabetes": int(inp.diabetes),
        "Family History": int(inp.family_history),
        "Smoking": int(inp.smoking),
        "Obesity": int(inp.obesity),
        "Alcohol Consumption": int(inp.alcohol_consumption),
        "Exercise Hours Per Week": inp.exercise_hours_per_week,
        "Diet_enc": diet_enc,
        "Previous Heart Problems": int(inp.previous_heart_problems),
        "Medication Use": int(inp.medication_use),
        "Stress Level": inp.stress_level,
        "Sedentary Hours Per Day": inp.sedentary_hours_per_day,
        "BMI": inp.bmi,
        "Triglycerides": inp.triglycerides,
        "Physical Activity Days Per Week": inp.physical_activity_days_per_week,
        "Sleep Hours Per Day": inp.sleep_hours_per_day,
        # Engineered features
        "Age_x_Chol": inp.age * inp.cholesterol,
        "Age_x_SBP": inp.age * inp.systolic_bp,
        "BMI_x_Sedentary": inp.bmi * inp.sedentary_hours_per_day,
        "Chol_Trig_ratio": inp.cholesterol / (inp.triglycerides + 1),
        "BP_product": inp.systolic_bp * inp.diastolic_bp,
        "Exercise_deficit": inp.sedentary_hours_per_day - inp.exercise_hours_per_week,
        "Age_squared": inp.age ** 2,
        "BMI_squared": inp.bmi ** 2,
        "Risk_factor_count": (
            int(inp.diabetes) + int(inp.family_history) + int(inp.smoking) +
            int(inp.obesity) + int(inp.previous_heart_problems)
        ),
        "HR_x_Stress": inp.heart_rate * inp.stress_level,
    }
    row = pd.DataFrame([raw], columns=feature_cols)
    return scaler.transform(row)


def classify_risk(prob_positive: float) -> str:
    """Map the model's positive-class probability to Low / Medium / High."""
    if prob_positive < 0.35:
        return "Low"
    elif prob_positive < 0.65:
        return "Medium"
    else:
        return "High"


def compute_shap(scaled_vector: np.ndarray):
    """Return per-feature SHAP values + sorted risk / protective factors."""
    shap_values = explainer.shap_values(scaled_vector)

    # For binary classification shap_values may be a list (one per class)
    if isinstance(shap_values, list):
        sv = shap_values[1][0]  # positive-class SHAP
    elif shap_values.ndim == 3:
        sv = shap_values[0, :, 1]
    else:
        sv = shap_values[0]

    explanation = []
    for col, val in zip(feature_cols, sv):
        explanation.append(
            {
                "feature": FEATURE_DISPLAY_NAMES.get(col, col),
                "shap_value": round(float(val), 4),
                "impact": "increases risk" if val > 0 else "decreases risk",
            }
        )

    sorted_exp = sorted(explanation, key=lambda x: abs(x["shap_value"]), reverse=True)
    risk_factors = [e for e in sorted_exp if e["shap_value"] > 0][:5]
    protective = [e for e in sorted_exp if e["shap_value"] <= 0][:5]
    return explanation, risk_factors, protective


async def get_llm_analysis(inp: PatientInput, risk_level: str, risk_pct: float, risk_factors, protective_factors):
    """Call Groq LLM for detailed analysis, recommendations, and explanation."""
    patient_summary = f"""
Patient Profile:
- Age: {inp.age}, Sex: {inp.sex}
- Cholesterol: {inp.cholesterol} mg/dL, Triglycerides: {inp.triglycerides} mg/dL
- Blood Pressure: {inp.systolic_bp}/{inp.diastolic_bp} mmHg
- Heart Rate: {inp.heart_rate} bpm, BMI: {inp.bmi}
- Diabetes: {inp.diabetes}, Family History: {inp.family_history}
- Smoking: {inp.smoking}, Obesity: {inp.obesity}
- Alcohol: {inp.alcohol_consumption}, Diet: {inp.diet}
- Exercise: {inp.exercise_hours_per_week} hrs/week, Activity days: {inp.physical_activity_days_per_week}/week
- Previous Heart Problems: {inp.previous_heart_problems}
- Medication Use: {inp.medication_use}
- Stress Level: {inp.stress_level}/10
- Sedentary Hours: {inp.sedentary_hours_per_day} hrs/day
- Sleep: {inp.sleep_hours_per_day} hrs/day

ML Model Prediction:
- Risk Level: {risk_level} ({risk_pct:.1f}%)

Top Risk Factors (from SHAP explainability):
{json.dumps(risk_factors, indent=2)}

Top Protective Factors:
{json.dumps(protective_factors, indent=2)}
"""

    messages = [
        {
            "role": "system",
            "content": (
                "You are a senior cardiologist AI assistant. You have been given the output of an ML model "
                "(XGBoost + SHAP explainability) for a patient's heart disease risk assessment. "
                "Provide a thorough, personalised analysis. This is NOT a diagnosis — always encourage "
                "consulting a doctor.\n\n"
                "Return ONLY valid JSON with this exact structure:\n"
                "{\n"
                '  "riskLevel": "Low | Medium | High",\n'
                '  "riskPercentage": <number>,\n'
                '  "summary": "2-3 sentence overview of the patient\'s heart health",\n'
                '  "detailedAnalysis": "A thorough 4-6 sentence clinical-style explanation of why the model assigned this risk level, referencing specific patient values and SHAP factors",\n'
                '  "keyDrivers": ["factor 1 explanation", "factor 2 explanation", ...],\n'
                '  "protectiveFactors": ["positive factor 1", ...],\n'
                '  "immediateActions": ["actionable step 1", "actionable step 2", ...],\n'
                '  "longTermHabits": ["habit 1", "habit 2", ...],\n'
                '  "dietRecommendations": ["diet tip 1", "diet tip 2", ...],\n'
                '  "exerciseRecommendations": ["exercise tip 1", ...],\n'
                '  "whenToSeeDoctor": "paragraph about warning signs and when to seek care",\n'
                '  "monitoringPlan": ["what to monitor and how often", ...]\n'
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

            # Try to parse JSON from response
            try:
                return json.loads(content)
            except json.JSONDecodeError:
                # Try to extract JSON from markdown code block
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


# ─── endpoints ────────────────────────────────────────────────────────
@app.get("/health")
async def health():
    return {"status": "ok", "model_loaded": ensemble_model is not None}


@app.post("/predict", response_model=PredictionResponse)
async def predict(inp: PatientInput):
    try:
        scaled = build_feature_vector(inp)

        # Probabilities – use ensemble model for final prediction
        probs = ensemble_model.predict_proba(scaled)[0]
        prob_positive = float(probs[1]) if len(probs) > 1 else float(probs[0])
        risk_pct = round(prob_positive * 100, 1)
        risk_level = classify_risk(prob_positive)

        prob_dict = {
            "low_risk": round(float(probs[0]) * 100, 1),
            "high_risk": round(float(probs[1]) * 100, 1) if len(probs) > 1 else 0.0,
        }

        # SHAP
        explanation, risk_factors, protective = compute_shap(scaled)

        # LLM analysis
        llm_result = await get_llm_analysis(inp, risk_level, risk_pct, risk_factors, protective)

        return PredictionResponse(
            risk_level=risk_level,
            risk_percentage=risk_pct,
            risk_probabilities=prob_dict,
            shap_explanation=explanation,
            top_risk_factors=risk_factors,
            top_protective_factors=protective,
            llm_analysis=llm_result,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/predict-live")
async def predict_live(inp: PatientInput):
    """
    Live prediction endpoint - same as /predict but named to match the
    frontend auto-fetch flow. All data comes from backend, no user input.
    """
    return await predict(inp)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8002, reload=True)
