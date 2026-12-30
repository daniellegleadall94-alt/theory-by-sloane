import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
export function stagingPreflight(env=process.env,policy={}){
 const errors=[]
 if(env.APP_ENV!=='staging')errors.push('APP_ENV must be staging')
 if(env.DATA_CLASSIFICATION!=='synthetic')errors.push('Use synthetic test records only')
 if(env.PAYMENTS_MODE!=='sandbox')errors.push('Payments must be sandbox-only')
 if(env.EMAIL_DELIVERY!=='capture'||env.SMS_DELIVERY!=='capture')errors.push('Email and SMS must be captured locally')
 if(env.SOCIAL_PUBLISHING!=='disabled'||env.EXTERNAL_WRITES!=='disabled')errors.push('External publishing/writes must be disabled')
 if(env.SEARCH_INDEXING_ENABLED!=='false')errors.push('Staging indexing must be disabled')
 for(const [name,value] of Object.entries(env)){
  if(/^(?:sk|pk|rk)_live_/.test(value||''))errors.push(name+': live Stripe credential rejected')
  if(/^(?:RESEND_API_KEY|SENDGRID_API_KEY|TWILIO_AUTH_TOKEN|AWS_SECRET_ACCESS_KEY|SMTP_PASSWORD|MERCHANT_SMTP_PASSWORD|SOCIAL_ACCESS_TOKEN|BACKUP_EXPORT_TOKEN|BACKEND_BACKUP_KEY|PAYLOAD_SECRET_PRODUCTION)$/.test(name)&&value)errors.push(name+': production-capable credential rejected')
 }
 const allow=new Set(policy.stagingOrigins||[])
 for(const name of ['SITE_URL','PUBLIC_SITE_URL','SLOANE_ACCOUNTS_BACKEND_ORIGIN','CMS_BACKEND_ORIGIN','DATABASE_URL'])if(env[name]&&/^(?:https?|postgres(?:ql)?):/.test(env[name])){
  try{const u=new URL(env[name]);if(u.protocol==='http:'&&['127.0.0.1','localhost'].includes(u.hostname))continue;if(!allow.has(u.origin))errors.push(name+': origin is not an explicitly approved staging target')}catch{errors.push(name+': invalid origin')}
 }
 if(errors.length)throw Error(errors.join('; '))
 return {ok:true,environment:'staging',data:'synthetic',payments:'sandbox',email:'capture',sms:'capture',externalWrites:'disabled'}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){try{const policy=JSON.parse(readFileSync(new URL('./policy.json',import.meta.url)));console.log(JSON.stringify(stagingPreflight(process.env,policy)))}catch(error){console.error(error.message);process.exitCode=1}}
