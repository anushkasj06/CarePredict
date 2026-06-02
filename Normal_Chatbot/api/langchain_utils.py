from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder
from langchain_core.output_parsers import StrOutputParser
from langchain_groq import ChatGroq


# MEDICAL PROMPT: Preserve medical context in multi-turn conversations
contextualize_q_system_prompt = (
    "You are a medical conversation context analyzer. "
    "Given chat history and a user's latest health question, reformulate it as a standalone question "
    "that preserves all medical details (symptoms, conditions, medications, duration, severity, location). "
    "The reformulated question must be understandable without reading the chat history. "
    "Return ONLY the reformulated question - no explanations."
)

CONTEXT_PROMPT = ChatPromptTemplate.from_messages([
    ("system", contextualize_q_system_prompt),
    MessagesPlaceholder(variable_name="chat_history"),
    ("human", "{input}")
])


contextualise_chain = (
    CONTEXT_PROMPT
    | ChatGroq(model="llama-3.3-70b-versatile", temperature=0)
    | StrOutputParser()
).with_config(run_name="contextualise_chain")