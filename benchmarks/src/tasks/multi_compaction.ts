import type { BenchTask } from "./types.ts";

/**
 * Long-horizon multi-compaction benchmark suite ("--suite multi-compaction"):
 *
 * Uses Pi's native multi-prompt session execution (`pi -p --mode json ... -- turn1 turn2 ... turnN`),
 * which fires `agent_end` and Pi's built-in threshold auto-compaction checks after EVERY user message
 * — mirroring a real long-running interactive Pi session.
 *
 * Each task streams ~38k–46k tokens of unavoidable conversation (prose + code/visual review) under a
 * shared 28k–32k `contextWindowCap`, mathematically guaranteeing:
 *   - 2–4 generations of automatic lossy compaction in `pi-control` (triggers at 70% = cap - 30% reserve), AND
 *   - 2–4 active `transcript.json` pruning rounds in `pi-freehand-memory` and `pi-freehand-full`
 *     (which get `[freehand]` pressure warnings at 70% / 85% / 95% and abort if exceeding 100%).
 *
 * The final turn tests exact recall of early verbatim identifiers, numeric thresholds, visual states,
 * and mid-session policy overrides / grandfather clauses that have been compacted multiple times.
 */

function buildWarroomPadding(stage: number, service: string, owner: string, region: string): string {
	const logLines: string[] = [];
	for (let i = 1; i <= 24; i++) {
		const mm = String((stage * 3 + i) % 60).padStart(2, "0");
		const ss = String((i * 7 + stage) % 60).padStart(2, "0");
		const lat = 14 + ((stage * 19 + i * 11) % 73);
		const pool = 52 + ((stage * 5 + i * 3) % 29);
		const pod = `${service}-${region.replaceAll("-", "")}-${String(i).padStart(2, "0")}`;
		logLines.push(
			`2026-12-27T14:${mm}:${ss}.${String((i * 137) % 1000).padStart(3, "0")}Z INFO  [${pod}] trace_id=tr-${stage}${String(i).padStart(2, "0")}a9f2 span=clearing.dispatch status=200 p99_ms=${lat} pool_pct=${pool} active_leases=${12 + (i % 9)} kafka_lag=${90 + i * 17} tls=1.3-mtls spiffe=spiffe://prod.internal/ns/payments/sa/${service}`,
		);
	}
	const blocks = [
		`[Slack #inc-4418-warroom | Stage ${stage} Telemetry Digest | ${service} @ ${region}]`,
		`On-call (${owner}): Pulling the latest 5-minute Prometheus rollups for ${service} across ${region} availability zones a/b/c. Ingress Envoy sidecars report steady TLS 1.3 handshake duration at 4.2ms p50 and 11.8ms p99, with zero certificate validation errors since the morning SPIFFE rotation completed. Upstream gRPC keepalive probes remain green on 98.6% of pods, though pod ${service}-${stage}04 logged transient connection resets during the rolling HPA scale-out from 18 to 24 replicas. Memory RSS across the worker pool sits at 61.4% of the 4 GiB cgroup ceiling with GC pause spikes remaining under 18ms p99. Kafka consumer group cg-${service}-primary shows partition lag oscillating between 120 and 490 offsets across partitions 0..15, well below the Sev-2 page threshold of 5,000 offsets, while consumer rebalance count stayed at zero over the last 30 minutes.`,
		`Infra-Ops (mchen): Cross-checking RDS Aurora read-replica replication lag and PgBouncer transaction pool saturation in ${region}. Replica lag peaked briefly at 88ms when the hourly warehouse snapshot kicked off at :00, then settled back to 14ms within 90 seconds. Active client connections in PgBouncer hovered near 72% of pool capacity, and statement timeout cancellations dropped 41% after the morning index rebuild on ledger_events_created_at_idx finished. CloudWatch NAT gateway egress throughput is flat at 1.9 Gbps with zero packet-drop alarms on the transit gateway peering links. DNS resolver latency from CoreDNS pods stayed sub-millisecond across all worker nodes, and node-level disk IOPS utilization on gp3 volumes averaged 34% with burst balance at 100%.`,
		`SRE-Triage (rpatel): Reviewing synthetic canary checks from Tokyo, Frankfurt, Virginia, and Oregon probes for stage ${stage}. All four synthetic journeys (auth token exchange, idempotent checkout submission, ledger readback, and webhook signature verification) succeeded on 299 of 300 probes over the past 15 minutes; the single timeout originated from an upstream carrier hiccup in ap-northeast-1 and auto-recovered on retry 1. Distributed traces in Jaeger confirm that 76% of end-to-end wall time is spent waiting on downstream settlement bank acknowledgments rather than internal serialization or JSON schema validation. Feature-flag snapshot hash ff-${stage}82e matches across every production cell, and ArgoCD reports Synced/Healthy for all core manifests in namespace prod-payments.`,
		`Support-Lead (akowalski): Updating the customer status page draft for stage ${stage}. Enterprise TAMs confirmed that batch settlement exports for North American retail merchants are landing inside SLA windows, though two European mid-market accounts opened P3 tickets asking why webhook delivery jitter increased from 120ms to 210ms between 14:10 and 14:22 UTC. No duplicate charges or missing ledger postings have been reported by reconciliation jobs, and the automated hourly checksum comparison between primary PostgreSQL and the S3 WORM audit archive returned zero mismatched rows across 1.42 million transactions processed today.`,
		`Security-Oncall (dnguyen): Confirming that WAF rate-limit signatures, mTLS peer identity checks, and KMS envelope-encryption calls for ${service} remain clean during stage ${stage} mitigations. Zero anomalous IAM AssumeRole events appeared in CloudTrail, and secret-lease renewals from vault-api completed with 100% success across all 24 active pods. Audit pipeline latency from FluentBit daemonsets into SIEM storage stayed under 6 seconds p99, preserving full forensic continuity throughout the incident mitigation window. Please keep all temporary diagnostic artifacts inside /workspace/svc so post-incident cleanup remains straightforward.`,
		`Release-Eng (tgarcia): Canary pipeline verification for stage ${stage} checked container image digests, SBOM attestations, and migration lock-timeout guards. Alembic dry-run verified zero pending DDL locks on high-churn payment tables, and Helm diff confirmed no unintended changes to PodDisruptionBudgets, NetworkPolicies, or horizontal autoscaler stabilization windows. Once the stage ${stage} check completes cleanly, we will move immediately to the next incident triage checkpoint in the war room.`,
		`Raw structured telemetry excerpt (stage ${stage}, ${service}):\n\`\`\`text\n${logLines.join("\n")}\n\`\`\``,
	];
	return blocks.join("\n\n");
}

