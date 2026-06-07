# Feature reference

How each of the 12 DPM modules is represented in Mock Dental. Modules **1–4, 8, and 9** are
fully built and interactive; modules **5, 6, 7, 10, 11, 12** ship as informative "Coming soon"
placeholders (each lists the capabilities it would contain) and can be enabled on request.

All data is synthetic and generated locally. Every figure in the analytics is computed from the
seeded ledger so the numbers are internally consistent.

---

## ✅ 1 · Scheduling & Appointment Management

- **Day calendar** with multi-provider columns, color-coded appointment types, a live
  "now" line, and **drag-and-drop rescheduling with real-time conflict detection**.
- **Week view** overview; click a day to jump into it.
- **New appointment** booking with provider/operatory/type/duration and conflict checking.
- **Appointment detail**: confirm, check-in, complete, cancel, mark no-show, open chart.
- **Reminders & confirmations**: per-day worklist of unconfirmed appointments, configurable
  reminder cadence, multi-channel (SMS/email/voice) indicators, "send all", and two-way
  confirmation simulation.
- **Recall & reactivation**: overdue recalls, due-soon, and lapsed-patient (12 m+) lists with
  one-click scheduling.
- **Online booking requests**: an inbox of self-booking requests to approve (auto-creating new
  patients) or decline.
- **Waitlist** with preferences/priority and "schedule from waitlist".
- **Production goal tracking**: per-provider daily rings, monthly progress, and a weekly
  schedule-density view that flags "weak days".

## ✅ 2 · Patient Records & Clinical Charting

- **Electronic patient record**: demographics, contacts, insurance, alerts, allergies,
  medications, medical history, emergency contact, comfort preferences, recall status.
- **Patient list** with search, status/provider filters, and quick stats; **add patient** form.
- **Interactive odontogram**: full-mouth chart, per-surface (M/O/D/B/L) and whole-tooth
  conditions (crown, implant, RCT, missing, …), color-coded by status (existing / planned /
  in-progress / completed).
- **Periodontal charting**: 6-point pocket depths per tooth, bleeding, mobility, automatic risk
  classification, and per-site editing (click = depth, shift-click = bleeding).
- **Clinical notes**: SOAP templates, CDT codes, and electronic signatures.
- **Forms & consents**: send health-history/HIPAA/consent/financial forms and capture
  signatures.

## ✅ 3 · Treatment Planning & Case Presentation

- **Plan builder**: multi-phase plans, CDT codes with fees, provider assignment, per-item
  status tracking, add/remove procedures.
- **Patient cost estimation**: automatic insurance vs. patient split, itemized estimate, and
  payment-plan options; one-click pre-authorization (simulated).
- **Chairside case presentation**: a full-screen, patient-facing view with plain-language
  procedures, big cost summary, before/after panels, and accept/decline.
- **Unscheduled treatment tracking**: accepted-but-unscheduled procedures across all patients,
  with 30/60/90-day aging filters and links to scheduling.
- **Case acceptance analytics**: conversion rate, presented vs. accepted value, and a breakdown
  by status.

## ✅ 4 · Imaging & Radiology

- **Library** of studies with filters by patient, type (bitewing/PA/pano/FMX/photo/CBCT), and
  date; deterministic **mock radiographs** rendered offline.
- **Viewer** with annotation & measurement tools (arrow, text, circle, measure), brightness/
  contrast adjustment, and saved markup.
- **Historical side-by-side comparison** of a patient's images.
- **Capture from sensor** (mock device integration) and secure-share / attach-to-claim actions.

## 🔒 5 · Billing & Revenue Cycle Management — *placeholder*

## 🔒 6 · Insurance & Eligibility Verification — *placeholder*

## 🔒 7 · Patient Communication & Engagement — *placeholder*

## ✅ 8 · Reporting & Practice Analytics

- **Financial dashboard**: production, collections, collection rate vs. target, adjustments;
  daily trend, monthly production-vs-collections, by-provider and by-category charts; a
  time-range selector.
- **Accounts Receivable**: aging buckets and insurance-vs-patient AR split.
- **Clinical metrics**: case acceptance, recall compliance, unscheduled value, referral sources.
- **Operational KPIs**: schedule utilization, no-show/cancellation rate, average per visit.
- **Custom report builder**: create/save report templates, **export to CSV**, and print/PDF.

## ✅ 9 · Inventory & Supply Management

- **Supplies catalog**: search/filter, low-stock and expiration flags, stock bars, stock
  adjustments, and add-item.
- **Equipment registry**: service/warranty status with "log service".
- **Purchasing**: reorder-needed grouped by supplier, one-click **purchase-order generation**,
  submit/receive POs (receiving restocks inventory), and spend-by-supplier summary.

## 🔒 10 · Staff & HR Management — *placeholder*

> The role-based access you already use throughout the app is the foundation of this module.

## 🔒 11 · Compliance & Security (HIPAA) — *placeholder*

> Local-only storage and one-click encrypted-style backups already address the basics.

## 🔒 12 · Multi-Location & DSO Tools — *placeholder*
