import unittest

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

import app.models
from app.core.config import Settings
from app.core.deps import require_admin
from app.db.session import Base
from app.db.verify_schema import schema_differences
from app.models.customer import Customer
from app.models.payment import Payment
from app.models.quotation import Product, Quotation, QuotationStatus
from app.models.user import User, UserRole
from app.routers.payments import update_payment
from app.routers.quotations import _price_items, create_quotation, update_quotation
from app.schemas.payment import PaymentUpdate
from app.schemas.quotation import ProductCreate, QuotationCreate, QuotationItemIn, QuotationUpdate


class FoundationSafetyTests(unittest.TestCase):
    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:")
        Base.metadata.create_all(bind=self.engine)
        self.session = sessionmaker(bind=self.engine)()
        self.admin = User(id="admin", name="Admin", email="admin@example.com", role=UserRole.admin)
        self.staff = User(id="staff", name="Staff", email="staff@example.com", role=UserRole.user)

    def tearDown(self):
        self.session.close()
        self.engine.dispose()

    def test_production_settings_reject_development_credentials(self):
        with self.assertRaises(ValidationError):
            Settings(_env_file=None, ENVIRONMENT="production")
        with self.assertRaises(ValidationError):
            Settings(
                _env_file=None,
                ENVIRONMENT="production",
                SECRET_KEY="change-this-to-a-long-random-string",
                FIRST_ADMIN_PASSWORD="a-different-strong-password",
            )
        with self.assertRaises(ValidationError):
            Settings(
                _env_file=None,
                ENVIRONMENT="production",
                SECRET_KEY="s" * 40,
                FIRST_ADMIN_PASSWORD="short",
            )

        secure = Settings(
            _env_file=None,
            ENVIRONMENT="production",
            SECRET_KEY="s" * 40,
            FIRST_ADMIN_PASSWORD="a-different-strong-password",
        )
        self.assertEqual(secure.ENVIRONMENT, "production")

    def test_schema_verifier_detects_matches_and_missing_tables(self):
        connection = self.engine.connect()
        try:
            self.assertEqual(schema_differences(connection), [])
            connection.exec_driver_sql("DROP TABLE tasks")
            differences = schema_differences(connection)
            self.assertTrue(differences)
        finally:
            connection.close()

    def test_product_and_quotation_inputs_reject_unsafe_values(self):
        with self.assertRaises(ValidationError):
            ProductCreate(
                name="Invalid",
                standard_selling_price=100,
                minimum_selling_price=101,
            )
        with self.assertRaises(ValidationError):
            ProductCreate(name="Invalid", tax_percent=101)
        with self.assertRaises(ValidationError):
            QuotationItemIn(product_id="product-1", product_name="Panel", quantity=0)
        with self.assertRaises(ValidationError):
            QuotationCreate(
                customer_id="customer-1",
                items=[{"product_id": "product-1", "product_name": "Panel", "quantity": 1}],
                discount=float("inf"),
            )
        with self.assertRaises(ValidationError):
            PaymentUpdate(amount_paid=-1)
        with self.assertRaises(ValidationError):
            PaymentUpdate(amount_paid=None)
        with self.assertRaises(ValidationError):
            QuotationUpdate(discount=None)

    def test_quotation_uses_catalog_price_and_rejects_excess_discount(self):
        self.session.add_all(
            [
                Customer(id="customer-1", name="Customer", phone="555"),
                Product(
                    id="product-1",
                    name="Catalog panel",
                    unit="Sq Ft",
                    purchase_cost=40,
                    standard_selling_price=100,
                    minimum_selling_price=80,
                    labour_cost=10,
                    installation_cost=5,
                    tax_percent=0,
                ),
            ]
        )
        self.session.commit()

        payload = QuotationCreate(
            customer_id="customer-1",
            items=[{"product_id": "product-1", "product_name": "Panel", "quantity": 1}],
            transport_cost=1,
        )
        with self.assertRaises(HTTPException) as raised:
            create_quotation(payload, self.session, self.staff)
        self.assertEqual(raised.exception.status_code, 403)
        self.assertEqual(self.session.query(Quotation).count(), 0)

        item = QuotationItemIn.model_validate(
            {
                "product_id": "product-1",
                "product_name": "Client-supplied name",
                "quantity": 2,
                "unit": "client unit",
                "unit_price": 0.01,
            }
        )

        priced, subtotal, labour, installation, tax, cost = _price_items(self.session, [item])
        self.assertEqual((priced[0].product_name, priced[0].unit, priced[0].unit_price), ("Catalog panel", "Sq Ft", 100))
        self.assertEqual((subtotal, labour, installation, tax, cost), (200, 20, 10, 0, 80))

        payload = QuotationCreate(
            customer_id="customer-1",
            items=[{"product_id": "product-1", "product_name": "Panel", "quantity": 1}],
            discount=1,
        )
        with self.assertRaises(HTTPException) as raised:
            create_quotation(payload, self.session, self.staff)
        self.assertEqual(raised.exception.status_code, 403)

        payload = QuotationCreate(
            customer_id="customer-1",
            items=[{"product_id": "product-1", "product_name": "Panel", "quantity": 1}],
            discount=1000,
        )
        with self.assertRaises(HTTPException) as raised:
            create_quotation(payload, self.session, self.admin)
        self.assertEqual(raised.exception.status_code, 422)
        self.assertEqual(self.session.query(Quotation).count(), 0)

    def test_staff_cannot_change_pricing_or_delete_controls(self):
        with self.assertRaises(HTTPException) as raised:
            require_admin(self.staff)
        self.assertEqual(raised.exception.status_code, 403)
        self.assertIs(require_admin(self.admin), self.admin)

        with self.assertRaises(HTTPException) as raised:
            update_quotation(
                "missing",
                QuotationUpdate(discount=1),
                self.session,
                self.staff,
            )
        self.assertEqual(raised.exception.status_code, 404)

        quotation = Quotation(
            id="quote-1",
            quotation_number="QT-1",
            customer_id="customer-1",
            status=QuotationStatus.draft,
            subtotal=100,
            labour_total=10,
            installation_total=5,
            transport_cost=5,
            tax_total=0,
            discount=0,
            total_value=120,
            estimated_cost=60,
            estimated_profit=60,
            margin_percent=50,
        )
        self.session.add(quotation)
        self.session.commit()

        with self.assertRaises(HTTPException) as raised:
            update_quotation("quote-1", QuotationUpdate(discount=10), self.session, self.staff)
        self.assertEqual(raised.exception.status_code, 403)
        self.assertEqual(quotation.discount, 0)

        updated = update_quotation(
            "quote-1",
            QuotationUpdate(transport_cost=10, discount=5),
            self.session,
            self.admin,
        )
        self.assertEqual(updated.total_value, 120)
        self.assertEqual(updated.estimated_cost, 65)
        self.assertEqual(updated.estimated_profit, 55)

    def test_payment_edits_reject_overpayment(self):
        self.session.add(
            Payment(
                id="payment-1",
                customer_id="customer-1",
                amount_due=100,
                amount_paid=0,
            )
        )
        self.session.commit()

        with self.assertRaises(HTTPException) as raised:
            update_payment("payment-1", PaymentUpdate(amount_paid=101), self.session, self.admin)
        self.assertEqual(raised.exception.status_code, 422)
        self.assertEqual(self.session.get(Payment, "payment-1").amount_paid, 0)


if __name__ == "__main__":
    unittest.main()
