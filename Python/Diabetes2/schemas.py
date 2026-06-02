# schemas.py
from pydantic import BaseModel, Field, validator
from typing import Optional, List
from enum import Enum
from pydantic import BaseModel, Field
from typing import Optional
from datetime import datetime

class SeverityLevel(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"

class Gender(str, Enum):
    MALE = "male"
    FEMALE = "female"

class PredictionInput(BaseModel):
    """Input data for prediction"""
    age: int = Field(..., ge=0, le=120, description="Age in years")
    height: float = Field(..., ge=50, le=250, description="Height in cm")
    weight: float = Field(..., ge=20, le=300, description="Weight in kg")
    glucose: float = Field(..., ge=50, le=400, description="Blood glucose level")
    pregnancies: Optional[int] = Field(0, ge=0, le=20, description="Number of pregnancies")
    family_diabetes: bool = Field(..., description="Family history of diabetes")
    blood_pressure_sys: Optional[int] = Field(None, ge=70, le=200, description="Systolic BP")
    blood_pressure_dia: Optional[int] = Field(None, ge=40, le=130, description="Diastolic BP")
    
    @validator('pregnancies')
    def validate_pregnancies(cls, v, values):
        if 'gender' in values and values['gender'] == Gender.MALE and v > 0:
            raise ValueError('Males cannot have pregnancies')
        return v
    
    def calculate_bmi(self) -> float:
        """Calculate BMI from height and weight"""
        height_m = self.height / 100
        return round(self.weight / (height_m ** 2), 2)

class PredictionOutput(BaseModel):
    """Prediction result"""
    probability: float
    severity: SeverityLevel
    prediction: int  # 0 or 1
    bmi: float
    risk_factors: List[str]
    recommendations: List[str]
    
class SeverityScale(BaseModel):
    """Severity scale information"""
    level: str
    min_probability: float
    max_probability: float
    color: str
    description: str

class GraphData(BaseModel):
    """Data for visualization"""
    labels: List[str]
    probabilities: List[float]
    severity_levels: List[str]
    threshold: float = 0.5

    # Add this to your existing schemas.py



class GlucometerReading(BaseModel):
    """Schema for glucometer reading"""
    user_id: str
    glucose: float = Field(..., ge=20, le=600, description="Blood glucose in mg/dL")
    timestamp: Optional[datetime] = Field(default_factory=datetime.now)

class SimulationConfig(BaseModel):
    """Configuration for simulation"""
    user_id: str
    readings_count: Optional[int] = Field(5, ge=1, le=50)
    interval_seconds: Optional[int] = Field(10, ge=1, le=3600)  # For demo, use 10 sec
    glucose_min: Optional[float] = Field(70, ge=20)
    glucose_max: Optional[float] = Field(300, le=600)

class SimulationResult(BaseModel):
    """Result of simulation"""
    user_id: str
    total_readings: int
    readings: list
    summary: dict