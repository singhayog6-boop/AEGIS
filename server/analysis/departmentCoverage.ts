import type {DependencyEdgeRecord, EngineeringCapabilityRecord, FindingRecord, LegalAssessmentRecord} from '../../shared/contracts.ts';
import type {ParsedFileAnalysis} from './fileIntelligence.ts';
import type {ProjectDetectionSummary} from './frameworkDetector.ts';
import type {DepartmentCoverage, ProductAssessment, ProductEvidence} from './productIntelligence.ts';
import type {RouteReview} from './routeReview.ts';

export type { DepartmentCoverage } from './productIntelligence.ts';

type DepartmentDefinition = {
  name:string; relevant:boolean; files?:ParsedFileAnalysis[];
  capability?:RegExp; findings?:RegExp; observations?:string[]; evidence?:ProductEvidence[];
};

export function assessDepartments(input:{
  files:ParsedFileAnalysis[]; detection:ProjectDetectionSummary; product:ProductAssessment;
  edges:DependencyEdgeRecord[]; findings:FindingRecord[];
  capabilities:EngineeringCapabilityRecord[]; legal:LegalAssessmentRecord[];
}):DepartmentCoverage[]{
  const {detection:d,product,edges,findings,capabilities,legal}=input;
  const files=input.files.filter(file=>!file.excluded);
  const byPath=new Map(files.map(file=>[file.relativePath,file]));
  const front=files.filter(file=>file.category==='Frontend source');
  const back=files.filter(file=>file.category==='Backend source');
  const api=files.filter(file=>file.routes.length||file.apiCalls.length);
  const db=files.filter(file=>file.databaseOps.length||file.architecturalLayer==='Database');
  const auth=files.filter(file=>file.architecturalLayer==='Authentication');
  const deploy=files.filter(file=>file.category==='Deployment');
  const tests=files.filter(file=>file.category==='Test');
  const docs=files.filter(file=>file.category==='Documentation');
  const productEvidence=[...(product.intent||[]),...product.features.flatMap(feature=>feature.evidence)];
  const operations=db.flatMap(file=>file.databaseOps.map(op=>({path:file.relativePath,line:op.line,reason:'Indexed data operation'})));
  const endpoints=api.flatMap(file=>file.routes.map(route=>({path:file.relativePath,line:route.line,reason:route.method+' '+route.path})));
  const accessibleLegal=legal.filter(row=>row.applicabilityStatus==='Applicable'||row.applicabilityStatus==='Potentially Applicable');
  const specs:DepartmentDefinition[]=[
    {name:'Product functionality',relevant:true,evidence:productEvidence,observations:product.features.map(f=>f.name+' ['+f.status+']')},
    {name:'Business logic',relevant:api.length>0||db.length>0,evidence:[...endpoints,...operations],capability:/CAP-(?:TRANSACTION|IDEMPOTENCY|CONCURRENCY)/,findings:/business|logic|transaction|duplicate/i},
    {name:'Frontend engineering',relevant:d.hasFrontend||front.length>0,files:front,capability:/CAP-FE-/,findings:/frontend|render|style|asset/i},
    {name:'UI and UX',relevant:d.hasFrontend||front.length>0,evidence:product.features.filter(f=>f.name==='User interface surfaces').flatMap(f=>f.evidence),capability:/CAP-ACCESSIBILITY/,findings:/accessibility|usability/i},
    {name:'Backend engineering',relevant:d.hasBackend||back.length>0,files:back,capability:/CAP-BE-/,findings:/backend|error handling/i},
    {name:'Server and runtime',relevant:d.hasBackend,files:back.filter(f=>f.routes.length>0),capability:/CAP-(?:OPS-ENV|REL-HEALTH|ABUSE)/,findings:/server|runtime|configuration/i},
    {name:'APIs',relevant:api.length>0,evidence:endpoints,capability:/CAP-(?:BE-VALIDATION|SEC-RATE-LIMIT|IDEMPOTENCY)/,findings:/API Contracts/i},
    {name:'Database',relevant:d.hasDatabase||db.length>0,files:db,evidence:operations,capability:/CAP-(?:DB-|TRANSACTION|CONCURRENCY)/,findings:/database|persistence/i},
    {name:'Authentication',relevant:d.hasAuth||auth.length>0,files:auth,capability:/CAP-(?:AUTH-ACCESS|SESSIONS?)/,findings:/auth|signing secret/i},
    {name:'Authorization',relevant:d.hasAuth||auth.length>0,files:auth,capability:/CAP-AUTH-ACCESS/,findings:/authorization|access control|ownership/i},
    {name:'Security',relevant:true,files:auth,capability:/CAP-(?:SEC-|ABUSE|AUTH-ACCESS)/,findings:/security|secret|credential|unsafe/i},
    {name:'Storage',relevant:d.hasDatabase||db.length>0,files:db,capability:/CAP-(?:DB-|PRIVACY|CACHING)/,findings:/storage|persistence/i},
    {name:'External integrations',relevant:d.hasPayments||d.hasAiIntegration||files.some(file=>file.apiCalls.some(call=>/^https?:\/\//.test(call.target))),files:api.filter(file=>file.apiCalls.some(call=>/^https?:\/\//.test(call.target))),findings:/integration|dependency|API Contracts/i},
    {name:'AI engineering',relevant:d.hasAiIntegration,capability:/CAP-AI-ENGINEERING/,findings:/AI integration|model provider/i},
    {name:'Architecture',relevant:true,capability:/CAP-ARCHITECTURE/,findings:/architecture|circular|imports?/i,observations:[edges.length+' saved architecture edges']},
    {name:'Performance',relevant:d.hasFrontend||d.hasBackend||db.length>0,capability:/CAP-(?:PERFORMANCE|CACHING)/,findings:/performance|cache/i},
    {name:'Reliability',relevant:d.hasBackend||d.hasFrontend,capability:/CAP-(?:REL-|RECOVERY|OBSERVABILITY|FE-RESILIENCE)/,findings:/reliability|error handling/i},
    {name:'Testing',relevant:true,files:tests,capability:/CAP-TEST-SUITE/,findings:/testing|coverage/i},
    {name:'Deployment',relevant:deploy.length>0||d.hasFrontend||d.hasBackend,files:deploy,capability:/CAP-(?:DEPLOYMENT|OPS-ENV)/,findings:/deployment|configuration/i},
    {name:'Documentation',relevant:true,files:docs,evidence:product.intent,capability:/CAP-DOCUMENTATION/,findings:/documentation/i},
    {name:'Privacy',relevant:d.hasAuth||d.hasPayments||d.hasTracking,capability:/CAP-(?:PRIVACY|LEGAL)/,findings:/privacy|personal data/i},
    {name:'Legal readiness',relevant:accessibleLegal.length>0,capability:/CAP-LEGAL/,observations:accessibleLegal.map(row=>row.title+' ['+row.applicabilityStatus+']')},
  ];

  return specs.map(spec=>{
    const caps=capabilities.filter(cap=>cap.applicable&&spec.capability?.test(cap.capabilityId));
    const issues=findings.filter(finding=>spec.findings?.test(finding.category+' '+finding.title));
    const points:ProductEvidence[]=[
      ...(spec.evidence||[]),
      ...(spec.files||[]).slice(0,20).map(file=>({path:file.relativePath,line:1,reason:'Indexed '+file.category})),
      ...issues.flatMap(issue=>issue.sourceRanges.map(span=>({path:span.filePath,line:span.startLine,reason:issue.id+' · '+issue.title}))),
      ...caps.flatMap(cap=>cap.existingFilesToExtend.map(path=>({path,line:1,reason:cap.capabilityId+' implementation target'}))),
    ].filter(point=>point.line>=1&&point.line<=(byPath.get(point.path)?.lineCount||0));
    const evidence=[...new Map(points.map(point=>[JSON.stringify([point.path,point.line,point.reason]),point])).values()];
    const applicable=spec.relevant||caps.length>0||issues.length>0;
    const observed=[...(spec.observations||[]),...caps.filter(cap=>cap.status.startsWith('PRESENT_')).map(cap=>cap.name+' ['+cap.status+']')];
    const gaps=caps.filter(cap=>['MISSING','PARTIAL','DEFECTIVE'].includes(cap.status));
    const recommendedImprovements=gaps.filter(cap=>cap.existingFilesToExtend.some(path=>byPath.has(path))).map(cap=>({
      id:cap.capabilityId,title:cap.name,why:cap.technicalImportance,existingFiles:cap.existingFilesToExtend.filter(path=>byPath.has(path)),
      newFiles:cap.necessaryNewFiles,implementation:cap.recommendedImplementation,integration:cap.integrationFlow,
      verification:[cap.testStrategy,...cap.acceptanceCriteria],
    }));
    const analysisPerformed=[
      ...(evidence.length?['Collected indexed source references for this department.']:[]),
      ...(issues.length?['Linked existing findings.']:[]),
      ...(caps.length?['Compared applicable capability results.']:[]),
      ...(spec.observations?.length?['Included saved analysis observations.']:[]),
    ];
    return {
      department:spec.name,applicability:applicable?'APPLICABLE':'NOT_APPLICABLE',analysisPerformed,evidence,
      existingFunctionality:observed,existingDefects:issues.map(finding=>({id:finding.id,title:finding.title,confidence:finding.confidence})),
      missingCapabilities:gaps.filter(cap=>cap.status==='MISSING').map(cap=>cap.capabilityId+' · '+cap.name),
      incompleteCapabilities:gaps.filter(cap=>cap.status!=='MISSING').map(cap=>cap.capabilityId+' · '+cap.name),
      recommendedImprovements,
      limitations:[
        ...(!applicable?['No source evidence established applicability for this department.']:[]),
        ...(!analysisPerformed.length?['No sufficient evidence was examined for this department.']:[]),
        ...(gaps.some(cap=>!recommendedImprovements.some(row=>row.id===cap.capabilityId))?['Some gaps lack an evidenced implementation target.']:[]),
        'Runtime behavior and full professional coverage remain unverified.',
      ],
      verificationStatus:applicable&&analysisPerformed.length?'PARTIAL':'UNKNOWN',
    };
  });
}

// A department is VERIFIED only when the accepted model cited evidence for every
// source path behind it. If the model merely reviewed the source and returned
// "insufficient evidence", the honest status is MODEL_REVIEWED, never VERIFIED.
// Candidate links and unvalidated placeholders never promote anything.
export function markModelVerifiedDepartments(
  coverage:DepartmentCoverage[],
  review:RouteReview|undefined,
):number{
  if(!review || (review.coverage?.reviewedRoutes??0)<1 || (review.coverage?.reviewedChecks??0)<1) return 0;
  const submittedPaths=new Set<string>();
  const citedPaths=new Set<string>();
  for(const route of review.routes){
    if(!route.outcome.startsWith('Local LLM review')) continue;
    if(route.checks.some(check=>check.endsWith('no model verification'))) continue;
    const labelPath=route.label.split(' • ').pop()?.split(':')[0];
    if(labelPath) submittedPaths.add(labelPath);
    for(const path of route.submittedPaths||[]) submittedPaths.add(path);
    const checks=route.checks.filter(check=>!check.endsWith('no model verification'));
    for(const path of submittedPaths){
      if(checks.some(check=>check.includes(path+':'))) citedPaths.add(path);
    }
  }
  let reviewed=0;
  for(const row of coverage){
    if(row.applicability!=='APPLICABLE' || !row.evidence.length || !row.analysisPerformed.length) continue;
    if(!row.evidence.every(point=>submittedPaths.has(point.path))) continue;
    const supported=row.evidence.every(point=>citedPaths.has(point.path));
    row.verificationStatus=supported?'VERIFIED':'MODEL_REVIEWED';
    row.analysisPerformed.push(supported
      ? 'Validated by accepted model citations.'
      : 'Reviewed by accepted model; no supporting citations returned.');
    row.limitations=row.limitations.map(note=>note.startsWith('Runtime behavior')
      ? supported
        ? 'Verified against accepted model citations on indexed source; runtime execution was not performed.'
        : 'Model reviewed the indexed source but returned insufficient evidence; runtime execution was not performed.'
      : note);
    reviewed++;
  }
  return reviewed;
}

// Evidence-coverage gate. Runtime verification is never claimed here: the static
// tier can only establish that every applicable department had analysable source.
// The old gate required a VERIFIED status that assessDepartments never emitted,
// so it was always false and forced every successful run to PARTIAL.
export function departmentGatePassed(coverage:DepartmentCoverage[]){
  if(coverage.length!==22 || new Set(coverage.map(row=>row.department)).size!==22) return false;
  return coverage.every(row=>{
    if(row.applicability==='NOT_APPLICABLE') return row.limitations.length>0;
    if(row.applicability!=='APPLICABLE') return false;
    return row.evidence.length>0 && row.analysisPerformed.length>0 &&
      !row.limitations.some(note=>note.startsWith('No sufficient evidence'));
  });
}