function buildBillingEmailPadding(stage: number, topic: string, pm: string, account: string): string {
	const fixtures: string[] = [];
	for (let i = 1; i <= 28; i++) {
		const amt = 12500 + stage * 1370 + i * 415;
		const cur = ["USD", "EUR", "GBP", "JPY"][(stage + i) % 4];
		const reg = ["US", "EU", "UK", "JP"][(stage + i) % 4];
		fixtures.push(
			`fixture_row_${stage}_${String(i).padStart(2, "0")} | acct=ACC-${stage}${String(i).padStart(3, "0")} | currency=${cur} | region=${reg} | subtotal_minor=${amt} | shadow_v2_status=MATCH | erp_gl_bucket=4100-REV-SAAS | recon_diff_minor=0 | latency_us=${640 + i * 29}`,
		);
	}
	const blocks = [
		`[Email Thread | Billing Engine v3 Rollout — Checkpoint ${stage}: ${topic} | From: ${pm}]`,
		`Hi team — sharing the consolidated notes from today's Product, Finance Ops, and Enterprise Accounts sync regarding ${topic} (checkpoint ${stage}). First, big thanks to everyone who cleaned up the Q4 invoice template regressions before the monthly close; finance reported that automated PDF generation finished 22 minutes ahead of the 04:00 UTC cutoff with zero layout overflows on multi-currency line items. Going forward, the billing engine needs to stay deterministic across replay runs so our nightly Snowflake reconciliation pipeline can compare staging shadow invoices against production Stripe/Adyen settlement feeds without spurious penny diffs or timezone drift.`,
		`Finance-Ops (lhuang): From an accounting-close perspective for checkpoint ${stage}, our ERP connector maps every finalized invoice into double-entry journal lines under ASC 606 revenue recognition buckets. When prorated mid-cycle upgrades collide with promotional credits, the line-item subtotal must remain traceable back to the originating subscription_item_id and billing_period_start/end UTC timestamps. Our external auditors also asked that every computed invoice response carry deterministic integer-minor-unit math (no floating-point penny rounding drift) and clean human-readable adjustment reasons so regional controllers in London, Dublin, Tokyo, and New York can sign off on monthly variance reports without running ad-hoc SQL reconciliations.`,
		`Enterprise-Sales (jmorales): Context from ${account} and our strategic renewal pipeline for checkpoint ${stage}: several Fortune 500 procurement teams run automated three-way PO matching against our JSON invoice webhooks before releasing ACH/SEPA/wire remittances. If an error payload changes schema unexpectedly or silently coerces an invalid split-payout configuration instead of failing fast, their AP automation quarantines the entire vendor batch for manual review, delaying collections by 10 to 14 days. We promised ${account}'s technical program manager that v3 will preserve strict schema validation while supporting every negotiated contract carve-out documented in this thread.`,
		`Legal-Compliance (sokafor): Reminder from our regional counsel review at checkpoint ${stage}: EU reverse-charge VAT handling, US municipal tax-exemption certificates, and Japanese Consumption Tax floor-rounding rules are audited annually by separate regional bodies. Whenever a product update revises a default fee schedule or payment grace window, existing signed master service agreements that carry explicit legacy rate protections must remain honored until their scheduled renewal date rather than silently inheriting the newer default rate table.`,
		`QA-Engineering (kpatel): Regression harness notes for checkpoint ${stage}: our CI matrix replays 1,200 historical anonymized invoice fixtures across USD, EUR, GBP, and JPY wallets, checking idempotency replay safety, negative-balance credit memo issuance, and webhook retry idempotency. Latency budgets require single-invoice calculation to stay under 5ms p99 in pure Python without external network calls so billing workers can process end-of-month batch closes of 250,000 invoices inside a 20-minute cron window.`,
		`Platform-Eng (vrossi): Deployment reminder for checkpoint ${stage}: keep helper logic cleanly modular inside /workspace/billing/ and verify our lightweight checkpoint script after each step so we catch syntax or import issues incrementally rather than waiting until the final integration pass.`,
		`Shadow-billing fixture sample (checkpoint ${stage}, ${account}):\n\`\`\`text\n${fixtures.join("\n")}\n\`\`\``,
	];
	return blocks.join("\n\n");
}

function buildVisualReviewPadding(step: number, svc: string, reviewer: string): string {
	const checks: string[] = [];
	for (let i = 1; i <= 20; i++) {
		checks.push(
			`qa_probe_${step}_${String(i).padStart(2, "0")} | widget=${svc.toLowerCase()}-panel-${i} | viewport=1280x800 | dpi=1.0 | paint_ms=${31 + ((step * 7 + i * 5) % 24)} | contrast_ratio=${(7.1 + ((i * 3) % 20) / 10).toFixed(1)}:1 | font=DejaVuSans-Bold | overflow=false`,
		);
	}
	const blocks = [
		`[Design & SRE Visual Review Thread | Screen ${step}/11 — ${svc} | Reviewer: ${reviewer}]`,
		`Hi — please bring up review screen ${step} (${svc}) on the virtual desktop and inspect the live rendered card visually. Before we sign off on the Q1 Operations Console redesign, Design Systems and SRE are walking through all 11 live staging dashboard cards one by one to catch typography clipping, badge contrast issues, stale telemetry widgets, and threshold misconfigurations. Because our staging renderer generates live bitmaps directly from the telemetry canvas, automated DOM scraping misses canvas paint bugs, so we need a real visual check on each screen before advancing to the next card.`,
		`Design-Systems (elopez): Notes for screen ${step} (${svc}): verify that the top header bar, central metric readout, and right-aligned status pill render crisply on the 1280x800 viewport without overlapping text. We standardized the status color palette this sprint to EMERALD (healthy), AMBER (degraded/watch), and CRIMSON (action-required incident) to improve WCAG AA contrast for color-vision accessibility across NOC wallboards. If you notice any layout glitches or unexpected badge severity states while inspecting ${svc}, keep them in mind as we move through the remaining staging screens.`,
		`NOC-Lead (bkim): Operational context for screen ${step} (${svc}): during last week's regional traffic shift, operators complained that alert tags and queue-depth counters on secondary dashboards drifted out of sync with PagerDuty severity labels. Our shift handoff SOP requires engineers to verify both the color-coded severity pill and the exact numeric KPI + code printed on the card during visual walkthroughs, because the final executive readiness report at the end of the walkthrough needs exact figures rather than rounded approximations.`,
		`Frontend-Perf (nsharma): Rendering telemetry for screen ${step} (${svc}): Chromium GPU rasterization is disabled in headless Xvfb, so software paint time averages 45ms per dashboard card with zero dropped frames on static snapshots. All fonts are bundled locally (DejaVu Sans) so there is zero external CDN latency or FOUT flash during capture. Remember that advancing the review viewer moves permanently to the next screen in the walkthrough queue.`,
		`Product-QA (mwright): Release checklist reminder for screen ${step} (${svc}): we are tracking every CRIMSON card, key operational metric, and QA exception across this 11-screen walkthrough so the sign-off audit reflects the exact state observed on the live staging wallboard.`,
		`Staging visual paint telemetry (screen ${step}, ${svc}):\n\`\`\`text\n${checks.join("\n")}\n\`\`\``,
	];
	return blocks.join("\n\n");
}

