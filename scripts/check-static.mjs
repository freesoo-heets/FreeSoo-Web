import {readFileSync,existsSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const paths=['index.html','guide-select.html','guide.html','skills.html','login.html','mypage.html','admin-console.html','codex.html','codex-admin.html','privacy.html','reset-password.html'];
const required=['assets/mobile-ui.css','assets/codex-v2.css','assets/mir-theme.css','sw.js'];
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
if(failures)process.exit(1);console.log('FreeSoo static checks passed');
