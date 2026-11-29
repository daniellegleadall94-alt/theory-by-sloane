import {SESv2Client,SendEmailCommand,GetEmailIdentityCommand,GetAccountCommand} from '@aws-sdk/client-sesv2';
import {SQSClient,ReceiveMessageCommand,DeleteMessageCommand} from '@aws-sdk/client-sqs';
export function createSesMarketingProvider(env=process.env){
 const ses=new SESv2Client({region:(env.THEORY_EMAIL_REGION||env.AWS_REGION),maxAttempts:1}),sqs=new SQSClient({region:(env.THEORY_EMAIL_REGION||env.AWS_REGION),maxAttempts:1});
 const options=()=>({abortSignal:AbortSignal.timeout(25000)});
 return {
  async verify(address){const account=await ses.send(new GetAccountCommand({}),options());let identity;try{identity=await ses.send(new GetEmailIdentityCommand({EmailIdentity:address}),options())}catch(e){if(e.name!=='NotFoundException')throw e}if(!identity?.VerifiedForSendingStatus)identity=await ses.send(new GetEmailIdentityCommand({EmailIdentity:address.split('@')[1]}),options());return {verified:!!identity.VerifiedForSendingStatus,production:!!account.ProductionAccessEnabled,enabled:!!account.SendingEnabled}},
  send:input=>ses.send(new SendEmailCommand(input),options()),
  async feedback(apply){const result=await sqs.send(new ReceiveMessageCommand({QueueUrl:env.THEORY_EMAIL_FEEDBACK_QUEUE_URL,MaxNumberOfMessages:10,WaitTimeSeconds:0}),options());for(const m of result.Messages||[]){const envelope=JSON.parse(m.Body);if(envelope.Type!=='Notification'||envelope.TopicArn!==env.THEORY_EMAIL_FEEDBACK_TOPIC_ARN)throw Error('Unexpected feedback source');apply(JSON.parse(envelope.Message),envelope.MessageId);await sqs.send(new DeleteMessageCommand({QueueUrl:env.THEORY_EMAIL_FEEDBACK_QUEUE_URL,ReceiptHandle:m.ReceiptHandle}),options())}},
  close(){ses.destroy();sqs.destroy()}
 };
}
