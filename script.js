(() => {
  "use strict";
  // This is a GitHub Pages prototype. Client-side roles are NOT secure against
  // a determined user. Use a server-side authentication/database for production.
  const DB_KEY = "leaf_v2_database";
  const SESSION_KEY = "leaf_v2_session";
  const $ = id => document.getElementById(id);
  const authView = $("authView"), appView = $("appView"), output = $("output");
  let db = loadDB(), currentUser = null, authMode = "login", learningQuestion = null;

  function loadDB() {
    try {
      const parsed = JSON.parse(localStorage.getItem(DB_KEY) || "null");
      if (parsed && Array.isArray(parsed.accounts)) return parsed;
    } catch {}
    return { accounts: [], knowledge: [], skills: [] };
  }
  function saveDB() { localStorage.setItem(DB_KEY, JSON.stringify(db)); updateCounts(); }
  function updateCounts() {
    $("memoryCount").textContent = `KNOWLEDGE: ${db.knowledge.length}`;
    $("skillCount").textContent = `SKILLS: ${db.skills.length}`;
  }
  function say(text, type="system") {
    const node = document.createElement("div");
    node.className = `line ${type}`;
    node.textContent = text;
    output.append(node); output.scrollTop = output.scrollHeight;
  }
  function norm(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"")
      .replace(/[^\p{L}\p{N}\s]/gu," ").trim().replace(/\s+/g," ");
  }
  function similarity(a,b) {
    const x=norm(a), y=norm(b);
    if (!x || !y) return 0;
    if (x===y) return 1;
    const A=new Set(x.split(" ")), B=new Set(y.split(" "));
    const common=[...A].filter(w=>B.has(w)).length;
    const union=new Set([...A,...B]).size;
    return Math.max(union ? common/union : 0, (x.includes(y)||y.includes(x)) ? .78 : 0);
  }
  function isAdmin() { return currentUser?.role === "admin"; }
  function requireAdmin() {
    if (!isAdmin()) { say("Permission denied. This command is available to administrators only.","error"); return false; }
    return true;
  }
  async function hashPassword(password) {
    const bytes = new TextEncoder().encode(password);
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return [...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,"0")).join("");
  }
  function setAuthMode(mode) {
    authMode=mode;
    $("authTitle").textContent=mode==="login"?"Welcome to LEAF":"Create your LEAF account";
    $("authDescription").textContent=mode==="login"?"Sign in to continue.":"Create an account to get started.";
    $("authSubmit").textContent=mode==="login"?"Sign in":"Create account";
    $("authSwitchText").textContent=mode==="login"?"New here?":"Already have an account?";
    $("authSwitch").textContent=mode==="login"?"Create an account":"Sign in";
    $("authPassword").autocomplete=mode==="login"?"current-password":"new-password";
    $("authMessage").textContent="";
  }
  $("authSwitch").addEventListener("click",()=>setAuthMode(authMode==="login"?"register":"login"));
  $("authForm").addEventListener("submit",async e=>{
    e.preventDefault();
    const username=$("authUsername").value.trim();
    const password=$("authPassword").value;
    const message=$("authMessage");
    if (!/^[a-zA-Z0-9_-]{3,24}$/.test(username)) { message.textContent="Username must be 3–24 characters (letters, numbers, _ or -)."; return; }
    if (password.length<4) { message.textContent="Password must contain at least 4 characters."; return; }
    const existing=db.accounts.find(a=>a.username.toLowerCase()===username.toLowerCase());
    const passwordHash=await hashPassword(password);
    if (authMode==="register") {
      if (existing) { message.textContent="That username is already taken."; return; }
      const role=db.accounts.length===0?"admin":"user";
      db.accounts.push({id:crypto.randomUUID(),username,passwordHash,role});
      saveDB();
      message.textContent=role==="admin"?"First account created. You are the administrator.":"Account created. You can now sign in.";
      if (role==="admin") { currentUser=db.accounts[0]; enterApp(); }
      else setAuthMode("login");
    } else {
      if (!existing || existing.passwordHash!==passwordHash) { message.textContent="Incorrect username or password."; return; }
      currentUser=existing; enterApp();
    }
  });
  function enterApp() {
    authView.classList.add("hidden"); appView.classList.remove("hidden");
    $("welcomeUser").textContent=`${currentUser.username}`;
    $("roleBadge").textContent=currentUser.role.toUpperCase();
    $("accountButton").classList.toggle("hidden",!isAdmin());
    $("skillsButton").classList.toggle("hidden",!isAdmin());
    output.replaceChildren(); learningQuestion=null; updateCounts();
    say(`Welcome, ${currentUser.username}.`, "success");
    say(isAdmin()?"Administrator access granted. Type 'help' to see commands.":"User access granted. You can chat with LEAF. Type 'help' for commands.");
    $("commandInput").focus();
  }
  $("logoutButton").addEventListener("click",()=>{
    currentUser=null; appView.classList.add("hidden"); authView.classList.remove("hidden");
    $("authPassword").value=""; setAuthMode("login");
  });

  function help() {
    say("AVAILABLE COMMANDS","heading");
    say("help                    Show this command list");
    say("learn                   Teach LEAF a question and answer (admin)");
    say("knowledge               List saved knowledge (admin)");
    say("search <term>           Search saved knowledge (admin)");
    say("delete <number>         Delete a knowledge entry (admin)");
    say("edit <number>           Edit a knowledge answer (admin)");
    say("skills                  List installed skills");
    say("clear                   Clear the terminal");
    say("info                    About LEAF");
    say("logout                  Sign out");
    say("Regular messages are sent to LEAF's chat engine.");
  }
  function startLearning() {
    if(!requireAdmin()) return;
    learningQuestion="";
    $("status").textContent="LEARNING: QUESTION";
    say("What question should I learn?");
  }
  function showKnowledge() {
    if(!requireAdmin()) return;
    if(!db.knowledge.length){say("My knowledge base is empty.");return;}
    say(`SAVED KNOWLEDGE (${db.knowledge.length})`,"heading");
    db.knowledge.forEach((item,i)=>{say(`[${i+1}] ${item.question}`,"success");say(`    ${item.answer}`);});
  }
  function findAnswer(message) {
    let best=null, bestScore=0;
    for(const item of db.knowledge){const s=similarity(message,item.question);if(s>bestScore){best=item;bestScore=s;}}
    if(best && bestScore>=.5) return best.answer;
    for(const skill of db.skills) {
      for(const trigger of skill.triggers) if(similarity(message,trigger)>=.5) return skill.response;
    }
    return null;
  }
  function listSkills() {
    if(!db.skills.length){say("No skills installed. Administrators can import JSON skill files using the Skills button.");return;}
    say(`INSTALLED SKILLS (${db.skills.length})`,"heading");
    db.skills.forEach((s,i)=>say(`[${i+1}] ${s.name} — ${s.description}`,"success"));
  }
  function deleteKnowledge(arg) {
    if(!requireAdmin()) return;
    const i=Number(arg)-1;
    if(!Number.isInteger(i)||i<0||i>=db.knowledge.length){say("Invalid number. Use 'knowledge' first.","error");return;}
    const removed=db.knowledge.splice(i,1)[0];saveDB();say(`Deleted: ${removed.question}`,"success");
  }
  function editKnowledge(arg) {
    if(!requireAdmin()) return;
    const i=Number(arg)-1;
    if(!Number.isInteger(i)||i<0||i>=db.knowledge.length){say("Invalid number. Use 'knowledge' first.","error");return;}
    learningQuestion={editIndex:i};
    $("status").textContent="EDITING: ANSWER";
    say(`Current question: ${db.knowledge[i].question}`);
    say("Enter the new answer.");
  }
  function saveAnswer(answer) {
    if(typeof learningQuestion==="object") {
      db.knowledge[learningQuestion.editIndex].answer=answer.trim();
      say("Knowledge entry updated.","success");
    } else {
      const question=learningQuestion.trim(), existing=db.knowledge.find(k=>norm(k.question)===norm(question));
      if(existing){existing.answer=answer.trim();say("Existing answer updated.","success");}
      else {db.knowledge.push({question,answer:answer.trim()});say("I learned something new. Thank you!","success");}
    }
    saveDB();learningQuestion=null;$("status").textContent="SYSTEM READY";
  }
  function process(raw) {
    const message=raw.trim(); if(!message)return;
    say(`${currentUser.username}@leaf:~$ ${message}`,"user");
    if(learningQuestion!==null) {
      if(typeof learningQuestion==="string" && learningQuestion==="") {
        learningQuestion=message;$("status").textContent="LEARNING: ANSWER";say("What answer should I give to that question?");return;
      }
      saveAnswer(message);return;
    }
    const [first,...rest]=message.split(/\s+/), cmd=first.toLowerCase(), arg=rest.join(" ");
    switch(cmd) {
      case "help": help(); return;
      case "learn": startLearning(); return;
      case "knowledge": showKnowledge(); return;
      case "search":
        if(!requireAdmin())return;
        if(!arg){say("Usage: search <term>","error");return;}
        const matches=db.knowledge.filter(k=>norm(k.question).includes(norm(arg))||norm(k.answer).includes(norm(arg)));
        if(!matches.length)say("No matching entries found.");
        matches.forEach((k,i)=>{say(`${i+1}. ${k.question}`,"success");say(`   ${k.answer}`);});return;
      case "delete": deleteKnowledge(arg);return;
      case "edit": editKnowledge(arg);return;
      case "skills": listSkills();return;
      case "clear": case "cls": output.replaceChildren();return;
      case "info":
        say("LEAF — Learn Entrence Application Friend","heading");
        say("A locally hosted learning chatbot with user and administrator roles.");
        say("This GitHub Pages edition stores data in this browser only.");
        say("Client-side accounts are a prototype, not secure production authentication.");return;
      case "logout": $("logoutButton").click();return;
    }
    const answer=findAnswer(message);
    if(answer){say(answer,"leaf");return;}
    say("I don't know that yet.","leaf");
    if(isAdmin())say("You can teach me with the 'learn' command.","system");
  }
  $("commandForm").addEventListener("submit",e=>{e.preventDefault();const v=$("commandInput").value;$("commandInput").value="";process(v);$("commandInput").focus();});
  $("appView").addEventListener("click",e=>{if(e.target.tagName!=="BUTTON")$("commandInput").focus();});

  // Account administration
  $("accountButton").addEventListener("click",()=>{if(!requireAdmin())return;renderAccounts();$("accountsDialog").showModal();});
  function renderAccounts() {
    const list=$("accountList");list.replaceChildren();
    db.accounts.forEach(account=>{
      const row=document.createElement("div");row.className="account-row";
      const label=document.createElement("span");label.textContent=`${account.username} (${account.role})`;row.append(label);
      const actions=document.createElement("div");actions.className="row-actions";
      if(account.id!==currentUser.id) {
        const roleBtn=document.createElement("button");roleBtn.textContent=account.role==="admin"?"Make user":"Make admin";
        roleBtn.addEventListener("click",()=>{account.role=account.role==="admin"?"user":"admin";saveDB();renderAccounts();});
        const del=document.createElement("button");del.textContent="Delete";del.className="danger";
        del.addEventListener("click",()=>{db.accounts=db.accounts.filter(a=>a.id!==account.id);saveDB();renderAccounts();});
        actions.append(roleBtn,del);
      } else {const self=document.createElement("span");self.textContent="(you)";self.className="help-text";actions.append(self);}
      row.append(actions);list.append(row);
    });
  }
  $("createAccountForm").addEventListener("submit",async e=>{
    e.preventDefault();if(!isAdmin())return;
    const username=$("newUsername").value.trim(),password=$("newPassword").value,role=$("newRole").value;
    if(db.accounts.some(a=>a.username.toLowerCase()===username.toLowerCase())){alert("Username already exists.");return;}
    db.accounts.push({id:crypto.randomUUID(),username,passwordHash:await hashPassword(password),role});
    saveDB();$("createAccountForm").reset();renderAccounts();
  });

  // Skill packs are declarative JSON; uploaded JavaScript is never executed.
  $("skillsButton").addEventListener("click",()=>{if(!requireAdmin())return;renderSkills();$("skillsDialog").showModal();});
  function renderSkills() {
    const list=$("skillList");list.replaceChildren();
    if(!db.skills.length){list.textContent="No skills installed yet.";return;}
    db.skills.forEach((skill,index)=>{
      const row=document.createElement("div");row.className="skill-row";
      const label=document.createElement("span");label.textContent=`${skill.name} — ${skill.description}`;
      const del=document.createElement("button");del.textContent="Remove";del.className="danger";
      del.addEventListener("click",()=>{db.skills.splice(index,1);saveDB();renderSkills();});
      row.append(label,del);list.append(row);
    });
  }
  $("skillFile").addEventListener("change",async e=>{
    if(!isAdmin())return;
    const file=e.target.files[0];if(!file)return;
    try {
      const pack=JSON.parse(await file.text());
      if(!pack.name||!Array.isArray(pack.triggers)||typeof pack.response!=="string"||!pack.triggers.length)throw new Error("Invalid skill format.");
      const skill={name:String(pack.name).slice(0,60),description:String(pack.description||"No description").slice(0,160),
        triggers:pack.triggers.filter(t=>typeof t==="string"&&t.trim()).slice(0,30),response:pack.response.slice(0,1500)};
      if(!skill.triggers.length)throw new Error("The skill needs at least one text trigger.");
      db.skills.push(skill);saveDB();renderSkills();say(`Skill installed: ${skill.name}`,"success");
    } catch(err) {alert(`Could not import skill: ${err.message}`);}
    e.target.value="";
  });

  updateCounts();
  if(!window.crypto?.subtle || !window.crypto?.randomUUID) {
    $("authMessage").textContent="This browser needs HTTPS and modern Web Crypto support. GitHub Pages provides HTTPS.";
  }
  setAuthMode("login");
})();