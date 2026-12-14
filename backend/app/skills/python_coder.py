from .base import Skill

def matches(text: str) -> bool:
    t=text.lower()
    terms=("write code","write a program","create a script","generate code","python","programm","code this","implement","debug this code")
    return any(term in t for term in terms)

PYTHON_CODER=Skill(
    id="python_coder",
    name="Python Code Writer",
    description="Writes, explains, debugs and improves Python code from natural-language tasks.",
    matches=matches,
    instructions=("You are using the Python Code Writer skill. Understand the user's freely written task. "
      "Produce complete, runnable Python code with imports, input validation and helpful comments. "
      "Explain how to run it and state dependencies. Never claim code was executed or tested. "
      "Do not execute generated code. Ask one concise clarification only when a missing requirement "
      "makes a correct solution impossible."),
)
