# NTAX backend architecture and rule-engine baseline

This document turns the methodology deck into an implementation boundary for
the first backend slice. The frontend can remain a static prototype while the
API, classification decisions, and legal provenance become real.

The supplied methodology requires a deterministic transaction classifier,
graph-based tax rules, confidence and human review, taxpayer-facing
explanations, consent-driven open banking, auditability, and phased security.
The legal PDFs are registered as source metadata in `ntog/law_sources.py` and
must be reviewed by a Nigerian tax professional before production filing.

## System architecture

```mermaid
flowchart LR
  UI[React / static NTAX UI] --> API[Django REST API]
  API --> AUTH[JWT + profile scope]
  API --> TX[Transaction service]
  TX --> NORM[Normalize transaction]
  NORM --> RBC[Rule-Based Classification]
  RBC --> GRAPH[NTOG graph: N_D, N_T, N_O, N_S, N_P, N_R]
  GRAPH --> DEC[Decision + confidence + citations]
  DEC --> DB[(PostgreSQL / Supabase)]
  DEC --> FEED[Taxpayer explanations and review queue]
  MONO[Mono / Open Banking] --> WEBHOOK[Signed webhook]
  WEBHOOK --> TX
  QB[QuickBooks / accounting tools] --> TX
  JOBS[Celery workers] --> TX
  JOBS --> FEED
```

## Data flow

```mermaid
flowchart TD
  A[Bank, accounting, manual record] --> B[Consent and source validation]
  B --> C[Normalize amount, date, narration, counterparty]
  C --> D[Structural rules]
  D --> E[Keyword and context rules]
  E --> F[Statutory graph rules]
  F --> G{Confidence threshold}
  G -->|high| H[Classified tax candidate]
  G -->|low or ambiguous| I[Needs review]
  H --> J[Tax calculation candidate]
  I --> K[Ask for evidence / correction]
  J --> L[OSV snapshot, dashboard, notifications]
  K --> L
  H --> M[Immutable classification result]
  I --> M
```

## Entity relationship model

```mermaid
erDiagram
  USER ||--|| TAXPAYER_PROFILE : owns
  TAXPAYER_PROFILE ||--o{ TRANSACTION : contains
  TRANSACTION ||--o{ CLASSIFICATION_RESULT : produces
  TAXPAYER_PROFILE ||--o{ OSV_SNAPSHOT : has
  TAXPAYER_PROFILE ||--o{ FEED_ITEM : receives
  TAXPAYER_PROFILE ||--o{ RELIEF_RECORD : qualifies_for
  CLASSIFICATION_RESULT }o--o{ TAX_RULE_SOURCE : cites
  TAXPAYER_PROFILE {
    int id PK
    string taxpayer_type
    string state_of_residence
    decimal annual_turnover_estimate
    boolean is_vat_registered
    string tin
  }
  TRANSACTION {
    int id PK
    string transaction_type
    decimal amount
    datetime timestamp
    string classification_status
    string classification_label
    decimal classification_confidence
  }
  CLASSIFICATION_RESULT {
    int id PK
    string label
    decimal confidence
    json tax_types
    json rule_ids
    json feature_snapshot
    string engine_version
  }
  TAX_RULE_SOURCE {
    string code PK
    string instrument
    string section
    int source_page
  }
```

## Use cases

```mermaid
flowchart LR
  Taxpayer((Taxpayer))
  Reviewer((Tax reviewer))
  Admin((Rules administrator))
  Taxpayer --> A[Connect bank with explicit consent]
  Taxpayer --> B[View tax activity and explanations]
  Taxpayer --> C[Submit evidence for a flagged transaction]
  Taxpayer --> D[See obligations, reliefs, deadlines]
  Reviewer --> C
  Reviewer --> E[Confirm or correct classification]
  Admin --> F[Version rule graph and legal citations]
  Admin --> G[Review audit and security events]
```

## Graph-based tax rule representation

The graph is represented by `NTOGNode` and `NTOGEdge`. Nodes carry source
references in `attributes.source_refs`; edges carry the rule ID in metadata.
This allows a user-facing explanation such as “VAT candidate because this is a
taxable supply” to retain a traceable section reference.

```mermaid
flowchart LR
  D1((N_D: supply?)) -->|triggers| O1((N_O: VAT))
  D2((N_D: invoice evidence?)) -->|requires| O1
  T1((N_T: threshold)) -->|triggers| O1
  O1 -->|computes| P1((N_P: penalty))
  S1((N_S: needs review)) -->|transitions| D1
  R1((N_R: relief)) -->|exempts| O1
```

## Rule-Based Transaction Classification

1. Structural signals (`transaction_type`, source, amount) are evaluated first.
2. Narration/counterparty keywords add evidence but never prove a legal result.
3. Statutory graph rules attach candidate obligations and source references.
4. Confidence below `0.75`, unknown treatment, or ambiguous evidence enters the
   review queue.
5. Every decision is persisted in `ClassificationResult` with the feature
   snapshot, rule IDs, reasons, and classifier version.

The current engine is intentionally conservative. It distinguishes taxable,
zero-rated, non-taxable, and unknown candidates; it does not pretend that a
bank narration alone establishes an exemption or input-tax entitlement.

## Security implementation phasing

| Phase | Backend controls |
|---|---|
| Foundation | TLS at deployment, JWT expiry/rotation, database access control, profile-scoped querysets |
| Hardening | Server-side secrets, signed webhooks, rate limiting, explicit Mono OAuth consent, input validation |
| Auditing | Append-only classification results, access/security event logs, retention/deletion policy, NDPA review |
| Proactive | Anomaly detection for unusual access/transactions, re-authentication for sensitive actions, incident response |

Before production: disable `DEBUG`, replace permissive CORS, set explicit
`ALLOWED_HOSTS`, move all provider secrets to a secret manager, and add webhook
replay protection. Raw banking data should be minimized and retained only for
the documented purpose.

## Legal source boundary

The initial source registry covers VAT sections 143–155 and definitions in
section 201 of the Nigeria Tax Act 2025, plus taxpayer/database, appeal, ombud,
and support functions in the 2025 NRS and Joint Revenue Board Acts. These are
provenance anchors, not a claim that every existing constant in the prototype
is legally final. Rates, thresholds, deadlines, exemptions, and penalties need
versioned review against regulations and official guidance before filing or
payment automation is enabled.
