import {test,expect} from "@playwright/test";

const overview={generatedAt:"2026-12-11T06:00:00Z",coverage:1,sectors:[],topGainers:[],topMonthly:[]};
const analysis={
  company:{name:"Reliance Industries",sector:"Energy",industry:"Oil & Gas"},
  simpleBusiness:"A company research fixture.",
  scenario:{direction:"mixed",confidence:50,horizon:"1–3 months",baseCase:{},bullCase:{},bearCase:{},invalidation:{}},
  verification:{verdict:"MIXED"},predictionExplanation:{headline:"Mixed evidence",summary:"Evidence is incomplete.",reasons:[],causalChain:[]},
  fundamental:{stance:"mixed",reasons:[]},technical:{},metrics:{},learningCards:[],assumptions:[],calibration:{accuracyPct:null,evaluated:0}
};

test("market overview survives optional provider failure and old searches cannot replace a new query",async({page})=>{
  await page.route("**/api/market/overview",r=>r.fulfill({json:overview}));
  await page.route("**/api/market/newcomers",r=>r.fulfill({json:{items:[]}}));
  await page.route("**/api/providers",r=>r.abort());
  await page.route("**/api/market/search?*",async route=>{
    const query=new URL(route.request().url()).searchParams.get("q");
    await new Promise(resolve=>setTimeout(resolve,query==="old"?650:20));
    await route.fulfill({json:{items:[{symbol:query==="old"?"OLD":"NEW",name:query==="old"?"Old company":"New company"}]}}).catch(()=>{});
  });
  await page.goto("/");
  await expect(page.locator(".marketMeta")).toContainText("1 tracked companies");
  const input=page.getByRole("textbox",{name:"Search companies"});
  await input.fill("old");
  await page.waitForRequest(r=>r.url().includes("/api/market/search?q=old"));
  await input.fill("new");
  await expect(page.locator(".searchResults")).toContainText("New company");
  await page.waitForTimeout(750);
  await expect(page.locator(".searchResults")).not.toContainText("Old company");
  await expect(page.locator(".newcomers").locator("..")).toContainText("No verified recent listing data");
});

test("successful company analysis remains usable when browser storage is blocked",async({page})=>{
  await page.addInitScript(()=>{
    Storage.prototype.getItem=()=>{throw new DOMException("Storage blocked","SecurityError")};
    Storage.prototype.setItem=()=>{throw new DOMException("Storage blocked","SecurityError")};
  });
  await page.route("**/api/market-lens/analyze",r=>r.fulfill({json:analysis}));
  await page.goto("/market-lens");
  await page.getByRole("button",{name:"Explain this stock"}).click();
  await expect(page.locator(".agentHeroCard")).toContainText("Reliance Industries");
  await expect(page.locator(".agentError")).toHaveCount(0);
  await expect(page.locator(".agentVerdict")).toContainText("heuristic evidence score");
});

test("economy briefing failures are visible and unavailable verification numbers stay blank",async({page})=>{
  const history=Array.from({length:40},(_,i)=>({t:1700000000+i*86400,v:100+i+(i%3)}));
  const series=["usdinr","nifty50"].map(code=>({code,name:code,unit:"index",category:"Market",latest:140,dayPct:1,weekPct:2,monthPct:3,z60:1,mean30:120,median30:120,vol30:1,history,source:"Test fixture"}));
  await page.addInitScript(()=>localStorage.setItem("indiaLensLearningProfile",JSON.stringify({level:"deep",auto:false,interactions:0,domains:{macro:10}})));
  await page.route("**/api/economy",r=>r.fulfill({json:{generatedAt:"2026-12-11T06:00:00Z",series,rbi:{},news:[],correlations:[],releaseBoard:[]}}));
  await page.route("**/api/economy/briefing?*",r=>r.abort());
  await page.route("**/api/wolfram/stats",r=>r.fulfill({json:{correlation:null,slope:null,r2:null,pValue:null,count:40,provider:"Test fixture"}}));
  await page.goto("/economy");
  await expect(page.locator(".briefingLab [role=alert]")).toBeVisible();
  await expect(page.locator(".briefingCard pre")).not.toHaveText("Building today's story…");
  await page.getByRole("button",{name:"Verify with Wolfram"}).click();
  const result=page.locator(".wolframResult");
  await expect(result.locator("strong")).toHaveText(["—","—","—","—"]);
  await expect(result).not.toContainText("independently matches");
});

