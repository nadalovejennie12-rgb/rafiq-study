const JSON_HEADERS = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
const POINTS = [
  { title: "المفهوم الجوهري", focus: "ابنِ المعنى الأساسي للدرس من الصفر، وميّز بين الفكرة وما يشبهها." },
  { title: "العناصر الأساسية", focus: "اشرح المكونات أو الأركان أو العناصر، ووظيفة كل عنصر وعلاقته بالبقية." },
  { title: "الرموز والأشكال والأنواع", focus: "اشرح الرموز والتمثيلات والأنواع والتصنيفات ذات الصلة بالدرس." },
  { title: "الدورة الكاملة والخطوات", focus: "اشرح التسلسل أو العملية أو طريقة الحل خطوة خطوة، مع بيان السبب والنتيجة." },
  { title: "القاعدة الذهبية والخطأ الشائع", focus: "استخلص قاعدة عملية، وبيّن متى تنطبق ومتى لا تنطبق، وصحح أكثر خطأ شائع." }
];
const allowedOrigins = new Set(["https://rafiq-study-zird.netlify.app", "https://nadalovejennie12-rgb.github.io"]);
function cors(request) {
  const origin = request.headers.get("origin") || "";
  return { ...JSON_HEADERS, "Access-Control-Allow-Origin": allowedOrigins.has(origin) ? origin : "https://rafiq-study-zird.netlify.app", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" };
}
function send(request, status, body) { return new Response(JSON.stringify(body), { status, headers: cors(request) }); }
function parseJSON(text) {
  const clean = String(text || "").trim().replace(/^\uFEFF/, "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(clean);
}
async function askLLM(key, messages, maxTokens = 6000, temperature = 0.35) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature, max_tokens: maxTokens, response_format: { type: "json_object" }, messages })
  });
  let data;
  try { data = await response.json(); } catch { throw new Error("تعذر قراءة رد خدمة الذكاء الاصطناعي."); }
  if (!response.ok) {
    const status = response.status;
    if (status === 401 || status === 403) throw new Error("مفتاح الذكاء الاصطناعي غير صالح أو لا يملك الصلاحية.");
    if (status === 429) throw new Error("وصلت الخدمة إلى حد الاستخدام أو لا يتوفر رصيد كافٍ.");
    console.error("AI provider error", status, data?.error?.code || data?.error?.type || "unknown");
    throw new Error("خدمة الذكاء الاصطناعي تواجه مشكلة مؤقتة.");
  }
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("لم يصل محتوى من خدمة الذكاء الاصطناعي.");
  return parseJSON(content);
}
function validText(v, max = 180) { return typeof v === "string" && v.trim().length > 0 && v.length <= max; }
function lessonContext(input) {
  const subject = validText(input.subject, 120) ? input.subject.trim() : "مادة دراسية";
  const unit = validText(input.unit, 160) ? input.unit.trim() : "غير محددة";
  const lesson = validText(input.lesson, 180) ? input.lesson.trim() : "";
  if (!lesson) throw new Error("اختاري الدرس أولاً.");
  return { subject, unit, lesson };
}
async function lessonPoint(key, input) {
  const ctx = lessonContext(input);
  const n = Number(input.pointNumber);
  if (!Number.isInteger(n) || n < 1 || n > 5) throw new Error("رقم النقطة غير صحيح.");
  const p = POINTS[n - 1];
  const system = `أنت معلم سعودي خبير للصف السادس الابتدائي. اشرح بالعربية الفصحى السهلة مع لمسة ودودة مناسبة لطفلة. أنشئ محتوى أصيلاً ودقيقاً، ولا تدّعِ أنه اقتباس حرفي من كتاب غير مرفق. لا تخترع حقائق إذا كان عنوان الدرس غامضاً؛ وضّح حدود ما يمكن استنتاجه من العنوان. أعد JSON صالحاً فقط.`;
  const user = `المادة: ${ctx.subject}
الوحدة: ${ctx.unit}
الدرس: ${ctx.lesson}
الصف: السادس الابتدائي، المنهج السعودي، الفصل الأول 1448هـ.
هذه النقطة ${n} من 5 بعنوان "${p.title}".
محور هذه النقطة: ${p.focus}

أنشئ كائناً بالشكل:
{
 "pointNumber": ${n},
 "pointTitle": "${p.title}",
 "scenes": [
  {"sceneNumber":1,"durationSeconds":10,"narration":"شرح عربي طويل ومفيد، ليس عنواناً أو ملخصاً","visualType":"diagram","elements":[{"id":"unique-id","label":"نص واضح","value":"قيمة أو رمز","color":"#6c5ce7","x":50,"y":50}],"subtitle":"مطابق تماماً للنص narration"}
 ],
 "quiz":[{"question":"سؤال يقيس الفهم","options":["الخيار أ","الخيار ب","الخيار ج","الخيار د"],"correctIndex":0,"explanation":"اشرح لماذا الصحيح صحيح ولماذا الخيارات الأخرى غير مناسبة"}]
}

شروط إلزامية:
- أعد 15 مشهداً بالضبط، مرقمة من 1 إلى 15. كل narration شرح عربي متكامل من 2 إلى 4 جمل مفيدة، وليس تلخيصاً مقتضباً. اجعل subtitle مطابقاً تماماً لـ narration.
- المدة لكل مشهد بين 8 و12 ثانية.
- كل مشهد يملك visualType واحداً من: diagram أو equation أو dots أو table أو longDivision.
- أضف 2 إلى 5 عناصر مرئية لكل مشهد. كل عنصر يملك id وlabel وvalue وcolor وx وy؛ x وy أعداد من 5 إلى 95، وcolor لون CSS صالح.
- ترتيب المشاهد: 1 سؤال تشويقي، 2 إلى 7 بناء الفكرة أو الرسم خطوة بخطوة، 8 مثال محلول أول، 9 مثال ثانٍ، 10 خطأ شائع وتصحيحه، 11 مقارنة أو اختبار ذاتي للخطأ، 12 سؤال اختيار من متعدد، 13 تفسير الإجابة، 14 ربط الفكرة بما سبق، 15 شرح ختامي يثبت القاعدة.
- لا تكرر المشهد نفسه بصياغة مختلفة. اربط كل مشهد بما قبله، وغيّر الأمثلة.
- أضف سؤالين في quiz على الأقل، وكل سؤال أربعة خيارات، correctIndex من 0 إلى 3، وتفسير واضح.
- لا تضف markdown أو أي نص خارج JSON.`;
  const result = await askLLM(key, [{ role: "system", content: system }, { role: "user", content: user }], 6500, 0.35);
  if (Number(result.pointNumber) !== n || !Array.isArray(result.scenes) || result.scenes.length !== 15) throw new Error("التوليد لم يُكمل المشاهد الخمسة عشر. أعيدي المحاولة.");
  result.scenes = result.scenes.map((s, i) => {
    if (!validText(s.narration, 5000)) throw new Error("أحد مشاهد الشرح غير مكتمل.");
    const visualTypes = ["diagram", "equation", "dots", "table", "longDivision"];
    return {
      sceneNumber: i + 1,
      durationSeconds: Math.min(12, Math.max(8, Number(s.durationSeconds) || 10)),
      narration: s.narration,
      subtitle: s.narration,
      visualType: visualTypes.includes(s.visualType) ? s.visualType : "diagram",
      elements: Array.isArray(s.elements) ? s.elements.slice(0, 8).map((e, j) => ({
        id: String(e.id || `el-${i}-${j}`).slice(0, 80),
        label: String(e.label || e.value || "").slice(0, 180),
        value: String(e.value || e.label || "").slice(0, 180),
        color: /^#[0-9a-f]{3,8}$/i.test(String(e.color || "")) ? e.color : "#6c5ce7",
        x: Math.min(95, Math.max(5, Number(e.x) || 50)),
        y: Math.min(95, Math.max(5, Number(e.y) || 50))
      })) : []
    };
  });
  if (result.scenes.some(s => s.elements.length < 1)) throw new Error("أحد المشاهد لا يحتوي عناصر مرئية.");
  result.quiz = Array.isArray(result.quiz) ? result.quiz.slice(0, 5).filter(q => validText(q.question, 800) && Array.isArray(q.options) && q.options.length === 4 && Number.isInteger(q.correctIndex) && q.correctIndex >= 0 && q.correctIndex <= 3).map(q => ({ question: q.question, options: q.options.map(x => String(x).slice(0, 300)), correctIndex: q.correctIndex, explanation: String(q.explanation || "").slice(0, 2000) })) : [];
  if (result.quiz.length < 2) throw new Error("لم يكتمل اختبار النقطة. أعيدي المحاولة.");
  return result;
}
async function generateFlashcards(key, input) {
  const ctx = lessonContext(input);
  const mode = ["generate_both","generate_question_only","generate_answer_only","generate_from_question","generate_from_answer","manual","silly_story"].includes(input.mode) ? input.mode : "generate_both";
  if (mode === "manual") return { mode, cards: [] };
  const system = "أنت معلم سعودي للصف السادس. أنشئ بطاقات عربية دقيقة وقصيرة ومناسبة للعمر. أعد JSON صالحاً فقط.";
  const single = ["generate_answer_only","generate_from_question","generate_from_answer"].includes(mode);
  const user = `الدرس: ${ctx.lesson}، المادة: ${ctx.subject}، الوحدة: ${ctx.unit}.\nالوضع: ${mode}.
${mode === "silly_story" ? "أنشئ قصة طريفة آمنة تربط المفاهيم، ثم استخرج منها عشر بطاقات سؤال وجواب." : single ? "أنشئ بطاقة واحدة فقط." : "أنشئ 10 بطاقات مختلفة تماماً، بلا تكرار، كل بطاقة فيها front وback."}
${mode === "generate_question_only" ? "اجعل back سلسلة فارغة." : ""}
${mode === "generate_answer_only" || mode === "generate_from_question" ? "استخدم سؤال المستخدم التالي كسؤال البطاقة الوحيدة وأجب عنه: " + String(input.question || "").slice(0,700) : ""}
${mode === "generate_from_answer" ? "استخدم الإجابة التالية لتكوين سؤال دقيق لها: " + String(input.answer || "").slice(0,700) : ""}
أعد { "cards": [{"front":"سؤال واضح","back":"إجابة موجزة ودقيقة","point":1}] } فقط.`;
  const data = await askLLM(key, [{ role: "system", content: system }, { role: "user", content: user }], 2500, 0.4);
  if (!Array.isArray(data.cards)) throw new Error("تعذر إنشاء البطاقات.");
  return { mode, cards: data.cards.slice(0, 10).map((c, i) => ({ front: String(c.front || "").slice(0, 500), back: String(c.back || "").slice(0, 1000), point: Math.min(5, Math.max(1, Number(c.point) || (i % 5) + 1)) })).filter(c => c.front) };
}
async function generateQuiz(key, input) {
  const ctx = lessonContext(input);
  const type = ["multiple_choice","true_false","fill_blank","matching"].includes(input.type) ? input.type : "multiple_choice";
  const difficulty = ["easy","medium","hard"].includes(input.difficulty) ? input.difficulty : "medium";
  const previous = Array.isArray(input.previousQuestions) ? input.previousQuestions.slice(-60).map(x => String(x).slice(0,300)) : [];
  const data = await askLLM(key, [
    { role: "system", content: "أنت واضع أسئلة للصف السادس. لا تكرر الأسئلة السابقة، واكتب بالعربية. أعد JSON صالحاً فقط." },
    { role: "user", content: `أنشئ 5 أسئلة جديدة عن ${ctx.lesson} في ${ctx.subject}. النوع ${type}، الصعوبة ${difficulty}. اجعل خيارين متقاربين في أسئلة الاختيار لكن بإجابة صحيحة واحدة واضحة. تجنب الأسئلة التالية: ${JSON.stringify(previous)}. أعد { "questions": [{"type":"${type}","question":"...","options":["أ","ب","ج","د"],"correctIndex":0,"answer":"...","explanation":"شرح التصحيح"}] }.` }
  ], 3000, 0.45);
  if (!Array.isArray(data.questions)) throw new Error("تعذر إنشاء الأسئلة.");
  return { questions: data.questions.slice(0,5) };
}
async function chat(key, input) {
  const message = String(input.message || "").trim().slice(0,3000);
  if (!message) throw new Error("اكتبي سؤالك أولاً.");
  const context = [input.subject,input.unit,input.lesson].filter(x => validText(x,180)).join(" / ");
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method:"POST", headers:{Authorization:`Bearer ${key}`,"Content-Type":"application/json"},
    body:JSON.stringify({model:process.env.OPENAI_MODEL||"gpt-4o-mini",temperature:0.55,max_tokens:900,messages:[
      {role:"system",content:`أنت رفيق مذاكرة ودود يتحدث بلهجة سعودية بسيطة عند الحاجة، ويشرح خطوة خطوة لطالبة صف سادس. أجب عن أي سؤال مناسب، وليس فقط أسئلة الدرس. لا تقل إن السؤال غير موجود في الدرس. لا تخترع حقائق المنهج، واطلب توضيحاً إذا لزم. لا تطلب معلومات شخصية. السياق الاختياري: ${context||"لا يوجد"}.`},
      {role:"user",content:message}
    ]})
  });
  let data; try { data=await response.json(); } catch { throw new Error("تعذر قراءة رد المحادثة."); }
  if(!response.ok) throw new Error(response.status===429?"وصلت الخدمة إلى حد الاستخدام.":"تعذر الحصول على رد من الذكاء الاصطناعي.");
  return {answer:data.choices?.[0]?.message?.content||"لم يصل رد واضح."};
}
async function checkFlashcardAnswer(key,input) {
  const question=String(input.question||"").trim().slice(0,800), answer=String(input.answer||"").trim().slice(0,1200);
  if(!question || !answer) throw new Error("أدخلي السؤال والإجابة أولاً.");
  return await askLLM(key,[
    {role:"system",content:"أنت معلم صف سادس. قيّم إجابة الطالبة بحسب المعنى لا التطابق الحرفي، وتسامح مع اختلاف الصياغة والأخطاء الإملائية البسيطة. أعد JSON صالحاً فقط."},
    {role:"user",content:`السؤال: ${question}\nالإجابة التي كتبتها الطالبة: ${answer}\nأعد {"correct":true,"feedback":"...","modelAnswer":"...","missingIdea":"..."} واعتبر الإجابة صحيحة إذا أدت المعنى المطلوب.`}
  ],1000,0.15);
}
async function checkFeynman(key,input) {
  const ctx=lessonContext(input), explanation=String(input.explanation||"").trim().slice(0,5000);
  if(!explanation) throw new Error("اكتبي شرحك أولاً.");
  return await askLLM(key,[
    {role:"system",content:"أنت معلم يقيم فهم طالبة صف سادس بلطف وبدقة. لا تعاقب على الأخطاء الإملائية. أعد JSON صالحاً فقط."},
    {role:"user",content:`الدرس: ${ctx.lesson}، المادة: ${ctx.subject}. قيّم شرح الطالبة: ${explanation}. أعد { "score":0, "correctPoints":["..."], "missingPoints":["..."], "feedback":"تغذية راجعة مفصلة وبسيطة", "logicCorrect":true, "keywordsFound":["..."] }. الدرجة من 100، وفسّر ما ينقصها دون مجاملة غير دقيقة.`}
  ],1800,0.2);
}
export default async (request) => {
  if (request.method === "OPTIONS") return new Response(null,{status:204,headers:cors(request)});
  if (request.method !== "POST") return send(request,405,{error:"طريقة الطلب غير مدعومة."});
  const key=process.env.OPENAI_API_KEY;
  if(!key) return send(request,503,{error:"خدمة الذكاء الاصطناعي غير مهيأة. أضيفي OPENAI_API_KEY في إعدادات Netlify."});
  let input; try { input=await request.json(); } catch { return send(request,400,{error:"بيانات الطلب غير صالحة."}); }
  try {
    const action=String(input.action||"");
    let result;
    if(action==="lesson_point") result=await lessonPoint(key,input);
    else if(action==="flashcards") result=await generateFlashcards(key,input);
    else if(action==="quiz") result=await generateQuiz(key,input);
    else if(action==="chat") result=await chat(key,input);
    else if(action==="feynman") result=await checkFeynman(key,input);
    else if(action==="check_flashcard") result=await checkFlashcardAnswer(key,input);
    else return send(request,400,{error:"نوع طلب الذكاء الاصطناعي غير معروف."});
    return send(request,200,result);
  } catch(error) {
    const message=error instanceof Error?error.message:"حدث خطأ غير متوقع أثناء التوليد.";
    return send(request, error?.message?.includes("غير صالح")?400:502,{error:message});
  }
};
