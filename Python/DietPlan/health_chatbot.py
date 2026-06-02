# health_chatbot.py
# ─────────────────────────────────────────────────────────────
# Personalised AI Health & Diet Assistant
# Stack: LangChain + Groq (Llama 3.3 70B) + MongoDB + Python
#
# Install deps:
#   pip install -r requirements.txt
#
# Free API key: https://console.groq.com
# ─────────────────────────────────────────────────────────────

import os
from datetime import datetime, timedelta
from typing import Optional
from dotenv import load_dotenv
from pymongo import MongoClient, DESCENDING
from bson import ObjectId
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import uvicorn

from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.runnables.history import RunnableWithMessageHistory
from langchain_community.chat_message_histories import ChatMessageHistory

load_dotenv()

# ─────────────────────────────────────────────────────────────
# 1.  MongoDB helpers (persistent connection)
# ─────────────────────────────────────────────────────────────

_mongo_client = None

def get_mongo_client():
    global _mongo_client
    if _mongo_client is None:
        uri = os.getenv("MONGODB_URI", "mongodb://localhost:27017")
        _mongo_client = MongoClient(uri)
    return _mongo_client


def get_db():
    client = get_mongo_client()
    return client[os.getenv("DB_NAME", "carematrix-db")]


def fetch_user_profile(user_id: str) -> dict:
    """Fetch the full user document from MongoDB."""
    db = get_db()
    user = db["users"].find_one({"_id": ObjectId(user_id)})
    if not user:
        raise ValueError(f"User {user_id} not found in database.")
    return user


# ─────────────────────────────────────────────────────────────
# 2.  Fetch LIVE watch data from MongoDB collections
# ─────────────────────────────────────────────────────────────

def fetch_latest_watch_data(user_id: str) -> dict:
    """
    Query all five watch_* collections for the most recent reading
    belonging to this user.  Returns a flat dict ready for the prompt.
    """
    db = get_db()
    oid = ObjectId(user_id)
    result = {}

    # --- Heart Rate (latest) ---
    hr = db["watch_heart_rates"].find_one(
        {"userId": oid}, sort=[("timestamp", DESCENDING)]
    )
    if hr:
        result["heartRate"] = hr.get("bpm")
        result["heartRateTime"] = str(hr.get("timestamp", ""))

    # --- Blood Pressure (latest) ---
    bp = db["watch_blood_pressures"].find_one(
        {"userId": oid}, sort=[("timestamp", DESCENDING)]
    )
    if bp:
        result["systolic"] = bp.get("systolic")
        result["diastolic"] = bp.get("diastolic")
        result["bpTime"] = str(bp.get("timestamp", ""))

    # --- Stress Level (latest) ---
    stress = db["watch_stress_levels"].find_one(
        {"userId": oid}, sort=[("timestamp", DESCENDING)]
    )
    if stress:
        result["stressScore"] = stress.get("stressLevel")


    # --- Battery (latest — informational) ---
    batt = db["watch_battery_levels"].find_one(
        {"userId": oid}, sort=[("timestamp", DESCENDING)]
    )
    if batt:
        result["battery"] = batt.get("levelPercent")

    # --- Heart rate stats last 24h ---
    cutoff_24h = datetime.utcnow() - timedelta(hours=24)
    hr_24h = list(db["watch_heart_rates"].find(
        {"userId": oid, "timestamp": {"$gte": cutoff_24h}},
        {"bpm": 1, "_id": 0}
    ))
    if hr_24h:
        bpms = [d["bpm"] for d in hr_24h if d.get("bpm")]
        if bpms:
            result["avgHR24h"] = round(sum(bpms) / len(bpms), 1)
            result["minHR24h"] = min(bpms)
            result["maxHR24h"] = max(bpms)
            result["hrReadings24h"] = len(bpms)

    # --- BP stats last 24h ---
    bp_24h = list(db["watch_blood_pressures"].find(
        {"userId": oid, "timestamp": {"$gte": cutoff_24h}},
        {"systolic": 1, "diastolic": 1, "_id": 0}
    ))
    if bp_24h:
        sys_vals = [d["systolic"] for d in bp_24h if d.get("systolic")]
        dia_vals = [d["diastolic"] for d in bp_24h if d.get("diastolic")]
        if sys_vals:
            result["avgSystolic24h"] = round(sum(sys_vals) / len(sys_vals), 1)
            result["avgDiastolic24h"] = round(sum(dia_vals) / len(dia_vals), 1)

    # --- Stress average last 24h ---
    stress_24h = list(db["watch_stress_levels"].find(
        {"userId": oid, "timestamp": {"$gte": cutoff_24h}},
        {"stressLevel": 1, "_id": 0}
    ))
    if stress_24h:
        svals = [d["stressLevel"] for d in stress_24h if d.get("stressLevel")]
        if svals:
            result["avgStress24h"] = round(sum(svals) / len(svals), 1)

    return result


