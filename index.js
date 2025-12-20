const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const axios = require("axios");
const fs = require("fs");
const path = require("path");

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

client.on("message", async(msg) => {
    const downloadDir = path.join(__dirname, "downloads");
    if (!fs.existsSync(downloadDir)) {
    fs.mkdirSync(downloadDir);
    }
    let data = {
            from: msg.from,
            
            timestamp: msg.timestamp,
            isGroup: msg.from.endsWith("@g.us"),
        };
    // If it has media (image/video/audio/document)
    if (msg.hasMedia) {
        const media = await msg.downloadMedia();
        
        // save image locally (example: ./downloads/<id>.jpg)
        const filename = `${msg.id.id}.${media.mimetype.split("/")[1]}`;
        fs.writeFileSync("downloads/"+filename, media.data, "base64");
        
        data = {
            body: "[MEDIA]",
            filename: filename,
            mimetype: media.mimetype,
            hasMedia: true,
            base64: media.data 
        };
        
        console.log(`📩 Message from media  ${JSON.stringify(msg, null, 2)}`);
        try {
            await axios.post("http://127.0.0.1:5000/webhook/messages", data);
            console.log("✅ Message sent to Flask server\n");
        } catch (err) {
            console.error("❌ Error sending to Flask:", err.message);
        }

    }
    else{
        console.log(`📩 Message from ${JSON.stringify(msg, null, 2)}`);
        // console.log(`📩 Message from non-media ${JSON.stringify(data, null, 2)}`);


        // send to Flask
        try {
            await axios.post("http://127.0.0.1:5000/webhook/messages", msg);
            console.log("✅ Message sent to Flask server\n");
        } catch (err) {
            console.error("❌ Error sending to Flask:", err.message);
        }
    }
});

client.initialize();
