// Only returned by the authenticated controller on the dedicated origin.
export function companionPage(title: string, ready: boolean) {
  const name = title.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const start = ready ? `<p>Your plans, monsters and campaign tools are ready. Edits here stay in this campaign.</p>
    <a class="action" href="/book/">Open campaign tools</a>
    <button id="index" class="link" type="button">Browse saved reference edits</button>` :
    `<p>Opening your private collection…</p>
    <p class="secondary">We’re checking your files and saved edits. Your original workspace stays intact.</p>
    <progress aria-label="Preparing collection" max="100" value="0"></progress>`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
    <title>Private campaign</title><style>
    *{box-sizing:border-box}html{visibility:hidden;color-scheme:dark;background:#080b10;color:#f2e4cb;font:19px/1.48 Georgia,serif}
    body{margin:0;padding:max(14px,env(safe-area-inset-top)) 4vw max(28px,env(safe-area-inset-bottom));min-height:100dvh;
      background:linear-gradient(#05081077,#080b1047),url(/api/book/art) center/cover fixed;display:flex;flex-direction:column;gap:16px}
    body>button{position:static!important;order:-1;align-self:flex-end;background:#090d14ed!important;border-color:#a28350!important;
      color:#ebc686!important;border-radius:0!important;font:16px Georgia,serif!important;padding:8px 16px!important;min-height:44px}
    main{width:min(100%,600px);margin:auto;padding:clamp(20px,5vw,48px);background:#080b10dd;backdrop-filter:blur(4px);border:1px solid #a28350;
      box-shadow:0 20px 90px #0008,inset 0 0 0 3px #080b10,inset 0 0 0 4px #c39a6326;overflow-wrap:anywhere}
    h1{font:normal clamp(1.8rem,5vw,2.7rem)/1.12 Georgia,serif;color:#ffe6bb;margin:10px 0 23px;padding-bottom:20px;border-bottom:1px solid #b6905860}
    .eyebrow{color:#d9b47b;font-size:.74rem;letter-spacing:.18em;text-transform:uppercase}.secondary{color:#cfc3b1;font-size:.91rem}
    a,button,input{color:inherit;font:inherit;min-height:48px}a,button{cursor:pointer}input{width:100%;padding:6px 12px;background:#080b10;border:1px solid #806642}
    .action{display:block;width:100%;text-align:center;text-decoration:none;background:linear-gradient(110deg,#42151a,#802824,#441315);
      color:#fff1d8;border:1px solid #af8252;box-shadow:inset 0 0 0 3px #190d1199;padding:10px 12px;margin-top:24px}
    .link{width:100%;color:#ebc686;background:transparent;border:none;margin-top:12px}
    progress{accent-color:#ebc686;width:100%;margin-top:16px}summary{cursor:pointer;color:#ebc686;padding-block:12px}
    section{margin-top:20px}details{border-bottom:1px solid #af82526b}details p{white-space:pre-wrap}details img{display:block;max-width:100%;max-height:60vh}
    :focus-visible{outline:2px solid #ebc686;outline-offset:3px}p[role=status]:empty{display:none}
    @media(max-width:500px){html{font-size:17px}h1{margin-bottom:14px;padding-bottom:12px}body{background-attachment:scroll}}
    </style><script src="/api/book/runtime"></script><script defer src="/api/book/page"></script></head>
    <body><main><span class="eyebrow">C&amp;S · Private campaign</span><h1>${name}</h1>${start}
    <p role="status" aria-live="polite"></p><section hidden><input type="search" aria-label="Search saved edits" placeholder="Search saved edits" autocomplete="off">
    <div id="entries"></div></section></main></body></html>`;
}

// No HTML parsing, navigation or arbitrary URLs derived from a reference edit.
export const companionScript = `(()=>{
  const find=s=>document.querySelector(s),status=find('[role=status]'),index=find('#index');
  if(!index)return;
  const node=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e;};
  index.onclick=async()=>{
    if(index.disabled)return;
    index.disabled=true;
    try{
      const {state}=await window.protectedWorkspace.state.read();
      const entries=find('#entries');
      const add=(title,lines,image)=>{
        const row=node('details','');
        row.append(node('summary',title));
        for(const line of lines)if(line)row.append(node('p',line));
        if(typeof image==='string' && /^\\/book\\/assets\\/[0-9a-f]{64}\\.(png|jpg|jpeg|webp|svg)$/.test(image)){
          const img=node('img','');img.alt='';img.loading='lazy';img.src=image;row.append(img);
        }
        entries.append(row);
      };
      for(const [name,fields] of Object.entries(state?.npcEdits||{})){
        const lines=Object.entries(fields).filter(([key,value])=>key!=='image' && value?.length)
          .map(([key,value])=>key[0].toUpperCase()+key.slice(1)+' — '+(Array.isArray(value)?value.join(', '):value));
        add(name,lines,fields.image);
      }
      for(const [name,image] of Object.entries(state?.creatureArt||{}))add(name,[],image);
      for(const item of state?.customItems||[])add(item.name,[item.description,...item.rules,...(item.facts||[]).map(f=>f.label+' — '+f.value)],item.image);
      index.hidden=true;
      if(!entries.children.length){status.textContent='No separate edits. Open campaign tools to see the full collection.';return;}
      find('section').hidden=false;
      const input=find('input');
      input.oninput=()=>{
        const query=input.value.trim().toLocaleLowerCase();
        for(const row of entries.children)row.hidden=!row.textContent.toLocaleLowerCase().includes(query);
        status.textContent=entries.querySelector('details:not([hidden])')?'':'No saved edits match your search.';
      };
      input.focus();
    }catch{status.textContent='Reopen the campaign to see your saved edits.';index.disabled=false;}
  };
})();`;