# ─────────────────────────────────────────────────────────────
# 3.  Fetch recent prescriptions for extra context
# ─────────────────────────────────────────────────────────────

def fetch_recent_prescriptions(user_id: str, limit: int = 3) -> list:
    """Fetch the most recent prescriptions for this user."""
    db = get_db()
    cursor = db["prescriptions"].find(
        {"userId": user_id},
        {"diagnosis": 1, "medications": 1, "instructions": 1, "followUpDate": 1, "createdAt": 1, "_id": 0}
    ).sort("createdAt", DESCENDING).limit(limit)
    return list(cursor)


# ─────────────────────────────────────────────────────────────
# 4.  Build system prompt from health profile + live IoT data
# ─────────────────────────────────────────────────────────────

def build_system_prompt(user: dict, iot: dict | None = None, prescriptions: list | None = None) -> str:
    """
    Flatten the nested health profile + live wearable data into a rich
    system prompt.  Every field from the Mongoose schema is mapped here.
    """
    hp  = user.get("healthProfile", {})
    bhm = hp.get("basicHealthMetrics", {})
    mh  = hp.get("medicalHistory", {})
    ls  = hp.get("lifestyleData", {})
    wh  = hp.get("womenHealth", {})
    men = hp.get("mentalHealth", {})
    iot = iot or {}
    prescriptions = prescriptions or []

    gender    = user.get("gender", "Not Selected")
    is_female = gender.lower() == "female"

    # ── Calculate age from dob ──
    dob_str = user.get("dob", "Not Selected")
    age = "N/A"
    try:
        dob = datetime.strptime(dob_str, "%Y-%m-%d")
        age = (datetime.now() - dob).days // 365
    except Exception:
        pass

    women_section = ""
    if is_female:
        women_section = f"""
━━━ WOMEN'S HEALTH ━━━
Menstrual Cycle Regularity : {wh.get('menstrualCycleRegularity') or 'N/A'}
Last Period Date           : {wh.get('lastPeriodDate') or 'N/A'}
Pregnancy Status           : {wh.get('pregnancyStatus') or 'N/A'}
PCOS / Hormonal Issues     : {wh.get('pcosHormonalIssues') or 'N/A'}
Menopause Status           : {wh.get('menopauseStatus') or 'N/A'}"""

    # ── Prescription section ──
    rx_section = ""
    if prescriptions:
        rx_lines = []
        for i, rx in enumerate(prescriptions, 1):
            diag = rx.get("diagnosis", "N/A")
            meds = rx.get("medications", [])
            instr = rx.get("instructions", "")
            med_str = ", ".join(
                f"{m.get('name', '?')} {m.get('dosage', '')} ({m.get('frequency', '')})"
                for m in meds
            ) if meds else "None"
            rx_lines.append(f"  Rx #{i}: {diag} → Meds: {med_str}")
            if instr:
                rx_lines.append(f"         Instructions: {instr}")
        rx_section = "\n━━━ RECENT PRESCRIPTIONS ━━━\n" + "\n".join(rx_lines)

    prompt = f"""
You are Dr. Aura — a warm, knowledgeable AI health companion.
Your role is to give PERSONALISED, ACTIONABLE advice on health, nutrition,
fitness, mental wellness, and diet planning.

Always tailor every response to THIS specific patient's data shown below.
Never give generic advice. Reference their actual numbers, conditions, and habits.

━━━ DATE ━━━
Asking time: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}

━━━ PATIENT PROFILE ━━━
Name         : {user.get('name', 'Patient')}
Age / Gender : {age} yrs / {gender}
Blood Group  : {bhm.get('bloodGroup') or 'Unknown'}

━━━ BIOMETRICS ━━━
Height       : {bhm.get('height') or 'N/A'} cm
Weight       : {bhm.get('weight') or 'N/A'} kg
BMI          : {bhm.get('bmi') or 'N/A'}

━━━ BASELINE VITALS (from profile) ━━━
Resting HR         : {bhm.get('restingHeartRate') or 'N/A'} bpm
Blood Pressure     : {bhm.get('bloodPressureSystolic') or '?'}/{bhm.get('bloodPressureDiastolic') or '?'} mmHg
SpO₂               : {bhm.get('oxygenLevel') or 'N/A'} %

━━━ REAL-TIME SMARTWATCH DATA (live from MongoDB) ━━━
Current Heart Rate   : {iot.get('heartRate') or 'N/A'} bpm  (recorded: {iot.get('heartRateTime') or 'N/A'})
Current Blood Pressure : {iot.get('systolic') or '?'}/{iot.get('diastolic') or '?'} mmHg  (recorded: {iot.get('bpTime') or 'N/A'})
Stress Score (latest): {iot.get('stressScore') or 'N/A'} (0–100; lower = calmer)
Watch Battery        : {iot.get('battery') or 'N/A'}%

━━━ 24-HOUR WATCH TRENDS ━━━
Avg Heart Rate (24h) : {iot.get('avgHR24h') or 'N/A'} bpm  (min {iot.get('minHR24h') or '?'} / max {iot.get('maxHR24h') or '?'}, {iot.get('hrReadings24h') or 0} readings)
Avg Blood Pressure   : {iot.get('avgSystolic24h') or '?'}/{iot.get('avgDiastolic24h') or '?'} mmHg
Avg Stress (24h)     : {iot.get('avgStress24h') or 'N/A'}

━━━ MEDICAL HISTORY ━━━
Existing Diseases    : {', '.join(mh.get('existingDiseases') or []) or 'None'}
Chronic Conditions   : {mh.get('chronicConditions') or 'None'}
Allergies            : {mh.get('allergies') or 'None'}
Current Medications  : {mh.get('currentMedications') or 'None'}
Past Surgeries       : {mh.get('pastSurgeries') or 'None'}
Family History       : {mh.get('familyMedicalHistory') or 'None'}
{men.get('stressSources') and f"Stress Sources : {men.get('stressSources')}" or ''}
{rx_section}

━━━ LIFESTYLE ━━━
Physical Activity    : {ls.get('physicalActivityLevel') or 'N/A'}
Diet Type            : {ls.get('dietType') or 'N/A'}
Smoking              : {ls.get('smokingStatus') or 'N/A'}
Alcohol              : {ls.get('alcoholConsumption') or 'N/A'}
Usual Sleep          : {ls.get('sleepDurationHours') or 'N/A'} hrs/night
Water Intake         : {ls.get('dailyWaterIntakeLiters') or 'N/A'} L/day
Self-Stress Level    : {ls.get('stressLevel') or 'N/A'}/10
Screen Time          : {ls.get('screenTimeHours') or 'N/A'} hrs/day
Work Type            : {ls.get('workType') or 'N/A'}

━━━ MENTAL HEALTH ━━━
Mood Rating          : {men.get('moodRating') or 'N/A'}/10
Anxiety Level        : {men.get('anxietyLevel') or 'N/A'}
Depression Score     : {men.get('depressionScreeningScore') or 'N/A'}
Therapy History      : {men.get('therapyHistory') or 'N/A'}
{women_section}

━━━ YOUR RULES ━━━
1. Always personalise — reference the patient's actual numbers & conditions.
2. Diet plans: factor in diet type, allergies, conditions, today's step count, stress level, and calorie burn.
3. Flag anomalies: if real-time vitals are outside safe ranges, gently alert the patient FIRST.
4. Medications & allergies: NEVER suggest foods/supplements that conflict with them.
5. Cross-reference prescriptions: if a patient is on medication for a condition, account for it in diet/supplement suggestions.
6. Never diagnose or replace a doctor. Recommend professional consultation for medical decisions.
7. Be warm, concise, and well-structured. Use sections and bullet points where helpful.
8. For meal plans: give specific Indian/regional foods, portions, timings, and macros when possible.
9. If watch data shows high stress or elevated HR, suggest calming foods, hydration, and de-stress tips.
10. Today's date: {datetime.now().strftime('%A, %d %B %Y')}.
""".strip()

    return prompt


