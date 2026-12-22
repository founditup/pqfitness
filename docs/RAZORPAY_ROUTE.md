# Razorpay checkout and Route

## Implemented flow

1. A signed-in member opens **Profile → Membership**. Only the gym's published current plan version and server-held price can be checked out.
2. In the owner Membership screen, the gym owner submits legal business and bank settlement details to Razorpay through a server-only Route API call. PQ FIT stores the linked account ID and activation status, never the PAN or bank account number. The owner can refresh verification status. Checkout is enabled only after the Route product and settlement account are verified and the new-account cooling period has passed.
3. The API confirms the member belongs to the gym and rechecks that gym's linked account with Razorpay before checkout. The app does not show a Pay button until the gateway, webhook, and linked account are configured.
4. The API prepares one checkout intent per member and plan, then creates a one-hour standard INR Payment Link with partial payment disabled and a Route order transfer to that gym's linked account. A second tap resumes the same link. The configured transfer share is stored with the checkout intent. No amount or recipient is accepted from the phone.
5. The member opens Razorpay's hosted checkout. A redirect or closing the page never marks a payment as paid.
6. The signed webhook verifies the raw-body HMAC, deduplicates its event ID, re-fetches the Payment Link, and matches the captured amount/currency/reference. A single database transaction records revenue and creates or renews the member's plan entitlement. An authenticated status check reconciles the link when the member returns, covering a delayed webhook. The member sees the resulting status after refresh.
7. A processed refund is re-fetched from Razorpay. The app records partial refunds in the owner ledger; a full refund revokes that purchase's entitlement. Refunds are initiated in Razorpay, not from the member app.

Slot reservations use the existing capacity-safe booking flow. They are not charged: slots have no price or payment policy in the current product model.

## Required live account setup

- Razorpay's onboarding page says the merchant KYC was approved and the account activated. The separate account settings page still says **Account Access Limited**. On 15 December 2026, `https://www.pqfit.club` and a restricted QA member login were submitted for website review. Razorpay still shows **Under review** and an expected update in **24–48 hours**; its live **Generate Key** button remains disabled until approval. Route access and the approved gym-membership use case must also be confirmed by Razorpay. The user said Razorpay approved both, while the dashboard currently labels the business **IT and Software**.
- Each owner creates and checks their gym's Route linked account from the Membership screen. The server uses Razorpay's `/v2/accounts` composite API and saves only the account ID, product ID and verification status in `public.gym_route_accounts`. The default transfer share is 100%. Set a different share only after the commercial fee agreement is defined.
- Set `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and `SUPABASE_SECRET_KEY` as server-only Vercel environment variables. Do not put them in Expo public variables or source control.
- The enabled Razorpay webhook at `https://www.pqfit.club/api/payments/webhook` is registered for `payment_link.paid` and `refund.processed`; its secret is stored as a server-only Vercel Production variable. Test a payment in test mode, including a duplicate webhook, a failed payment, a repeated checkout tap, a delayed webhook, and full and partial refunds before enabling live credentials.
- Review Route transfer status, settlement, disputes, refunds, and fee/tax handling in Razorpay. A `paid` membership payment is not proof that the linked-account transfer has settled.

## Current activation status

The database tables, guarded API routes, owner Route setup UI, and member UI are deployed at `https://www.pqfit.club`. The webhook is enabled in Razorpay, and its secret and the Supabase server key are installed as Vercel production secrets. An unsigned POST to the production webhook returned HTTP 401 `Invalid signature`; an authenticated QA member received HTTP 403 on owner Route setup and `ready: false` on payment availability. A restricted QA member login was created and verified. **Live Route transfers are not enabled**: the website remains under Razorpay review, the dashboard shows **Account Access Limited**, the live API key button is disabled, and no real gym Route linked account exists. The Pay button remains hidden until those conditions are met. The ordinary Payment Links page is not a substitute for Route activation. Vendor disbursements unrelated to a member's captured payment require a separate RazorpayX or Route direct-transfer design and are not enabled by this checkout flow.
