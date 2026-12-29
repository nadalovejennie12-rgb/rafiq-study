/* Rafiq Study AI generation layer — preserves the existing app shell. */
(() => {
  const API_BASE = location.hostname === "nadalovejennie12-rgb.github.io" ? "https://rafiq-study-zird.netlify.app" : "";
  const API = API_BASE + "/.netlify/functions/study-ai";
  const state = { points: [], point: 0, scene: 0, playing: false, utterance: null, quiz: [], qi: 0, score: 0, answered: false, cards: [], ci: 0, flipped: false, used: new Set(), feynman: null, cardMode: "generate_both" };
  const $ = (id) => document.getElementById(id);
  const escAI = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
  const context = () => ({ subject: selected.s, unit: selected.u, lesson: selected.l });
  async function callAI(body) {
    const r = await fetch(API, { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({ ...context(), ...body }) });
    const raw = await r.text(); let data;
    try { data = JSON.parse(raw); } catch { throw new Error("وصل رد غير صالح من خدمة التوليد (HTTP " + r.status + ")."); }
    if (!r.ok) throw new Error(data.error || "تعذر إكمال الطلب.");
    return data;
  }
  function shell(content, title = "رفيق المذاكرة") {
    document.body.classList.add("session-mode");
    app.innerHTML = `<div class="focus-screen rfai"><div class="focus-top"><button class="focus-close" onclick="rfaiExit()">× خروج</button><span>✦ ${escAI(title)}</span><span class="rfai-count">${state.score} XP</span></div>${content}</div>`;
  }
  function loading(message, n = 0) {
    shell(`<section class="focus-card"><div class="focus-kicker">محرك الذكاء الاصطناعي</div><h2>${escAI(message)}</h2><div class="focus-track">${Array.from({length:5},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join("")}</div><div class="focus-visual"><span class="symbol">✦</span>نبني شرحاً متدرجاً ومشاهد مرئية للدرس…</div><p class="focus-note">قد يستغرق إعداد كل نقطة بعض الوقت لأننا نولّد الشرح والمشاهد والأسئلة بشكل مستقل.</p></section>`, selected.l);
  }
  window.rfaiExit = () => { stopVoice(); document.body.classList.remove("session-mode"); if (typeof show === "function") show("الجلسة التعليمية"); };
  function stopVoice() { state.playing=false; if ("speechSynthesis" in window) speechSynthesis.cancel(); }
  window.launchLessonSession = async function() {
    if (!selected.s || !selected.u || !selected.l) { alert("اختاري المادة والوحدة والدرس أولاً."); return; }
    stopVoice(); state.points=[]; state.point=0; state.scene=0; state.quiz=[]; state.qi=0; state.score=0; state.used.clear();
    try {
      for (let n=1;n<=5;n++) {
        loading("جارٍ توليد النقطة " + n + " من 5…", n-1);
        const p = await callAI({ action:"lesson_point", pointNumber:n });
        if (!Array.isArray(p.scenes) || p.scenes.length !== 15) throw new Error("النقطة " + n + " لم تكتمل. أعيدي المحاولة.");
        state.points.push(p); state.quiz.push(...(p.quiz||[]));
      }
      state.quiz.forEach(q=>state.used.add(q.question));
      showScene();
    } catch(e) {
      shell(`<section class="focus-card"><h2>ما قدرنا نكمل التوليد</h2><p class="focus-note">${escAI(e.message)}</p><div class="focus-actions"><button onclick="show('الجلسة التعليمية')">رجوع</button><button class="next" onclick="launchLessonSession()">إعادة المحاولة</button></div></section>`, selected.l);
    }
  };
  function scene() { return state.points[state.point]?.scenes[state.scene]; }
  function visualMarkup(s) {
    const items = (s.elements||[]).map((e,i)=>`<div class="rfai-element" style="--x:${Number(e.x)||50}%;--y:${Number(e.y)||50}%;--delay:${i*420}ms;--ec:${/^#[0-9a-f]{3,8}$/i.test(e.color||"")?e.color:"#6c5ce7"}"><b>${escAI(e.label||e.value)}</b><small>${escAI(e.value||"")}</small></div>`).join("");
    return `<div class="rfai-board"><div class="rfai-board-type">${escAI(s.visualType||"diagram")}</div>${items||'<div class="rfai-element">الفكرة الأساسية</div>'}</div>`;
  }
  function showScene() {
    const s=scene(), p=state.points[state.point];
    shell(`<div class="focus-track">${state.points.map((_,i)=>`<i class="${i<=state.point?'on':''}"></i>`).join("")}</div>
      <section class="focus-card rfai-card"><div class="focus-kicker">النقطة ${state.point+1} من 5 · المشهد ${state.scene+1} من 15</div><h2>${escAI(p.pointTitle)}</h2>
      ${visualMarkup(s)}<div class="rfai-subtitle" id="rfaiSubtitle">${escAI(s.subtitle||s.narration)}</div>
      <div class="rfai-actions"><button onclick="rfaiPrev()">السابق</button><button onclick="rfaiPlay()">▶ تشغيل</button><button onclick="rfaiPause()">Ⅱ إيقاف</button><button onclick="rfaiReplay()">↻ إعادة</button><button onclick="rfaiFullscreen()">⛶ ملء الشاشة</button><button class="next" onclick="rfaiNext()">التالي ←</button></div>
      <div class="focus-note">المدة الإرشادية: ${s.durationSeconds||10} ثوانٍ · الصوت العربي من المتصفح</div></section>
      <div class="rfai-chat"><input id="rfaiChatInput" placeholder="اسألي رفيقك أي سؤال…"><button onclick="rfaiChat()">إرسال</button></div><div id="rfaiChatReply" class="focus-note"></div>`, selected.l);
  }
  function speakCurrent(auto=true) {
    const s=scene(); if(!s || !("speechSynthesis" in window)) return false;
    speechSynthesis.cancel(); const u=new SpeechSynthesisUtterance(s.narration||s.subtitle||"");
    u.lang="ar-SA"; u.rate=0.85; u.onend=()=>{ if(auto && state.playing) advance(); }; u.onerror=()=>{ if(auto && state.playing) setTimeout(advance, (s.durationSeconds||10)*1000); };
    state.utterance=u; speechSynthesis.speak(u); return true;
  }
  window.rfaiPlay = () => { state.playing=true; if(!speakCurrent(true)) setTimeout(()=>{if(state.playing)advance()}, (scene()?.durationSeconds||10)*1000); };
  window.rfaiPause = () => { state.playing=false; if("speechSynthesis" in window) speechSynthesis.pause(); };
  window.rfaiReplay = () => { stopVoice(); state.playing=true; if(!speakCurrent(true)) setTimeout(()=>{if(state.playing)advance()}, (scene()?.durationSeconds||10)*1000); };
  window.rfaiFullscreen = () => { const board=document.querySelector(".rfai-board"); if(board?.requestFullscreen) board.requestFullscreen(); };
  window.rfaiNext = () => { stopVoice(); advance(); };
  window.rfaiPrev = () => { stopVoice(); if(state.scene>0)state.scene--; else if(state.point>0){state.point--;state.scene=14;} showScene(); };
  function advance() {
    if(state.scene<14) state.scene++;
    else if(state.point<4){state.point++;state.scene=0;}
    else { showQuiz(); return; }
    showScene();
    if(state.playing) speakCurrent(true);
  }
  function showQuiz() {
    stopVoice(); state.qi=0; state.answered=false;
    shell(`<section class="focus-card"><div class="focus-kicker">اختبار الدرس · ${state.quiz.length} أسئلة</div><h2>اختبري فهمك ✨</h2><p class="focus-note">كل إجابة صحيحة = 10 XP. اختاري الإجابة ثم اقرئي التفسير.</p><div id="rfaiQuizArea"></div><div class="rfai-actions"><button onclick='rfaiAppendQuiz("multiple_choice")'>اختيار من متعدد</button><button onclick='rfaiAppendQuiz("true_false")'>صح أو خطأ</button><button onclick='rfaiAppendQuiz("fill_blank")'>أكملي الفراغ</button><button onclick='rfaiAppendQuiz("matching")'>توصيل</button><button class="next" onclick="rfaiEndQuiz()">إنهاء الاختبار ←</button></div></section>`, "اختبار الدرس");
    drawQuiz();
  }
  function drawQuiz() {
    const q=state.quiz[state.qi]; const box=$("rfaiQuizArea"); if(!box)return;
    if(!q){box.innerHTML='<p>انتهت الأسئلة المتاحة.</p><button class="next" onclick="rfaiAppendQuiz()">ولّدي 5 أسئلة جديدة ←</button>';return;}
    box.innerHTML=`<p class="focus-kicker">السؤال ${state.qi+1} من ${state.quiz.length}</p><h3>${escAI(q.question)}</h3>${q.options.map((o,i)=>`<button class="rfai-option" ${state.answered?'disabled':''} onclick="rfaiAnswer(${i})">${escAI(o)}</button>`).join("")}<div id="rfaiQuizExplain" class="focus-note"></div>${state.answered?'<button class="next" onclick="rfaiQuizNext()">السؤال التالي ←</button>':''}`;
  }
  window.rfaiAnswer = (i) => {
    if(state.answered)return; state.answered=true; const q=state.quiz[state.qi], ok=i===q.correctIndex; if(ok)state.score+=10;
    drawQuiz(); const box=$("rfaiQuizExplain"); if(box)box.innerHTML=`<b>${ok?"إجابة صحيحة! +10 XP":"مو صحيح هذه المرة."}</b><p>${escAI(q.explanation||"راجعي الفكرة في الشرح.")}</p><p>الإجابة الصحيحة: ${escAI(q.options[q.correctIndex])}</p>`;
    const count=document.querySelector(".rfai-count"); if(count)count.textContent=state.score+" XP";
  };
  window.rfaiQuizNext = () => { state.qi++; state.answered=false; if(state.qi>=state.quiz.length) { drawQuiz(); return; } drawQuiz(); };
  window.rfaiEndQuiz = () => showFeynman();
  function showFeynman() {
    shell(`<section class="focus-card"><div class="focus-kicker">طريقة فاينمان</div><h2>اشرحي الدرس بأسلوبك</h2><p class="focus-note">تخيلي أنك تشرحين الفكرة لصديقة. اكتبي ما فهمتِه بكلماتك، وسيقيّم رفيقك الفهم والترابط والنقاط الناقصة.</p><textarea id="rfaiFeynmanText" class="focus-answer" placeholder="أنا فهمت أن…"></textarea><button class="next" onclick="rfaiCheckFeynman()">قيّم شرحي ←</button><div id="rfaiFeynmanResult"></div></section>`, "فاينمان");
  }
  window.rfaiCheckFeynman = async () => {
    const explanation=$("rfaiFeynmanText")?.value.trim(); if(!explanation){alert("اكتبي شرحك أولاً.");return;}
    const out=$("rfaiFeynmanResult"); out.textContent="جارٍ تقييم الشرح…";
    try { const r=await callAI({action:"feynman",explanation}); state.feynman=r;
      out.innerHTML=`<h2>${Math.max(0,Math.min(100,Number(r.score)||0))}/100</h2><p>${escAI(r.feedback)}</p><b>نقاط صحيحة</b><ul>${(r.correctPoints||[]).map(x=>'<li>'+escAI(x)+'</li>').join("")}</ul><b>نقاط تحتاج إضافة</b><ul>${(r.missingPoints||[]).map(x=>'<li>'+escAI(x)+'</li>').join("")}</ul><button class="next" onclick="rfaiGenerateCards()">انتقلي إلى البطاقات ←</button>`;
    } catch(e){out.textContent=e.message;}
  };
  window.rfaiGenerateCards = async (mode="generate_both",extra={}) => {
    state.cardMode=mode;
    shell('<section class="focus-card"><h2>نجهّز بطاقات المراجعة…</h2></section>',"البطاقات");
    try { const r=mode==="manual"?{cards:[{front:extra.question||"",back:extra.answer||"",point:1}]}:await callAI({action:"flashcards",mode,...extra}); state.cards=r.cards||[];state.ci=0;state.flipped=false;showCard(); }
    catch(e){shell('<section class="focus-card"><h2>تعذر إنشاء البطاقات</h2><p>'+escAI(e.message)+'</p><button class="next" onclick="rfaiGenerateCards()">إعادة المحاولة</button></section>',"البطاقات");}
  };
  window.rfaiPromptCardMode=(mode)=>{const label=mode==="generate_from_answer"?"اكتبي الإجابة التي تريدين سؤالاً عنها":"اكتبي السؤال الذي تريدين إجابته";const value=prompt(label);if(!value)return;rfaiGenerateCards(mode,mode==="generate_from_answer"?{answer:value}:{question:value});};
  window.rfaiManualCard=()=>{const question=prompt("اكتبي السؤال");if(!question)return;const answer=prompt("اكتبي الإجابة");if(answer)rfaiGenerateCards("manual",{question,answer});};
  window.rfaiCheckCardAnswer=async()=>{const c=state.cards[state.ci],answer=$("rfaiCardAnswer")?.value.trim(),out=$("rfaiCardFeedback");if(!answer||!out)return;out.textContent="جارٍ فحص الإجابة بحسب معناها…";try{const r=await callAI({action:"check_flashcard",question:c.front,answer});out.textContent=(r.correct?"إجابة صحيحة! ":"")+(r.feedback||"")+(r.modelAnswer?" الإجابة النموذجية: "+r.modelAnswer:"");if(r.modelAnswer)c.back=r.modelAnswer;}catch(e){out.textContent=e.message;}};
  function showCard() {
    const c=state.cards[state.ci]; if(!c){shell('<section class="focus-card"><h2>انتهت البطاقات!</h2><p>أحسنتِ إكمال جلسة الدرس.</p><button class="next" onclick="rfaiExit()">إنهاء</button></section>',"مراجعة البطاقات");return;}
    shell(`<section class="focus-card"><div class="focus-kicker">بطاقة ${state.ci+1} من ${state.cards.length}</div><div class="rfai-flash" onclick="rfaiFlip()">${escAI(state.flipped?c.back:c.front)}</div><button onclick="rfaiFlip()">إظهار ${state.flipped?"السؤال":"الإجابة"}</button><div class="rfai-actions"><button onclick="rfaiRate('Forgot')">نسيت</button><button onclick="rfaiRate('Hard')">صعبة</button><button onclick="rfaiRate('Good')">جيدة</button><button class="next" onclick="rfaiRate('Easy')">سهلة</button></div><p class="focus-note">تُحفظ درجة المراجعة محلياً لمساعدتك على تكرار البطاقات لاحقاً.</p></section>`,"مراجعة البطاقات");
  }
  window.rfaiFlip=()=>{state.flipped=!state.flipped;showCard();};
  window.rfaiRate=(rating)=>{
    try { const k="rafiq-ai-reviews"; const all=JSON.parse(localStorage.getItem(k)||"{}"); const id=selected.l+"|"+state.ci; const intervals={Forgot:0,Hard:1,Good:3,Easy:7}; all[id]={rating,dueAt:Date.now()+intervals[rating]*86400000,lesson:selected.l};localStorage.setItem(k,JSON.stringify(all)); } catch {}
    state.ci++;state.flipped=false;showCard();
  };
  window.rfaiChat = async () => {
    const el=$("rfaiChatInput"), out=$("rfaiChatReply"); const message=el?.value.trim(); if(!message)return;
    out.textContent="رفيقك يفكر…";el.value="";
    try { const r=await callAI({action:"chat",message});out.textContent=r.answer; } catch(e){out.textContent=e.message;}
  };
  window.rfaiMoreQuiz = async (type="multiple_choice",difficulty="medium") => {
    try { const r=await callAI({action:"quiz",type,difficulty,previousQuestions:[...state.used]}); const fresh=(r.questions||[]).filter(q=>!state.used.has(q.question)); fresh.forEach(q=>state.used.add(q.question));state.quiz.push(...fresh);return fresh.length; }
    catch(e){alert(e.message);return 0;}
  };
  window.rfaiAppendQuiz = async (type="multiple_choice",difficulty="medium") => {
    try { const r=await callAI({action:"quiz",type,difficulty,previousQuestions:[...state.used]}); const fresh=(r.questions||[]).filter(q=>!state.used.has(q.question)); fresh.forEach(q=>state.used.add(q.question)); state.quiz.push(...fresh); if(fresh.length){state.qi=state.quiz.length-fresh.length;state.answered=false;drawQuiz();} else alert("لم تُنشأ أسئلة جديدة؛ حاولي مرة أخرى."); }
    catch(e){alert(e.message);}
  };
  const css = document.createElement("style");
  css.textContent = `
  .rfai{background:#1d1e27;color:#f8f7ff;min-height:100dvh}.rfai-card{width:min(100%,900px)}.rfai-board{height:min(48vh,430px);min-height:270px;position:relative;overflow:hidden;border-radius:20px;background-color:#fff;background-image:linear-gradient(#e9edf5 1px,transparent 1px),linear-gradient(90deg,#e9edf5 1px,transparent 1px);background-size:24px 24px;border:1px solid #ddd;color:#20243a}.rfai-board-type{position:absolute;top:10px;right:14px;color:#777;font-size:11px;text-transform:uppercase}.rfai-element{position:absolute;left:var(--x);top:var(--y);transform:translate(-50%,-50%);max-width:42%;min-width:80px;padding:10px 13px;background:white;border:2px solid var(--ec);border-radius:15px;box-shadow:0 5px 14px #1a234022;text-align:center;opacity:0;animation:rfaiIn .5s ease forwards;animation-delay:var(--delay);overflow-wrap:anywhere}.rfai-element b{display:block;color:#20243a;font-size:clamp(12px,2vw,19px)}.rfai-element small{display:block;color:#555;font-size:12px}.rfai-subtitle{background:#292b37;border:1px solid #4a4c5d;border-radius:15px;padding:16px;margin-top:12px;line-height:1.9;font-size:clamp(16px,2.3vw,21px);max-height:190px;overflow:auto}.rfai-actions{display:flex;gap:7px;flex-wrap:wrap;margin-top:15px}.rfai-actions button{flex:1;min-width:65px}.rfai-chat{display:flex;gap:8px;width:min(100%,900px);margin:0 auto}.rfai-chat input{flex:1;min-width:0}.rfai-option{display:block;width:100%;text-align:right;margin:8px 0;background:#333544!important;color:white!important;border:1px solid #55586c!important}.rfai-option:disabled{opacity:.8}.rfai-flash{min-height:190px;display:grid;place-items:center;text-align:center;background:#f2edff;color:#33245f;border-radius:20px;padding:24px;font-size:clamp(20px,4vw,30px);margin:16px 0;cursor:pointer}.rfai-count{color:#b6a8ff}@keyframes rfaiIn{from{opacity:0;transform:translate(-50%,-35%) scale(.85)}to{opacity:1;transform:translate(-50%,-50%) scale(1)}}@media(max-width:600px){.rfai-board{min-height:240px}.rfai-element{min-width:65px;padding:7px;max-width:48%}.rfai-actions button{font-size:12px;padding:10px 7px}}`;
  document.head.appendChild(css);
})();