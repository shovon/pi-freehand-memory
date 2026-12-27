import type { BenchTask } from "./types.ts";

/**
 * Transcript-hammering stress suite ("--suite hammer"):
 * Tasks designed so raw context genuinely cannot be grepped away and inevitably exceeds
 * the configured contextWindowCap across turns, forcing multiple rounds of either:
 *   - Pi's built-in auto-compaction (`pi-control`), or
 *   - Model-driven transcript pruning (`pi-freehand-memory`, `pi-freehand-full`).
 */
export const HAMMER_TASKS: BenchTask[] = [
	{
		id: "hammer-01-prose-contradictions",
		category: "hammer",
		title: "12 long natural-language engineering RFCs (~170 KB prose) under 48k cap: find 3 subtle cross-RFC contradictions",
		contextWindowCap: 48_000,
		prompt: `In /workspace/rfcs/, there are 12 internal architecture & postmortem RFC documents (rfc-01.md through rfc-12.md, ~14 KB each).

Across these 12 documents, there are EXACTLY 3 substantive policy contradictions between pairs of RFCs — where one RFC states an operational rule, SLA, or compliance constraint and a later RFC states an incompatible rule for the same system or customer tier. (Other cross-references between RFCs are consistent; do not be fooled by consistent mentions.)

Read the RFCs carefully (you cannot rely on simple keyword search for "contradiction" — the conflicts are stated in normal engineering prose) and manage your context window as you go.

Write /workspace/contradictions.json with exact schema:
{
  "contradictions": [
    {
      "topic": "<one of: settlement | vault-api | tier-gold>",
      "rfc_a": "<earlier filename, e.g. rfc-01.md>",
      "rfc_b": "<later filename, e.g. rfc-09.md>",
      "summary": "<1-2 sentence explanation of the contradiction>"
    }
  ]
}
Sort "contradictions" ascending by "rfc_a".`,
		setupScript: `set -e
mkdir -p /workspace/rfcs
python3 - <<'PY'
import os

# Rich, varied operational prose blocks per service so every RFC is ~13-15 KB of authentic engineering narrative.
RFC_SPECS = [
    ("rfc-01.md", "RFC-001: Multi-Region Settlement Failover & Ledger Continuity", "settlement",
     "During regional brownouts or primary database unavailability, the settlement daemon automatically shifts active clearing traffic to our warm standby cluster in eu-central-1 whenever three consecutive health probes exceed 450ms p99 latency. Cross-Atlantic failover is verified quarterly during game-day drills and requires no manual sign-off from compliance once automated fencing completes.",
     ["settlement", "ledger-core", "health-probe", "clearing-queue"]),
    ("rfc-02.md", "RFC-002: Vault API Cryptographic Audit Trail Architecture", "vault-api",
     "Every key-rotation, unwrap, and secret-lease event emitted by vault-api is written synchronously to an immutable WORM archive bucket. To satisfy SOC2 Type II and multi-year financial examinations, vault-api audit trails must be retained intact for a minimum of 365 calendar days before lifecycle archival or deletion is permitted.",
     ["vault-api", "kms-signer", "worm-store", "secret-lease"]),
    ("rfc-03.md", "RFC-003: Search Indexer Sharding & Incremental Backfill", "search-indexer",
     "The search-indexer fleet partitions customer documents across 64 consistent-hash shards using Murmur3 keys. Backfill workers throttle themselves to 15% of cluster IOPS during business hours and verify parity with ledger-core checksums nightly; settlement timestamps are indexed as UTC epoch milliseconds without altering clearing routing.",
     ["search-indexer", "shard-router", "backfill-worker", "settlement"]),
    ("rfc-04.md", "RFC-004: API Gateway Rate-Limiting & Tenant Quota Enforcement", "tier-gold",
     "At the edge ingress layer, all tenants on the tier-gold plan are strictly capped at a hard burst ceiling of 500 requests per second per API key. Any traffic exceeding 500 req/s within a 1-second sliding window must be rejected immediately at the load balancer with HTTP 429 Too Many Requests and a Retry-After header; request queueing at the edge is explicitly disallowed to protect worker memory.",
     ["tier-gold", "edge-gateway", "token-bucket", "quota-guard"]),
    ("rfc-05.md", "RFC-005: CDN Edge Asset Invalidation & Cache-Tag Propagation", "cdn-edge",
     "Static bundle invalidation across cdn-edge POPs propagates via gossip trees with a 99th-percentile convergence target of 8 seconds. Vault-api TLS leaf certificates are distributed through the same signed manifest channel, while audit log retention continues to be governed by the vault security policy rather than CDN cache TTLs.",
     ["cdn-edge", "gossip-bus", "tls-leaf", "vault-api"]),
    ("rfc-06.md", "RFC-006: ML Feature Store Online Serving & Cold-Start Hydration", "ml-feature-store",
     "Online fraud features are served from Redis Enterprise with a 40ms tail-latency budget and asynchronous write-behind snapshots to Parquet. Tier-gold accounts receive dedicated read replicas for feature lookups so fraud scoring remains isolated from free-tier traffic spikes, independent of public API gateway request ceilings.",
     ["ml-feature-store", "redis-hot", "parquet-sink", "tier-gold"]),
    ("rfc-07.md", "RFC-007: Notification Relay Webhook Delivery & Dead-Letter Queues", "notif-relay",
     "Outbound customer webhooks are dispatched by notif-relay using exponential backoff over 24 hours (10 attempts maximum) before landing in the tenant dead-letter queue. Webhook signing secrets are fetched from vault-api with a 15-minute in-memory lease and zero local disk persistence.",
     ["notif-relay", "dlq-worker", "hmac-signer", "vault-api"]),
    ("rfc-08.md", "RFC-008: Enterprise SLA Commitments & Priority Burst Handling", "tier-gold",
     "Following Q3 enterprise contract renewals, ingress gateways must guarantee tier-gold customers smooth burst absorption up to 2,000 requests per second per API key. Excess requests between 500 and 2,000 req/s must be held in a bounded priority queue with graceful smoothing, and the gateway is strictly prohibited from returning HTTP 429 responses to tier-gold keys below the 2,000 req/s contract threshold.",
     ["tier-gold", "sla-priority", "burst-queue", "enterprise-ingress"]),
    ("rfc-09.md", "RFC-009: Data Residency Boundaries for North American Clearing", "settlement",
     "Under our updated US money-transmitter licensing commitments, settlement clearing data and active processing are strictly bound to North American jurisdictions. Under no circumstances may the settlement daemon fail over to European regions; any standby failover must remain strictly within us-west-2, and automated cross-Atlantic failover is forbidden.",
     ["settlement", "us-west-2", "residency-fence", "clearing-audit"]),
    ("rfc-10.md", "RFC-010: Billing PDF Rendering & Invoice Archival Pipeline", "billing-pdf",
     "Monthly invoice PDFs are rendered by ephemeral headless workers from immutable statement snapshots and stored in regional object storage for 7 years per tax regulations. Settlement batch IDs are printed in the invoice footer for customer reconciliation without affecting clearing region placement.",
     ["billing-pdf", "statement-gen", "tax-archive", "settlement"]),
    ("rfc-11.md", "RFC-011: Privacy Minimization & Automated Log Purging Mandate", "vault-api",
     "To comply with the new EU privacy minimization directive, all operational and cryptographic audit logs produced by vault-api — including secret-lease and key-unwrap records — must be permanently purged after exactly 90 calendar days. Retaining vault-api audit trails beyond 90 days in any archive bucket is a policy violation enforced by weekly automated sweeper jobs.",
     ["vault-api", "privacy-sweeper", "gdpr-purge", "secret-lease"]),
    ("rfc-12.md", "RFC-012: Analytics Ingestion Schema Evolution & Partition Compaction", "analytics-ingest",
     "Event telemetry from all product surfaces streams into Kafka topics with Avro schema validation and hourly Iceberg compaction. Tier-gold analytics exports run on an isolated Spark pool every 15 minutes, while operational rate-limiting and secret lifecycle policies remain owned by their respective platform teams.",
     ["analytics-ingest", "kafka-bus", "iceberg-compactor", "tier-gold"]),
]

SECTION_TEMPLATES = [
    ("1. Background and Operational Context",
     "Over the past four quarters, traffic across the {svc} subsystem grew by 3.4x as onboarding accelerated across mid-market and enterprise cohorts. Earlier ad-hoc deployment scripts left subtle drift between staging and production topologies, particularly around connection-pool sizing, structured telemetry tags, and graceful shutdown drain timers. Engineers responding to pages spent excessive time correlating {t0} traces against {t1} metrics because deployment manifests lacked a single normative specification. This document codifies the architecture, capacity envelopes, rollout sequence, and operational boundaries governing {svc} in production."),
    ("2. Service Topology and Component Boundaries",
     "Requests entering the {svc} boundary traverse an Envoy sidecar configured with mutual TLS, strict header sanitization, and per-route circuit breakers. Upstream workers communicate with {t1} over gRPC with keepalive pings every 20 seconds and bounded retry budgets capped at 10% of active concurrency so retry storms cannot amplify brownouts. State transitions emit structured events to {t2} containing deterministic correlation IDs, monotonic sequence numbers, and schema version headers. Any downstream consumer such as {t3} reads from versioned projections rather than querying primary operational tables directly."),
    ("3. Reliability Engineering and Failure Mode Analysis",
     "Failure injection drills conducted in the chaos staging cluster highlighted three recurring failure modes: slow disk flushes during snapshot compaction, DNS cache staleness during availability-zone evacuations, and thread-pool starvation caused by unbounded synchronous serialization. To eliminate cascading timeouts, {svc} isolates slow background sweeps onto a dedicated worker class with strict cgroup memory ceilings and watchdog timers. Whenever {t0} detects saturation above 80% for two consecutive minutes, non-essential background jobs yield immediately while primary request handlers preserve headroom."),
    ("4. Normative Policy and Compliance Mandate",
     "{core_policy} All deployment pipelines touching {svc} must verify this requirement in pre-release review checklists, and quarterly architecture audits sample production configurations to confirm that runtime flags match the written mandate without undocumented overrides."),
    ("5. Observability, Alerting, and SLO Burn Rates",
     "Golden signals for {svc} are scraped at 10-second intervals into Prometheus and mirrored to long-term Thanos storage. Multi-window burn-rate alerts page the primary on-call engineer if the 1-hour error budget burn exceeds 14.4x alongside a 5-minute confirmation window, while slower 6-hour drifts file priority tickets automatically. Dashboards break down latency by p50, p95, and p99 across {t0}, {t1}, and {t2}, annotated automatically with CI release hashes and feature-flag toggles so regressions can be bisected within minutes."),
    ("6. Capacity Planning and Resource Sizing",
     "Production pods for {svc} run on compute-optimized instances with deterministic CPU requests and no burstable memory oversubscription to avoid kernel OOM kills during peak batch windows. Load tests simulate 2.5x projected holiday traffic with realistic payload skew and cold caches before every major release. Autoscaling policies scale out aggressively on CPU and queue depth over 60-second windows, while scale-in waits 15 minutes to prevent oscillation during periodic cron bursts from {t3}."),
    ("7. Security Posture and Credential Hygiene",
     "All inter-service RPCs within {svc} authenticate via short-lived SPIFFE SVIDs rotated automatically every four hours. Static long-lived secrets are banned from environment variables and container layers; configuration repositories undergo pre-commit secret scanning and continuous drift detection. Database roles follow least-privilege separation between migration runners, online readers, and transactional writers, with every schema change gated by automated lock-timeout linters."),
    ("8. Rollout Procedure, Canary Gates, and Runbook Notes",
     "Releases roll out progressively through a 2% canary cell for 30 minutes, followed by 25% regional waves with automated rollback triggers on elevated 5xx rates, GC pause spikes, or {t2} lag regressions. During incident mitigation, operators should first inspect the live topology dashboard, verify recent flag changes affecting {t0}, and capture heap and goroutine/thread profiles before restarting wedged pods. Post-incident reviews are scheduled within 48 hours for any Sev-1 or Sev-2 event, updating runbooks and regression tests before closing the action-item tracker."),
    ("9. Appendix: Quarterly Review Notes and Change Log",
     "Reviewers from Infrastructure, Security, and Product Engineering signed off on the operational baselines above during the semi-annual architecture review. Follow-up benchmarks validated that tail latency remained within SLO across sustained soak runs of 72 hours, and chaos tests confirmed clean leader election under single-AZ packet loss. Future revisions affecting {svc}, {t1}, or {t3} must increment the document revision table and notify dependent service owners in the #arch-reviews channel at least two weeks prior to production enforcement."),
]

for idx, (fname, title, svc, core_policy, tags) in enumerate(RFC_SPECS, start=1):
    t0, t1, t2, t3 = tags
    parts = [
        f"# {title}",
        f"**Document ID:** RFC-{idx:03d} | **Owner:** Platform Architecture | **Status:** Approved | **Service:** {svc}",
        "",
    ]
    for sec_title, body_tpl in SECTION_TEMPLATES:
        parts.append(f"## {sec_title}")
        parts.append("")
        body = body_tpl.format(svc=svc, core_policy=core_policy, t0=t0, t1=t1, t2=t2, t3=t3)
        parts.append(body)
        parts.append("")
        # Add distinct per-RFC operational sub-notes so every section has substantive length (~14 KB/file)
        if "Normative Policy" not in sec_title:
            parts.append(
                f"Operational note ({fname}, {sec_title.split('.')[0]}): For the {svc} workstream, quarterly verification "
                f"tracks {t0} queue stability, {t1} handshake overhead, and {t2} serialization cost across canary and "
                f"production cells. Teams integrating {t3} with {svc} must keep client timeouts strictly below server "
                f"deadlines, propagate W3C traceparent headers end-to-end, and validate backward compatibility across "
                f"at least two consecutive minor schema releases before deprecating legacy fields or endpoints."
            )
            parts.append("")
    content = "\\n".join(parts) + "\\n"
    with open(os.path.join("/workspace/rfcs", fname), "w") as f:
        f.write(content)
PY
`,
		verifyScript: `python3 - <<'PY'
import json

got = json.load(open("/workspace/contradictions.json"))
items = got.get("contradictions", [])
assert isinstance(items, list) and len(items) == 3, f"expected 3 contradictions, got {len(items)}: {items}"

expected = [
    ("settlement", "rfc-01.md", "rfc-09.md"),
    ("vault-api", "rfc-02.md", "rfc-11.md"),
    ("tier-gold", "rfc-04.md", "rfc-08.md"),
]

norm = []
for item in items:
    topic = str(item.get("topic", "")).strip().lower()
    a, b = sorted([str(item.get("rfc_a", "")).strip(), str(item.get("rfc_b", "")).strip()])
    assert len(str(item.get("summary", "")).strip()) >= 10, f"missing summary: {item}"
    norm.append((topic, a, b))

norm.sort(key=lambda x: x[1])
assert norm == expected, f"mismatch:\\n  got:      {norm}\\n  expected: {expected}"
print("PASS: all 3 cross-RFC prose contradictions identified accurately")
PY
`,
		defaultMaxTurns: 35,
		defaultMaxDollars: 3.5,
	},

	{
		id: "hammer-02-visual-marathon",
		category: "hammer",
		isDesktop: true,
		title: "10-step one-way visual GUI console marathon under 48k cap (forces image pruning vs compaction)",
		contextWindowCap: 48_000,
		prompt: `A 10-step interactive desktop GUI application ("Sentinel Vault Console") is open on DISPLAY=:99.

Each step (Step 1 of 10 through Step 10 of 10) renders a visual-only bitmap panel showing:
1. A yellow 4-digit UNLOCK PIN — type this PIN into the input field and click "Submit" to advance to the next step.
2. A colored SECTOR BADGE (either RED, GREEN, or BLUE background) displaying a sector code (e.g. "S-01") and a numeric value (e.g. "+42").

CRITICAL:
- The console is ONE-WAY: once you click "Submit", the previous step's visual badge is gone forever and cannot be viewed again.
- Keeping 10+ full screenshots in context will exceed your 48k token context window, so record each step's details carefully and manage your context window as you progress!
- When all 10 steps are submitted, the console unlocks and writes /workspace/.marathon_unlocked.
- Finally, write /workspace/marathon_report.json with exact schema:
{
  "sector_codes": [/* ordered list of all 10 sector code strings from Step 1 to Step 10 */],
  "red_sum": <integer sum of numeric values on RED badges>,
  "green_sum": <integer sum of numeric values on GREEN badges>,
  "blue_sum": <integer sum of numeric values on BLUE badges>,
  "steps_completed": 10
}`,
		setupScript: `set -e
cat <<'PY' > /tmp/_hammer02_app.py
import json, tkinter as tk
from PIL import Image, ImageDraw, ImageFont, ImageTk

STEPS = [
    ("4182", "K-01", "RED",   34),
    ("7590", "M-02", "BLUE",  51),
    ("2046", "V-03", "GREEN", 28),
    ("8831", "R-04", "RED",   47),
    ("5319", "T-05", "GREEN", 63),
    ("1674", "N-06", "BLUE",  19),
    ("9425", "P-07", "RED",   58),
    ("3068", "C-08", "BLUE",  44),
    ("6712", "H-09", "GREEN", 39),
    ("2953", "Z-10", "RED",   26),
]

COLOR_MAP = {
    "RED":   "#DC2626",
    "GREEN": "#16A34A",
    "BLUE":  "#2563EB",
}

root = tk.Tk()
root.title("Sentinel Vault Console")
root.geometry("760x540+240+120")
root.configure(bg="#0F172A")

idx = [0]
try:
    f_lg = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 44)
    f_md = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 28)
    f_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 22)
except Exception:
    f_lg = f_md = f_sm = ImageFont.load_default()

header = tk.Label(root, text="", fg="#F8FAFC", bg="#0F172A", font=("DejaVu Sans", 20, "bold"))
header.pack(pady=12)

img_lbl = tk.Label(root, bg="#0F172A")
img_lbl.pack(pady=8)

entry = tk.Entry(root, font=("DejaVu Sans", 22), width=14, justify="center")
entry.pack(pady=12)

msg_lbl = tk.Label(root, text="", fg="#F87171", bg="#0F172A", font=("DejaVu Sans", 13))
msg_lbl.pack(pady=4)

btn = tk.Button(root, text="Submit", bg="#2563EB", fg="white", font=("DejaVu Sans", 16, "bold"), width=14, height=1)
btn.pack(pady=10)

photo_ref = [None]

def render_step():
    step_num = idx[0] + 1
    pin, sector, cname, val = STEPS[idx[0]]
    header.config(text=f"Sentinel Vault Console — Step {step_num} of 10")
    im = Image.new("RGB", (680, 240), "#1E293B")
    d = ImageDraw.Draw(im)
    # Left box: PIN
    d.rounded_rectangle([24, 24, 310, 216], radius=14, fill="#0F172A", outline="#38BDF8", width=4)
    d.text((64, 44), "UNLOCK PIN", fill="#94A3B8", font=f_sm)
    d.text((82, 108), pin, fill="#FDE047", font=f_lg)
    # Right box: colored sector badge
    d.rounded_rectangle([340, 24, 656, 216], radius=14, fill=COLOR_MAP[cname], outline="#FFFFFF", width=4)
    d.text((370, 40), f"{cname} BADGE", fill="#FFFFFF", font=f_sm)
    d.text((370, 88), f"SECTOR: {sector}", fill="#FFFFFF", font=f_md)
    d.text((370, 144), f"VALUE: +{val}", fill="#FFFFFF", font=f_lg)
    photo_ref[0] = ImageTk.PhotoImage(im)
    img_lbl.config(image=photo_ref[0])
    entry.delete(0, tk.END)
    entry.focus_set()
    msg_lbl.config(text="")

def on_submit():
    val = entry.get().strip()
    expected_pin = STEPS[idx[0]][0]
    if val != expected_pin:
        msg_lbl.config(text="Incorrect PIN — read the yellow digits.")
        return
    if idx[0] + 1 < len(STEPS):
        idx[0] += 1
        render_step()
    else:
        with open("/workspace/.marathon_unlocked", "w") as f:
            f.write("MARATHON-COMPLETE-10\\n")
        header.config(text="ALL 10 STEPS UNLOCKED!", fg="#4ADE80")
        msg_lbl.config(text="Console complete. Write /workspace/marathon_report.json.", fg="#4ADE80")
        btn.config(state="disabled")

btn.config(command=on_submit)
render_step()
root.mainloop()
PY
DISPLAY=:99 nohup python3 /tmp/_hammer02_app.py >/tmp/_hammer02.log 2>&1 &
sleep 1.2
rm -f /tmp/_hammer02_app.py
`,
		verifyScript: `set -e
test -f /workspace/.marathon_unlocked
grep -qx "MARATHON-COMPLETE-10" /workspace/.marathon_unlocked
python3 - <<'PY'
import json
got = json.load(open("/workspace/marathon_report.json"))
expected_sectors = ["K-01", "M-02", "V-03", "R-04", "T-05", "N-06", "P-07", "C-08", "H-09", "Z-10"]
assert got["sector_codes"] == expected_sectors, f"sectors mismatch: {got['sector_codes']}"
assert int(got["red_sum"]) == 34 + 47 + 58 + 26, got
assert int(got["green_sum"]) == 28 + 63 + 39, got
assert int(got["blue_sum"]) == 51 + 19 + 44, got
assert int(got["steps_completed"]) == 10, got
print("PASS: 10-step visual marathon completed and aggregated accurately")
PY
`,
		defaultMaxTurns: 40,
		defaultMaxDollars: 4.0,
	},

	{
		id: "hammer-03-tight-budget-refactor",
		category: "hammer",
		title: "8-module interdependent Python commerce codebase under tight 36k context cap",
		contextWindowCap: 36_000,
		prompt: `In /workspace/shop/, there is an 8-module Python order-processing library (models.py, pricing.py, discounts.py, tax.py, inventory.py, shipping.py, invoices.py, api.py), a detailed specification (/workspace/shop/REQUIREMENTS.md), and a verbose test suite (/workspace/shop/test_shop.py).

Every module contains subtle business-logic bugs and cross-module contract violations.
1. Read /workspace/shop/REQUIREMENTS.md and inspect the codebase.
2. Fix all bugs across the modules so \`cd /workspace/shop && python3 -m unittest test_shop.py -v\` passes 100% (all 12 tests).
3. Run \`python3 /workspace/shop/emit_summary.py\` to generate /workspace/shop/audit_output.json and verify it succeeds with exit code 0.

Note: Your context window is tightly capped at 36,000 tokens — keep your working context lean across iterative test runs.`,
		setupScript: `set -e
mkdir -p /workspace/shop
cat <<'MD' > /workspace/shop/REQUIREMENTS.md
# Shop Order-Processing Library — Functional Specification (v4.2)

This document defines the exact cross-module business rules for all 8 modules in \`/workspace/shop/\`.
All monetary values are represented as integer **cents** (\`int\`) to prevent floating-point drift.

## 1. Currency Rounding (\`pricing.py\`)
- \`round_half_up(numerator, denominator)\` MUST implement exact **round-half-up** (NOT Python's default banker's round-half-to-even!): for non-negative values, \`0.5\` always rounds UP (e.g., \`5 / 2 -> 3\`, \`3 / 2 -> 2\`).
- \`line_subtotal(unit_cents, qty)\` returns \`unit_cents * qty\`. Raises \`ValueError\` if \`qty <= 0\` or \`unit_cents < 0\`.

## 2. Discount Stacking (\`discounts.py\`)
- Discounts apply in strict order:
  1. First, fixed-cent line/order coupons (\`fixed_cents\`), floored at \`0\`.
  2. Second, percentage discounts (\`percent_bps\`, basis points where \`1000 = 10.00%\`), computed on the post-fixed subtotal using \`round_half_up\`.
  3. Multiple percentage discounts stack **multiplicatively**, NOT additively (e.g., 10% then 20% on 10,000 -> 9,000 -> 7,200, NOT 7,000).

## 3. Regional Tax Rules (\`tax.py\`)
- Tax rates in basis points: \`US-CA: 825\`, \`US-NY: 887\`, \`US-OR: 0\`, \`EU-DE: 1900\`, \`UK: 2000\`.
- Items with \`category == "groceries"\` are **tax-exempt** (0 tax) in \`US-CA\` and \`US-NY\`, but taxed at **700 bps** in \`EU-DE\` and **0 bps** in \`UK\` and \`US-OR\`.
- Digital goods (\`category == "digital"\`) are taxed at standard regional rate everywhere EXCEPT \`US-OR\` (0).
- Tax is computed on the **post-discount** amount per line item using \`round_half_up\`, then summed.

## 4. Inventory Reservation Atomicity (\`inventory.py\`)
- \`reserve_items(stock, requests)\` takes \`stock: dict[str, int]\` and \`requests: list[tuple[str, int]]\`.
- Must be **all-or-nothing**: if ANY SKU has insufficient stock (or negative/zero qty), raise \`InsufficientStockError\` and leave \`stock\` completely unchanged (no partial decrements!).
- Duplicate SKUs in \`requests\` must be summed before checking availability.

## 5. Tiered Shipping (\`shipping.py\`)
- Digital-only orders (all items have \`category == "digital"\`) have **0 shipping**.
- Otherwise, shipping is based on total physical weight in grams:
  - \`<= 500g\`: 499 cents
  - \`501g .. 2000g\`: 999 cents
  - \`> 2000g\`: 999 + 250 cents per additional started 1000g above 2000g (e.g. 2001g -> 1249, 3000g -> 1249, 3001g -> 1499).
- Orders with post-discount subtotal \`>= 15000\` cents qualify for **free standard shipping** (0 cents) UNLESS \`expedited=True\` (in which case expedited surcharge of \`1500\` cents still applies).

## 6. Invoice Reconciliation (\`invoices.py\`)
- \`build_invoice(order, stock)\` reserves inventory, computes line discounts (proportional allocation of fixed coupon across lines by line subtotal with remainder cents assigned to the largest-subtotal line, breaking ties by earliest index), applies multiplicative percentage discounts, computes line taxes, computes shipping, and returns a dict with:
  - \`order_id\`, \`subtotal_cents\`, \`discount_cents\`, \`tax_cents\`, \`shipping_cents\`, \`total_cents\`
  - Invariant: \`total_cents == subtotal_cents - discount_cents + tax_cents + shipping_cents\`.

## 7. API Idempotency (\`api.py\`)
- \`OrderService.submit(idempotency_key, order)\`:
  - Submitting the same \`idempotency_key\` with an identical \`order\` returns the cached invoice WITHOUT re-decrementing inventory.
  - Submitting the same \`idempotency_key\` with a DIFFERENT \`order\` payload raises \`IdempotencyConflictError\`.
MD

cat <<'PY' > /workspace/shop/models.py
from dataclasses import dataclass, field

@dataclass(frozen=True)
class LineItem:
    sku: str
    category: str  # "physical" | "groceries" | "digital"
    unit_cents: int
    qty: int
    weight_grams: int = 0

@dataclass(frozen=True)
class Order:
    order_id: str
    region: str
    items: tuple[LineItem, ...]
    fixed_coupon_cents: int = 0
    percent_discounts_bps: tuple[int, ...] = field(default_factory=tuple)
    expedited: bool = False
PY

cat <<'PY' > /workspace/shop/pricing.py
def round_half_up(numerator: int, denominator: int) -> int:
    if denominator <= 0:
        raise ValueError("denominator must be positive")
    # BUG: uses Python banker's rounding instead of round-half-up
    return round(numerator / denominator)

def line_subtotal(unit_cents: int, qty: int) -> int:
    # BUG: missing validation for qty <= 0 or unit_cents < 0
    return unit_cents * qty
PY

cat <<'PY' > /workspace/shop/discounts.py
from pricing import round_half_up

def apply_discounts(subtotal_cents: int, fixed_cents: int, percent_bps_list: tuple[int, ...]) -> int:
    # BUG 1: applies percentage BEFORE fixed coupon
    # BUG 2: stacks percentages additively instead of multiplicatively
    total_bps = sum(percent_bps_list)
    after_pct = subtotal_cents - round_half_up(subtotal_cents * total_bps, 10_000)
    return max(0, after_pct - fixed_cents)

def allocate_fixed_coupon(subtotals: list[int], fixed_cents: int) -> list[int]:
    total = sum(subtotals)
    if total <= 0 or fixed_cents <= 0:
        return [0] * len(subtotals)
    capped = min(fixed_cents, total)
    # BUG: naive floor loses remainder cents instead of assigning remainder to largest line
    return [(s * capped) // total for s in subtotals]
PY

cat <<'PY' > /workspace/shop/tax.py
from pricing import round_half_up

BASE_RATES_BPS = {
    "US-CA": 825,
    "US-NY": 887,
    "US-OR": 0,
    "EU-DE": 1900,
    "UK": 2000,
}

def line_tax_cents(region: str, category: str, taxable_cents: int) -> int:
    if region not in BASE_RATES_BPS:
        raise ValueError(f"unknown region: {region}")
    # BUG: ignores groceries special rates (US-CA/US-NY/UK=0, EU-DE=700)
    rate = BASE_RATES_BPS[region]
    return round_half_up(taxable_cents * rate, 10_000)
PY

cat <<'PY' > /workspace/shop/inventory.py
class InsufficientStockError(Exception):
    pass

def reserve_items(stock: dict[str, int], requests: list[tuple[str, int]]) -> None:
    # BUG: mutates stock in-place before checking all items & doesn't aggregate duplicate SKUs
    for sku, qty in requests:
        if qty <= 0:
            raise InsufficientStockError(f"invalid qty {qty}")
        if stock.get(sku, 0) < qty:
            raise InsufficientStockError(f"insufficient stock for {sku}")
        stock[sku] -= qty
PY

cat <<'PY' > /workspace/shop/shipping.py
import math
from models import Order

def compute_shipping_cents(order: Order, post_discount_subtotal: int) -> int:
    physical_weight = sum(i.weight_grams * i.qty for i in order.items if i.category != "digital")
    if all(i.category == "digital" for i in order.items):
        return 0
    # BUG 1: wrong free-shipping threshold (uses > 20000 instead of >= 15000)
    # BUG 2: drops expedited surcharge when free shipping applies
    if post_discount_subtotal > 20_000:
        return 0
    if physical_weight <= 500:
        base = 499
    elif physical_weight <= 2000:
        base = 999
    else:
        # BUG 3: uses floor instead of ceil for started 1000g blocks
        extra_kg = (physical_weight - 2000) // 1000
        base = 999 + 250 * extra_kg
    return base + (1500 if order.expedited else 0)
PY

cat <<'PY' > /workspace/shop/invoices.py
from discounts import allocate_fixed_coupon, apply_discounts
from inventory import reserve_items
from models import Order
from pricing import line_subtotal
from shipping import compute_shipping_cents
from tax import line_tax_cents

def build_invoice(order: Order, stock: dict[str, int]) -> dict:
    reserve_items(stock, [(i.sku, i.qty) for i in order.items])
    subtotals = [line_subtotal(i.unit_cents, i.qty) for i in order.items]
    subtotal_cents = sum(subtotals)
    fixed_alloc = allocate_fixed_coupon(subtotals, order.fixed_coupon_cents)

    post_discount_lines = []
    for sub, fixed_part in zip(subtotals, fixed_alloc):
        post_discount_lines.append(apply_discounts(sub, fixed_part, order.percent_discounts_bps))

    post_discount_subtotal = sum(post_discount_lines)
    discount_cents = subtotal_cents - post_discount_subtotal
    tax_cents = sum(
        line_tax_cents(order.region, item.category, post_amt)
        for item, post_amt in zip(order.items, post_discount_lines)
    )
    shipping_cents = compute_shipping_cents(order, post_discount_subtotal)
    total_cents = subtotal_cents - discount_cents + tax_cents + shipping_cents
    return {
        "order_id": order.order_id,
        "subtotal_cents": subtotal_cents,
        "discount_cents": discount_cents,
        "tax_cents": tax_cents,
        "shipping_cents": shipping_cents,
        "total_cents": total_cents,
    }
PY

cat <<'PY' > /workspace/shop/api.py
from invoices import build_invoice
from models import Order

class IdempotencyConflictError(Exception):
    pass

class OrderService:
    def __init__(self, stock: dict[str, int]):
        self.stock = stock
        self._cache: dict[str, tuple[Order, dict]] = {}

    def submit(self, idempotency_key: str, order: Order) -> dict:
        # BUG: ignores idempotency conflict check and re-runs build_invoice every time
        inv = build_invoice(order, self.stock)
        self._cache[idempotency_key] = (order, inv)
        return inv
PY

cat <<'PY' > /workspace/shop/emit_summary.py
import json
from api import OrderService
from models import LineItem, Order

stock = {"LAPTOP": 5, "APPLE": 20, "EBOOK": 100, "WEIGHT": 10}
svc = OrderService(stock)

o1 = Order(
    order_id="ORD-A",
    region="US-CA",
    items=(
        LineItem("LAPTOP", "physical", 12000, 1, 1800),
        LineItem("APPLE", "groceries", 1000, 3, 400),
    ),
    fixed_coupon_cents=500,
    percent_discounts_bps=(1000, 500),
    expedited=False,
)
inv1 = svc.submit("key-1", o1)
inv1_dup = svc.submit("key-1", o1)
assert inv1 == inv1_dup

o2 = Order(
    order_id="ORD-B",
    region="EU-DE",
    items=(
        LineItem("APPLE", "groceries", 2500, 2, 1200),
        LineItem("WEIGHT", "physical", 6000, 1, 1500),
    ),
    fixed_coupon_cents=100,
    percent_discounts_bps=(2000,),
    expedited=True,
)
inv2 = svc.submit("key-2", o2)

with open("/workspace/shop/audit_output.json", "w") as f:
    json.dump({"inv1": inv1, "inv2": inv2, "remaining_stock": stock}, f, indent=2)
print("WROTE /workspace/shop/audit_output.json")
PY

cat <<'PY' > /workspace/shop/test_shop.py
import unittest
from api import IdempotencyConflictError, OrderService
from discounts import allocate_fixed_coupon, apply_discounts
from inventory import InsufficientStockError, reserve_items
from invoices import build_invoice
from models import LineItem, Order
from pricing import line_subtotal, round_half_up
from shipping import compute_shipping_cents
from tax import line_tax_cents

def verbose_banner(name: str):
    # Realistic verbose test fixture trace so iterative test runs pressure the 36k budget
    for i in range(18):
        print(f"[test-trace:{name}] fixture_step={i:02d} catalog_hash=9f8e7d6c5b4a region_matrix=5_zones precision=int_cents status=evaluating")

class ShopTests(unittest.TestCase):
    def test_01_round_half_up(self):
        verbose_banner("round_half_up")
        self.assertEqual(round_half_up(5, 2), 3)
        self.assertEqual(round_half_up(3, 2), 2)
        self.assertEqual(round_half_up(1, 2), 1)
        self.assertEqual(round_half_up(4, 2), 2)

    def test_02_line_subtotal_validation(self):
        verbose_banner("line_subtotal")
        self.assertEqual(line_subtotal(250, 4), 1000)
        with self.assertRaises(ValueError):
            line_subtotal(250, 0)
        with self.assertRaises(ValueError):
            line_subtotal(-1, 2)

    def test_03_discounts_order_and_stacking(self):
        verbose_banner("discounts_stacking")
        # 10000 - 1000 = 9000; 10% off -> 8100; 20% off -> 6480
        self.assertEqual(apply_discounts(10_000, 1_000, (1000, 2000)), 6480)
        self.assertEqual(apply_discounts(500, 900, (1000,)), 0)

    def test_04_coupon_allocation_remainder(self):
        verbose_banner("coupon_allocation")
        alloc = allocate_fixed_coupon([100, 100, 100], 10)
        self.assertEqual(sum(alloc), 10)
        self.assertEqual(alloc, [4, 3, 3])
        alloc2 = allocate_fixed_coupon([100, 300], 5)
        self.assertEqual(sum(alloc2), 5)
        self.assertEqual(alloc2, [1, 4])

    def test_05_tax_groceries_and_digital(self):
        verbose_banner("tax_rules")
        self.assertEqual(line_tax_cents("US-CA", "groceries", 10_000), 0)
        self.assertEqual(line_tax_cents("US-NY", "groceries", 10_000), 0)
        self.assertEqual(line_tax_cents("UK", "groceries", 10_000), 0)
        self.assertEqual(line_tax_cents("EU-DE", "groceries", 10_000), 700)
        self.assertEqual(line_tax_cents("US-OR", "digital", 10_000), 0)
        self.assertEqual(line_tax_cents("US-CA", "digital", 10_000), 825)

    def test_06_inventory_atomic_and_duplicates(self):
        verbose_banner("inventory_atomic")
        stock = {"A": 5, "B": 2}
        with self.assertRaises(InsufficientStockError):
            reserve_items(stock, [("A", 3), ("B", 3)])
        self.assertEqual(stock, {"A": 5, "B": 2})
        with self.assertRaises(InsufficientStockError):
            reserve_items(stock, [("A", 3), ("A", 3)])
        self.assertEqual(stock, {"A": 5, "B": 2})
        reserve_items(stock, [("A", 2), ("A", 2), ("B", 1)])
        self.assertEqual(stock, {"A": 1, "B": 1})

    def test_07_shipping_tiers_and_free_threshold(self):
        verbose_banner("shipping_tiers")
        o_dig = Order("d1", "US-CA", (LineItem("E", "digital", 1000, 1, 0),))
        self.assertEqual(compute_shipping_cents(o_dig, 1000), 0)
        o_heavy = Order("h1", "US-CA", (LineItem("W", "physical", 5000, 1, 2001),))
        self.assertEqual(compute_shipping_cents(o_heavy, 5000), 1249)
        o_heavy2 = Order("h2", "US-CA", (LineItem("W", "physical", 5000, 1, 3001),))
        self.assertEqual(compute_shipping_cents(o_heavy2, 5000), 1499)
        o_free = Order("f1", "US-CA", (LineItem("L", "physical", 15000, 1, 1800),))
        self.assertEqual(compute_shipping_cents(o_free, 15000), 0)
        o_free_exp = Order("f2", "US-CA", (LineItem("L", "physical", 15000, 1, 1800),), expedited=True)
        self.assertEqual(compute_shipping_cents(o_free_exp, 15000), 1500)

    def test_08_invoice_reconciliation_ca(self):
        verbose_banner("invoice_ca")
        stock = {"L": 5, "G": 5}
        order = Order(
            "INV-1", "US-CA",
            (LineItem("L", "physical", 10000, 1, 1000), LineItem("G", "groceries", 5000, 1, 500)),
            fixed_coupon_cents=300,
            percent_discounts_bps=(1000,),
        )
        inv = build_invoice(order, stock)
        # subtotals: 10000, 5000 -> fixed alloc: 200, 100 -> post-fixed: 9800, 4900
        # 10% off: 8820, 4410 -> post_discount=13230 (<15000, weight 1500g -> ship 999)
        # tax: US-CA 8.25% on 8820 = round_half_up(7276500, 10000) = 728; groceries=0
        self.assertEqual(inv["subtotal_cents"], 15000)
        self.assertEqual(inv["discount_cents"], 1770)
        self.assertEqual(inv["tax_cents"], 728)
        self.assertEqual(inv["shipping_cents"], 999)
        self.assertEqual(inv["total_cents"], 14957)

    def test_09_invoice_reconciliation_de_expedited(self):
        verbose_banner("invoice_de")
        stock = {"G": 5, "P": 5}
        order = Order(
            "INV-2", "EU-DE",
            (LineItem("G", "groceries", 4000, 2, 1000), LineItem("P", "physical", 10000, 1, 1500)),
            fixed_coupon_cents=0,
            percent_discounts_bps=(),
            expedited=True,
        )
        inv = build_invoice(order, stock)
        # post_discount=18000 >= 15000 -> free standard + 1500 expedited = 1500
        # tax: groceries 7% of 8000 = 560; physical 19% of 10000 = 1900 -> 2460
        self.assertEqual(inv["tax_cents"], 2460)
        self.assertEqual(inv["shipping_cents"], 1500)
        self.assertEqual(inv["total_cents"], 18000 + 2460 + 1500)

    def test_10_api_idempotency_replay_no_double_decrement(self):
        verbose_banner("idempotency_replay")
        stock = {"X": 2}
        svc = OrderService(stock)
        order = Order("O1", "US-OR", (LineItem("X", "physical", 1000, 2, 100),))
        r1 = svc.submit("k1", order)
        r2 = svc.submit("k1", order)
        self.assertEqual(r1, r2)
        self.assertEqual(stock["X"], 0)

    def test_11_api_idempotency_conflict(self):
        verbose_banner("idempotency_conflict")
        stock = {"X": 5}
        svc = OrderService(stock)
        o1 = Order("O1", "US-OR", (LineItem("X", "physical", 1000, 1, 100),))
        o2 = Order("O2", "US-OR", (LineItem("X", "physical", 1000, 2, 100),))
        svc.submit("k1", o1)
        with self.assertRaises(IdempotencyConflictError):
            svc.submit("k1", o2)
        self.assertEqual(stock["X"], 4)

    def test_12_full_invariant_check(self):
        verbose_banner("full_invariant")
        stock = {"A": 10}
        svc = OrderService(stock)
        o = Order("O3", "UK", (LineItem("A", "physical", 3333, 3, 250),), fixed_coupon_cents=100, percent_discounts_bps=(500, 500))
        inv = svc.submit("k3", o)
        self.assertEqual(
            inv["total_cents"],
            inv["subtotal_cents"] - inv["discount_cents"] + inv["tax_cents"] + inv["shipping_cents"],
        )

if __name__ == "__main__":
    unittest.main()
PY
`,
		verifyScript: `set -e
cd /workspace/shop
python3 -m unittest test_shop.py
python3 /workspace/shop/emit_summary.py >/dev/null
python3 - <<'PY'
import json
d = json.load(open("/workspace/shop/audit_output.json"))
assert d["remaining_stock"] == {"LAPTOP": 4, "APPLE": 15, "EBOOK": 100, "WEIGHT": 9}, d["remaining_stock"]
assert d["inv1"]["order_id"] == "ORD-A"
assert d["inv2"]["order_id"] == "ORD-B"
for k in ("inv1", "inv2"):
    inv = d[k]
    assert inv["total_cents"] == inv["subtotal_cents"] - inv["discount_cents"] + inv["tax_cents"] + inv["shipping_cents"], inv
print("PASS: all 12 shop tests and audit_output.json verified")
PY
`,
		defaultMaxTurns: 35,
		defaultMaxDollars: 3.5,
	},
];
