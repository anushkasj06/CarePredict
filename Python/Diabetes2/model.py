# model.py

import joblib
import pandas as pd
import numpy as np
from enum import Enum
from typing import List, Tuple
from preprocessor import DataPreprocessor


class SeverityLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class DiabetesModel:
    def __init__(self, model_path='diabetes_model.pkl'):
        """Load trained model bundle safely"""
        try:
            print(f"📦 Loading model from: {model_path}")
            data = joblib.load(model_path)

            # Validate bundle structure
            required_keys = ['model', 'preprocessor', 'features']
            for key in required_keys:
                if key not in data:
                    raise ValueError(f"Missing key in model bundle: {key}")

            self.model = data['model']
            self.preprocessor = data['preprocessor']
            self.features = data['features']
            self.model_name = data.get('best_model_name', "Unknown Model")

            print(f"✅ Model loaded: {self.model_name}")
            print(f"✅ Features: {self.features}")

        except Exception as e:
            print(f"❌ Error loading model: {e}")
            raise RuntimeError(f"Model loading failed → {e}")

    # --------------------------------------------------
    # Severity Logic
    # --------------------------------------------------

    def get_severity(self, probability: float) -> Tuple[SeverityLevel, str, str]:
        """Determine severity level"""
        if probability < 0.3:
            return SeverityLevel.LOW, "green", "Low risk - Maintain healthy lifestyle"
        elif probability < 0.6:
            return SeverityLevel.MEDIUM, "orange", "Moderate risk - Consider lifestyle changes"
        else:
            return SeverityLevel.HIGH, "red", "High risk - Consult doctor"

    # --------------------------------------------------
    # Risk Factors
    # --------------------------------------------------

    def get_risk_factors(self, features: dict) -> List[str]:
        risk_factors = []

        if features.get('glucose', 0) > 125:
            risk_factors.append("High blood glucose")

        if features.get('bmi', 0) > 30:
            risk_factors.append("Obese BMI")
        elif features.get('bmi', 0) > 25:
            risk_factors.append("Overweight BMI")

        if features.get('age', 0) > 45:
            risk_factors.append("Age > 45")

        if features.get('pregnancies', 0) > 4:
            risk_factors.append("Multiple pregnancies")

        if features.get('family_diabetes', False):
            risk_factors.append("Family history")

        return risk_factors if risk_factors else ["No major risk factors"]

    # --------------------------------------------------
    # Recommendations
    # --------------------------------------------------

    def get_recommendations(self, severity: SeverityLevel, risk_factors: List[str]) -> List[str]:

        base = {
            SeverityLevel.LOW: [
                "✅ Maintain regular exercise (30 min/day)",
                "✅ Keep balanced diet",
                "✅ Annual health check-up",
                "✅ Monitor weight"
            ],
            SeverityLevel.MEDIUM: [
                "⚠️ Reduce sugar intake",
                "⚠️ Increase physical activity",
                "⚠️ Monitor glucose regularly",
                "⚠️ Improve diet quality"
            ],
            SeverityLevel.HIGH: [
                "🔴 Consult doctor immediately",
                "🔴 Monitor blood glucose daily",
                "🔴 Follow medical advice strictly",
                "🔴 Adopt lifestyle modifications"
            ]
        }

        recommendations = base[severity].copy()

        if "High blood glucose" in risk_factors:
            recommendations.append("📊 Track glucose levels")

        if "Obese BMI" in risk_factors or "Overweight BMI" in risk_factors:
            recommendations.append("⚖️ Consider weight management")

        if "Family history" in risk_factors:
            recommendations.append("👪 Discuss family risk with doctor")

        return recommendations

    # --------------------------------------------------
    # Prediction
    # --------------------------------------------------

    def predict(self, input_data: dict) -> dict:
        """Run full ML inference pipeline"""

        try:
            # Validate inputs
            required_inputs = ['age', 'height', 'weight', 'glucose', 'family_diabetes']
            for key in required_inputs:
                if key not in input_data:
                    raise ValueError(f"Missing required input: {key}")

            # Compute BMI
            height_m = input_data['height'] / 100
            bmi = round(input_data['weight'] / (height_m ** 2), 2)

            # Feature dictionary for model
            features = {
                'age': input_data['age'],
                'bmi': bmi,
                'glucose': input_data['glucose'],
                'pregnancies': input_data.get('pregnancies', 0),
                'family_diabetes': 1 if input_data['family_diabetes'] else 0
            }

            # Convert → DataFrame
            df = pd.DataFrame([features])

            # Preprocess using saved preprocessor
            X_scaled, _, _ = self.preprocessor.preprocess_pipeline(
                df,
                is_training=False
            )

            # Predict probability
            probability = float(self.model.predict_proba(X_scaled)[0][1])
            prediction = int(probability > 0.5)

            # Severity
            severity, color, description = self.get_severity(probability)

            # Risk Factors
            features_with_bmi = {**input_data, 'bmi': bmi}
            risk_factors = self.get_risk_factors(features_with_bmi)

            # Recommendations
            recommendations = self.get_recommendations(severity, risk_factors)

            return {
                'probability': round(probability, 3),
                'prediction': prediction,
                'severity': severity,
                'severity_color': color,
                'severity_description': description,
                'bmi': bmi,
                'risk_factors': risk_factors,
                'recommendations': recommendations,
                'model_used': self.model_name
            }

        except Exception as e:
            print(f"❌ Prediction error: {e}")
            raise RuntimeError(f"Inference failed → {e}")

    # --------------------------------------------------
    # Severity Scale (for graphs/UI)
    # --------------------------------------------------

    def get_severity_scale(self) -> List[dict]:
        return [
            {
                'level': 'LOW',
                'min': 0.0,
                'max': 0.3,
                'color': 'green',
                'description': 'Low risk'
            },
            {
                'level': 'MEDIUM',
                'min': 0.3,
                'max': 0.6,
                'color': 'orange',
                'description': 'Moderate risk'
            },
            {
                'level': 'HIGH',
                'min': 0.6,
                'max': 1.0,
                'color': 'red',
                'description': 'High risk'
            }
        ]