test("learning depth changes remain consistent when browser storage is blocked",async({page})=>{
  await page.addInitScript(()=>{
    Storage.prototype.getItem=()=>{throw new DOMException("Storage blocked","SecurityError")};
    Storage.prototype.setItem=()=>{throw new DOMException("Storage blocked","SecurityError")};
  });
  await page.route("**/api/market/overview",r=>r.fulfill({json:overview}));
  await page.route("**/api/market/newcomers",r=>r.fulfill({json:{items:[]}}));
  await page.route("**/api/providers",r=>r.fulfill({json:{providers:[]}}));
  await page.goto("/");
  await page.locator(".adaptiveButtons").getByRole("button",{name:"Deep",exact:true}).click();
  await expect(page.locator(".adaptiveBar")).toContainText("Deep investigator");
  await expect(page.locator("html")).toHaveAttribute("data-learning","deep");
  await expect(page.locator(".journeyProgress")).toContainText("deep mode");
  await page.locator(".adaptiveButtons").getByRole("button",{name:"Simple",exact:true}).click();
  await expect(page.locator(".adaptiveBar")).toContainText("Simple explorer");
  await expect(page.locator("html")).toHaveAttribute("data-learning","simple");
});

test("learning mode selection exposes pressed state and supports keyboard activation",async({page})=>{
  await page.route("**/api/market/overview",r=>r.fulfill({json:overview}));
  await page.route("**/api/market/newcomers",r=>r.fulfill({json:{items:[]}}));
  await page.route("**/api/providers",r=>r.fulfill({json:{providers:[]}}));
  await page.goto("/");
  const buttons=page.locator(".adaptiveButtons");
  await expect(buttons.getByRole("button",{name:"Auto",exact:true,pressed:true})).toBeVisible();
  const deep=buttons.getByRole("button",{name:"Deep",exact:true});
  await deep.focus();
  await page.keyboard.press("Space");
  await expect(buttons.getByRole("button",{name:"Deep",exact:true,pressed:true})).toBeVisible();
  await expect(buttons.getByRole("button",{name:"Auto",exact:true,pressed:false})).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-learning","deep");
  await buttons.getByRole("button",{name:"Auto",exact:true}).click();
  await expect(buttons.getByRole("button",{name:"Auto",exact:true,pressed:true})).toBeVisible();
  await expect(buttons.getByRole("button",{name:"Deep",exact:true,pressed:false})).toBeVisible();
});

test("home journey survives a null saved learning profile",async({page})=>{
  await page.addInitScript(()=>localStorage.setItem("indiaLensLearningProfile","null"));
  await page.route("**/api/market/overview",r=>r.fulfill({json:overview}));
  await page.route("**/api/market/newcomers",r=>r.fulfill({json:{items:[]}}));
  await page.route("**/api/providers",r=>r.fulfill({json:{providers:[]}}));
  await page.goto("/");
  await expect(page.locator(".learningJourney")).toBeVisible();
  await expect(page.locator(".journeyProgress")).toContainText("simple mode");
  await page.locator(".adaptiveButtons").getByRole("button",{name:"Deep",exact:true}).click();
  await expect(page.locator(".journeyProgress")).toContainText("deep mode");
});

for(const endpoint of ["/api/wolfram/stats","/api/wolfram/analyze"]){
  test(`${endpoint} rejects malformed observations before upstream analysis`,async({request})=>{
    for(const field of ["x","y"] as const){
      for(const invalid of ["invalid",null,false,"","1"]){
        const body:Record<"x"|"y",unknown[]>={x:Array(20).fill(1),y:Array(20).fill(1)};
        body[field]=Array(20).fill(invalid);
        const response=await request.post(endpoint,{data:body});
        expect(response.status()).toBe(400);
        expect((await response.json()).error).toBe("Observations must be finite numbers.");
      }
    }
  });
}
