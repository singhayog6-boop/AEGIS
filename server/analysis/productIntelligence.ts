import type {ParsedFileAnalysis} from './fileIntelligence.ts';
import type {ProjectDetectionSummary} from './frameworkDetector.ts';
import type {DependencyEdgeRecord, FindingRecord} from '../../shared/contracts.ts';

export type ProductEvidence = {path:string;line:number;reason:string};

// Department coverage lives here (not in departmentCoverage.ts) so the
// product -> department type edge stays one-directional.
export type DepartmentCoverage = {
  department:string;
  applicability:'APPLICABLE'|'UNKNOWN'|'NOT_APPLICABLE';
  analysisPerformed:string[];
  evidence:ProductEvidence[];
  existingFunctionality:string[];
  existingDefects:Array<{id:string;title:string;confidence:FindingRecord['confidence']}>;
  missingCapabilities:string[];
  incompleteCapabilities:string[];
  recommendedImprovements:Array<{id:string;title:string;why:string;existingFiles:string[];newFiles:string[];implementation:string;integration:string;verification:string[]}>;
  limitations:string[];
  // VERIFIED needs accepted model citations; MODEL_REVIEWED means the model
  // assessed the source but did not cite supporting evidence.
  verificationStatus:'PARTIAL'|'UNKNOWN'|'MODEL_REVIEWED'|'VERIFIED';
};
type ProductFeature = {
  name:string;
  status:'IMPLEMENTED_UNVERIFIED'|'UI_ONLY'|'DISCONNECTED'|'MISSING'|'UNKNOWN';
  evidence:ProductEvidence[];
  note:string;
};
export type ProductExpectation = {
  workflow:string;
  area:string;
  applicability:'ESSENTIAL'|'CONDITIONAL'|'RECOMMENDED'|'OPTIONAL';
  actual:'OBSERVED_UNVERIFIED'|'DISCONNECTED'|'UNKNOWN';
  evidence:ProductEvidence[];
  guidance:string;
  acceptance:string;
};
export type ProductAssessment = {
  version:1|2;
  category:string;
  confidence:'inferred'|'unknown';
  purpose:string;
  roles:Array<{name:string;evidence:ProductEvidence[]}>;
  features:ProductFeature[];
  intent?:ProductEvidence[];
  audience?:ProductEvidence[];
  expectations?:ProductExpectation[];
  departments?:DepartmentCoverage[];
};

