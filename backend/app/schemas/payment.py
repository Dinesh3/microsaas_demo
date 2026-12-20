from pydantic import BaseModel, Field, field_validator
from typing import Literal, Optional
from datetime import datetime


class PaymentBase(BaseModel):
    customer_id: str = Field(min_length=1)
    quotation_id: Optional[str] = None
    type: Literal["Advance", "Stage Payment", "Final Payment"] = "Advance"
    amount_due: float = Field(gt=0, le=1_000_000_000, allow_inf_nan=False)
    due_date: Optional[datetime] = None
    notes: Optional[str] = None


class PaymentCreate(PaymentBase):
    pass


class PaymentUpdate(BaseModel):
    amount_paid: Optional[float] = Field(default=None, ge=0, le=1_000_000_000, allow_inf_nan=False)
    due_date: Optional[datetime] = None
    notes: Optional[str] = None

    @field_validator("amount_paid", mode="before")
    @classmethod
    def amount_paid_cannot_be_null(cls, value):
        if value is None:
            raise ValueError("Amount paid cannot be null")
        return value


class PaymentOut(PaymentBase):
    id: str
    amount_paid: float
    status: str
    paid_date: Optional[datetime] = None
    created_at: datetime

    class Config:
        from_attributes = True
