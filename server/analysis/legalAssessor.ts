import crypto from 'node:crypto';
import type { LegalAssessmentRecord } from '../../shared/contracts.ts';
import type { ParsedFileAnalysis } from './fileIntelligence.ts';
import type { ProjectDetectionSummary } from './frameworkDetector.ts';

const legalCatalog={
  version:'2026.12',
  india:{
    checked:'2026-12-13',
    commencement:'https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf',
    rules:'https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf#page=24',
    timing:'G.S.R. 843(E), notified 13 November 2025. Section 6(9) starts one year after Gazette publication. Sections 4 and 5 and most of section 6 start after 18 months. Rule 1(4) puts Rule 3 on the 18-month schedule. Confirm later amendments.'
  }
} as const;

export function assessLegalAndPrivacyReadiness(
  runId: string,
  snapshotId: string,
  detection: ProjectDetectionSummary,
  files: ParsedFileAnalysis[],
): LegalAssessmentRecord[] {
  const meaningful = files.filter((f) => !f.excluded);
  const pathsLower = meaningful.map((f) => f.relativePath.toLowerCase());
  const contentSample = meaningful
    .filter(f=>/source|database|schema/i.test(f.category+' '+f.architecturalLayer))
    .map((f) => f.rawRedactedContent || '')
    .join('\n')
    .toLowerCase();

  // Authentication present (middleware/tokens) does NOT by itself prove user
  // account/personal-data collection — e.g. a local single-user tool has no
  // sign-in at all. Require payment handling or actual personal-data fields.
  const collectsPersonalData =
    detection.hasPayments ||
    /\b(email|phone|address|dob|date_of_birth|aadhaar|pan|profile|user_id)\b/.test(contentSample);

  const hasPrivacyPolicy = pathsLower.some((p) => /privacy/i.test(p)) || /privacy policy/i.test(contentSample);
  const hasTerms = pathsLower.some((p) => /terms|tos/i.test(p)) || /terms and conditions|terms of service/i.test(contentSample);
  const hasCookieBanner = /cookie|consent/i.test(contentSample);
  const hasLicenseFile = pathsLower.some((p) => /(^|\/)license(\.md|\.txt)?$/i.test(p));
  const candidates=meaningful.filter(f=>/\b(email|phone|address|dob|profile|user_id|consent)\b/i.test(f.rawRedactedContent||''));
  const screens=candidates.filter(f=>f.category==='Frontend source').map(f=>f.relativePath);
  const modules=candidates.filter(f=>f.category!=='Frontend source').map(f=>f.relativePath+' '+f.routes.map(r=>r.path).join(', '));

  const flow=meaningful.flatMap(f=>{
    const lines=(f.rawRedactedContent||'').split(/\r?\n/);
    const found=new Map<string,string>();
    for(let i=0;i<lines.length;i++){
      const field=/\b(email|phone|address|dob|profile|user_id|consent)\b/i.exec(lines[i]);
      if(!field)continue;
      const stage=/delete|erase|purge/i.test(lines[i])?'deletion':/insert|update|save|create/i.test(lines[i])?'storage':/input|request|req\.|body/i.test(lines[i])?'collection':'reference';
      if(!found.has(stage))found.set(stage,stage+' candidate '+field[0]+' in '+f.relativePath+':'+(i+1));
    }
    return [...found.values()];
  });
  const records: LegalAssessmentRecord[] = [];

  const add = (rec: Omit<LegalAssessmentRecord, 'id' | 'runId' | 'snapshotId'>) => {
    records.push({
      id: `leg_${crypto.createHash('sha1').update(`${runId}:${rec.requirementKey}`).digest('hex').slice(0, 10)}`,
      runId,
      snapshotId,
      ...rec,
      dataHandlingFlow: rec.dataHandlingFlow+(rec.requirementKey.startsWith('DPDP')?' Review source signals. '+(flow.join(' | ')||'No verified data path.'):''),
      verificationChecklist:[...rec.verificationChecklist,'Reference catalog 2026.12. Confirm jurisdiction and current amendments with counsel.'],
      relevantFrontendScreens: [...screens,...rec.relevantFrontendScreens.map(v=>'Review if present: '+v)],
      relevantBackendModules: [...modules,...rec.relevantBackendModules.map(v=>'Review if present: '+v)],
    });
  };

  // 1. India Digital Personal Data Protection Act, 2023 (DPDP Act)
  add({
    requirementKey: 'DPDP_2023_NOTICE_CONSENT',
    title: 'Digital Personal Data Protection Act, 2023 — Notice, Consent & Withdrawal',
    jurisdiction: 'India (and potentially cross-border processing)',
    applicabilityStatus: 'Uncertain',
    applicabilityRationale: collectsPersonalData
      ? 'Evidence of user account/personal data fields detected in source code. Intended user jurisdiction is not declared in the repository, so Indian DPDP readiness is evaluated as applicable/precautionary.'
      : 'No explicit personal data collection models detected, though intended deployment jurisdiction and future user forms remain unknown from static source alone.',
    uncertainty:legalCatalog.india.timing+' '+legalCatalog.india.rules+' '+
      'Target user geography, legal entity status (Data Fiduciary / Significant Data Fiduciary), and exact commencement notifications for subordinate DPDP Rules require confirmation by project owners and legal counsel.',
    sourceTitle: 'The Digital Personal Data Protection Act, 2023 (Act No. 22 of 2023) — Ministry of Electronics and Information Technology (MeitY)',
    officialSourceUrl: legalCatalog.india.commencement,
    verificationDate: legalCatalog.india.checked,
    verificationStatus: 'Requires Legal Verification',
    applicableProvision: 'Sections 5, 6, 7, 8, 11, 12, 13 (Notice, Consent, Security Safeguards, Rights of Access/Correction/Erasure, Grievance Redressal)',
    requiredPolicyOrDocs:
      'Clear itemized Privacy Notice specifying personal data collected, processing purpose, Data Fiduciary contact details, grievance officer contact, and Data Protection Board complaint mechanism.',
    requiredAppBehavior:
      hasCookieBanner
        ? 'Consent references detected in source; verify explicit opt-in consent before collecting personal data and one-step consent withdrawal.'
        : 'Implement explicit affirmative consent capture prior to personal data collection, consent withdrawal flow, data access/erasure request workflow, and security safeguards.',
    relevantFrontendScreens: ['Registration / Sign-up', 'Privacy & Consent Settings', 'Footer Legal Links', 'Account Deletion Screen'],
    relevantBackendModules: ['User/Account Routes', 'Consent Audit Log Store', 'Account Erasure/Export Service'],
    dataStorageRequirements: 'Persist timestamped consent records, purpose version, and withdrawal state; implement retention schedules and deletion workflows.',
    consentRecordsRequired: 'If consent is the applicable basis, review consent audit records (user/subject ID, notice version, timestamp, scope, withdrawal timestamp).',
    dataHandlingFlow: 'Notice Presented -> Explicit Opt-In -> Consent Stored -> Processing -> User Access/Correction/Deletion or Withdrawal.',
    verificationChecklist: [
      'Confirm legal entity name, registered address, and Grievance Officer contact details (never fabricate placeholders in production).',
      'Verify affirmative un-ticked consent mechanism before personal data submission.',
      'Verify user-initiated consent withdrawal and data erasure endpoints.',
      'Check G.S.R. 843(E), clause (c). Sections 4 and 5 and most of section 6 commence 18 months after Gazette publication. Rule 1(4) also schedules Rule 3 after 18 months. Section 6(9) has a separate one-year schedule. Check later amendments with counsel. https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf',
    ],
    professionalLegalReviewRequired: true,
    informationRequirements: [
      '[REQUIRED_INPUT: Legal Entity / Data Fiduciary Name]',
      '[REQUIRED_INPUT: Registered Business Jurisdiction & Address]',
      '[REQUIRED_INPUT: Grievance Officer Name & Contact Email]',
      '[REQUIRED_INPUT: Exhaustive Data Retention Schedule]',
    ],
  });

  // 2. GDPR (where applicable)
  add({
    requirementKey: 'GDPR_DATA_PROTECTION',
    title: 'General Data Protection Regulation (GDPR) — Lawful Basis & Data Subject Rights',
    jurisdiction: 'European Economic Area (EEA) / UK (if serving EEA/UK residents)',
    applicabilityStatus: collectsPersonalData ? 'Potentially Applicable' : 'Uncertain',
    applicabilityRationale:
      'Personal data structures detected without explicit geographic restriction; GDPR applies if offered to individuals in the EEA/UK.',
    uncertainty: 'Actual user locations, establishment location, and lawful processing basis cannot be inferred from source code alone.',
    sourceTitle: 'Regulation (EU) 2016/679 (GDPR) — Official EUR-Lex Portal',
    officialSourceUrl: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj',
    verificationDate: 'Not checked',
    verificationStatus: 'Requires Legal Verification',
    applicableProvision: 'Articles 6, 7, 12–22, 25, 32 (Lawfulness, Transparency, Access, Rectification, Erasure, Portability, Security of Processing)',
    requiredPolicyOrDocs: 'Privacy Policy detailing lawful basis, retention periods, third-party processors, and international transfer safeguards.',
    requiredAppBehavior: 'Data export (portability), account/record erasure, granular non-essential cookie/tracking consent.',
    relevantFrontendScreens: ['Privacy Settings', 'Cookie Consent Banner', 'Account Export / Delete'],
    relevantBackendModules: ['Data Export Endpoint', 'Deletion Endpoint', 'Third-Party Subprocessor Integrations'],
    dataStorageRequirements: 'Encrypt sensitive PII at rest/transit; document retention & cross-border transfers.',
    consentRecordsRequired: 'Yes, where consent is the lawful basis (analytics, marketing, non-essential cookies).',
    dataHandlingFlow: 'Lawful Basis Check -> Minimal Data Collection -> Encrypted Storage -> Retention/Erasure.',
    verificationChecklist: [
      'Confirm whether EEA/UK users are targeted or permitted.',
      'Verify Data Processing Agreements (DPAs) with cloud/AI providers.',
    ],
    professionalLegalReviewRequired: true,
    informationRequirements: [
      '[REQUIRED_INPUT: EU/UK Representative or DPO Contact if applicable]',
      '[REQUIRED_INPUT: Lawful Basis per Processing Activity]',
    ],
  });

  // 3. Privacy Policy, Terms & Disclosures
  add({
    requirementKey: 'PUBLIC_POLICIES_AND_TERMS',
    title: 'Privacy Policy, Terms of Service & Cookie/Tracking Disclosures',
    jurisdiction: 'General / Multi-Jurisdiction',
    applicabilityStatus: detection.hasFrontend ? 'Potentially Applicable' : 'Uncertain',
    applicabilityRationale: `Frontend interface ${hasPrivacyPolicy ? 'contains privacy policy references' : 'lacks detected Privacy Policy documentation'} and ${hasTerms ? 'contains Terms references' : 'lacks detected Terms & Conditions'}.`,
    uncertainty: 'Business model, commercial terms, and service SLA commitments are not specified in code.',
    sourceTitle: 'Standard Web Platform Consumer & Privacy Transparency Requirements',
    officialSourceUrl: 'https://www.ftc.gov/business-guidance/privacy-security',
    verificationDate: 'Not checked',
    verificationStatus: 'Requires Legal Verification',
    applicableProvision: 'Transparent pre-collection notice, acceptable use terms, liability disclaimers, and cookie/telemetry disclosures.',
    requiredPolicyOrDocs: 'Dedicated Privacy Policy route and Terms & Conditions route accessible from footer/signup.',
    requiredAppBehavior: 'Do not load non-essential analytics/tracking scripts prior to consent disclosure where required.',
    relevantFrontendScreens: ['Footer', 'Privacy Policy Page', 'Terms Page'],
    relevantBackendModules: ['Static/CMS Policy Endpoints (if dynamic)'],
    dataStorageRequirements: 'Versioned policy acceptance timestamps if terms acceptance is enforced.',
    consentRecordsRequired: detection.hasTracking ? 'Yes — analytics/tracking consent state.' : 'Recommended if cookies/telemetry are added.',
    dataHandlingFlow: 'Policy Accessible Pre-Signup -> User Reviews -> Informed Action.',
    verificationChecklist: [
      'Draft real Privacy Policy and Terms with verified company/operator details (do not publish placeholder text).',
      'Audit all third-party SDKs (analytics, fonts, AI providers) disclosed in the policy.',
    ],
    professionalLegalReviewRequired: true,
    informationRequirements: [
      '[REQUIRED_INPUT: Legal Operator Entity & Governing Law Jurisdiction]',
      '[REQUIRED_INPUT: Support / Legal Contact Email]',
    ],
  });

  // 4. Payments, Refunds & Consumer Protection (only if payments detected, otherwise Not Applicable / Uncertain)
  add({
    requirementKey: 'PAYMENTS_CONSUMER_PROTECTION',
    title: 'Payment Processing, Refund, Cancellation & Consumer Protection Policies',
    jurisdiction: 'Applicable Commercial Jurisdictions',
    applicabilityStatus: detection.hasPayments ? 'Potentially Applicable' : 'Not Applicable',
    applicabilityRationale: detection.hasPayments
      ? 'Payment SDK dependencies detected in project manifest/source.'
      : 'No payment gateway SDKs or checkout modules were detected in the repository.',
    uncertainty: 'Pricing model, subscription/one-time billing rules, and refund windows require business confirmation.',
    sourceTitle: 'Payment & Consumer E-Commerce Disclosure Principles',
    officialSourceUrl: 'https://consumeraffairs.nic.in/',
    verificationDate: 'Not checked',
    verificationStatus: 'Requires Legal Verification',
    applicableProvision: 'Clear pricing, tax/fee disclosure, cancellation workflow, refund timeline, and PCI-DSS scope minimization.',
    requiredPolicyOrDocs: 'Refund Policy, Cancellation Policy, and Billing Terms.',
    requiredAppBehavior: 'Use hosted/tokenized payment flows; never store raw card PAN/CVV; verify webhook signatures.',
    relevantFrontendScreens: ['Checkout', 'Billing Settings', 'Refund/Cancellation Policy Pages'],
    relevantBackendModules: ['Payment Webhook Handler', 'Subscription/Order Service'],
    dataStorageRequirements: 'Store only gateway customer/transaction IDs and invoice metadata; never raw card data.',
    consentRecordsRequired: 'Explicit billing/recurring charge authorization.',
    dataHandlingFlow: 'Tokenized Checkout -> Signed Webhook Verification -> Order Fulfillment.',
    verificationChecklist: [
      'Confirm webhook signature verification on payment callbacks.',
      'Publish clear refund & cancellation terms reviewed by counsel.',
    ],
    professionalLegalReviewRequired: true,
    informationRequirements: ['[REQUIRED_INPUT: Refund Eligibility Window & Cancellation Terms]'],
  });

  // 5. Accessibility & Open-Source License Compliance
  add({
    requirementKey: 'OSS_LICENSES_AND_ATTRIBUTION',
    title: 'Open-Source Licenses, Attribution & Third-Party Service Terms',
    jurisdiction: 'Global Intellectual Property',
    applicabilityStatus: 'Applicable',
    applicabilityRationale:
      detection.manifests.length > 0
        ? `Project declares ${Object.keys(detection.manifests[0].dependencies).length} runtime dependencies; ${hasLicenseFile ? 'a LICENSE file is present.' : 'no repository LICENSE file was detected.'}`
        : 'All software projects using external libraries or assets must respect open-source license terms.',
    uncertainty: 'Transitive dependency licenses inside lockfiles/registries are not fully resolved offline without registry metadata.',
    sourceTitle: 'Open Source Initiative (OSI) Approved Licenses & SPDX',
    officialSourceUrl: 'https://opensource.org/licenses',
    verificationDate: 'Not checked',
    verificationStatus: 'Requires Legal Verification',
    applicableProvision: 'License notice preservation (MIT/Apache-2.0/BSD), copyleft compatibility checks (GPL/AGPL), and third-party API terms compliance.',
    requiredPolicyOrDocs: 'Repository LICENSE file and NOTICE/Third-Party Attributions list for distributed bundles.',
    requiredAppBehavior: 'Retain copyright notices and comply with AI/API provider usage restrictions.',
    relevantFrontendScreens: ['About / Legal Notices (if distributed)'],
    relevantBackendModules: ['Build / Dependency Manifests'],
    dataStorageRequirements: 'None.',
    consentRecordsRequired: 'None.',
    dataHandlingFlow: 'Dependency Audit -> License Compatibility Check -> Attribution Bundle.',
    verificationChecklist: [
      'Run automated license checker (e.g., license-checker) against installed dependencies.',
      'Add an explicit LICENSE file if open-source or proprietary notice if closed-source.',
    ],
    professionalLegalReviewRequired: false,
    informationRequirements: ['[REQUIRED_INPUT: Intended Software License (e.g., Proprietary, MIT, Apache-2.0)]'],
  });

  // 6. Accessibility (WCAG)
  if (detection.hasFrontend) {
    add({
      requirementKey: 'WEB_ACCESSIBILITY_WCAG',
      title: 'Digital Accessibility Standards (WCAG 2.1 / 2.2 Level AA)',
      jurisdiction: 'Global / Public Web & Procurement',
      applicabilityStatus: 'Potentially Applicable',
      applicabilityRationale: 'Frontend web user interface detected.',
      uncertainty: 'Legal mandate (ADA, EAA, RPwD India) depends on deployment context and organization sector.',
      sourceTitle: 'W3C Web Content Accessibility Guidelines (WCAG) 2.2',
      officialSourceUrl: 'https://www.w3.org/TR/WCAG22/',
      verificationDate: 'Not checked',
      verificationStatus: 'Requires Legal Verification',
      applicableProvision: 'Perceivable, Operable, Understandable, Robust UI (keyboard navigation, contrast >= 4.5:1, semantic landmarks, form labels).',
      requiredPolicyOrDocs: 'Accessibility Statement (recommended for public services).',
      requiredAppBehavior: 'Full keyboard operability, visible focus states, alt text, ARIA labels on icon controls.',
      relevantFrontendScreens: ['All UI Screens & Forms'],
      relevantBackendModules: ['None'],
      dataStorageRequirements: 'None.',
      consentRecordsRequired: 'None.',
      dataHandlingFlow: 'Semantic HTML + ARIA -> Automated & Manual Screen-Reader Audit.',
      verificationChecklist: [
        'Run axe-core / Lighthouse accessibility audit across primary screens.',
        'Test complete keyboard-only Tab/Enter/Escape navigation.',
      ],
      professionalLegalReviewRequired: false,
      informationRequirements: [],
    });
  }

  return records;
}
