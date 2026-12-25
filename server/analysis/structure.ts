import {parser} from '@lezer/python';
import {parse} from '@babel/parser';
import type {ParsedFileAnalysis as File} from './fileTypes.ts';

// Parse only source text. No import hooks, plugin discovery or project configuration execution.
export function extractStructure(file:File, source:string){
  if(source.length>500000){file.parserNote='Structural parse skipped above 500000 characters';return}
  const functions=new Set<string>(),classes=new Set<string>(),imports=new Set<string>(),exports=new Set<string>();
  const positions:Record<string,number>=Object.create(null);
  const add=(set:Set<string>,name:string,line:number)=>{if(name){set.add(name);positions[name]??=line}};
  if(file.extension==='.py'){
    const starts=[0];
    for(let i=0;i<source.length;i++)if(source[i]==='\n')starts.push(i+1);
    function line(at:number){
      let a=0,b=starts.length;
      while(a+1<b){const mid=(a+b)>>1;if(starts[mid]<=at)a=mid;else b=mid}
      return a+1;
    }
    const tree=parser.parse(source);
    tree.iterate({enter(n){
      if(n.type.isError && file.syntaxErrors.length<10){
        const ln=line(n.from);
        file.syntaxErrors.push({line:ln,column:n.from-starts[ln-1]+1,message:'Python grammar recovery near line '+ln});
      }
      if(n.name==='ClassDefinition'||n.name==='FunctionDefinition'){
        const id=n.node.getChild('VariableName');
        if(id)add(n.name==='ClassDefinition'?classes:functions,source.slice(id.from,id.to),line(id.from));
      }
      if(n.name==='ImportStatement'){
        const text=source.slice(n.from,n.to);
        const from=/^from\s+([\w.]+)/.exec(text);
        if(from)imports.add(from[1]);
        else for(const part of text.replace(/^import\s+/,'').split(','))imports.add(part.trim().split(/\s+/)[0]);
      }
      if(n.name==='CallExpression'){
        const route=/^(?:re_path|path)\(\s*['"]([^'"]+)['"]/.exec(source.slice(n.from,n.to));
        if(route)file.routes.push({method:'ANY',path:'/'+route[1],line:line(n.from)});
      }
    }});
    file.parserNote='Lezer Python';
  }else{
    const typed=/\.[mc]?tsx?$/.test(file.relativePath);
    const ast=parse(source,{sourceType:'unambiguous',plugins:typed?(file.extension==='.tsx'?['jsx','typescript']:['typescript']):['jsx'],createImportExpressions:true});
    file.namedImports=[];
    file.secretFallbacks=[];
    file.apiCalls=[];
    const todo:any[]=[ast.program];
    const dynamic=new Set<string>();
    while(todo.length){
      const n=todo.pop();
      const ln=n.loc?.start.line||1;
      if(n.type==='LogicalExpression' && ['||','??'].includes(n.operator)){
        const left=n.left;
        const right=n.right;
        const env=left.object;
        const name=left.computed?left.property?.value:left.property?.name;
        const literal=right.type==='StringLiteral' || (right.type==='TemplateLiteral' && right.expressions.length===0);
        if(left.type==='MemberExpression' && env?.type==='MemberExpression' && env.object.name==='process' &&
          (env.computed?env.property.value:env.property.name)==='env' && typeof name==='string' &&
          /(?:^|_)(?:SECRET|SIGNING_KEY|PRIVATE_KEY)(?:_|$)/i.test(name) && literal){
          file.secretFallbacks.push({name,line:ln,operator:n.operator,from:right.start,to:right.end});
        }
      }
      if(n.type==='FunctionDeclaration')add(functions,n.id?.name,ln);
      if(n.type==='ClassDeclaration')add(classes,n.id?.name,ln);
      if(n.type==='VariableDeclarator' && ['ArrowFunctionExpression','FunctionExpression'].includes(n.init?.type))add(functions,n.id?.name,ln);
      if(n.type==='CallExpression'){
        const [url,options]=n.arguments;
        const fetch=n.callee.type==='Identifier' && n.callee.name==='fetch';
        const axios=n.callee.type==='MemberExpression' && !n.callee.computed && n.callee.object.name==='axios';
        if((fetch||axios) && url?.type==='StringLiteral'){
          let method:string|undefined;
          if(axios && /^(get|put|post|patch|delete|head|options)$/.test(n.callee.property.name))
            method=n.callee.property.name.toUpperCase();
          if(fetch && !options)method='GET';
          if(fetch && options?.type==='ObjectExpression' && options.properties.every((p:any)=>p.type==='ObjectProperty'&&!p.computed)){
            const field=options.properties.findLast((p:any)=>p.key.name==='method'||p.key.value==='method');
            if(!field)method='GET';
            else if(field.value.type==='StringLiteral')method=field.value.value.toUpperCase();
          }
          if(fetch||method)file.apiCalls.push({target:url.value,line:ln,method});
        }
        if((fetch||axios) && url?.type==='TemplateLiteral'){
          const target=url.quasis[0]?.value?.cooked;
          if(target)file.apiCalls.push({target:target+(url.expressions.length?'*':''),line:ln});
        }
      }
      if(n.type==='ImportExpression' && n.source.type==='StringLiteral')dynamic.add(n.source.value);
      if(n.type==='CallExpression' && n.callee.name==='require' && n.arguments[0]?.type==='StringLiteral')imports.add(n.arguments[0].value);
      if(['ImportDeclaration','ExportAllDeclaration','ExportNamedDeclaration'].includes(n.type) && n.source)imports.add(n.source.value);
      if(n.type==='ExportAllDeclaration')file.reexportsAll=true;
      if(n.type==='ImportDeclaration'){
        for(const item of n.specifiers){
          if(item.type==='ImportSpecifier' && item.imported.name && item.importKind!=='type' && n.importKind!=='type')
            file.namedImports.push({specifier:n.source.value,name:item.imported.name,line:item.loc?.start.line||ln});
        }
      }
      if(n.type==='ExportDefaultDeclaration')exports.add('default');
      if(n.type==='ExportNamedDeclaration'){
        for(const item of n.specifiers)if(item.exported?.name)exports.add(item.exported.name);
        if(n.declaration?.id?.name)exports.add(n.declaration.id.name);
        for(const item of n.declaration?.declarations||[])if(item.id.name)exports.add(item.id.name);
      }
      for(const val of Object.values(n)){
        if(Array.isArray(val)){for(const child of val)if(child?.type)todo.push(child)}
        else if((val as any)?.type)todo.push(val);
      }
    }
    file.exports=[...exports];file.dynamicImports=[...dynamic];
    file.parserNote='Babel AST and esbuild';
  }
  file.functions=[...functions];file.classes=[...classes];file.imports=[...imports];file.symbolLines=positions;
}
