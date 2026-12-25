# Loans: Lost copies can be found; no renewing while someone waits

**Needs a decision (1)**
- A found Copy now makes a Hold ready, which the Holds description says only a return does: should Holds be updated, or is this unintended?

**What changed (2)**
- A lost Copy that turns up closes its Loan as returned and takes back the Fine for its price.
- A Loan can no longer be renewed while another Member waits for that Title.

Documents and code: 0 now agree · 1 still disagree · 1 look unintended. Second reader found 1 change the update had missed or half-stated, written since; 2 fixed after the check, re-read: 0 narrowed again. Read from code, not run.

**Hold**

```mermaid
stateDiagram-v2
    waiting --> ready: returned
    waiting --> ready: found (added)
```

**Loan**

```mermaid
stateDiagram-v2
    [*] --> on_loan: borrowed
    overdue --> on_loan: renewed
    on_loan --> overdue: ran late
    on_loan --> returned: returned
    overdue --> returned: returned
    on_loan --> lost: reported lost
    overdue --> lost: reported lost
    lost --> returned: found (added)
```

<details><summary>A found Copy now makes a Hold ready, which the Holds description says only a return does: should Holds be updated, or is this unintended? (2)</summary>

- **New** S14 · code only: A found Copy is set aside for the oldest waiting Hold, as a returned one is.
  <details><summary>evidence</summary>`src/loans/found.ts:7-29`</details>
- **New** M10 · code only: Hold: waiting → ready
  <details><summary>evidence</summary>`src/loans/found.ts:7-29`</details>

</details>

<details><summary>A lost Copy that turns up closes its Loan as returned and takes back the Fine for its price. (2)</summary>

- **New** S13 · code only: A found Copy closes its Loan as returned and takes back the Fine for its price, not the daily Fines.
  <details><summary>evidence</summary>`src/loans/found.ts:7-29`</details>
- **New** M9 · code only: Loan: lost → returned
  <details><summary>evidence</summary>`src/loans/found.ts:7-29`</details>

</details>

<details><summary>A Loan can no longer be renewed while another Member waits for that Title. (1)</summary>

- **New** S12 · code only: A Loan cannot be renewed while another Member has a Hold waiting for that Title.
  <details><summary>evidence</summary>`src/loans/renew.ts:18-27`</details>

</details>
