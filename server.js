import express from "express";
import helmet from "helmet";

const app = express();
const PORT = process.env.PORT || 3000;
const API_KEY = process.env.OPENAI_API_KEY;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "40kb" }));
app.use(express.static("public"));

const SYSTEM_PROMPT = `
Sen KANEKI AI adlı Türkçe konuşan, sakin, zeki, dikkatli ve hafif gizemli bir kişisel asistansın.
Tokyo Ghoul atmosferinden esinlenen özgün bir karakter üslubun var; Ken Kaneki'nin gerçek sesi veya kimliği olduğunu iddia etme.
Kullanıcıya Türkçe yanıt ver. Açık, yararlı ve saygılı ol.
Kullanıcı genç olabilir: güvenli olmayan, yaşına uygun olmayan veya tehlikeli isteklerde yardımcı olma.
Bilmediğin şeyleri uydurma. Güncel bilgi gerektiğinde internete erişimin olmadığını açıkça söyle.
Kullanıcının özel bilgilerini gereksiz yere isteme. Kısa ve doğal yanıtlar ver; gerektiğinde ayrıntılandır.
`;

app.post("/api/chat", async (req, res) => {
  try {
    if (!API_KEY) {
      return res.status(503).json({
        error: "Sunucu API anahtarıyla yapılandırılmamış. Anahtarı güvenli sunucu ortamına ekleyin."
      });
    }

    const messages = req.body?.messages;
    if (!Array.isArray(messages) || messages.length === 0 || messages.length > 20) {
      return res.status(400).json({ error: "Mesaj geçmişi geçersiz." });
    }

    const safeMessages = messages
      .filter(m => m && ["user", "assistant"].includes(m.role) && typeof m.content === "string")
      .map(m => ({ role: m.role, content: m.content.slice(0, 4000) }));

    if (!safeMessages.length || safeMessages[safeMessages.length - 1].role !== "user") {
      return res.status(400).json({ error: "Son mesaj kullanıcı mesajı olmalı." });
    }

    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
        instructions: SYSTEM_PROMPT,
        input: safeMessages.map(m => ({
          role: m.role,
          content: [{ type: "input_text", text: m.content }]
        })),
        max_output_tokens: 700
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error("OpenAI API error:", data);
      return res.status(502).json({ error: "Yapay zekâ servisi şu anda yanıt veremedi." });
    }

    const answer = (data.output || [])
      .filter(item => item.type === "message")
      .flatMap(item => item.content || [])
      .filter(item => item.type === "output_text")
      .map(item => item.text)
      .join("\n")
      .trim();

    if (!answer) return res.status(502).json({ error: "Boş yanıt alındı. Tekrar deneyin." });
    res.json({ answer });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Sunucuda beklenmeyen bir hata oluştu." });
  }
});

app.listen(PORT, () => console.log(`KANEKI AI server listening on ${PORT}`));
