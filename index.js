const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");

const client = new Client({
    authStrategy: new LocalAuth(),
    puppeteer: {
        headless: false,
        args: [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
            "--disable-accelerated-2d-canvas",
            "--no-first-run",
            "--no-zygote",
            "--disable-gpu"
        ]
    }
});

client.on("qr", qr => {
    console.log("📱 Scan this QR:");
    qrcode.generate(qr, { small: true });
});

client.on("authenticated", () => {
    console.log("🔐 Authenticated successfully!");
});

client.on("ready", () => {
    console.log("✅ WhatsApp Web client is ready!");
});

client.on("message", msg => {
    console.log(`📩 Message from ${JSON.stringify(msg, null, 2)}`);
});

client.initialize();