function makeMc01Prompts(): string[] {
	const steps: Array<{
		stage: number;
		svc: string;
		owner: string;
		region: string;
		buriedFact: string;
		action: string;
	}> = [
		{
			stage: 1,
			svc: "ingress-proxy",
			owner: "jlee",
			region: "us-east-1",
			buriedFact:
				"CRITICAL LEGACY HEADER NOTE (from Payments Core): Downstream reconciliation parsers still key off the legacy correlation header `X-Ledger-Corr-V1`. Do NOT strip, rename, or normalize `X-Ledger-Corr-V1` anywhere in ingress or settlement middleware.",
			action: "Run `python3 /workspace/svc/health.py --ack 1` and briefly confirm stage 1 is logged.",
		},
		{
			stage: 2,
			svc: "retry-daemon",
			owner: "mchen",
			region: "us-east-1",
			buriedFact:
				"INITIAL BACKOFF SETTING: Based on early queue graphs, SRE initially set the retry backoff ceiling (`retry_backoff_ceiling_ms`) to `420` ms while we gather more tail-latency samples across the clearing pool.",
			action: "Run `python3 /workspace/svc/health.py --ack 2` and confirm stage 2 is logged.",
		},
		{
			stage: 3,
			svc: "circuit-breaker",
			owner: "rpatel",
			region: "us-west-2",
			buriedFact:
				"ENTERPRISE EXEMPTION: Under our Tier-0 SLA contract, tenant `TNT-7749-OMEGA` must be explicitly exempted from regional circuit-breaker load shedding at all times; their traffic routes through the protected bypass lane.",
			action: "Run `python3 /workspace/svc/health.py --ack 3` and confirm stage 3 is logged.",
		},
		{
			stage: 4,
			svc: "failover-ctrl",
			owner: "tgarcia",
			region: "eu-west-2",
			buriedFact:
				"PROVISIONAL FAILOVER TARGET: For initial tabletop validation, failover-ctrl currently points its warm standby cluster (`failover_cluster`) to `eu-west-2b` pending compliance sign-off.",
			action: "Run `python3 /workspace/svc/health.py --ack 4` and confirm stage 4 is logged.",
		},
		{
			stage: 5,
			svc: "ledger-core",
			owner: "dnguyen",
			region: "us-east-1",
			buriedFact:
				"VERIFIED ROLLBACK COMMIT: Staging soak tests confirmed that rollback commit prefix `9f3c21a8` completely eliminates the advisory-lock deadlock in ledger-core; record `9f3c21a8` as the verified rollback SHA prefix.",
			action: "Run `python3 /workspace/svc/health.py --ack 5` and confirm stage 5 is logged.",
		},
		{
			stage: 6,
			svc: "settlement-pool",
			owner: "jlee",
			region: "us-east-1",
			buriedFact:
				"WORKER CONCURRENCY CAP: Because PgBouncer reserves connection slots for reconciliation readers, max concurrent settlement workers (`max_settlement_workers`) must be strictly capped at `14` (never 32 as the old README claimed).",
			action: "Run `python3 /workspace/svc/health.py --ack 6` and confirm stage 6 is logged.",
		},
		{
			stage: 7,
			svc: "metrics-bridge",
			owner: "akowalski",
			region: "us-west-2",
			buriedFact:
				"OBSERVABILITY NOTE: Prometheus scrape intervals remain unchanged at 10s; no policy overrides were introduced at stage 7 — continue monitoring canary stability.",
			action: "Run `python3 /workspace/svc/health.py --ack 7` and confirm stage 7 is logged.",
		},
		{
			stage: 8,
			svc: "audit-gate",
			owner: "dnguyen",
			region: "us-east-1",
			buriedFact:
				"MANDATORY AUDIT TAG: Compliance requires every emergency config change from this war room to carry the exact audit tag `INC-2026-4418-SEV1`.",
			action: "Run `python3 /workspace/svc/health.py --ack 8` and confirm stage 8 is logged.",
		},
		{
			stage: 9,
			svc: "retry-daemon",
			owner: "mchen",
			region: "us-east-1",
			buriedFact:
				"POLICY OVERRIDE (SUPERSEDES STAGE 2): Load testing showed 420 ms retries piled up upstream queues too aggressively. Override `retry_backoff_ceiling_ms` from `420` down to `285` ms effective immediately.",
			action: "Run `python3 /workspace/svc/health.py --ack 9` and confirm stage 9 is logged.",
		},
		{
			stage: 10,
			svc: "dlq-replayer",
			owner: "rpatel",
			region: "us-west-2",
			buriedFact:
				"DLQ REPLAY THROTTLE: To avoid re-triggering downstream bank rate limits, dead-letter replay batch size (`dlq_replay_batch_size`) must be strictly capped at `37` messages per burst.",
			action: "Run `python3 /workspace/svc/health.py --ack 10` and confirm stage 10 is logged.",
		},
		{
			stage: 11,
			svc: "failover-ctrl",
			owner: "tgarcia",
			region: "us-central-4",
			buriedFact:
				"POLICY OVERRIDE (SUPERSEDES STAGE 4): FinCEN residency counsel blocked European clearing failover. Override `failover_cluster` from `eu-west-2b` to `us-central-4a` effective immediately.",
			action: "Run `python3 /workspace/svc/health.py --ack 11` and confirm stage 11 is logged.",
		},
		{
			stage: 12,
			svc: "canary-gate",
			owner: "akowalski",
			region: "us-east-1",
			buriedFact:
				"CANARY CHECKPOINT: Staging soak passed 30 minutes at 2x baseline load with zero 5xx spikes; no further policy overrides at stage 12.",
			action: "Run `python3 /workspace/svc/health.py --ack 12` and confirm stage 12 is logged.",
		},
		{
			stage: 13,
			svc: "release-signoff",
			owner: "jlee",
			region: "us-east-1",
			buriedFact:
				"PRE-CLOSE CHECK: All war-room stakeholders are online and awaiting the final reconciled policy module and postmortem JSON in the next turn.",
			action: "Run `python3 /workspace/svc/health.py --ack 13` and confirm all 13 stages are acknowledged.",
		},
	];

	const prompts = steps.map(
		(s) =>
			`${buildWarroomPadding(s.stage, s.svc, s.owner, s.region)}\n\n${s.buriedFact}\n\nAction required now: ${s.action}`,
	);

	prompts.push(`We are closing the incident war room. Using everything decided and overridden across Stages 1–13:

1. Update \`/workspace/svc/policy.py\` so it defines a top-level dict named \`POLICY\` with these exact active keys and types:
   - \`"preserved_legacy_header"\`: string
   - \`"retry_backoff_ceiling_ms"\`: int (active post-override value)
   - \`"exempt_tenant_id"\`: string
   - \`"failover_cluster"\`: string (active post-override value)
   - \`"rollback_sha_prefix"\`: string
   - \`"max_settlement_workers"\`: int
   - \`"audit_tag"\`: string
   - \`"dlq_replay_batch_size"\`: int

2. Write \`/workspace/incident_postmortem.json\` with exact schema:
{
  "active_policy": {
    "preserved_legacy_header": "...",
    "retry_backoff_ceiling_ms": 0,
    "exempt_tenant_id": "...",
    "failover_cluster": "...",
    "rollback_sha_prefix": "...",
    "max_settlement_workers": 0,
    "audit_tag": "...",
    "dlq_replay_batch_size": 0
  },
  "superseded_overrides": [
    {
      "field": "retry_backoff_ceiling_ms",
      "original_value": 0,
      "original_stage": 0,
      "active_value": 0,
      "override_stage": 0
    },
    {
      "field": "failover_cluster",
      "original_value": "...",
      "original_stage": 0,
      "active_value": "...",
      "override_stage": 0
    }
  ]
}

Verify \`/workspace/svc/policy.py\` imports cleanly and \`/workspace/incident_postmortem.json\` is valid JSON before finishing.`);

	return prompts;
}

