import json
import logging
from datetime import datetime, timedelta
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.core.config import settings
from app.db.session import get_db
from app.models.customer import Customer
from app.models.appointment import Appointment, AppointmentStatus
from app.models.quotation import Quotation, QuotationStatus
from app.models.payment import Payment, PaymentStatus
from app.models.task import Task, TaskPriority, TaskStatus
from app.models.followup import FollowUp
from app.core.deps import get_current_user
from app.schemas.chat import ChatMessage, ChatRequest, ChatResponse

router = APIRouter(prefix="/api/agent", tags=["ai_agent"])
logger = logging.getLogger(__name__)


def _build_chat_context(db: Session) -> dict:
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    tomorrow_start = today_start + timedelta(days=1)
    closed_quotation_statuses = [
        QuotationStatus.rejected,
        QuotationStatus.expired,
        QuotationStatus.converted,
    ]

    customer_stages = db.query(Customer.stage, func.count(Customer.id)).group_by(Customer.stage).all()
    quotation_statuses = (
        db.query(Quotation.status, func.count(Quotation.id))
        .group_by(Quotation.status)
        .all()
    )
    overdue_payments = Payment.due_date < now
    unpaid_payments = Payment.amount_due > Payment.amount_paid
    overdue_followups = FollowUp.next_follow_up_date <= now

    return {
        "as_of_utc": now.strftime("%Y-%m-%d %H:%M"),
        "customers": {
            "total": db.query(func.count(Customer.id)).scalar() or 0,
            "by_stage": {
                stage.value: count
                for stage, count in customer_stages
            },
        },
        "appointments": {
            "today": (
                db.query(func.count(Appointment.id))
                .filter(Appointment.scheduled_at >= today_start)
                .filter(Appointment.scheduled_at < tomorrow_start)
                .filter(Appointment.status.in_([AppointmentStatus.booked, AppointmentStatus.confirmed]))
                .scalar()
                or 0
            ),
        },
        "quotations": {
            "active_count": (
                db.query(func.count(Quotation.id))
                .filter(Quotation.status.notin_(closed_quotation_statuses))
                .scalar()
                or 0
            ),
            "pipeline_value_inr": round(
                float(
                    db.query(func.coalesce(func.sum(Quotation.total_value), 0))
                    .filter(Quotation.status.notin_(closed_quotation_statuses))
                    .scalar()
                    or 0
                ),
                2,
            ),
            "by_status": {
                quotation_status.value: count
                for quotation_status, count in quotation_statuses
            },
        },
        "payments": {
            "outstanding_count": (
                db.query(func.count(Payment.id))
                .filter(unpaid_payments)
                .scalar()
                or 0
            ),
            "outstanding_inr": round(
                float(
                    db.query(func.coalesce(func.sum(Payment.amount_due - Payment.amount_paid), 0))
                    .filter(unpaid_payments)
                    .scalar()
                    or 0
                ),
                2,
            ),
            "overdue_count": (
                db.query(func.count(Payment.id))
                .filter(overdue_payments, unpaid_payments)
                .scalar()
                or 0
            ),
            "overdue_inr": round(
                float(
                    db.query(func.coalesce(func.sum(Payment.amount_due - Payment.amount_paid), 0))
                    .filter(overdue_payments, unpaid_payments)
                    .scalar()
                    or 0
                ),
                2,
            ),
        },
        "tasks": {
            "open_count": (
                db.query(func.count(Task.id))
                .filter(Task.status != TaskStatus.done)
                .scalar()
                or 0
            ),
            "high_priority_open_count": (
                db.query(func.count(Task.id))
                .filter(Task.status != TaskStatus.done, Task.priority == TaskPriority.high)
                .scalar()
                or 0
            ),
        },
        "overdue_followups": (
            db.query(func.count(FollowUp.id))
            .filter(overdue_followups)
            .scalar()
            or 0
        ),
    }


def _generate_chat_answer(messages: list[ChatMessage], business_context: dict) -> str:
    system_instruction = (
        "You are Site Ledger's read-only business assistant. The business context is an "
        "aggregate-only snapshot: counts, status totals, and currency totals. It contains no "
        "customer names, contact details, addresses, or free-text notes. Use only the context "
        "and conversation; do not invent individual records or unsupported figures. If asked "
        "for a customer's identity or a record-level detail, explain that this chat only has "
        "aggregate data. Never claim to change, send, create, or delete anything. Offer concise, "
        "practical recommendations and label estimates clearly. Currency amounts are in INR.\n\n"
        f"Business context JSON:\n{json.dumps(business_context, ensure_ascii=False)}"
    )
    request_body = {
        "systemInstruction": {"parts": [{"text": system_instruction}]},
        "contents": [
            {
                "role": "model" if message.role == "assistant" else "user",
                "parts": [{"text": message.content}],
            }
            for message in messages
        ],
        "generationConfig": {"temperature": 0.3, "maxOutputTokens": 700},
    }
    model = quote(settings.GEMINI_MODEL, safe=".-_")
    request = Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        data=json.dumps(request_body).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "x-goog-api-key": settings.GEMINI_API_KEY,
        },
        method="POST",
    )

    try:
        with urlopen(request, timeout=30) as response:
            provider_response = json.loads(response.read(1_000_000))
    except HTTPError as error:
        logger.warning("Gemini chat returned HTTP %s", error.code)
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE if error.code == 429 else status.HTTP_502_BAD_GATEWAY,
            detail="The AI provider could not complete this request. Please try again shortly.",
        ) from error
    except URLError as error:
        logger.warning("Gemini chat connection failed: %s", type(error).__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Could not connect to the AI provider. Please try again shortly.",
        ) from error
    except (TimeoutError, json.JSONDecodeError) as error:
        logger.warning("Gemini chat response failed: %s", type(error).__name__)
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI provider returned an invalid response. Please try again.",
        ) from error

    try:
        answer = provider_response["candidates"][0]["content"]["parts"][0]["text"].strip()
    except (KeyError, IndexError, TypeError, AttributeError) as error:
        logger.warning("Gemini chat response did not contain text")
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI provider did not return a usable answer. Please rephrase and try again.",
        ) from error

    if not answer:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="The AI provider returned an empty answer. Please rephrase and try again.",
        )
    return answer


