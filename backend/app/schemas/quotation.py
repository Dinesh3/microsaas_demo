from pydantic import BaseModel, Field, field_validator, model_validator
from typing import Optional, List
from datetime import datetime

from app.models.quotation import QuotationStatus


class ProductBase(BaseModel):
    name: str = Field(min_length=1, max_length=160)
    category: Optional[str] = None
    unit: str = Field(default="Sq Ft", min_length=1, max_length=40)
    purchase_cost: float = Field(default=0, ge=0, le=1_000_000_000, allow_inf_nan=False)
    standard_selling_price: float = Field(default=0, ge=0, le=1_000_000_000, allow_inf_nan=False)
    minimum_selling_price: float = Field(default=0, ge=0, le=1_000_000_000, allow_inf_nan=False)
    labour_cost: float = Field(default=0, ge=0, le=1_000_000_000, allow_inf_nan=False)
    installation_cost: float = Field(default=0, ge=0, le=1_000_000_000, allow_inf_nan=False)
    tax_percent: float = Field(default=0, ge=0, le=100, allow_inf_nan=False)
    supplier: Optional[str] = None

    @model_validator(mode="after")
    def minimum_price_not_above_standard(self):
        if self.minimum_selling_price > self.standard_selling_price:
            raise ValueError("Minimum selling price cannot exceed standard selling price")
        return self


class ProductCreate(ProductBase):
    pass


class ProductOut(ProductBase):
    id: str

    class Config:
        from_attributes = True


class QuotationItemIn(BaseModel):
    product_id: str = Field(min_length=1)
    product_name: str = Field(min_length=1, max_length=160)
    quantity: float = Field(gt=0, le=1_000_000, allow_inf_nan=False)
    unit: str = "Sq Ft"


class QuotationItemOut(BaseModel):
    id: str
    product_id: Optional[str] = None
    product_name: str
    quantity: float
    unit: str
    unit_price: float
    line_total: float

    class Config:
        from_attributes = True


class QuotationCreate(BaseModel):
    customer_id: str
    items: List[QuotationItemIn] = Field(min_length=1, max_length=100)
    transport_cost: float = Field(default=0, ge=0, le=1_000_000_000, allow_inf_nan=False)
    discount: float = Field(default=0, ge=0, le=1_000_000_000, allow_inf_nan=False)
    notes: Optional[str] = None
    valid_days: int = Field(default=7, ge=1, le=365)


class QuotationUpdate(BaseModel):
    status: Optional[QuotationStatus] = None
    discount: Optional[float] = Field(default=None, ge=0, le=1_000_000_000, allow_inf_nan=False)
    transport_cost: Optional[float] = Field(default=None, ge=0, le=1_000_000_000, allow_inf_nan=False)
    notes: Optional[str] = None

    @field_validator("discount", "transport_cost", mode="before")
    @classmethod
    def monetary_updates_cannot_be_null(cls, value):
        if value is None:
            raise ValueError("Pricing values cannot be null")
        return value

    @field_validator("status", mode="before")
    @classmethod
    def status_cannot_be_null(cls, value):
        if value is None:
            raise ValueError("Quotation status cannot be null")
        return value


class QuotationOut(BaseModel):
    id: str
    quotation_number: str
    customer_id: str
    version: int
    parent_quotation_id: Optional[str] = None
    status: str
    subtotal: float
    labour_total: float
    installation_total: float
    transport_cost: float
    tax_total: float
    discount: float
    total_value: float
    estimated_cost: float
    estimated_profit: float
    margin_percent: float
    valid_until: Optional[datetime] = None
    next_follow_up: Optional[datetime] = None
    notes: Optional[str] = None
    created_at: datetime
    items: List[QuotationItemOut] = []

    class Config:
        from_attributes = True
