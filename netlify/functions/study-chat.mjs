const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
export default async (request) => {
  if (request.method !== "POST") return reply(405, { error: "طريقة الطلب غير مدعومة." });
  const key = process.env.OPENAI_API_KEY;
  if (!key) return reply(503, { error: "خدمة الذكاء الاصطناعي غير مهيأة بعد. يجب على ولي الأمر إعدادها في Netlify." });
  let input; try { input = await request.json(); } catch { return reply(400, { error: "الرسالة غير صالحة." }); }
  const message = typeof input?.message === "string" ? input.message.trim().slice(0, 3000) : "";
  if (!message) return reply(400, { error: "اكتبي سؤالاً أولاً." });
  const context = [input.subject, input.unit, input.lesson].filter(x => typeof x === "string").join(" / ").slice(0, 400);
  try {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.5, max_tokens: 700, messages: [{ role: "system", content: `أنت رفيق مذاكرة عربي لطالبة صغيرة. اشرح ببساطة وبخطوات قصيرة، ولا تخترع معلومات عن كتابها. سياق الدرس المختار: ${context || "غير محدد"}. شجّع الفهم ولا تطلب بيانات شخصية.` }, { role: "user", content: message }] }) });
    const data = await r.json();
    if (!r.ok) return reply(502, { error: "تعذر الحصول على رد من خدمة الذكاء الاصطناعي." });
    return reply(200, { answer: data.choices?.[0]?.message?.content || "لم يصل رد واضح." });
  } catch { return reply(502, { error: "حدث خطأ في الاتصال. حاولي مرة أخرى." }); }
};
