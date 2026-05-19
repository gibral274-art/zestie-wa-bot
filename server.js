require('dotenv').config();
const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const { OpenAI } = require('openai');
const fs = require('fs'); // Tambahan untuk mengelola file audio

// Inisialisasi OpenAI
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
});

// Inisialisasi WhatsApp Client
const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        args: ['--no-sandbox']
    }
});

client.on('qr', (qr) => {
    console.log('SCAN BARCODE INI PAKAI WHATSAPP KAMU:');
    qrcode.generate(qr, { small: true });
});

client.on('ready', () => {
    console.log('🔥 BOT ZESTIE AI SUDAH AKTIF (SUPPORT TEKS & VN)! 🔥');
});

const chatHistory = {};

client.on('message', async (msg) => {
    const sender = msg.from;
    
    if (msg.isStatus) return;
    if (sender.includes('@g.us')) return;

    let userMessage = msg.body;

    // 🚀 LOGIKA MENANGKAP VOICE NOTE 🚀
    if (msg.hasMedia && (msg.type === 'ptt' || msg.type === 'audio')) {
        try {
            console.log(`🎧 Sedang memproses Voice Note dari ${sender}...`);
            const media = await msg.downloadMedia();
            
            // Simpan audio sementara
            const filename = `temp_${sender.replace(/\D/g, '')}.ogg`;
            fs.writeFileSync(filename, media.data, 'base64');

            // Suruh OpenAI Whisper dengerin dan ubah ke teks (Otomatis deteksi semua bahasa)
            const transcription = await openai.audio.transcriptions.create({
                file: fs.createReadStream(filename),
                model: "whisper-1",
            });

            // Timpa pesan user yang tadinya kosong dengan teks hasil transkripsi
            userMessage = transcription.text;
            console.log(`🗣️ Hasil tangkapan VN: "${userMessage}"`);

            // Hapus file audio sementara agar memori laptop tidak penuh
            fs.unlinkSync(filename);
            
        } catch (error) {
            console.error('Error saat memproses Voice Note:', error);
            msg.reply("Waduh, Zestie kurang jelas dengar suaranya. Boleh diketik aja nggak Kak?");
            return;
        }
    }

    // Jika pesan kosong (misal orang ngirim stiker/gambar), abaikan dulu
    if (!userMessage) return;

    console.log(`📩 Pesan masuk dari ${sender}: ${userMessage}`);

    // System Prompt (Kepribadian Bot)
    if (!chatHistory[sender]) {
        chatHistory[sender] = [
            { 
                role: "system", 
                content: `Kamu adalah CS cerdas bernama Zestie AI. Tugasmu membalas pertanyaan klien mengenai jasa pembuatan AI Automation. Bicaralah dengan profesional, ramah, dan santai. Harga pembuatan bot mulai dari Rp 500.000 (setup) dan Rp 150.000/bulan (maintenance). Arahkan klien untuk mengatur jadwal Google Meet dengan Bos Gibral jika tertarik.`
            }
        ];
    }

    chatHistory[sender].push({ role: "user", content: userMessage });

    try {
        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: chatHistory[sender],
            max_tokens: 200,
            temperature: 0.7,
        });

        const aiResponse = completion.choices[0].message.content;

        chatHistory[sender].push({ role: "assistant", content: aiResponse });
        msg.reply(aiResponse);

    } catch (error) {
        console.error('Error dari OpenAI:', error);
    }
});

client.initialize();