from typing import Literal
from langchain_core.messages import HumanMessage, AIMessage, SystemMessage
from shared import AgentState, router_llm, judge_llm, answer_llm, RouteDecision, RagJudge
from tools import rag_search_tool, web_search_tool

# ── Node 1: decision/router ─────────────────────────────────────────
def router_node(state: AgentState) -> AgentState:
    system_prompt = (
        "You are a medical query router for a healthcare AI assistant. "
        "Classify the user's message into one of three routes:\n"
        "- 'end': for greetings, small-talk, or questions already answered in the conversation history "
        "(also provide a brief, friendly 'reply').\n"
        "- 'rag': for clinical questions about diseases, symptoms, medications, treatments, diagnostics, "
        "medical procedures, lab results, or any topic that requires verified medical knowledge from the knowledge base.\n"
        "- 'answer': for general health information or simple factual questions you can answer "
        "confidently without referencing external medical sources.\n"
        "When in doubt about a medical topic, prefer 'rag' to ensure accuracy."
    )
    messages = [SystemMessage(content=system_prompt)] + state["messages"]
    result: RouteDecision = router_llm.invoke(messages)

    out = {"messages": state["messages"], "route": result.route}
    if result.route == "end":
        out["messages"] = state["messages"] + [AIMessage(content=result.reply or "Hello! How can I assist you with your health concerns today?")]
    return out

# ── Node 2: RAG lookup ───────────────────────────────────────────────
def rag_node(state: AgentState) -> AgentState:
    query = next((m.content for m in reversed(state["messages"])
                  if isinstance(m, HumanMessage)), "")

    chunks = rag_search_tool.invoke({"query": query})

    # Use structured output to judge if RAG results are sufficient
    judge_messages = [
        ("system", (
            "You are a medical information quality evaluator. "
            "Assess whether the retrieved knowledge base content provides sufficient clinical detail "
            "to accurately and safely answer the patient's or clinician's question. "
            "Consider: clinical relevance, completeness of medical detail (dosage, contraindications, "
            "diagnostic criteria, treatment protocols), and whether any critical medical nuances are missing. "
            "If the retrieved content is vague, outdated, or misses key medical specifics, "
            "mark it as insufficient so a web search can provide more current information."
        )),
        ("user", f"Medical Question: {query}\n\nRetrieved Knowledge Base Content:\n{chunks}\n\nIs this content sufficient to provide an accurate, safe, and complete medical answer?")
    ]

    verdict: RagJudge = judge_llm.invoke(judge_messages)

    return {
        **state,
        "rag": chunks,
        "route": "answer" if verdict.sufficient else "web"
    }

# ── Node 3: web search ───────────────────────────────────────────────
def web_node(state: AgentState) -> AgentState:
    import re
    query = next((m.content for m in reversed(state["messages"])
                  if isinstance(m, HumanMessage)), "")
    snippets = web_search_tool.invoke({"query": query})

    # Parse URLs from the formatted Tavily output ("URL: https://..." lines)
    urls = re.findall(r"URL:\s*(https?://\S+)", snippets)

    return {**state, "web": snippets, "web_sources": urls, "route": "answer"}

# ── Node 4: final answer ─────────────────────────────────────────────
def answer_node(state: AgentState) -> AgentState:
    user_q = next((m.content for m in reversed(state["messages"])
                   if isinstance(m, HumanMessage)), "")

    ctx_parts = []
    if state.get("rag"):
        ctx_parts.append("Knowledge Base Information:\n" + state["rag"])
    if state.get("web"):
        ctx_parts.append("Web Search Results:\n" + state["web"])

    context = "\n\n".join(ctx_parts) if ctx_parts else "No external context available."

    prompt = f"""You are a knowledgeable and empathetic medical AI assistant. Answer the patient's or clinician's question using the provided context from verified medical sources.

Medical Question: {user_q}

Available Medical Context:
{context}

Instructions:
- Provide a clear, accurate, and clinically sound response based on the context above.
- Use patient-friendly language where appropriate, but maintain medical accuracy.
- If discussing medications, include relevant dosage guidance, common side effects, or contraindications if present in the context.
- If the question involves symptoms, mention when the patient should seek immediate medical attention.
- Structure your response clearly using bullet points or numbered steps if listing multiple items.
- Always end with a reminder that this information is for educational purposes and the patient should consult a qualified healthcare professional for personal medical advice."""
    messages = state["messages"] + [HumanMessage(content=prompt)]
    ans = answer_llm.invoke(messages).content

    # Append web source links if a web search was performed
    sources = state.get("web_sources", [])
    if sources:
        links = "\n".join(f"  {i+1}. {url}" for i, url in enumerate(sources))
        ans += f"\n\n---\n\U0001f310 **Web Sources:**\n{links}"

    return {
        **state,
        "messages": state["messages"] + [AIMessage(content=ans)]
    }