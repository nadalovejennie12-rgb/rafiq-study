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
  const prompt = `أنشئ جلسة تعليمية عربية لطالبة في المرحلة الابتدائية. المادة: ${subject}. الوحدة: ${unit}. الدرس: ${lesson}. لا تدّعِ أن المحتوى مطابق حرفياً لكتاب غير مرفق. اشرح المفاهيم العامة المرتبطة بعنوان الدرس، وإذا كان العنوان غير كافٍ فاذكر ذلك بوضوح في الشرح. أعد JSON فقط بالشكل {"points":[{"title":"...","recall":"سؤال استرجاع","answer":"الإجابة","explain":"شرح مبسط ودقيق","example":"مثال مناسب للعمر","mistake":"خطأ شائع","whatif":"سؤال ماذا لو مع توضيح","check":"سؤال تحقق","test":[{"q":"سؤال اختبار","a":"الإجابة النموذجية"}]}]}. أنشئ 5 نقاط، ولكل نقطة سؤال اختبار واحد. لغة عربية واضحة ومناسبة للصف السادس، ولا تستخدم محتوى مخيفاً أو غير مناسب للأطفال.`;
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
    const parsed = JSON.parse(data.choices?.[0]?.message?.content || "{}");
    if (!Array.isArray(parsed.points) || !parsed.points.length) return reply(502, { error: "وصل محتوى غير مكتمل. حاولي مرة أخرى." });
    return reply(200, parsed);
  } catch { return reply(502, { error: "حدث خطأ أثناء الاتصال بخدمة الذكاء الاصطناعي." }); }
};
