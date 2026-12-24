import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
const base = process.env.QA_BASE_URL || "http://127.0.0.1:3000";
if (!["127.0.0.1", "localhost"].includes(new URL(base).hostname))
  throw new Error("Learning QA only permits local synthetic services");
mkdirSync("artifacts", { recursive: true });
const client = new Client({ name: "learning-visual-qa", version: "1.0.0" });
const before = new pg.Client({
  connectionString: "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
});
await before.connect();
let existingOpen;
try {
  existingOpen = (
    await before.query(
      "select id from learning_private.attempts where user_id='10000000-0000-0000-0000-000000000004' and state='open'",
    )
  ).rows.map((row) => row.id);
} finally {
  await before.end();
}
try {
  await client.connect(
    new StdioClientTransport({
      command: "node",
      args: [
        "node_modules/@playwright/mcp/cli.js",
        "--headless",
        "--isolated",
        "--browser",
        "chrome",
        "--output-dir",
        path.resolve("artifacts"),
      ],
      stderr: "pipe",
    }),
  );
  const result = await client.callTool(
    {
      name: "browser_run_code_unsafe",
      arguments: {
        code: `async(page)=>{
  const errors=[],layouts=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const base=${JSON.stringify(base)},out=${JSON.stringify(path.resolve("artifacts"))};
  const capture=async(name,url)=>{for(const width of [375,768,1280,1440]){
   await page.setViewportSize({width,height:1000});await page.goto(url);
   await page.evaluate(()=>document.fonts.ready);
   if(name==='catalogue')await page.getByRole('link',{name:'Linux foundations: local demonstration',exact:true}).waitFor();
   if(name==='course')await page.getByRole('heading',{name:'Linux foundations: local demonstration',exact:true}).waitFor();
   if(name==='lesson')await page.getByRole('heading',{name:'Installing Linux on Windows',exact:true}).waitFor();
   if(name==='dashboard')await page.getByText('1 of 3 required lessons complete (33%).').waitFor();
   if(name==='account')await page.getByText('Signed in as history@example.test.').waitFor();
   if(name==='feedback')await page.getByRole('heading',{name:'Quiz passed',exact:true}).waitFor();
   if(name.startsWith('admin'))await page.getByRole('navigation',{name:'Administration sections'}).waitFor();
   if(name==='quiz')await page.getByRole('heading',{name:'Check your understanding',level:2,exact:true}).waitFor();
   layouts.push({name,width,scrollWidth:await page.evaluate(()=>document.documentElement.scrollWidth)});
   await page.evaluate(()=>{document.documentElement.style.scrollBehavior='auto';window.scrollTo(0,0)});
   await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   await page.screenshot({path:out+'/learning-'+name+'-'+width+'.png',fullPage:true});
  }};
  await page.goto(base+'/account/');await page.getByRole('textbox',{name:'Email',exact:true}).fill('history@example.test');await page.getByRole('textbox',{name:'Password',exact:true}).fill('Local-demo-123!');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByText('Signed in as history@example.test.').waitFor();
  for(const [name,route] of [['home','/'],['catalogue','/learn/'],['course','/learn/course/?id=20000000-0000-0000-0000-000000000001'],['lesson','/learn/lesson/?id=40000000-0000-0000-0000-000000000001'],['dashboard','/dashboard/'],['account','/account/']])await capture(name,base+route);
  await page.goto(base+'/learn/lesson/?id=40000000-0000-0000-0000-000000000001');await page.getByRole('link',{name:'Passed: 10/10',exact:true}).click();await page.getByRole('heading',{name:'Quiz passed'}).waitFor();await capture('feedback',page.url());
  await page.goto(base+'/learn/lesson/?id=40000000-0000-0000-0000-000000000001');await page.getByRole('button',{name:/Start a quiz|Resume quiz/}).click();await page.getByRole('heading',{name:'Check your understanding',level:2,exact:true}).waitFor();const attempt=new URL(page.url()).searchParams.get('id');await capture('quiz',page.url());
  await page.goto(base+'/account/');await page.getByRole('button',{name:'Sign out',exact:true}).click();await page.getByRole('textbox',{name:'Email',exact:true}).fill('admin@example.test');await page.getByRole('textbox',{name:'Password',exact:true}).fill('Local-demo-123!');await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.getByText('Signed in as admin@example.test.').waitFor();
  const course='20000000-0000-0000-0000-000000000001',lesson='40000000-0000-0000-0000-000000000001',bank='60000000-0000-0000-0000-000000000001',learner='10000000-0000-0000-0000-000000000004';
  const adminViews=[['courses',''],['curriculum','view=course&course='+course],...['content','practice','quiz','publishing'].map(tab=>[tab,'view=lesson&course='+course+'&lesson='+lesson+'&tab='+tab]),['banks','view=questions'],['question','view=question&course='+course+'&bank='+bank+'&question=71000000-0000-0000-0000-000000000001'],['learners','view=learners'],['history','view=learner&learner='+learner+'&tab=history'],['reset','view=learner&learner='+learner+'&tab=reset'],['activity','view=activity']];
  for(const [name,query] of adminViews)await capture('admin-'+name,base+'/admin/?'+query);
  return {layouts,errors,attempt};
 }`,
      },
    },
    undefined,
    { timeout: 180_000 },
  );
  writeFileSync(
    "artifacts/learning-mcp-qa.json",
    JSON.stringify(result, null, 2),
  );
  if (result.isError) throw new Error(JSON.stringify(result));
  for (const item of result.content || []) {
    if (item.type !== "text") continue;
    const match = item.text.match(/### Result\s+([\s\S]*?)(?:\n###|$)/);
    if (!match) continue;
    const report = JSON.parse(match[1]);
    if (
      report.errors.length ||
      report.layouts.some((l) => l.scrollWidth > l.width)
    )
      throw new Error("Visual QA recorded browser errors or overflow");
    console.log(
      JSON.stringify({
        screens: report.layouts.length,
        errors: report.errors,
        overflow: report.layouts.filter((l) => l.scrollWidth > l.width),
      }),
    );
  }
} finally {
  await client.close();
  {
    const sql = new pg.Client({
      connectionString:
        "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
    });
    await sql.connect();
    try {
      await sql.query(
        "delete from learning_private.attempts where user_id='10000000-0000-0000-0000-000000000004' and state='open' and not(id=any($1::uuid[]))",
        [existingOpen],
      );
    } finally {
      await sql.end();
    }
  }
}
