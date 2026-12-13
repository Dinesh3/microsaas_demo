from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)

    @field_validator("content")
    @classmethod
    def content_must_not_be_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be blank")
        return value


class ChatRequest(BaseModel):
    messages: list[ChatMessage] = Field(min_length=1, max_length=10)

    @model_validator(mode="after")
    def validate_turn_order(self):
        roles = [message.role for message in self.messages]
        if roles[0] != "user" or roles[-1] != "user":
            raise ValueError("Conversation must start and end with a user message")
        if any(left == right for left, right in zip(roles, roles[1:])):
            raise ValueError("Conversation messages must alternate roles")
        return self


class ChatResponse(BaseModel):
    answer: str
