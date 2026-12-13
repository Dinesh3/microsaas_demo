import json
import unittest
from datetime import datetime, timedelta

import app.models
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.db.session import Base
from app.models.customer import Customer, CustomerStage
from app.models.followup import FollowUp, FollowUpType
from app.models.payment import Payment
from app.models.quotation import Quotation, QuotationStatus
from app.models.task import Task, TaskPriority, TaskStatus
from app.routers.ai_agent import _build_chat_context
from app.schemas.chat import ChatRequest


class ChatContextTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=self.engine)
        self.session = sessionmaker(bind=self.engine)()

    def tearDown(self):
        self.session.close()
        self.engine.dispose()

    def test_context_contains_only_aggregates(self):
        now = datetime.utcnow()
        customer = Customer(
            id="customer-private-id",
            name="Private Customer Name",
            phone="555-0100",
            stage=CustomerStage.qualified_lead,
        )
        self.session.add(customer)
        self.session.add_all(
            [
                Quotation(
                    id="quotation-private-id",
                    quotation_number="PRIVATE-QUOTE-1",
                    customer_id=customer.id,
                    status=QuotationStatus.sent,
                    total_value=1250,
                    notes="Private quotation note",
                ),
                Payment(
                    id="payment-private-id",
                    customer_id=customer.id,
                    amount_due=100,
                    amount_paid=20,
                    due_date=now - timedelta(days=1),
                    notes="Private payment note",
                ),
                FollowUp(
                    id="followup-private-id",
                    customer_id=customer.id,
                    type=FollowUpType.customer,
                    next_follow_up_date=now - timedelta(days=1),
                    last_conversation="Private conversation",
                ),
                Task(
                    id="task-private-id",
                    title="Private task title",
                    priority=TaskPriority.high,
                    status=TaskStatus.open,
                ),
            ]
        )
        self.session.commit()

        context = _build_chat_context(self.session)
        serialized_context = json.dumps(context)

        self.assertEqual(context["customers"]["total"], 1)
        self.assertEqual(context["quotations"]["pipeline_value_inr"], 1250)
        self.assertEqual(context["payments"]["overdue_count"], 1)
        self.assertEqual(context["payments"]["overdue_inr"], 80)
        self.assertEqual(context["overdue_followups"], 1)
        self.assertEqual(context["tasks"]["high_priority_open_count"], 1)
        for private_value in (
            "Private Customer Name",
            "555-0100",
            "PRIVATE-QUOTE-1",
            "Private quotation note",
            "Private payment note",
            "Private conversation",
            "Private task title",
            "customer-private-id",
        ):
            self.assertNotIn(private_value, serialized_context)

    def test_chat_messages_must_alternate_and_end_with_user(self):
        with self.assertRaises(ValidationError):
            ChatRequest(
                messages=[
                    {"role": "user", "content": "Hello"},
                    {"role": "user", "content": "Again"},
                ]
            )

        with self.assertRaises(ValidationError):
            ChatRequest(messages=[{"role": "assistant", "content": "Hello"}])


if __name__ == "__main__":
    unittest.main()
