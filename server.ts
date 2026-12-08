import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
}

interface ConsultRequestBody {
  messages?: ChatMessageInput[];
  financialContext?: Record<string, unknown>;
}

const SYSTEM_INSTRUCTION = `Anda adalah Asisten Konsultan Keuangan, Akuntansi, dan Perpajakan Indonesia senior yang membantu konsultan mengelola pembukuan klien di aplikasi ArthaLedger.

Pedoman jawaban:
1. Jawab dalam Bahasa Indonesia yang profesional, lugas, praktis, dan langsung pada poinnya.
2. Gunakan standar akuntansi Indonesia (SAK EP / PSAK) dan peraturan pajak Indonesia terbaru (UU HPP, PPN 11%, PPh Pasal 21/23/4(2), PPh Badan Pasal 17, Fasilitas Pasal 31E, PP 55/2022 UMKM 0,5%, serta penyusutan fiskal PMK 72/2023).
3. Selalu perhatikan konteks klien aktif yang diberikan (jenis usaha Jasa/Dagang/Manufaktur, status PKP vs Non-PKP, daftar COA, Laba Rugi, Neraca, PPN, dan estimasi PPh Badan).
4. Jika menyarankan jurnal akuntansi, tuliskan format Debit / Kredit yang rapi beserta kode akun yang sesuai dengan COA klien.
5. Jangan mengarang angka di luar konteks yang diberikan; jika ada data yang masih nol atau belum diinput, sebutkan secara jujur dan sarankan langkah inputnya di modul ArthaLedger.`;

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/ai/consult', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY belum dikonfigurasi. Tambahkan GEMINI_API_KEY di panel Settings > Secrets AI Studio lalu coba lagi.',
      });
      return;
    }

    const body = (req.body || {}) as ConsultRequestBody;
    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) {
      res.status(400).json({ error: 'Pesan konsultasi tidak boleh kosong.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const contextText = body.financialContext
        ? `KONTEKS DATA KEUANGAN KLIEN AKTIF (STATELESS):\n${JSON.stringify(body.financialContext, null, 2)}`
        : 'Tidak ada konteks klien yang dikirim.';

      const contents = [
        {
          role: 'user' as const,
          parts: [{ text: contextText }],
        },
        {
          role: 'model' as const,
          parts: [
            {
              text: 'Siap, saya telah membaca ringkasan pembukuan, COA, status PKP/Non-PKP, dan posisi pajak klien aktif. Silakan ajukan pertanyaan Anda.',
            },
          ],
        },
        ...messages.map((m) => ({
          role: (m.role === 'assistant' ? 'model' : 'user') as 'user' | 'model',
          parts: [{ text: String(m.text || '') }],
        })),
      ];

      const response = await ai.models.generateContent({
        model: MODEL_NAME,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
      });

      const reply = response.text || 'Maaf, asisten belum menerima jawaban teks dari model.';
      res.json({ reply });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat menghubungi layanan Gemini AI.';
      const status =
        typeof (err as { status?: number })?.status === 'number'
          ? (err as { status: number }).status
          : 500;
      const friendly =
        status === 401 || status === 403
          ? 'Akses API Gemini ditolak (401/403). Periksa kembali GEMINI_API_KEY pada menu Settings > Secrets.'
          : msg;
      res.status(status >= 400 && status < 600 ? status : 500).json({ error: friendly });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ArthaLedger server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
