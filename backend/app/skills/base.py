from dataclasses import dataclass
from typing import Callable
@dataclass(frozen=True)
class Skill:
    id: str
    name: str
    description: str
    matches: Callable[[str], bool]
    instructions: str
