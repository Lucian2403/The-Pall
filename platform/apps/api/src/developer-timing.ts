/** Local development only. Browser preference is never a production permission. */
export function developerToolsEnabled(env:NodeJS.ProcessEnv=process.env):boolean{
  const host=env.API_HOST??'127.0.0.1';
  return env.NODE_ENV!=='production'&&['127.0.0.1','::1','localhost'].includes(host);
}
export function instantTimedActions(cookie:string|undefined,env:NodeJS.ProcessEnv=process.env):boolean{
  return developerToolsEnabled(env)&&Boolean(cookie?.split(';').some(part=>part.trim()==='pall_timed_actions=off'));
}
