from typing import TypedDict, List, Literal
from pydantic import BaseModel, Field
from langchain_groq import ChatGroq
from langchain_huggingface import HuggingFaceEmbeddings
from langchain_core.messages import BaseMessage
import os
from dotenv import load_dotenv

load_dotenv()

print("GROQ KEY:", os.getenv("GROQ_API_KEY"))

# ── Pydantic schemas ─────────────────────────────────────────────────
class RouteDecision(BaseModel):
    route: Literal["rag", "answer", "end"]
    reply: str | None = Field(None, description="Filled only when route == 'end'")

class RagJudge(BaseModel):
    sufficient: bool

router_llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    temperature=0,
).with_structured_output(RouteDecision)

judge_llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    temperature=0,
).with_structured_output(RagJudge)

answer_llm = ChatGroq(
    model="llama-3.3-70b-versatile",
    temperature=0.7,
)

class AgentState(TypedDict, total=False):
    messages:    List[BaseMessage]
    route:       Literal["rag", "answer", "end"]
    rag:         str
    web:         str
    web_sources: List[str]   # URLs collected from web search