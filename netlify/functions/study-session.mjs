const headers = { "Content-Type": "application/json", "Cache-Control": "no-store", "Access-Control-Allow-Origin": "https://nadalovejennie12-rgb.github.io", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type" };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
export default async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (request.method !== "POST") return reply(405, { error: "طريقة الطلب غير مدعومة." });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return reply(503, { error: "خدمة الذكاء الاصطناعي غير مهيأة بعد. يجب على ولي الأمر إضافة مفتاح الخدمة في إعدادات Netlify." });
  let input;
  try { input = await request.json(); } catch { return reply(400, { error: "بيانات الطلب غير صالحة." }); }
  const { subject, unit, lesson } = input || {};
  if (![subject, unit, lesson].every(x => typeof x === "string" && x.trim() && x.length < 160)) return reply(400, { error: "اختاري المادة والوحدة والدرس بشكل صحيح." });
  const prompt = `أنت تجهّز جلسة تعليمية كاملة داخل تطبيق «رفيق المذاكرة». حسّن جودة الفهم والتوليد مع الحفاظ على أسلوب رفيق المذاكرة الواضح والهادئ، ولا تقلّد أسلوب أو شخصية أي تطبيق آخر.

بيانات الدرس:
المادة: ${subject}
الوحدة: ${unit}
الدرس: ${lesson}
المستوى: الصف السادس الابتدائي، المنهج السعودي.

أنشئ خمس نقاط تعليمية مترابطة تغطي الدرس دون تكرار أو حشو. اجعل كل نقطة تبني فهماً جديداً وتمهّد لما بعدها. لا تفترض أن عنوان الدرس وحده يثبت تفاصيل غير معروفة، ولا تنسب معلومات إلى كتاب مدرسي لم يُرفق. إذا كان الموضوع يحتمل أكثر من معنى، اذكر الافتراض بوضوح داخل الشرح.

لكل نقطة أنشئ الحقول التالية:
- title: عنوان قصير يحدد الفكرة.
- recall: سؤال تمهيدي يستدعي المعرفة السابقة، ولا يكشف الإجابة مباشرة.
- answer: إجابة مباشرة صحيحة ومفهومة عن الفكرة الأساسية.
- explain: شرح تعليمي متدرج ومفصل بلغة عربية فصحى سهلة. عرّف المصطلحات، وضّح لماذا وكيف، واربط السبب بالنتيجة. لا تكتفِ بإعادة صياغة الإجابة.
- example: مثال واقعي مناسب للصف السادس، مع خطوات الحل أو تفسير النتيجة عند الحاجة. في الرياضيات أظهر خطوات الحساب كاملة وتحققاً مختصراً.
- mistake: خطأ شائع محدد، ثم التصحيح وسبب الخطأ.
- whatif: سؤال «ماذا لو؟» مع إجابة تشرح أثر تغيير أحد العوامل.
- check: سؤال قصير يختبر الفهم الحقيقي، وليس مجرد حفظ جملة.
- test: سؤالان مختلفان على الأقل، ولكل سؤال إجابة نموذجية دقيقة.

نوّع الشرح بحسب المادة: في الرياضيات استخدم خطوات مرتبة وأمثلة عددية صحيحة؛ في العلوم فسّر العمليات والعلاقات والمصطلحات؛ في لغتي وضّح القاعدة ثم طبّقها على أمثلة؛ وفي الإنجليزية استخدم أمثلة لغوية مناسبة مع شرح عربي.

شروط الجودة:
1. لا تكرر الفكرة نفسها بين النقاط الخمس أو بين أسئلة الاختبار.
2. لا تخترع قاعدة أو معلومة أو نتيجة علمية. إذا لم تتأكد من جزئية، صرّح بحدود المعرفة بدلاً من التخمين.
3. اجعل الشرح كافياً للتعلم الذاتي، لكن قسّمه إلى فقرات قصيرة وواضحة.
4. اجعل الأمثلة والأسئلة متدرجة من الفهم إلى التطبيق، وتجنب الأسئلة الملتبسة.
5. لا تطلب من الطالبة كتابة شرح أو إجابة طويلة حتى تتمكن من متابعة الدرس.
6. أعد JSON صالحاً فقط، بلا Markdown أو نص خارجه، وبالبنية التالية حصراً:
{"points":[{"title":"...","recall":"...","answer":"...","explain":"...","example":"...","mistake":"...","whatif":"...","check":"...","test":[{"q":"...","a":"..."},{"q":"...","a":"..."}]}]}
يجب أن تحتوي points على خمس نقاط بالضبط، وأن تكون جميع الحقول النصية غير فارغة، وأن يحتوي test في كل نقطة على سؤالين على الأقل.`;
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.4, response_format: { type: "json_object" }, messages: [{ role: "system", content: "أنت معلم مساعد دقيق ولطيف. أعد JSON صالحاً فقط." }, { role: "user", content: prompt }] }) });
    let data;
    try { data = await r.json(); } catch {
      console.error("OpenAI returned a non-JSON response; status:", r.status);
      return reply(502, { error: "وصل رد غير مفهوم من خدمة الذكاء الاصطناعي. حاولي لاحقاً." });
    }
    if (!r.ok) {
      const code = data?.error?.code || data?.error?.type || "unknown";
      console.error("OpenAI request failed; status:", r.status, "code:", code);
      if (r.status === 401 || r.status === 403) return reply(502, { error: "مفتاح خدمة الذكاء الاصطناعي غير صالح أو لا يملك الصلاحية المطلوبة. يحتاج ولي الأمر إلى مراجعة إعدادات الخدمة في Netlify." });
      if (r.status === 429) return reply(429, { error: "وصلت خدمة الذكاء الاصطناعي إلى حد الاستخدام أو لا يتوفر رصيد كافٍ. يحتاج ولي الأمر إلى مراجعة حدود الاستخدام والفوترة." });
      if (r.status === 400) return reply(502, { error: "إعدادات طلب الذكاء الاصطناعي أو اسم النموذج تحتاج إلى مراجعة." });
      return reply(502, { error: "خدمة الذكاء الاصطناعي تواجه مشكلة مؤقتة. حاولي لاحقاً." });
    }
    let parsed;
    try {
      const raw = String(data.choices?.[0]?.message?.content || "").trim().replace(/^```(?:json)?\\s*/i, "").replace(/\\s*```$/, "");
      parsed = JSON.parse(raw);
    } catch {
      return reply(502, { error: "تعذر قراءة الدرس الذي أنشأه الذكاء الاصطناعي. أعيدي المحاولة." });
    }
    if (!Array.isArray(parsed.points) || parsed.points.length !== 5) return reply(502, { error: "الدرس الذي تم توليده غير مكتمل. أعيدي المحاولة." });
    const required = ["title", "recall", "answer", "explain", "example", "mistake", "whatif", "check"];
    for (const point of parsed.points) {
      if (!point || required.some((field) => typeof point[field] !== "string" || !point[field].trim()) ||
          !Array.isArray(point.test) || point.test.length < 2 ||
          point.test.some((q) => !q || typeof q.q !== "string" || !q.q.trim() || typeof q.a !== "string" || !q.a.trim())) {
        return reply(502, { error: "بعض أجزاء الدرس لم تكتمل. أعيدي التوليد للحصول على شرح وأسئلة كاملة." });
      }
    }
    return reply(200, { points: parsed.points });
  } catch { return reply(502, { error: "حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي." }); }
};