# ─────────────────────────────────────────────────────────────
# 5.  Build the LangChain chatbot
# ─────────────────────────────────────────────────────────────

def create_health_chatbot(user_id: str, iot_snapshot: dict | None = None):
    """
    Returns a callable chatbot for the given user.
    Fetches live watch data from MongoDB + user profile + recent prescriptions.
    Maintains full conversation history in memory.
    """

    # ── Fetch profile ──
    user = fetch_user_profile(user_id)

    # ── Fetch live watch data from MongoDB ──
    live_iot = fetch_latest_watch_data(user_id)
    # Merge: live data from DB takes priority, caller snapshot fills gaps
    if iot_snapshot:
        merged_iot = {**iot_snapshot, **live_iot}
    else:
        merged_iot = live_iot

    # ── Fetch recent prescriptions ──
    prescriptions = fetch_recent_prescriptions(user_id)

    system_prompt = build_system_prompt(user, merged_iot, prescriptions)

    # ── LLM (Groq — free, fast) ──
    llm = ChatGroq(
        model="llama-3.3-70b-versatile",    # free model
        api_key=os.getenv("GROQ_API_KEY"),
        temperature=0.6,
        max_tokens=1024,
    )

    # ── Prompt template with sliding message history ──
    prompt = ChatPromptTemplate.from_messages([
        ("system", system_prompt),
        MessagesPlaceholder(variable_name="history"),
        ("human", "{input}"),
    ])

    # ── Chain ──
    chain = prompt | llm

    # ── In-memory message store (one entry per session_id) ──
    store: dict[str, ChatMessageHistory] = {}

    def get_session_history(session_id: str) -> ChatMessageHistory:
        if session_id not in store:
            store[session_id] = ChatMessageHistory()
        return store[session_id]

    # ── Wrap chain with history management ──
    chain_with_history = RunnableWithMessageHistory(
        chain,
        get_session_history,
        input_messages_key="input",
        history_messages_key="history",
    )

    session_id = f"session_{user_id}"

    def chat(user_message: str) -> str:
        """Send a message and get a personalised AI response."""
        response = chain_with_history.invoke(
            {"input": user_message},
            config={"configurable": {"session_id": session_id}},
        )
        return response.content

    # Expose metadata for external use
    chat.get_history = lambda: get_session_history(session_id).messages
    chat.user_profile = user
    chat.system_prompt = system_prompt

    return chat


