import {createEmailMarketing} from './email-marketing.mjs';
import {createSocialDelivery} from './social-delivery.mjs';
import {createSocialConnections} from './social-connections.mjs';
import {createMfa,requireMfaTransport} from './mfa.mjs';
import {allowPersonalNotes} from './personal-notes.mjs';
import {createTransactionalMail} from './transactional-mail.mjs';
import {createNotificationEmail} from './notification-email.mjs';
import {createPurchaseApprovals} from './purchase-approvals.mjs';
import {createInvitationEmail} from './invitation-email.mjs';
import {createSearch} from './search.mjs';
import {createAssetProofing} from './asset-proofing.mjs';
import {createAccountEmail} from './account-email.mjs';
import {createAccountRecovery} from './account-recovery.mjs';
import {createActivity} from './activity.mjs';
import {createCompanyMoves} from './company-move.mjs';
import {createStrategyLayer} from './strategy-api.mjs';
import {createOwnerLayer} from './owner-api.mjs';
import {createCalendarLayer} from './calendar-api.mjs';
import {createCalendarConnections} from './calendar-connections.mjs';
import {verifyTheoryPassword} from './theory-password.mjs';
import {createWorkflowLayer} from './workflow-api.mjs';
import {createRequestLayer} from './request-api.mjs';
import {createTaskImportLayer} from './task-import-api.mjs';
import {createWorkManagementLayer} from './work-management-api.mjs';
import {createVaultLayer} from './vault-api.mjs';
import {createSettingsLayer} from './settings-api.mjs';
import {createSocialAuth} from './social-auth.mjs';
import {createAiLayer} from './ai-api.mjs';
import {DatabaseSync} from 'node:sqlite';
import {createWorkspaceLayer} from './workspace-api.mjs';
import {randomBytes,randomUUID,createHash,scrypt as derive,timingSafeEqual} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdirSync} from 'node:fs';
import {dirname} from 'node:path';
const scrypt=promisify(derive);
const hash=value=>createHash('sha256').update(value).digest('hex');
const email=value=>String(value||'').trim().toLowerCase();
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
export function createCompanyApi({databasePath='.data/theory.sqlite',aiFetch,socialOptions,ownerOptions,calendarOptions,recoveryOptions,socialPublishingOptions,emailMarketingOptions}={}){
 if(databasePath!==':memory:')mkdirSync(dirname(databasePath),{recursive:true});
 const db=new DatabaseSync(databasePath);db.exec(`PRAGMA busy_timeout=5000; PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS companies(id TEXT PRIMARY KEY,name TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,company_id TEXT NOT NULL REFERENCES companies(id),name TEXT NOT NULL,email TEXT UNIQUE NOT NULL,password TEXT NOT NULL,role TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS invitations(token TEXT PRIMARY KEY,company_id TEXT NOT NULL REFERENCES companies(id),email TEXT NOT NULL,expires INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS notes(id TEXT PRIMARY KEY,company_id TEXT NOT NULL REFERENCES companies(id),owner_id TEXT NOT NULL REFERENCES users(id),data TEXT NOT NULL,version INTEGER NOT NULL DEFAULT 1);
 CREATE TABLE IF NOT EXISTS note_shares(note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id),PRIMARY KEY(note_id,user_id));`);
 allowPersonalNotes(db);
 const one=(sql,...args)=>db.prepare(sql).get(...args);const all=(sql,...args)=>db.prepare(sql).all(...args);const run=(sql,...args)=>db.prepare(sql).run(...args);
 db.exec('CREATE TABLE IF NOT EXISTS memberships(user_id TEXT NOT NULL REFERENCES users(id),company_id TEXT NOT NULL REFERENCES companies(id),role TEXT NOT NULL,PRIMARY KEY(user_id,company_id)); INSERT OR IGNORE INTO memberships(user_id,company_id,role) SELECT id,company_id,role FROM users WHERE role<>\'personal\'');
 if(!all('PRAGMA table_info(sessions)').some(c=>c.name==='active_company_id')){db.exec('ALTER TABLE sessions ADD COLUMN active_company_id TEXT REFERENCES companies(id)');db.exec('UPDATE sessions SET active_company_id=(SELECT company_id FROM users WHERE users.id=sessions.user_id)')}
 if(!all('PRAGMA table_info(users)').some(c=>c.name==='personal_nickname'))db.exec("ALTER TABLE users ADD COLUMN personal_nickname TEXT NOT NULL DEFAULT ''");
 if(!all('PRAGMA table_info(memberships)').some(c=>c.name==='nickname'))db.exec("ALTER TABLE memberships ADD COLUMN nickname TEXT NOT NULL DEFAULT ''");
 if(!all('PRAGMA table_info(users)').some(c=>c.name==='personal_logo'))db.exec("ALTER TABLE users ADD COLUMN personal_logo TEXT NOT NULL DEFAULT ''");
 if(!all('PRAGMA table_info(companies)').some(c=>c.name==='logo'))db.exec("ALTER TABLE companies ADD COLUMN logo TEXT NOT NULL DEFAULT ''");
 db.exec('CREATE TABLE IF NOT EXISTS note_preferences(note_id TEXT NOT NULL REFERENCES notes(id) ON DELETE CASCADE,user_id TEXT NOT NULL REFERENCES users(id),pinned INTEGER NOT NULL DEFAULT 0,archived INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(note_id,user_id))');
 const workspaceLayer=createWorkspaceLayer(db,{emailConfigured:createTransactionalMail({env:socialOptions?.env||process.env,...recoveryOptions}).configured});const search=createSearch(db,workspaceLayer);const strategyLayer=createStrategyLayer(db,workspaceLayer);const calendarLayer=createCalendarLayer(db);const calendarConnections=createCalendarConnections(db,{workspace:workspaceLayer,databasePath,env:socialOptions?.env||process.env,...calendarOptions});const workManagement=createWorkManagementLayer(db,workspaceLayer);const taskImports=createTaskImportLayer(db,workspaceLayer);const aiLayer=createAiLayer(db,{databasePath,fetchImpl:aiFetch});const socialAuth=createSocialAuth(db,socialOptions);const socialConnections=createSocialConnections(db,workspaceLayer,{databasePath,env:socialOptions?.env||process.env,...socialPublishingOptions});const socialDelivery=createSocialDelivery(db,workspaceLayer,socialConnections,{enabled:(socialOptions?.env||process.env).THEORY_SOCIAL_PUBLISHING_ENABLED==='true',...socialPublishingOptions});
 const validLogo=value=>{if(value==='')return true;if(typeof value!=='string'||value.length>48000||!/^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(value))return false;const bytes=Buffer.from(value.split(',')[1],'base64');return bytes.length>=20&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP'};
 const settingsLayer=createSettingsLayer(db,{workspaceLayer,validLogo,mailOptions:{env:socialOptions?.env||process.env,...recoveryOptions}});const emailMarketing=createEmailMarketing(db,workspaceLayer,{env:socialOptions?.env||process.env,audit:settingsLayer.audit,...emailMarketingOptions});const invitationEmail=createInvitationEmail(db,workspaceLayer,{audit:settingsLayer.audit,env:socialOptions?.env||process.env,...recoveryOptions});const vaultLayer=createVaultLayer(db,workspaceLayer,{audit:settingsLayer.audit});const requestLayer=createRequestLayer(db,workspaceLayer);const workflowLayer=createWorkflowLayer(db,workspaceLayer,requestLayer);const purchaseApprovals=createPurchaseApprovals(db,workspaceLayer,{audit:settingsLayer.audit});const assetProofing=createAssetProofing(db,workspaceLayer,{audit:settingsLayer.audit});const companyMoves=createCompanyMoves(db,workspaceLayer,{audit:settingsLayer.audit});const mfa=createMfa(db,{databasePath,audit:settingsLayer.audit});const ownerLayer=createOwnerLayer(db,{databasePath,mfa,...ownerOptions});const activity=createActivity(db);const recovery=createAccountRecovery(db,{env:socialOptions?.env||process.env,...recoveryOptions});const accountEmail=createAccountEmail(db,{env:socialOptions?.env||process.env,...recoveryOptions});const attempts=new Map();
 const profile=user=>({avatar:JSON.parse(one('SELECT profile FROM user_settings WHERE user_id=?',user.id)?.profile||'{}').avatar||'',id:user.id,name:user.name,email:user.email,role:user.role,personalNickname:user.personal_nickname||'',personalLogo:one('SELECT personal_logo FROM users WHERE id=?',user.id)?.personal_logo||'',company:user.company_id?{id:user.company_id,name:one('SELECT name FROM companies WHERE id=?',user.company_id).name,logo:one('SELECT logo FROM companies WHERE id=?',user.company_id).logo,nickname:one('SELECT nickname FROM memberships WHERE user_id=? AND company_id=?',user.id,user.company_id)?.nickname||''}:null,companies:all('SELECT companies.id,companies.name,companies.logo,memberships.role,memberships.nickname FROM memberships JOIN companies ON companies.id=memberships.company_id WHERE user_id=? AND companies.archived=0 ORDER BY companies.sort_order,companies.name',user.id)});
 function noteResult(row,user){return {...JSON.parse(row.data),organisationId:row.company_id,organisationName:row.company_id?one('SELECT name FROM companies WHERE id=?',row.company_id)?.name:'Personal · your account',...{pinned:!!one('SELECT pinned FROM note_preferences WHERE note_id=? AND user_id=?',row.id,user.id)?.pinned,archived:!!one('SELECT archived FROM note_preferences WHERE note_id=? AND user_id=?',row.id,user.id)?.archived},id:row.id,ownerId:row.owner_id,ownerName:one('SELECT name FROM users WHERE id=?',row.owner_id).name,version:row.version,sharedWith:all('SELECT user_id FROM note_shares WHERE note_id=?',row.id).map(x=>x.user_id),canEdit:row.owner_id===user.id}}
 function owned(id,user){const row=one('SELECT * FROM notes WHERE id=? AND company_id=? AND owner_id=?',id,user.company_id,user.id);if(!row||!workspaceLayer.canUnits(user.id,user.company_id,JSON.parse(row.data).unitIds||[]))fail(404,'Note not found or you do not own it.');return row}
 function noteData(body){if(typeof body.title!=='string'||!body.title.trim()||body.title.length>140||typeof body.body!=='string'||body.body.length>10000)fail(400,'Enter a title and a note within the allowed length.');if(typeof body.category!=='string'||body.category.length>60||!Array.isArray(body.tags)||body.tags.length>30||body.tags.some(t=>typeof t!=='string'||t.length>80)||!['sage','oat','rose','lavender','stone'].includes(body.colour))fail(400,'Invalid note category, tags or colour.');return {unitIds:Array.isArray(body.unitIds)?body.unitIds:[],title:body.title.trim(),body:body.body,category:body.category.trim()||'General',tags:[...new Set(body.tags.map(t=>t.trim()).filter(Boolean))],colour:body.colour,updatedAt:new Date().toISOString()}}
 async function bodyOf(req,limit=65536){let bytes=0;const chunks=[];for await(const chunk of req){bytes+=chunk.length;if(bytes>limit)fail(413,'Request is too large.');chunks.push(chunk)}try{return JSON.parse(Buffer.concat(chunks).toString()||'{}')}catch{fail(400,'Invalid request.')}}
 async function middleware(req,res,next=()=>{res.statusCode=404;res.end()}){
  let path=new URL(req.url,'http://localhost').pathname;let explicitNoteScope=false;if(!path.startsWith('/api/'))return next();
  let auditUser=null;const send=(status,data)=>{if(status>=200&&status<300&&req.method!=='GET'&&path!=='/api/activity/presence'){const actor=auditUser?.id||data?.user?.id;if(actor){const scope=path.match(/^\/api\/(?:(?:settings|vault)\/)?organisations\/([^/]+)/)?.[1]||(path.startsWith('/api/company-')?auditUser?.company_id:null);settingsLayer.audit(actor,scope||null,req.method+' '+path)}}res.statusCode=status;res.setHeader('Content-Type','application/json');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(data))};
  try{
   if(await emailMarketing.publicRoute({req,res,path})!==false)return;
   if(await socialDelivery.media({req,res,path})!==false)return;
   if(await calendarConnections.webhook({req,res,path,bodyOf})!==false)return;
   if(!['GET','POST','PUT','DELETE'].includes(req.method))fail(405,'Method not allowed.');
   if(req.method!=='GET'){
    const origin=req.headers.origin;const protocol=req.socket.encrypted?'https:':'http:';
    if(!origin||origin!==`${protocol}//${req.headers.host}`)fail(403,'Request origin is not allowed.');
    if(!String(req.headers['content-type']||'').startsWith('application/json'))fail(415,'Use a JSON request.');
   }
   if(await recovery.handle({req,path,send,bodyOf})!==false)return;
   if(await ownerLayer.handle({req,res,path,send,bodyOf})!==false)return;
   const token=String(req.headers.cookie||'').split(';').map(s=>s.trim()).find(s=>s.startsWith('theory_session='))?.slice(15);
   const account=token?one('SELECT users.*,sessions.active_company_id,sessions.mfa_verified,sessions.created_at AS session_created_at FROM sessions JOIN users ON users.id=sessions.user_id WHERE token=? AND expires>?',hash(token),Date.now()):null;
   const membership=account?.active_company_id?one('SELECT role FROM memberships JOIN companies ON companies.id=memberships.company_id WHERE user_id=? AND company_id=? AND companies.archived=0',account.id,account.active_company_id):null;
   let user=account?{...account,company_id:membership?account.active_company_id:null,role:membership?.role||'personal'}:null;
   if(user&&one('SELECT suspended FROM user_restrictions WHERE user_id=?',user.id)?.suspended){run('DELETE FROM sessions WHERE user_id=?',user.id);user=null;}
   auditUser=user;

   const cookie=(value,maxAge)=>{const previous=res.getHeader('Set-Cookie');res.setHeader('Set-Cookie',[...(Array.isArray(previous)?previous:previous?[previous]:[]),`theory_session=${value}; Path=/api; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${req.socket.encrypted?'; Secure':''}`])};
   const session=(account,verified=false)=>{if(one('SELECT suspended FROM user_restrictions WHERE user_id=?',account.id)?.suspended)fail(403,'This account is suspended. Contact Theory support.');const value=randomBytes(32).toString('hex');run('DELETE FROM sessions WHERE expires<?',Date.now());run('INSERT INTO sessions(token,user_id,expires,active_company_id,created_at,mfa_verified) VALUES(?,?,?,?,?,?)',hash(value),account.id,Date.now()+7*86400000,account.company_id,Date.now(),Number(verified));cookie(value,604800);return mfa.enabled(account.id)&&!verified?null:profile(account)};
   if(user&&mfa.enabled(user.id)&&!account.mfa_verified){
    if(Date.now()-account.session_created_at>600000){run('DELETE FROM sessions WHERE token=?',hash(token));cookie('',0);return path==='/api/session'?send(200,{user:null}):send(401,{error:'Sign in again to complete two-factor verification.'})}
    if(path==='/api/session'&&req.method==='GET')return send(200,{user:null,mfaRequired:true});
    if(path==='/api/auth/mfa/verify'&&req.method==='POST'){requireMfaTransport(req);const body=await bodyOf(req);mfa.verify(user.id,body.code);run('DELETE FROM sessions WHERE token=?',hash(token));return send(200,{user:session(user,true)})}
    if(path==='/api/auth/logout'&&req.method==='POST'){run('DELETE FROM sessions WHERE token=?',hash(token));cookie('',0);return send(200,{ok:true})}
    fail(403,'Complete two-factor verification before opening your account.');
   }
   if(await accountEmail.handle({req,path,user,bodyOf,send})!==false)return;
   if(await socialAuth.handle({req,res,path,user,token,bodyOf,send,session})!==false)return;
   if(await emailMarketing.handle({req,path,user,bodyOf,send})!==false)return;
   if(await socialDelivery.handle({req,path,user,bodyOf,send})!==false)return;
   if(await socialConnections.handle({req,res,path,user,token,bodyOf,send})!==false)return;
   if(await calendarConnections.handle({req,res,path,user,token,bodyOf,send})!==false)return;
   if(path==='/api/session'&&req.method==='GET')return send(200,{user:user?profile(user):null});
   if(['/api/auth/register','/api/auth/login'].includes(path)&&req.method==='POST'){
    const key=req.socket.remoteAddress||'local';const rate=attempts.get(key)||{count:0,until:Date.now()+900000};if(rate.until<Date.now()){rate.count=0;rate.until=Date.now()+900000}if(++rate.count>30)fail(429,'Too many attempts. Try again in 15 minutes.');attempts.set(key,rate);
    const body=await bodyOf(req);const address=email(body.email);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||address.length>254||typeof body.password!=='string'||body.password.length<12||body.password.length>256)fail(400,'Use a valid email and a password of 12–256 characters.');
    if(path.endsWith('/login')){const account=one('SELECT * FROM users WHERE email=?',address);if(!await verifyTheoryPassword(body.password,account?.password))fail(401,'Email or password is incorrect.');return send(200,{user:session(account)})}
    if(one('SELECT id FROM users WHERE email=?',address))fail(409,'An account with this email already exists. Sign in instead.');
    const name=String(body.name||'').trim();if(!name||name.length>100)fail(400,'Enter your name.');
    const invitation=body.invite?one('SELECT * FROM invitations WHERE token=? AND email=? AND expires>?',hash(String(body.invite).trim()),address,Date.now()):null;
    if(body.invite&&!invitation)fail(400,'This invitation is invalid, expired or for another email address.');
    const companyName=String(body.companyName||'').trim();if(!invitation&&(!companyName||companyName.length>100))fail(400,'Enter a company name or a valid invitation.');
    const salt=randomBytes(16).toString('hex');const password=salt+':'+(await scrypt(body.password,salt,64)).toString('hex');const company=invitation?.company_id||randomUUID();const id=randomUUID();
    db.exec('BEGIN IMMEDIATE');try{if(invitation){if(!one('SELECT token FROM invitations WHERE token=? AND expires>?',invitation.token,Date.now()))fail(400,'Invitation has already been used.');run('DELETE FROM invitations WHERE token=?',invitation.token)}else run("INSERT INTO companies(id,name,unit_label,created_at) VALUES(?,?,'Companies',?)",company,companyName,new Date().toISOString());run('INSERT INTO users(id,company_id,name,email,password,role) VALUES(?,?,?,?,?,?)',id,company,name,address,password,invitation?'member':'owner');run('INSERT INTO memberships(user_id,company_id,role) VALUES(?,?,?)',id,company,invitation?'member':'owner');workspaceLayer.ensureSubscriptions();db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}
    return send(201,{user:session(one('SELECT * FROM users WHERE id=?',id))});
   }
   if(await requestLayer.handle({req,path,user,send,bodyOf})!==false)return;
   if(await workflowLayer.handle({req,path,user,send,bodyOf})!==false)return;
   if(!user)fail(401,'Sign in to your company account first.');
   if(await mfa.handle({req,path,user,token,bodyOf,send})!==false)return;
   if(await invitationEmail.handle({req,path,user,bodyOf,send})!==false)return;
   if(search.handle({req,path,user,send})!==false)return;
   if(path==='/api/activity/presence'&&req.method==='POST'){activity.touch(user.id);return send(200,{ok:true})}
   if(await purchaseApprovals.handle({req,path,user,bodyOf,send})!==false)return;
   if(await assetProofing.handle({req,path,user,bodyOf,send})!==false)return;
   if(await calendarLayer.handle({req,path,user,bodyOf,send})!==false)return;
   if(await settingsLayer.handle({req,path,user,token,bodyOf,send})!==false)return;
   if(await aiLayer.handle({req,path,user,bodyOf,send})!==false)return;
   if(path==='/api/notes'&&req.method==='GET')return send(200,{notes:[...all('SELECT * FROM notes WHERE company_id IS NULL AND owner_id=?',user.id),...all('SELECT notes.* FROM notes JOIN memberships ON memberships.company_id=notes.company_id AND memberships.user_id=? WHERE notes.owner_id=? OR EXISTS(SELECT 1 FROM note_shares WHERE note_id=notes.id AND user_id=?)',user.id,user.id,user.id).filter(row=>workspaceLayer.canUnits(user.id,row.company_id,JSON.parse(row.data).unitIds||[]))].map(row=>noteResult(row,user))});
   if(path==='/api/notes'&&req.method==='POST'){const body=await bodyOf(req);if(body.personal===true){if(body.organisationId||body.unitIds?.length)fail(400,'A personal note cannot have company ownership.');const data=noteData(body),id=randomUUID();run('INSERT INTO notes(id,company_id,owner_id,data) VALUES(?,NULL,?,?)',id,user.id,JSON.stringify(data));return send(201,{note:noteResult(one('SELECT * FROM notes WHERE id=?',id),user)})}const org=body.organisationId;if(typeof org!=='string'||!org)fail(400,'Choose an organisation for this note.');const membership=workspaceLayer.member(user.id,org);if(!membership)fail(403,'Choose an organisation you belong to.');if(['viewer','collaborator'].includes(membership.role))fail(403,'Your role has read-only access.');workspaceLayer.assertWritable(org);const data=noteData(body);workspaceLayer.validateUnits(user.id,org,data.unitIds);const id=randomUUID();run('INSERT INTO notes(id,company_id,owner_id,data) VALUES(?,?,?,?)',id,org,user.id,JSON.stringify(data));return send(201,{note:noteResult(one('SELECT * FROM notes WHERE id=?',id),user)})}
   const accountNote=path.match(/^\/api\/notes\/([^/]+)(\/(shares|preferences))?$/);
   if(accountNote){const row=one('SELECT * FROM notes WHERE id=?',accountNote[1]);if(row&&row.company_id===null){if(row.owner_id!==user.id)fail(404,'Note not found.');if(accountNote[3]==='shares')fail(400,'Create a company copy to share this personal note.');if(req.method==='GET'&&!accountNote[3])return send(200,{note:noteResult(row,user)});if(req.method==='PUT'){const body=await bodyOf(req);if(accountNote[3]==='preferences'){if(typeof body.pinned!=='boolean'||typeof body.archived!=='boolean')fail(400,'Choose valid note preferences.');run('INSERT INTO note_preferences(note_id,user_id,pinned,archived) VALUES(?,?,?,?) ON CONFLICT(note_id,user_id) DO UPDATE SET pinned=excluded.pinned,archived=excluded.archived',row.id,user.id,Number(body.pinned),Number(body.archived))}else{if(body.version!==row.version)fail(409,'This note changed. Reopen it before editing.');if(body.organisationId||body.unitIds?.length)fail(400,'Create a company copy instead of changing personal ownership.');run('UPDATE notes SET data=?,version=version+1 WHERE id=?',JSON.stringify(noteData(body)),row.id)}return send(200,{note:noteResult(one('SELECT * FROM notes WHERE id=?',row.id),user)})}if(req.method==='DELETE'&&!accountNote[3]){run('DELETE FROM notes WHERE id=?',row.id);return send(200,{ok:true})}fail(405,'Method not allowed.');}const membership=row?workspaceLayer.member(user.id,row.company_id):null;if(!row||!membership||!workspaceLayer.canUnits(user.id,row.company_id,JSON.parse(row.data).unitIds||[])||(row.owner_id!==user.id&&!one('SELECT user_id FROM note_shares WHERE note_id=? AND user_id=?',row.id,user.id)))fail(404,'Note not found.');
    if(accountNote[3]==='preferences'&&req.method==='PUT'){const body=await bodyOf(req);if(typeof body.pinned!=='boolean'||typeof body.archived!=='boolean')fail(400,'Choose valid note preferences.');run('INSERT INTO note_preferences(note_id,user_id,pinned,archived) VALUES(?,?,?,?) ON CONFLICT(note_id,user_id) DO UPDATE SET pinned=excluded.pinned,archived=excluded.archived',row.id,user.id,Number(body.pinned),Number(body.archived));return send(200,{note:noteResult(row,user)})}
    if(accountNote[3]==='preferences')fail(405,'Method not allowed.');user={...user,company_id:row.company_id,role:membership.role};auditUser=user;explicitNoteScope=true;path='/api/company-notes/'+row.id+(accountNote[3]==='shares'?'/shares':'');
   }
   if(await vaultLayer.handle({req,path,user,send,bodyOf})!==false)return;
   if(await taskImports.handle({req,path,user,bodyOf,send})!==false)return;
   if(await workManagement.handle({req,path,user,bodyOf,send})!==false)return;
   if(await strategyLayer.handle({req,path,user,send,bodyOf})!==false)return;
   if(await companyMoves.handle({req,path,user,send,bodyOf})!==false)return;
   if(await workspaceLayer.handle({req,path,user,send,bodyOf})!==false)return;
   if(path==='/api/auth/logout'&&req.method==='POST'){run('DELETE FROM sessions WHERE token=?',hash(token));cookie('',0);return send(200,{ok:true})}
   if(path==='/api/workspace-names'&&req.method==='PUT'){const body=await bodyOf(req,2*1024*1024);const valid=value=>typeof value==='string'&&value.length<=60;const items=body.companies;if(!valid(body.personalNickname)||!Array.isArray(items)||items.length>200||items.some(item=>!item||typeof item.id!=='string'||!valid(item.nickname)||!one('SELECT user_id FROM memberships WHERE user_id=? AND company_id=?',user.id,item.id)))fail(400,'Use names up to 60 characters for your linked workspaces.');if(body.personalLogo!==undefined&&!validLogo(body.personalLogo))fail(400,'Choose a valid workspace image.');for(const item of items){if(item.logo===undefined)continue;if(!validLogo(item.logo))fail(400,'Choose a valid workspace image.');if(one('SELECT role FROM memberships WHERE user_id=? AND company_id=?',user.id,item.id)?.role!=='owner')fail(403,'Only company owners can change the company logo.')}db.exec('BEGIN');try{if(body.personalLogo!==undefined)run('UPDATE users SET personal_logo=? WHERE id=?',body.personalLogo,user.id);for(const item of items)if(item.logo!==undefined)run('UPDATE companies SET logo=? WHERE id=?',item.logo,item.id);run('UPDATE users SET personal_nickname=? WHERE id=?',body.personalNickname.trim(),user.id);for(const item of items)run('UPDATE memberships SET nickname=? WHERE user_id=? AND company_id=?',item.nickname.trim(),user.id,item.id);db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}return send(200,{user:profile({...user,personal_nickname:body.personalNickname.trim()})})}
   if(path==='/api/workspace'&&req.method==='PUT'){const body=await bodyOf(req);const id=body.companyId;if(id!==null&&(typeof id!=='string'||!id))fail(400,'Choose a valid workspace.');const member=id?one('SELECT role FROM memberships JOIN companies ON companies.id=memberships.company_id WHERE user_id=? AND company_id=? AND companies.archived=0',user.id,id):null;if(id&&!member)fail(403,'You are not linked to this company.');run('UPDATE sessions SET active_company_id=? WHERE token=?',id,hash(token));return send(200,{user:profile({...user,company_id:id,role:member?.role||'personal'})})}
   if(path==='/api/companies'&&req.method==='POST'){const body=await bodyOf(req);const name=String(body.name||'').trim();if(!name||name.length>100)fail(400,'Enter a company name (up to 100 characters).');const id=randomUUID();db.exec('BEGIN');try{run("INSERT INTO companies(id,name,unit_label,created_at) VALUES(?,?,'Companies',?)",id,name,new Date().toISOString());run('INSERT INTO memberships(user_id,company_id,role) VALUES(?,?,?)',user.id,id,'owner');workspaceLayer.ensureSubscriptions();if(body.activate!==false)run('UPDATE sessions SET active_company_id=? WHERE token=?',id,hash(token));db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}return send(201,{user:profile({...user,company_id:id,role:'owner'})})}
   if(path==='/api/companies/join'&&req.method==='POST'){if(user.email_confirmed===0)fail(403,'A verified email is required to accept an organisation invitation. Link a login provider with a verified matching email first.');const body=await bodyOf(req);const invitation=one('SELECT * FROM invitations WHERE token=? AND email=? AND expires>?',hash(String(body.invite||'').trim()),user.email,Date.now());if(!invitation)fail(400,'Invitation is invalid, expired or for another email address.');if(one('SELECT user_id FROM memberships WHERE user_id=? AND company_id=?',user.id,invitation.company_id))fail(409,'You already belong to this company.');db.exec('BEGIN');try{run('INSERT INTO memberships(user_id,company_id,role) VALUES(?,?,?)',user.id,invitation.company_id,'member');run('DELETE FROM invitations WHERE token=?',invitation.token);run('UPDATE sessions SET active_company_id=? WHERE token=?',invitation.company_id,hash(token));db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}return send(200,{user:profile({...user,company_id:invitation.company_id,role:'member'})})}
   if(path.startsWith('/api/company-')&&!user.company_id)fail(403,'Switch to a company workspace first.');
   if(!explicitNoteScope&&path.startsWith('/api/company-')&&req.headers['x-theory-workspace']&&req.headers['x-theory-workspace']!==user.company_id)fail(409,'Your workspace changed. Refresh before continuing.');
   if(path.startsWith('/api/company-notes')&&req.method!=='GET'&&['viewer','collaborator'].includes(user.role))fail(403,'Your role has read-only access.');
   if(path==='/api/company-members'&&req.method==='GET')return send(200,{members:all('SELECT users.id,users.name,users.email,memberships.role FROM users JOIN memberships ON users.id=memberships.user_id WHERE memberships.company_id=? ORDER BY users.name',user.company_id)});
   if(path==='/api/company-invitations'&&req.method==='POST'){
    if(!['owner','admin'].includes(user.role))fail(403,'Only organisation owners and administrators can invite members.');const body=await bodyOf(req);const address=email(body.email);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)||address.length>254)fail(400,'Enter a valid email.');if(one('SELECT users.id FROM users JOIN memberships ON users.id=memberships.user_id WHERE users.email=? AND memberships.company_id=?',address,user.company_id))fail(409,'This person already belongs to the company.');const code=randomBytes(24).toString('hex');run('DELETE FROM invitations WHERE company_id=? AND email=?',user.company_id,address);run('INSERT INTO invitations VALUES(?,?,?,?)',hash(code),user.company_id,address,Date.now()+7*86400000);return send(201,{code,email:address,expiresInDays:7});
   }
   if(path==='/api/company-notes'&&req.method==='GET')return send(200,{notes:all('SELECT notes.* FROM notes WHERE company_id=? AND (owner_id=? OR EXISTS(SELECT 1 FROM note_shares WHERE note_id=notes.id AND user_id=?))',user.company_id,user.id,user.id).filter(row=>workspaceLayer.canUnits(user.id,user.company_id,JSON.parse(row.data).unitIds||[])).map(row=>noteResult(row,user))});
   if(path==='/api/company-notes'&&req.method==='POST'){workspaceLayer.assertWritable(user.company_id);const data=noteData(await bodyOf(req));workspaceLayer.validateUnits(user.id,user.company_id,data.unitIds);const id=randomUUID();run('INSERT INTO notes(id,company_id,owner_id,data) VALUES(?,?,?,?)',id,user.company_id,user.id,JSON.stringify(data));return send(201,{note:noteResult(owned(id,user),user)})}
   const match=path.match(/^\/api\/company-notes\/([^/]+)(\/shares)?$/);
   if(match){const row=owned(match[1],user);if(req.method!=='GET')workspaceLayer.assertWritable(user.company_id);
    if(match[2]&&req.method==='PUT'){const body=await bodyOf(req);if(!Array.isArray(body.memberIds)||body.memberIds.length>200||body.memberIds.some(id=>typeof id!=='string'||id===user.id||!workspaceLayer.canUnits(id,user.company_id,JSON.parse(row.data).unitIds||[])||!one('SELECT user_id FROM memberships WHERE user_id=? AND company_id=?',id,user.company_id)))fail(400,'Choose members of your own company.');db.exec('BEGIN');try{run('DELETE FROM note_shares WHERE note_id=?',row.id);for(const id of new Set(body.memberIds))run('INSERT INTO note_shares VALUES(?,?)',row.id,id);db.exec('COMMIT')}catch(error){db.exec('ROLLBACK');throw error}return send(200,{note:noteResult(row,user)})}
    if(!match[2]&&req.method==='PUT'){const body=await bodyOf(req);if(body.version!==row.version)fail(409,'This note changed in another tab. Close and reopen it before editing.');const nextData=noteData(body);workspaceLayer.validateUnits(user.id,user.company_id,nextData.unitIds,{archived:true});run('UPDATE notes SET data=?,version=version+1 WHERE id=?',JSON.stringify(nextData),row.id);return send(200,{note:noteResult(owned(row.id,user),user)})}
    if(!match[2]&&req.method==='DELETE'){run('DELETE FROM notes WHERE id=?',row.id);return send(200,{ok:true})}
   }
   fail(404,'Not found.');
  }catch(error){if(!res.writableEnded)send(error.status||500,{error:error.status?error.message:'The server could not complete this request.'})}
 }
 const notificationSources=[['request:','marketing_request_notifications',requestLayer],['workflow:','workflow_notifications',workflowLayer]].map(([prefix,table,layer])=>({prefix,allowed:layer.canNotify,list:()=>all(`SELECT * FROM ${table} WHERE read_at IS NULL`).map(n=>({...n,id:prefix+n.id})),load:id=>{const n=one(`SELECT * FROM ${table} WHERE id=?`,id);return n?{...n,id:prefix+n.id}:null}}));
 const notificationEmail=createNotificationEmail(db,workspaceLayer,{sources:notificationSources,env:socialOptions?.env||process.env,...recoveryOptions});
 emailMarketing.start();socialDelivery.start();workspaceLayer.startReminders();calendarConnections.start();notificationEmail.start();
 return {middleware,runEmailMarketing:emailMarketing.tick,applyEmailFeedback:emailMarketing.feedback,runSocialDeliveries:socialDelivery.tick,runNotificationEmails:notificationEmail.tick,flushRecovery:recovery.flush,runReminders:workspaceLayer.runReminders,runStrategyReviews:strategyLayer.runReviews,runWorkflows:workflowLayer.tick,close:()=>{emailMarketing.close();socialDelivery.close();notificationEmail.close();recovery.close();calendarConnections.close();strategyLayer.close();workflowLayer.close();requestLayer.close();workspaceLayer.close();db.close()}};
}

