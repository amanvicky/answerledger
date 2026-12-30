# Security questionnaire — draft answers

Generated 2026-12-30 with AnswerLedger. 17 ready, 3 to review, 2 gaps out of 22 questions.

## Access control

### 1.1. Is multi-factor authentication enforced for all administrator accounts?

Yes. Multi-factor authentication is enforced for all employee accounts, including administrators, through our identity provider. Hardware keys are required for production infrastructure access.

> status: ready · match: MFA · confidence: 0.84 · evidence: security/access-policy.pdf

### 1.2. Does the vendor support SAML single sign-on with Okta?

Yes. We support SAML 2.0 and OIDC single sign-on, including Okta, Microsoft Entra ID and Google Workspace. SCIM provisioning is available for user lifecycle management.

> status: ready · match: SSO · confidence: 1 · evidence: docs/sso-setup.md

### 1.3. Describe how employee access to production is granted, reviewed and removed when staff leave.

Access follows least privilege. Production access is role-based, granted per task through an approval workflow, logged, and reviewed quarterly. Customer data access by support staff requires a customer-approved, time-boxed grant.

> status: review · match: RBAC · confidence: 0.44 · evidence: security/access-policy.pdf

## Data protection

### 2.1. Is customer data encrypted at rest, and which algorithm is used?

Yes. Customer data is encrypted at rest using AES-256. Encryption keys are managed by our cloud provider's key management service with automatic annual rotation, and access to keys is limited to production services.

> status: ready · match: ENC-REST · confidence: 0.77 · evidence: security/encryption-overview.pdf

### 2.2. Is all data encrypted in transit using TLS 1.2 or above?

Yes. All traffic between clients and our service is encrypted in transit with TLS 1.2 or higher. Plain HTTP requests are redirected, and HSTS is enabled on all production domains.

> status: ready · match: ENC-TRANSIT · confidence: 0.81 · evidence: security/encryption-overview.pdf

### 2.3. In which country or region is our data hosted?

Production data is hosted in the EU (Frankfurt) by default, with a US region available on request. Customer data does not move between regions without written agreement.

> status: ready · match: RESIDENCY · confidence: 0.51 · evidence: ops/hosting-overview.md

## Operations

### 3.1. How often are backups taken and when was a restore last tested?

Customer data is backed up daily with point-in-time recovery for the previous 30 days. Backups are encrypted and stored in a separate account. Restore tests are performed quarterly and the most recent test completed successfully.

> status: ready · match: BACKUP · confidence: 0.79 · evidence: ops/backup-restore-log.md

### 3.2. What are your RTO and RPO for disaster recovery?

Our disaster recovery plan targets a recovery time objective of 4 hours and a recovery point objective of 1 hour for the core service. The plan is tested annually with a tabletop exercise and a regional failover drill.

> status: ready · match: DR · confidence: 0.87 · evidence: ops/disaster-recovery-plan.pdf

### 3.3. What uptime percentage do you contractually commit to?

We commit to 99.9% monthly uptime for the core service, measured at our public status page, with service credits as defined in the order form.

> status: ready · match: UPTIME · confidence: 0.84 · evidence: legal/sla.pdf

## Incident handling

### 4.1. Describe your incident response process and escalation path.

We maintain a documented incident response plan covering detection, triage, containment, eradication and post-incident review. A named incident lead is on call at all times, severity levels define escalation paths, and customers are notified as described in our breach notification commitment.

> status: ready · match: IR · confidence: 0.86 · evidence: security/incident-response-plan.pdf

### 4.2. How soon after confirming a breach will you notify us?

We will notify affected customers without undue delay and no later than 72 hours after confirming a personal data breach affecting their data, with the information required under our data processing agreement.

> status: ready · match: BREACH-NOTIFY · confidence: 0.54 · evidence: legal/dpa.pdf · flags: needs-human-signoff

## Privacy

### 5.1. How long is our data kept after the contract ends, and how is it deleted?

Customer data is retained for 30 days after contract termination to allow export and recovery, then deleted from production systems. Backups containing the data expire within a further 30 days.

> status: ready · match: RETENTION · confidence: 0.53 · evidence: legal/dpa.pdf · flags: answer-stale

### 5.2. List your subprocessors and explain how changes are communicated.

Yes. We use a small number of subprocessors for hosting, email delivery and error tracking. The current list is published on our trust page, and customers are notified at least 30 days before a new subprocessor is added.

> status: ready · match: SUBPROCESSORS · confidence: 0.98 · evidence: legal/subprocessors.md

## Assurance

### 6.1. When was your last third-party penetration test, and can we see the summary?

Yes. An independent firm performs a penetration test of our production environment at least once a year and after major architectural changes. Findings are triaged by severity, and critical findings are remediated before release. An executive summary is available under NDA.

> status: ready · match: PENTEST · confidence: 1 · evidence: security/pentest-summary-2026.pdf

### 6.2. Do you hold SOC 2 Type II, and over what observation period?

We hold a SOC 2 Type II report covering the Security and Availability criteria for the most recent 12-month observation period. The report is available to customers and prospects under NDA.

> status: ready · match: SOC2 · confidence: 0.51 · evidence: compliance/soc2-type2.pdf

### 6.3. How are vulnerabilities in dependencies found and patched, and within what timeframes?

We run automated vulnerability and dependency scanning on every build and weekly against production. Critical vulnerabilities are patched within 7 days, high within 30 days. Scan results are reviewed by the security lead each week.

> status: review · match: VULNSCAN · confidence: 0.31 · evidence: security/vuln-management.md

## People

### 7.1. Do staff complete security awareness training and background checks?

Yes, where permitted by local law. Employees with access to customer data undergo identity and employment-history checks before access is granted, and all staff sign confidentiality agreements.

> status: ready · match: BACKGROUND · confidence: 0.65 · evidence: people/hiring-policy.pdf · flags: answer-stale

### 7.2. What password length and complexity rules apply to user accounts?

Passwords must be at least 14 characters, are screened against known breached-password lists, and are stored using a modern salted hashing algorithm. We encourage passkeys and support them for all accounts.

> status: ready · match: PASSWORD · confidence: 0.59 · evidence: security/access-policy.pdf · flags: draft-answer, answer-stale

## Monitoring

### 8.1. Are audit logs kept for administrative activity, and for how long?

Yes. Administrative actions and security-relevant user activity are written to audit logs retained for 12 months. Logs are shipped to a separate account where they cannot be modified by production services, and alerts fire on anomalous access.

> status: ready · match: LOGGING · confidence: 0.81 · evidence: security/logging-overview.md

## Insurance

### 9.1. What cyber insurance coverage do you carry, and what are the limits?

_No approved answer matched. Owner: Compliance._

## Legal

### 9.2. Have you been subject to any regulatory action or data breach in the last three years?

_No approved answer matched. Owner: Founder / CTO._

## Product

### 9.3. Does the product support SCIM provisioning and custom data retention per workspace?

Customer data is retained for 30 days after contract termination to allow export and recovery, then deleted from production systems. Backups containing the data expire within a further 30 days.

> status: review · match: RETENTION · confidence: 0.33 · evidence: legal/dpa.pdf · flags: answer-stale