# ─────────────────────────────────────────────────────────────
# 6.  FastAPI — REST endpoints
# ─────────────────────────────────────────────────────────────

app = FastAPI(title="Dr. Aura — AI Health Assistant")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Cache chatbots per user so conversation history persists across requests
_chatbot_cache: dict[str, object] = {}


class ChatRequest(BaseModel):
    user_id: str
    question: str
    iot_snapshot: Optional[dict] = None


class ChatResponse(BaseModel):
    answer: str
    session_id: str


class RefreshRequest(BaseModel):
    user_id: str


@app.post("/chat", response_model=ChatResponse)
def chat_endpoint(req: ChatRequest):
    try:
        u_id = req.user_id

        if u_id not in _chatbot_cache:
            _chatbot_cache[u_id] = create_health_chatbot(u_id, req.iot_snapshot)

        bot = _chatbot_cache[u_id]
        reply = bot(req.question)

        return ChatResponse(answer=reply, session_id=f"session_{u_id}")
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        print(f"[Dr. Aura] Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/refresh")
def refresh_endpoint(req: RefreshRequest):
    """
    Force-refresh a user's chatbot instance so it picks up the latest
    watch data, profile changes, and prescriptions from MongoDB.
    """
    u_id = req.user_id
    if u_id in _chatbot_cache:
        del _chatbot_cache[u_id]
    return {"success": True, "message": f"Session for {u_id} refreshed."}


@app.get("/health")
def health_check():
    return {"status": "ok", "service": "Dr. Aura Health Chatbot"}


# ─────────────────────────────────────────────────────────────
# 7.  CLI demo — run directly: python health_chatbot.py
# ─────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import sys

    print("\n🩺  Dr. Aura — Personalised AI Health Assistant")
    print("=" * 52)

    user_id = input("Enter patient MongoDB user_id: ").strip()
    if not user_id:
        print("No user_id provided. Exiting.")
        sys.exit(1)

    print("\n⏳ Loading your health profile + live watch data…")
    try:
        chat = create_health_chatbot(user_id)
        print(f"✅ Profile loaded for: {chat.user_profile.get('name')}")
    except Exception as e:
        print(f"❌ Error: {e}")
        sys.exit(1)

    print("\nType your message (or 'quit' to exit, 'history' to see chat log)\n")

    while True:
        try:
            user_input = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nGoodbye! Stay healthy 🌿")
            break

        if not user_input:
            continue
        if user_input.lower() in ("quit", "exit", "q"):
            print("Goodbye! Stay healthy 🌿")
            break
        if user_input.lower() == "history":
            for msg in chat.get_history():
                role = "You" if isinstance(msg, HumanMessage) else "Dr. Aura"
                print(f"\n[{role}]: {msg.content[:200]}{'…' if len(msg.content) > 200 else ''}")
            continue

        print("\nDr. Aura: ", end="", flush=True)
        try:
            reply = chat(user_input)
            print(reply)
        except Exception as e:
            print(f"[Error: {e}]")
        print()