function documentedIntent(files:ParsedFileAnalysis[]):ProductEvidence[]{
  const observations:ProductEvidence[]=[];
  for(const file of files){
    if(!/(^|\/)README(?:\.[^/]+)?$/i.test(file.relativePath) && !/(^|\/)package\.json$/i.test(file.relativePath))continue;
    const lines=(file.rawRedactedContent||'').split(/\r?\n/);
    if(file.relativePath.endsWith('package.json')){
      const index=lines.findIndex(line=>/"description"\s*:\s*"[^"]+"/.test(line));
      if(index>=0){
        const reason=lines[index].match(/"description"\s*:\s*"([^"]+)"/)?.[1];
        if(reason)observations.push({path:file.relativePath,line:index+1,reason:reason.slice(0,220)});
      }
      continue;
    }
    let fenced=false;
    for(const [index,line] of lines.slice(0,120).entries()){
      if(/^\s*(?:```|~~~)/.test(line)){fenced=!fenced;continue}
      if(fenced)continue;
      if(/^\s*#{1,6}\s+(?:installation|setup|usage|development|license)\b/i.test(line))break;
      const reason=line.trim().replace(/^#+\s+/,'');
      if(/^[\p{L}\p{N}]/u.test(reason) && reason.length>=20){
        observations.push({path:file.relativePath,line:index+1,reason:reason.slice(0,220)});
        break;
      }
    }
  }
  return observations.slice(0,8);
}

export function understandProduct(input:ParsedFileAnalysis[], detection:ProjectDetectionSummary, edges:DependencyEdgeRecord[]):ProductAssessment{
  const files=input.filter(file=>!file.excluded);
  const byPath=new Map(files.map(file=>[file.relativePath,file]));
  const features:ProductFeature[]=[];
  const expectations:ProductExpectation[]=[];
  const intent=documentedIntent(files);
  const audience:ProductEvidence[]=[];
  const roles:ProductAssessment['roles']=[];
  for(const file of files.filter(file=>/(^|\/)README(?:\..+)?$/i.test(file.relativePath))){
    let fenced=false;
    for(const [index,line] of (file.rawRedactedContent||'').split(/\r?\n/).entries()){
      if(/^\s*(?:```|~~~)/.test(line)){fenced=!fenced;continue}
      if(fenced)continue;
      const claim=/^\s*(?:[-*]\s*)?(intended users|audience|roles?)\s*:\s*(\S.*)$/i.exec(line);
      if(!claim)continue;
      const reason=claim[2].trim().slice(0,180);
      const evidence={path:file.relativePath,line:index+1,reason:'Documented claim: '+reason};
      if(/^roles?$/i.test(claim[1]))roles.push({name:reason,evidence:[evidence]});
      else audience.push(evidence);
    }
  }
  const routeEvidence:ProductEvidence[]=[];
  const interfaceEvidence:ProductEvidence[]=[];
  const storageEvidence:ProductEvidence[]=[];
  const routeFiles=new Set<string>();

  const addExpectation=(row:ProductExpectation)=>expectations.push(row);
  const apiEdges=new Map<string,DependencyEdgeRecord[]>();
  for(const edge of edges){
    if(edge.edgeType!=='api_call')continue;
    const source=apiEdges.get(edge.sourcePath)||[];
    source.push(edge);
    apiEdges.set(edge.sourcePath,source);
  }
  for(const file of files){
    for(const route of file.routes){
      const point={path:file.relativePath,line:route.line,reason:route.method+' '+route.path};
      if(point.line<1||point.line>file.lineCount)continue;
      routeFiles.add(file.relativePath);
      routeEvidence.push(point);
      const stateChange=/^(POST|PUT|PATCH|DELETE)$/i.test(route.method);
      if(!stateChange)continue;
      addExpectation({
        workflow:point.reason,area:'Request contract and state change',applicability:'ESSENTIAL',actual:'UNKNOWN',evidence:[point],
        guidance:'Check required inputs and expected state changes across the handler and its persistence boundary.',
        acceptance:'Valid inputs produce the intended state. Invalid input or a failed operation leaves stored state consistent.',
      });
    }
    for(const operation of file.databaseOps){
      if(operation.line>=1&&operation.line<=file.lineCount)
        storageEvidence.push({path:file.relativePath,line:operation.line,reason:'Recorded data operation'});
    }
    if(file.category==='Frontend source'&&file.lineCount>0&&interfaceEvidence.length<10){
      const lines=(file.rawRedactedContent||'').split(/\r?\n/);
      const index=lines.findIndex(line=>/<(?:html|main|nav|form|button|input)\b/i.test(line));
      if(index>=0)interfaceEvidence.push({path:file.relativePath,line:index+1,reason:'Interface markup'});
    }
    for(const edge of apiEdges.get(file.relativePath)||[]){
      if(edge.certainty==='Confirmed' || edge.certainty==='Inferred'){
        const target=byPath.get(edge.targetPath);
        const line=Number(/^:(\d+) calls /.exec(edge.evidenceRef.slice(file.relativePath.length))?.[1]);
        const call=file.apiCalls.find(item=>item.line===line);
        const routes=target?.routes.filter(route=>call?.target.split('?')[0]===route.path && (!call.method || call.method===route.method))||[];
        if(call&&target&&routes.length===1 && line>=1 && line<=file.lineCount && routes[0].line>=1 && routes[0].line<=target.lineCount){
          features.push({name:call.target+' request flow',status:'IMPLEMENTED_UNVERIFIED',
            evidence:[{path:file.relativePath,line,reason:'Observed API call'}, {path:target.relativePath,line:routes[0].line,reason:'Statically linked endpoint'}],
            note:'The source connection is visible. Response, authorization and persistence behavior still require verification.'});
        }
        continue;
      }
      if(edge.certainty!=='Disconnected')continue;
      const requested=edge.targetPath.replace(/^UNRESOLVED_ROUTE:/,'');
      const call=file.apiCalls.find(item=>item.target===requested);
      if(!call||call.line<1||call.line>file.lineCount)continue;
      const point={path:file.relativePath,line:call.line,reason:'Observed call to '+call.target};
      features.push({name:'Connection to '+call.target,status:'DISCONNECTED',evidence:[point],
        note:'The static route map did not resolve this call. Runtime registration, proxies and external services remain possible.'});
      addExpectation({workflow:point.reason,area:'Interface and service integration',applicability:'CONDITIONAL',actual:'DISCONNECTED',evidence:[point],
        guidance:'Verify the configured route or external service and connect the caller if the workflow requires a response.',
        acceptance:'An integration test confirms the expected destination, response and visible error state.'});
    }
  }

  if(routeEvidence.length)features.push({name:'Registered request workflows',status:'IMPLEMENTED_UNVERIFIED',evidence:routeEvidence,
    note:'Route handlers were identified by the static scanner. Registration and runtime behavior require verification.'});
  if(storageEvidence.length)features.push({name:'Data operations',status:'IMPLEMENTED_UNVERIFIED',evidence:storageEvidence,
    note:'Source contains data operations. Persistence and transaction behavior require verification.'});
  if(storageEvidence.length){
    addExpectation({workflow:'Observed data operations',area:'Persistence and consistency',applicability:'CONDITIONAL',
      actual:'OBSERVED_UNVERIFIED',evidence:storageEvidence,
      guidance:'For writes spanning multiple records, inspect whether the data layer preserves the documented invariants on failure.',
      acceptance:'A controlled failed write leaves the relevant records consistent and produces an actionable error.'});
  }
  if(interfaceEvidence.length){
    features.push({name:'User interface surfaces',status:'IMPLEMENTED_UNVERIFIED',evidence:interfaceEvidence,
      note:'Source markup was located. Visual layout and live task completion require inspection.'});
    addExpectation({workflow:'Observed interface surfaces',area:'Accessibility and interaction design',applicability:'RECOMMENDED',
      actual:'OBSERVED_UNVERIFIED',evidence:interfaceEvidence,
      guidance:'Follow the workflow visible in these files and inspect labels, keyboard focus, empty states and responsive behavior.',
      acceptance:'A user can complete the observed task at narrow and wide widths using keyboard navigation.'});
  }
  const primary=intent[0];
  const sourceVerified=routeFiles.size>0||interfaceEvidence.length>0||storageEvidence.length>0;
  return {
    version:2,category:detection.applicationType,
    confidence:sourceVerified?'inferred':'unknown',
    purpose:primary?.reason||'The project purpose could not be established from the available documentation.',
    roles,features,intent,audience,expectations,
  };
}