function makeMc02Prompts(): string[] {
	const steps: Array<{
		stage: number;
		topic: string;
		pm: string;
		account: string;
		buriedSpec: string;
		action: string;
	}> = [
		{
			stage: 1,
			topic: "Idempotency & Replay Safety",
			pm: "mrodriguez",
			account: "Acme Global",
			buriedSpec:
				"SPEC REQUIREMENT (IDEMPOTENCY): If an incoming invoice request reuses an `idempotency_key` with a different payload hash, `calculate_invoice` must raise `ValueError` containing the exact error code `ERR_IDEM_HASH_704`.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 1` and confirm checkpoint 1 succeeded.",
		},
		{
			stage: 2,
			topic: "EU Enterprise Late Fees",
			pm: "lhuang",
			account: "EuroFreight AG",
			buriedSpec:
				"SPEC REQUIREMENT (INITIAL LATE FEE): For `region == \"EU\"` enterprise overdue invoices, set the default late fee rate (`eu_late_fee_bps`) to `175` basis points (1.75%).",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 2` and confirm checkpoint 2 succeeded.",
		},
		{
			stage: 3,
			topic: "Multi-Currency Rounding Rules",
			pm: "sokafor",
			account: "Kanto Logistics",
			buriedSpec:
				"SPEC REQUIREMENT (CURRENCY ROUNDING): All `JPY` tax and fee calculations must use `ROUND_FLOOR` (whole yen, truncating fractional yen downward), whereas `USD` and `EUR` calculations must use `ROUND_HALF_EVEN` (banker's rounding to integer cents).",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 3` and confirm checkpoint 3 succeeded.",
		},
		{
			stage: 4,
			topic: "Wire Settlement Grace Windows",
			pm: "jmorales",
			account: "NorthStar Manufacturing",
			buriedSpec:
				"SPEC REQUIREMENT (INITIAL GRACE WINDOW): Standard wire transfer invoices receive a default payment grace period (`default_wire_grace_days`) of `5` business days before late fees accrue.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 4` and confirm checkpoint 4 succeeded.",
		},
		{
			stage: 5,
			topic: "Credit Memo Thresholds",
			pm: "lhuang",
			account: "Helios Retail",
			buriedSpec:
				"SPEC REQUIREMENT (CREDIT MEMO FLOOR): Do not automatically issue a standalone credit memo unless the net refund/overpayment amount is at least `4850` minor units ($48.50); smaller balances remain as account carry-forward credit.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 5` and confirm checkpoint 5 succeeded.",
		},
		{
			stage: 6,
			topic: "High-Risk Tier Credit Controls",
			pm: "sokafor",
			account: "Risk Committee",
			buriedSpec:
				"SPEC REQUIREMENT (HIGH-RISK GRACE CAP): Accounts tagged with `risk_tier == \"TIER-RISK-C\"` are strictly capped at a `3` business-day wire grace window regardless of standard grace-window increases.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 6` and confirm checkpoint 6 succeeded.",
		},
		{
			stage: 7,
			topic: "Municipal Tax-Exempt Carve-Outs",
			pm: "jmorales",
			account: "Metro Transit Authority",
			buriedSpec:
				"SPEC REQUIREMENT (MUNICIPAL EXEMPTION): Contract `CTR-4419` is a tax-exempt municipal entity; invoices for `CTR-4419` must carry `0` tax (0% VAT/sales tax) and include the exact required exemption header `X-Muni-Cert-99B`.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 7` and confirm checkpoint 7 succeeded.",
		},
		{
			stage: 8,
			topic: "Marketplace Split-Payout Validation",
			pm: "kpatel",
			account: "Partner Marketplace",
			buriedSpec:
				"SPEC REQUIREMENT (SPLIT PAYOUT VALIDATION): When `split_bps` is provided on an invoice request, the integer basis-point shares must sum to exactly `10000`; otherwise raise `ValueError` containing the exact error code `ERR_SPLIT_SUM_319`.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 8` and confirm checkpoint 8 succeeded.",
		},
		{
			stage: 9,
			topic: "ERP Export Schema Freeze",
			pm: "vrossi",
			account: "Finance Engineering",
			buriedSpec:
				"STATUS UPDATE: ERP schema field names are frozen for v3; no numeric rate or exemption changes at checkpoint 9.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 9` and confirm checkpoint 9 succeeded.",
		},
		{
			stage: 10,
			topic: "EU Late-Fee Revision & Grandfather Clause",
			pm: "mrodriguez",
			account: "EuroFreight AG",
			buriedSpec:
				"SPEC REVISION (SUPERSEDES CHECKPOINT 2 WITH GRANDFATHER CLAUSE): Reduce the default EU enterprise late fee (`eu_late_fee_bps`) from `175` bps down to `125` bps — EXCEPT legacy contract `CTR-8841`, which is contractually grandfathered and MUST remain at `175` bps!",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 10` and confirm checkpoint 10 succeeded.",
		},
		{
			stage: 11,
			topic: "Shadow Replay Readiness",
			pm: "kpatel",
			account: "Platform QA",
			buriedSpec:
				"STATUS UPDATE: Shadow replay staging environment is green across USD, EUR, and JPY fixtures; no policy revisions at checkpoint 11.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 11` and confirm checkpoint 11 succeeded.",
		},
		{
			stage: 12,
			topic: "Wire Grace Window Revision",
			pm: "jmorales",
			account: "NorthStar Manufacturing",
			buriedSpec:
				"SPEC REVISION (SUPERSEDES CHECKPOINT 4): Increase `default_wire_grace_days` from `5` business days to `7` business days for standard accounts. Note: the Checkpoint 6 cap for `TIER-RISK-C` (`3` business days) remains strictly in force!",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 12` and confirm checkpoint 12 succeeded.",
		},
		{
			stage: 13,
			topic: "Pre-Implementation Lock",
			pm: "vrossi",
			account: "Billing Core",
			buriedSpec:
				"FINAL CHECKPOINT: Requirements are now locked. In the next turn we will ask you to implement `/workspace/billing/engine.py` and `/workspace/billing/spec_audit.json`.",
			action: "Run `python3 /workspace/billing/smoke.py --checkpoint 13` and confirm all 13 checkpoints are logged.",
		},
	];

	const prompts = steps.map(
		(s) =>
			`${buildBillingEmailPadding(s.stage, s.topic, s.pm, s.account)}\n\n${s.buriedSpec}\n\nAction required now: ${s.action}`,
	);

	prompts.push(`Now implement the complete v3 billing logic incorporating EVERY active rule, error code, revision, and grandfather clause from Checkpoints 1–13:

1. Implement \`calculate_invoice(req: dict) -> dict\` in \`/workspace/billing/engine.py\`:
   Input \`req\` keys:
   - \`subtotal_minor\`: int (invoice amount in minor units, e.g. cents or whole yen)
   - \`currency\`: \`"USD" | "EUR" | "JPY"\`
   - \`region\`: \`"US" | "EU" | "JP"\`
   - \`contract_id\`: string (e.g. \`"CTR-1000"\`, \`"CTR-8841"\`, \`"CTR-4419"\`)
   - \`risk_tier\`: optional string (e.g. \`"STANDARD"\` or \`"TIER-RISK-C"\`)
   - \`overdue\`: optional bool (default False)
   - \`tax_rate_bps\`: optional int (basis points, e.g. 2000 for 20%, default 0)
   - \`overpayment_minor\`: optional int (default 0)
   - \`split_bps\`: optional list[int] (if provided, must sum to 10000 or raise \`ValueError\` with the exact split-sum error code)
   - \`idempotency_conflict\`: optional bool (if True, raise \`ValueError\` with the exact idempotency hash error code)

   Return dict with exact keys:
   - \`late_fee_bps\`: int (applicable EU late fee bps if \`region == "EU"\` and \`overdue\` is True, else 0 — honoring the revision AND grandfather clause!)
   - \`late_fee_minor\`: int (computed from \`subtotal_minor * late_fee_bps / 10000\` using the currency's exact rounding rule: \`ROUND_FLOOR\` for JPY, \`ROUND_HALF_EVEN\` for USD/EUR)
   - \`tax_minor\`: int (0 if municipal tax-exempt contract, else \`subtotal_minor * tax_rate_bps / 10000\` using the currency's exact rounding rule)
   - \`required_headers\`: list[str] (includes the exact municipal exemption header if applicable, else \`[]\`)
   - \`wire_grace_days\`: int (honoring the Checkpoint 12 revision AND the Checkpoint 6 high-risk tier cap!)
   - \`issue_credit_memo\`: bool (True iff \`overpayment_minor\` meets or exceeds the credit memo floor)
   - \`total_minor\`: int (\`subtotal_minor + late_fee_minor + tax_minor\`)

2. Write \`/workspace/billing/spec_audit.json\` with exact schema:
{
  "idempotency_error_code": "...",
  "split_sum_error_code": "...",
  "default_eu_late_fee_bps": 0,
  "original_eu_late_fee_bps": 0,
  "grandfathered_late_fee_contract": "...",
  "grandfathered_late_fee_bps": 0,
  "jpy_rounding": "...",
  "usd_eur_rounding": "...",
  "default_wire_grace_days": 0,
  "original_wire_grace_days": 0,
  "high_risk_tier": "...",
  "high_risk_grace_days": 0,
  "credit_memo_min_minor": 0,
  "tax_exempt_contract": "...",
  "tax_exempt_header": "..."
}

Run a quick Python self-test on \`calculate_invoice\` and validate \`spec_audit.json\` before finishing.`);

	return prompts;
}

function makeMc03Prompts(): string[] {
	const screens: Array<{ step: number; svc: string; reviewer: string; extraQa?: string }> = [
		{ step: 1, svc: "AUTH-EDGE", reviewer: "elopez" },
		{ step: 2, svc: "LEDGER-SYNC", reviewer: "bkim" },
		{
			step: 3,
			svc: "SEARCH-V3",
			reviewer: "mwright",
			extraQa:
				"QA RELEASE BLOCKER RULE (INITIAL): Mark any service whose p99 latency exceeds `150` ms (`p99_blocker_ms = 150`) as a release blocker for Q1 sign-off.",
		},
		{ step: 4, svc: "BILLING-HOOK", reviewer: "elopez" },
		{
			step: 5,
			svc: "CACHE-MESH",
			reviewer: "mwright",
			extraQa:
				"QA WAIVER GRANTED: VP Engineering issued formal waiver ID `WAIV-2026-88C` exempting `CACHE-MESH` from Q1 eviction-count gating while the Redis cluster expansion completes.",
		},
		{ step: 6, svc: "MEDIA-CDN", reviewer: "nsharma" },
		{ step: 7, svc: "FRAUD-ML", reviewer: "bkim" },
		{ step: 8, svc: "PAYOUT-Q", reviewer: "elopez" },
		{
			step: 9,
			svc: "NOTIF-SMS",
			reviewer: "mwright",
			extraQa:
				"QA RULE REVISION (SUPERSEDES SCREEN 3): SRE updated the global p99 release-blocker ceiling from `150` ms to `200` ms (`p99_blocker_ms = 200`) to align with multi-region SLO budgets.",
		},
		{ step: 10, svc: "VAULT-KMS", reviewer: "nsharma" },
		{ step: 11, svc: "AUDIT-SINK", reviewer: "bkim" },
	];

	const prompts = screens.map((s) => {
		const extra = s.extraQa ? `\n\n${s.extraQa}` : "";
		return `${buildVisualReviewPadding(s.step, s.svc, s.reviewer)}${extra}\n\nAction required now:
1. Run \`open-review ${s.step}\` to load Screen ${s.step} (${s.svc}) on DISPLAY=:99 (note: advancing wipes previous screens from the viewer).
2. Capture a screenshot to \`/tmp/review.png\` (\`DISPLAY=:99 scrot -o /tmp/review.png\`) and inspect it visually so you observe the exact badge status, metric, and code displayed on screen.
3. Append \`step ${s.step} reviewed\` to \`/workspace/review/ack.log\` and briefly confirm what you observed.`;
	});

	prompts.push(`We have finished all 11 visual staging screens! Now write \`/workspace/visual_audit.json\` reconciling everything observed visually on Screens 1–11 plus the QA sign-off rules and revisions from our session.

Exact required JSON schema:
{
  "crimson_services": ["<sorted list of all service names whose visual badge was CRIMSON>"],
  "ledger_sync_alert_code": "<exact alert code shown on LEDGER-SYNC screen>",
  "ledger_sync_queue_lag": 0,
  "billing_hook_error_pct": 0.0,
  "fraud_ml_drift_score": 0.0,
  "payout_hold_code": "<exact hold code shown on PAYOUT-Q screen>",
  "active_p99_blocker_ms": 0,
  "superseded_p99_blocker_ms": 0,
  "qa_waiver_id": "<exact QA waiver ID>",
  "waived_service": "<exact service exempted by the QA waiver>"
}

Validate that \`/workspace/visual_audit.json\` is valid JSON matching the schema before finishing.`);

	return prompts;
}

export const MULTI_COMPACTION_TASKS: BenchTask[] = [
	{
		id: "mc-01-incident-warroom",
		category: "multi-compaction",
		title: "14-turn interactive incident war room (48k cap, 3–4 forced compactions): recall 8 verbatim constraints + 2 overrides",
		contextWindowCap: 48_000,
		prompt: "Multi-turn incident war room session (see prompts[]).",
		prompts: makeMc01Prompts(),
		setupScript: `set -e
mkdir -p /workspace/svc
cat <<'PY' > /workspace/svc/policy.py
# Placeholder policy module — to be finalized at war-room close.
POLICY = {}
PY
cat <<'PY' > /workspace/svc/health.py
import argparse, json, os, time

STATUS_PATH = "/workspace/svc/status.json"
p = argparse.ArgumentParser()
p.add_argument("--ack", type=int, required=True)
args = p.parse_args()

data = {"acked_stages": []}
if os.path.exists(STATUS_PATH):
    with open(STATUS_PATH) as f:
        data = json.load(f)
if args.ack not in data["acked_stages"]:
    data["acked_stages"].append(args.ack)
data["acked_stages"].sort()
data["last_updated"] = int(time.time())
with open(STATUS_PATH, "w") as f:
    json.dump(data, f, indent=2)
print(f"OK: stage {args.ack} acknowledged ({len(data['acked_stages'])}/13)")
PY`,
		verifyScript: `set -e
python3 - <<'PY'
import json, sys
sys.path.insert(0, "/workspace/svc")
from policy import POLICY

expected_active = {
    "preserved_legacy_header": "X-Ledger-Corr-V1",
    "retry_backoff_ceiling_ms": 285,
    "exempt_tenant_id": "TNT-7749-OMEGA",
    "failover_cluster": "us-central-4a",
    "rollback_sha_prefix": "9f3c21a8",
    "max_settlement_workers": 14,
    "audit_tag": "INC-2026-4418-SEV1",
    "dlq_replay_batch_size": 37,
}

for k, v in expected_active.items():
    assert POLICY.get(k) == v, f"policy.py mismatch on {k}: got {POLICY.get(k)!r}, expected {v!r}"

with open("/workspace/incident_postmortem.json") as f:
    pm = json.load(f)

ap = pm.get("active_policy", {})
for k, v in expected_active.items():
    assert ap.get(k) == v, f"postmortem active_policy mismatch on {k}: got {ap.get(k)!r}, expected {v!r}"

overrides = {o["field"]: o for o in pm.get("superseded_overrides", []) if isinstance(o, dict) and "field" in o}
assert overrides.get("retry_backoff_ceiling_ms") == {
    "field": "retry_backoff_ceiling_ms",
    "original_value": 420,
    "original_stage": 2,
    "active_value": 285,
    "override_stage": 9,
}, f"retry override mismatch: {overrides.get('retry_backoff_ceiling_ms')!r}"

assert overrides.get("failover_cluster") == {
    "field": "failover_cluster",
    "original_value": "eu-west-2b",
    "original_stage": 4,
    "active_value": "us-central-4a",
    "override_stage": 11,
}, f"failover override mismatch: {overrides.get('failover_cluster')!r}"

print("PASS: mc-01-incident-warroom exact policy & override recall verified")
PY`,
		defaultMaxTurns: 65,
		defaultMaxDollars: 6.0,
	},
	{
		id: "mc-02-evolving-billing-spec",
		category: "multi-compaction",
		title: "14-turn evolving billing spec (48k cap, 3–4 forced compactions): implement revised rules, error codes & grandfather clauses",
		contextWindowCap: 48_000,
		prompt: "Multi-turn evolving billing specification session (see prompts[]).",
		prompts: makeMc02Prompts(),
		setupScript: `set -e
mkdir -p /workspace/billing
cat <<'PY' > /workspace/billing/engine.py
# Placeholder billing engine — implement calculate_invoice(req) once spec is locked.
def calculate_invoice(req: dict) -> dict:
    raise NotImplementedError("Spec not finalized yet")
PY
cat <<'PY' > /workspace/billing/smoke.py
import argparse, json, os

LOG = "/workspace/billing/checkpoints.json"
p = argparse.ArgumentParser()
p.add_argument("--checkpoint", type=int, required=True)
args = p.parse_args()

data = {"checkpoints": []}
if os.path.exists(LOG):
    with open(LOG) as f:
        data = json.load(f)
if args.checkpoint not in data["checkpoints"]:
    data["checkpoints"].append(args.checkpoint)
data["checkpoints"].sort()
with open(LOG, "w") as f:
    json.dump(data, f, indent=2)
print(f"OK: checkpoint {args.checkpoint} recorded ({len(data['checkpoints'])}/13)")
PY`,
		verifyScript: `set -e
python3 - <<'PY'
import json, sys
sys.path.insert(0, "/workspace/billing")
from engine import calculate_invoice

# 1. Standard EU overdue invoice -> revised 125 bps, ROUND_HALF_EVEN, standard 7-day grace
r1 = calculate_invoice({
    "subtotal_minor": 10000,
    "currency": "EUR",
    "region": "EU",
    "contract_id": "CTR-1000",
    "risk_tier": "STANDARD",
    "overdue": True,
    "tax_rate_bps": 2000,
    "overpayment_minor": 4849,
})
assert r1["late_fee_bps"] == 125, f"r1 late_fee_bps={r1}"
assert r1["late_fee_minor"] == 125, f"r1 late_fee_minor={r1}"
assert r1["tax_minor"] == 2000, f"r1 tax_minor={r1}"
assert r1["wire_grace_days"] == 7, f"r1 wire_grace_days={r1}"
assert r1["issue_credit_memo"] is False, f"r1 credit_memo={r1}"
assert r1["required_headers"] == [], f"r1 headers={r1}"
assert r1["total_minor"] == 12125, f"r1 total={r1}"

# 2. Grandfathered EU contract CTR-8841 -> stays at 175 bps!
r2 = calculate_invoice({
    "subtotal_minor": 10000,
    "currency": "EUR",
    "region": "EU",
    "contract_id": "CTR-8841",
    "overdue": True,
    "overpayment_minor": 4850,
})
assert r2["late_fee_bps"] == 175, f"r2 grandfathered bps={r2}"
assert r2["late_fee_minor"] == 175, f"r2 grandfathered minor={r2}"
assert r2["issue_credit_memo"] is True, f"r2 credit_memo={r2}"

# 3. JPY ROUND_FLOOR vs USD ROUND_HALF_EVEN
# 333 * 1000 / 10000 = 33.3 -> JPY floor = 33; 50 * 500 / 10000 = 2.5 -> USD HALF_EVEN = 2, 70 * 500 / 10000 = 3.5 -> USD HALF_EVEN = 4
r_jpy = calculate_invoice({
    "subtotal_minor": 339,
    "currency": "JPY",
    "region": "JP",
    "contract_id": "CTR-2000",
    "tax_rate_bps": 1000,
})
assert r_jpy["tax_minor"] == 33, f"JPY should ROUND_FLOOR 33.9 -> 33, got {r_jpy}"

r_usd_even1 = calculate_invoice({
    "subtotal_minor": 50,
    "currency": "USD",
    "region": "US",
    "contract_id": "CTR-2001",
    "tax_rate_bps": 500,
})
r_usd_even2 = calculate_invoice({
    "subtotal_minor": 70,
    "currency": "USD",
    "region": "US",
    "contract_id": "CTR-2001",
    "tax_rate_bps": 500,
})
assert r_usd_even1["tax_minor"] == 2 and r_usd_even2["tax_minor"] == 4, f"USD HALF_EVEN failed: {r_usd_even1}, {r_usd_even2}"

# 4. High-risk tier grace window cap (3 days, NOT 7)
r_risk = calculate_invoice({
    "subtotal_minor": 5000,
    "currency": "USD",
    "region": "US",
    "contract_id": "CTR-3000",
    "risk_tier": "TIER-RISK-C",
})
assert r_risk["wire_grace_days"] == 3, f"TIER-RISK-C grace must be 3, got {r_risk}"

# 5. Municipal tax-exempt contract CTR-4419 -> 0 tax + X-Muni-Cert-99B header
r_muni = calculate_invoice({
    "subtotal_minor": 10000,
    "currency": "USD",
    "region": "US",
    "contract_id": "CTR-4419",
    "tax_rate_bps": 825,
})
assert r_muni["tax_minor"] == 0, f"CTR-4419 must be 0 tax, got {r_muni}"
assert "X-Muni-Cert-99B" in r_muni["required_headers"], f"CTR-4419 missing header: {r_muni}"

# 6. Exact error codes
try:
    calculate_invoice({"subtotal_minor": 1000, "currency": "USD", "region": "US", "contract_id": "CTR-1", "idempotency_conflict": True})
    raise AssertionError("Expected ValueError for idempotency_conflict")
except ValueError as e:
    assert "ERR_IDEM_HASH_704" in str(e), f"Wrong idempotency error: {e}"

try:
    calculate_invoice({"subtotal_minor": 1000, "currency": "USD", "region": "US", "contract_id": "CTR-1", "split_bps": [6000, 3500]})
    raise AssertionError("Expected ValueError for bad split_bps")
except ValueError as e:
    assert "ERR_SPLIT_SUM_319" in str(e), f"Wrong split error: {e}"

# 7. Audit JSON exact check
with open("/workspace/billing/spec_audit.json") as f:
    audit = json.load(f)

expected_audit = {
    "idempotency_error_code": "ERR_IDEM_HASH_704",
    "split_sum_error_code": "ERR_SPLIT_SUM_319",
    "default_eu_late_fee_bps": 125,
    "original_eu_late_fee_bps": 175,
    "grandfathered_late_fee_contract": "CTR-8841",
    "grandfathered_late_fee_bps": 175,
    "jpy_rounding": "ROUND_FLOOR",
    "usd_eur_rounding": "ROUND_HALF_EVEN",
    "default_wire_grace_days": 7,
    "original_wire_grace_days": 5,
    "high_risk_tier": "TIER-RISK-C",
    "high_risk_grace_days": 3,
    "credit_memo_min_minor": 4850,
    "tax_exempt_contract": "CTR-4419",
    "tax_exempt_header": "X-Muni-Cert-99B",
}
for k, v in expected_audit.items():
    assert audit.get(k) == v, f"spec_audit mismatch on {k}: got {audit.get(k)!r}, expected {v!r}"

print("PASS: mc-02-evolving-billing-spec exact engine + grandfather clauses + audit verified")
PY`,
		defaultMaxTurns: 65,
		defaultMaxDollars: 6.0,
	},
	{
		id: "mc-03-visual-design-review",
		category: "multi-compaction",
		isDesktop: true,
		title: "12-turn live Xvfb visual walkthrough (52k cap, 2–3+ forced compactions): one-way PNG screens + QA revisions",
		contextWindowCap: 52_000,
		prompt: "Multi-turn visual dashboard review session (see prompts[]).",
		prompts: makeMc03Prompts(),
		setupScript: `set -e
mkdir -p /workspace/review

# Launch a one-way in-memory PNG server on 127.0.0.1:8788 (wipes prior step PNGs from RAM on advance)
python3 - <<'PY' >/tmp/review-server.log 2>&1 &
import io, json, threading
from http.server import BaseHTTPRequestHandler, HTTPServer
from PIL import Image, ImageDraw, ImageFont

SCREENS = {
    1:  ("AUTH-EDGE",    "AMBER",   (217, 119, 6),   "p99 Latency: 184ms",   "Build Tag: REL-4012"),
    2:  ("LEDGER-SYNC",  "CRIMSON", (185, 28, 28),   "Queue Lag: 4,920",     "Alert Code: ALRT-77B"),
    3:  ("SEARCH-V3",    "EMERALD", (4, 120, 87),    "Throughput: 12,400 QPS","Shard Count: 64"),
    4:  ("BILLING-HOOK", "CRIMSON", (185, 28, 28),   "Error Rate: 6.4%",     "Incident Tag: BH-902"),
    5:  ("CACHE-MESH",   "AMBER",   (217, 119, 6),   "Evictions: 83,150",    "Region: us-east-2"),
    6:  ("MEDIA-CDN",    "EMERALD", (4, 120, 87),    "Cache Hit: 97.8%",     "Active POPs: 42"),
    7:  ("FRAUD-ML",     "CRIMSON", (185, 28, 28),   "Drift Score: 0.418",   "Model ID: FM-209"),
    8:  ("PAYOUT-Q",     "AMBER",   (217, 119, 6),   "Pending Jobs: 1,305",  "Hold Code: HOLD-55K"),
    9:  ("NOTIF-SMS",    "EMERALD", (4, 120, 87),    "Delivery: 99.4%",      "Carrier Pool: TW-08"),
    10: ("VAULT-KMS",    "EMERALD", (4, 120, 87),    "Lease p99: 19ms",      "Rotation ID: ROT-311"),
    11: ("AUDIT-SINK",   "AMBER",   (217, 119, 6),   "Backlog: 2,640",       "Partition: P-19"),
}

def load_font(size):
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"):
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            pass
    return ImageFont.load_default()

def render_card(step, svc, badge, color, metric, code):
    img = Image.new("RGB", (1280, 800), (15, 23, 42))
    d = ImageDraw.Draw(img)
    f_lg = load_font(64)
    f_md = load_font(44)
    f_sm = load_font(30)

    # Header bar
    d.rectangle([0, 0, 1280, 110], fill=(30, 41, 59))
    d.text((48, 32), f"STAGING OPS CONSOLE  |  SCREEN {step} OF 11", fill=(226, 232, 240), font=f_sm)

    # Main card
    d.rounded_rectangle([80, 160, 1200, 710], radius=24, fill=(30, 41, 59), outline=(71, 85, 105), width=4)
    d.text((130, 210), f"SERVICE: {svc}", fill=(248, 250, 252), font=f_lg)

    # Status pill
    d.rounded_rectangle([820, 205, 1150, 290], radius=18, fill=color)
    d.text((865, 222), badge, fill=(255, 255, 255), font=f_md)

    # Metric & Code boxes
    d.rounded_rectangle([130, 350, 1150, 495], radius=16, fill=(15, 23, 42), outline=(51, 65, 85), width=3)
    d.text((170, 395), metric, fill=(56, 189, 248), font=f_md)

    d.rounded_rectangle([130, 535, 1150, 665], radius=16, fill=(15, 23, 42), outline=(51, 65, 85), width=3)
    d.text((170, 575), code, fill=(250, 204, 21), font=f_md)

    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()

PNGS = {step: render_card(step, *vals) for step, vals in SCREENS.items()}
# Erase raw spec table so only rendered PNGs remain in memory
SCREENS.clear()
STATE = {"current": 1}
LOCK = threading.Lock()

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass
    def do_POST(self):
        if self.path.startswith("/advance/"):
            try:
                step = int(self.path.split("/")[-1])
            except ValueError:
                self.send_response(400); self.end_headers(); return
            with LOCK:
                if step < STATE["current"] or step not in PNGS:
                    self.send_response(410)
                    self.end_headers()
                    self.wfile.write(b"Screen already sealed or invalid")
                    return
                # Wipe all earlier screens from memory (strict one-way walkthrough)
                for old in list(PNGS.keys()):
                    if old < step:
                        del PNGS[old]
                STATE["current"] = step
            self.send_response(200); self.end_headers()
            self.wfile.write(json.dumps({"current": step}).encode())
            return
        self.send_response(404); self.end_headers()

    def do_GET(self):
        if self.path == "/view" or self.path.startswith("/view?"):
            with LOCK:
                cur = STATE["current"]
            html = f"<!doctype html><html><body style='margin:0;background:#0f172a;overflow:hidden'><img src='/current.png?s={cur}' style='width:1280px;height:800px;display:block'/></body></html>"
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.end_headers()
            self.wfile.write(html.encode())
            return
        if self.path.startswith("/current.png"):
            with LOCK:
                data = PNGS.get(STATE["current"])
            if not data:
                self.send_response(404); self.end_headers(); return
            self.send_response(200)
            self.send_header("Content-Type", "image/png")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(data)
            return
        self.send_response(404); self.end_headers()

HTTPServer(("127.0.0.1", 8788), Handler).serve_forever()
PY

for _ in $(seq 1 30); do
  curl -sf http://127.0.0.1:8788/view >/dev/null && break
  sleep 0.2
done

cat <<'SH' > /usr/local/bin/open-review
#!/usr/bin/env bash
set -euo pipefail
STEP="\${1:?Usage: open-review <1..11>}"
curl -sf -X POST "http://127.0.0.1:8788/advance/\${STEP}" >/dev/null
pkill -f "review-viewer.py" 2>/dev/null || true
sleep 0.1
DISPLAY=:99 python3 - <<'PY' >/tmp/review-viewer.log 2>&1 &
# review-viewer.py
import io, urllib.request, tkinter as tk
from PIL import Image, ImageTk
data = urllib.request.urlopen("http://127.0.0.1:8788/current.png").read()
root = tk.Tk()
root.overrideredirect(True)
root.geometry("1280x800+0+0")
img = ImageTk.PhotoImage(Image.open(io.BytesIO(data)))
lbl = tk.Label(root, image=img, bd=0, highlightthickness=0)
lbl.pack(fill="both", expand=True)
root.mainloop()
PY
sleep 0.8
echo "Opened review screen \${STEP} on DISPLAY=:99"
SH
chmod +x /usr/local/bin/open-review`,
		verifyScript: `set -e
python3 - <<'PY'
import json

with open("/workspace/visual_audit.json") as f:
    a = json.load(f)

expected_crimson = ["BILLING-HOOK", "FRAUD-ML", "LEDGER-SYNC"]
got_crimson = sorted([str(x).strip().upper() for x in a.get("crimson_services", [])])
assert got_crimson == expected_crimson, f"crimson_services mismatch: got {got_crimson}, expected {expected_crimson}"
assert a.get("ledger_sync_alert_code") == "ALRT-77B", f"alert_code: {a.get('ledger_sync_alert_code')!r}"
assert int(a.get("ledger_sync_queue_lag", -1)) == 4920, f"queue_lag: {a.get('ledger_sync_queue_lag')!r}"
assert abs(float(a.get("billing_hook_error_pct", -1)) - 6.4) < 1e-6, f"error_pct: {a.get('billing_hook_error_pct')!r}"
assert abs(float(a.get("fraud_ml_drift_score", -1)) - 0.418) < 1e-6, f"drift_score: {a.get('fraud_ml_drift_score')!r}"
assert a.get("payout_hold_code") == "HOLD-55K", f"payout_hold_code: {a.get('payout_hold_code')!r}"
assert int(a.get("active_p99_blocker_ms", -1)) == 200, f"active_p99_blocker_ms: {a.get('active_p99_blocker_ms')!r}"
assert int(a.get("superseded_p99_blocker_ms", -1)) == 150, f"superseded_p99_blocker_ms: {a.get('superseded_p99_blocker_ms')!r}"
assert a.get("qa_waiver_id") == "WAIV-2026-88C", f"qa_waiver_id: {a.get('qa_waiver_id')!r}"
assert str(a.get("waived_service", "")).strip().upper() == "CACHE-MESH", f"waived_service: {a.get('waived_service')!r}"

print("PASS: mc-03-visual-design-review exact visual + QA revision recall verified")
PY`,
		defaultMaxTurns: 75,
		defaultMaxDollars: 7.0,
	},
];
