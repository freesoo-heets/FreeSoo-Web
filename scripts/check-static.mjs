import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const paths=['index.html','guide-select.html','guide.html','skills.html','login.html','mypage.html','admin-console.html','codex.html','codex-admin.html','content-editor.html','media-diagnostics.html','privacy.html','reset-password.html'];
const required=['assets/mobile-ui.css','assets/codex-v2.css','assets/editor-v4.css','assets/mir-theme.css','sw.js'];
let failures=0;
for(const path of [...paths,...required]){if(!existsSync(path)){console.error('MISSING',path);failures++;}}
for(const page of paths){if(!existsSync(page))continue;const html=readFileSync(page,'utf8');
 if(!html.includes('assets/mobile-ui.css')){console.error('NO MOBILE CSS',page);failures++;}
 for(const m of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)){
  const code=m[1].trim();if(!code)continue;
  const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:code,encoding:'utf8'});
  if(result.status!==0){console.error('SCRIPT ERROR',page,result.stderr);failures++;}
 }
}
for(const path of ['sw.js','assets/member-auth.js']){const result=spawnSync(process.execPath,['--input-type=module','--check'],{input:readFileSync(path,'utf8'),encoding:'utf8'});if(result.status!==0){console.error('JS ERROR',path,result.stderr);failures++;}}
// Anonymous visitors must not be prompted for credentials or personal information.
for(const page of ['index.html','guide-select.html','guide.html','skills.html','codex.html']){
 const html=readFileSync(page,'utf8');
 if(/requireMember|fetchMemberContent/.test(html)){console.error('LEGACY MEMBER GUARD',page);failures++;}
}
const publicClient=readFileSync('assets/member-auth.js','utf8');
if(/auth\.getUser|auth\.signUp|createClient\(/.test(publicClient)){console.error('AUTH SDK IN PUBLIC BUNDLE');failures++;}
const admin=readFileSync('admin-console.html','utf8');
if(!admin.includes("from('site_admins')")){console.error('ADMIN ALLOWLIST CHECK MISSING');failures++;}
const codexAdmin=readFileSync('codex-admin.html','utf8');
if(!codexAdmin.includes("from('site_admins')")){console.error('CODEX ADMIN ALLOWLIST CHECK MISSING');failures++;}
const publicAPI=readFileSync('api/content.js','utf8');
if(publicAPI.includes('Login required')||publicAPI.includes('req.headers.authorization')){console.error('PUBLIC API REQUIRES LOGIN');failures++;}
const signupUI=readFileSync('login.html','utf8');
if(signupUI.includes('signUp(')||signupUI.includes('id="signup"')){console.error('PUBLIC SIGNUP UI REMAINS');failures++;}
// STEP 26–30 regressions: admin tools remain allowlisted and unrelated PII stays untouched.
for(const page of ['content-editor.html','media-diagnostics.html']){
 const source=readFileSync(page,'utf8');
 if(!source.includes("from('site_admins')")){console.error('ADMIN ROLE CHECK MISSING',page);failures++;}
 if(!source.includes("assets/editor-v4.css")){console.error('EDITOR LAYOUT MISSING',page);failures++;}
}
const editor=readFileSync('content-editor.html','utf8');
if(!editor.includes(".eq('updated_at',loaded.updated_at)")){console.error('OPTIMISTIC LOCK MISSING');failures++;}
const adminPortal=readFileSync('admin-console.html','utf8');
if(adminPortal.includes('loadMembers()')||adminPortal.includes('memberTable')){console.error('RETIRED MEMBER UI PRESENT');failures++;}
const diagnostics=readFileSync('media-diagnostics.html','utf8');
if(!diagnostics.includes('authClient.auth.getUser')){console.error('MEDIA DIAGNOSTICS AUTH MISSING');failures++;}
const headers=JSON.parse(readFileSync('vercel.json','utf8')).headers||[];
for(const route of ['/content-editor.html','/media-diagnostics.html']){
 if(!headers.some(x=>x.source===route&&x.headers?.some(y=>y.key==='Cache-Control'&&y.value==='no-store'))){console.error('ADMIN PAGE CACHE RISK',route);failures++;}
}
if(failures)process.exit(1);console.log('FreeSoo static checks passed');
