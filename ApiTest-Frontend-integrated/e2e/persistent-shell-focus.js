async (page) => {
  page.setDefaultTimeout(10000);
  await page.setViewportSize({width:1440,height:1000});
  await page.goto('http://127.0.0.1:30017/projects',{waitUntil:'networkidle'});
  const buttons=page.locator('.app-main button');
  await buttons.last().focus();
  let checked=0;
  for(let index=0;index<48;index++){
    await page.keyboard.press('Shift+Tab');
    const state=await page.evaluate(()=>{
      const active=document.activeElement;
      const main=document.querySelector('.app-main');
      if(!active||!main.contains(active)||active===main)return null;
      const rect=active.getBoundingClientRect();
      const hit=document.elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
      return {label:active.textContent?.trim().slice(0,40),top:rect.top,bottom:rect.bottom,visible:!!hit&&(active===hit||active.contains(hit)),hit:hit?.closest('nav')?.getAttribute('aria-label')};
    });
    if(state){checked++;if(!state.visible)throw new Error(`Keyboard focus covered: ${JSON.stringify(state)}`)}
  }
  if(checked<20)throw new Error(`Insufficient real controls checked: ${checked}`);
  return {checkedControls:checked,keyboardFocusUnobscured:true};
}