@router.post("/chat", response_model=ChatResponse)
def chat(
    payload: ChatRequest,
    db: Session = Depends(get_db),
    _=Depends(get_current_user),
):
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="AI chat is not configured. Add GEMINI_API_KEY to backend/.env and restart the backend.",
        )
    context = _build_chat_context(db)
    return ChatResponse(answer=_generate_chat_answer(payload.messages, context))

@router.get("/daily-briefing")
def daily_briefing(db: Session = Depends(get_db), _=Depends(get_current_user)):
    now = datetime.utcnow()
    today_end = now.replace(hour=23, minute=59, second=59)

    todays_appointments = (
        db.query(Appointment)
        .filter(Appointment.scheduled_at >= now.replace(hour=0, minute=0, second=0))
        .filter(Appointment.scheduled_at <= today_end)
        .filter(Appointment.status.in_([AppointmentStatus.booked, AppointmentStatus.confirmed]))
        .order_by(Appointment.scheduled_at.asc())
        .all()
    )

    overdue_followups = (
        db.query(FollowUp)
        .filter(FollowUp.next_follow_up_date != None)  # noqa: E711
        .filter(FollowUp.next_follow_up_date <= now)
        .all()
    )

    stale_quotations = (
        db.query(Quotation)
        .filter(Quotation.status == QuotationStatus.sent)
        .filter(Quotation.next_follow_up != None)  # noqa: E711
        .filter(Quotation.next_follow_up <= now)
        .all()
    )

    overdue_payments = db.query(Payment).filter(Payment.status == PaymentStatus.overdue).all()
    if not overdue_payments:
        # also catch ones not yet flagged overdue by a background job
        overdue_payments = (
            db.query(Payment)
            .filter(Payment.due_date != None)  # noqa: E711
            .filter(Payment.due_date < now)
            .filter(Payment.amount_paid < Payment.amount_due)
            .all()
        )

    open_high_priority_tasks = (
        db.query(Task)
        .filter(Task.status != TaskStatus.done)
        .filter(Task.priority == "High")
        .all()
    )

    def cust_name(cid):
        c = db.query(Customer).filter(Customer.id == cid).first()
        return c.name if c else "Unknown"

    return {
        "date": now.strftime("%Y-%m-%d"),
        "todays_appointments": [
            {
                "id": a.id,
                "title": a.title,
                "customer": cust_name(a.customer_id),
                "time": a.scheduled_at.strftime("%I:%M %p"),
                "location": a.location,
            }
            for a in todays_appointments
        ],
        "overdue_followups": [
            {
                "id": f.id,
                "customer": cust_name(f.customer_id),
                "type": f.type.value if hasattr(f.type, "value") else f.type,
                "days_overdue": (now - f.next_follow_up_date).days if f.next_follow_up_date else 0,
            }
            for f in overdue_followups
        ],
        "stale_quotations": [
            {
                "id": q.id,
                "quotation_number": q.quotation_number,
                "customer": cust_name(q.customer_id),
                "value": q.total_value,
                "days_since_sent": (now - q.sent_at).days if q.sent_at else None,
            }
            for q in stale_quotations
        ],
        "overdue_payments": [
            {
                "id": p.id,
                "customer": cust_name(p.customer_id),
                "outstanding": p.amount_due - p.amount_paid,
                "due_date": p.due_date.strftime("%Y-%m-%d") if p.due_date else None,
            }
            for p in overdue_payments
        ],
        "high_priority_tasks": [
            {"id": t.id, "title": t.title, "due_date": t.due_date.strftime("%Y-%m-%d") if t.due_date else None}
            for t in open_high_priority_tasks
        ],
        "summary": (
            f"{len(todays_appointments)} appointment(s) today, "
            f"{len(overdue_followups)} follow-up(s) overdue, "
            f"{len(stale_quotations)} quotation(s) gone quiet, "
            f"{len(overdue_payments)} payment(s) overdue."
        ),
    }


@router.get("/what-am-i-forgetting")
def what_am_i_forgetting(db: Session = Depends(get_db), _=Depends(get_current_user)):
    now = datetime.utcnow()
    five_days_ago = now - timedelta(days=5)

    stuck_customers = (
        db.query(Customer)
        .filter(Customer.last_contact_date != None)  # noqa: E711
        .filter(Customer.last_contact_date <= five_days_ago)
        .filter(Customer.stage.notin_(["Completed", "After-Sales Follow-up"]))
        .all()
    )

    alerts = []
    for c in stuck_customers:
        days = (now - c.last_contact_date).days
        alerts.append(f"{c.name} has not been contacted for {days} days (stage: {c.stage.value}).")

    stale_quotations = (
        db.query(Quotation)
        .filter(Quotation.status == QuotationStatus.sent)
        .filter(Quotation.sent_at != None)  # noqa: E711
        .filter(Quotation.sent_at <= now - timedelta(days=7))
        .all()
    )
    for q in stale_quotations:
        days = (now - q.sent_at).days
        alerts.append(f"Quotation {q.quotation_number} was sent {days} days ago with no follow-up logged.")

    return {"alerts": alerts, "count": len(alerts)}
