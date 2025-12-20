
const { Client, LocalAuth } = require("whatsapp-web.js");
const qrcode = require("qrcode-terminal");
const axios = require("axios");
const fs = require("fs");
const path = require("path");
const { type } = require("os");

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

client.on("message", async (msg) => {
    if (msg.from == "status@broadcast") {
        return;
    }

    // const contact = await msg.getContact();
    // const number = contact.number || null;
    // const pushName = contact.pushname || contact.name || "Unknown";


    const downloadDir = path.join(__dirname, "downloads");
    if (!fs.existsSync(downloadDir)) {
        fs.mkdirSync(downloadDir);
    }

    const final_data = await getData(msg);
    // If it has media (image/video/audio/document)
    if (msg.hasMedia) {
        const media = await msg.downloadMedia();

        // save image locally (example: ./downloads/<id>.jpg)
        const filename = `${msg.id.id}.${media.mimetype.split("/")[1]}`;
        fs.writeFileSync("downloads/" + filename, media.data, "base64");

        const data = {
            from: msg.from,
            body: "[MEDIA]",
            mimetype: media.mimetype,
            filename: filename,
            timestamp: msg.timestamp,
            isGroup: msg.from.endsWith("@g.us"),
            hasMedia: true,
            base64: media.data
        };

        console.log(`📩 Message from ${JSON.stringify(msg, null, 2)}`);

        console.log("📱 Contact Number:", number);
        console.log("📛 Name:", pushName);
        try {
            await axios.post("http://127.0.0.1:5000/webhook/messages", data);
            console.log("✅ Message sent to Flask server\n");
        } catch (err) {
            console.error("❌ Error sending to Flask:", err.message);
        }

    }
    else {
        console.log(`📩 Message from ${JSON.stringify(msg, null, 2)}`);
        console.log(`📩 Message from ${JSON.stringify(final_data, null, 2)}`);

        // console.log("📱 Contact Number:", number);
        // console.log("📛 Name:", pushName);

        // send to Flask
        try {
            await axios.post("http://127.0.0.1:5000/webhook/messages", final_data);
            console.log("✅ Message sent to Flask server\n");

        } catch (err) {
            console.error("❌ Error sending to Flask:", err.message);
        }
    }
});

async function getData(data){
    // const contact = await data.getContact();

    // const name = contact.pushname || contact.name || "Unknown";
    // const mobile_number = contact.number || (data.from.split('@')[0]) || null;
    const mobile_number = data.from.split('@')[0];
    const name = data._data.notifyName;
    const whatsapp_id = data.id.remote;
    const final_data = {
        mobile_number: mobile_number,
        name: name,
        whatsapp_id: whatsapp_id,
        isGroup: data.from.endsWith("@g.us"),
        message_type: data.type,
        author: data.author,
        body: await processIncomingMessage(data, client),
        type: "seller_post"

    }

    return final_data;
}
async function processIncomingMessage(message, client) {
    if (["image", "video"].includes(message.type)) {
        // handle media message
        const mediaData = await handleMediaMessage(message, client);
        return { messageType: "media", mediaData };
    }

    // handle text message
    const parsedData = parseMessageBody(message.body);
    return { messageType: "text", parsedData };
}


function parseMessageBody(body) {
    const result = {
        product: null,
        product_type: null,
        product_description: null,
        price: null,
        location: null,
        hasMedia: null
    };

    // mapping table → flexible matching
    const keyMap = {
        "product": "product",
        "product name": "product",
        "name": "product",

        "product_type": "product_type",
        "product type": "product_type",
        "type": "product_type",

        "product_description": "product_description",
        "product description": "product_description",
        "description": "product_description",
        "details": "product_description",

        "price": "price",
        "cost": "price",
        "amount": "price",

        "location": "location",
        "address": "location",
        "place": "location",

        "hasmedia": "hasMedia",
        "media": "hasMedia",
        "image": "hasMedia",
        "images": "hasMedia",
        "video": "hasMedia"
    };

    // Split lines
    const lines = body.split(/\n|,/g);

    lines.forEach(line => {
        let clean = line.trim();
        if (!clean) return;

        // Accept "Key: value" or "Key - value" or "Key = value"
        let [key, value] = clean.split(/:|=|-/);

        if (!key || !value) return;

        key = key.trim().toLowerCase();
        value = value.trim();

        // convert numbers
        if (!isNaN(value)) value = Number(value);

        // map to known keys
        const mapped = keyMap[key];

        if (mapped) {
            result[mapped] = value;
        }
    });

    return result;
}

async function handleMediaMessage(message, client) {
    // Check if it's media message
    if (!["image", "video"].includes(message.type)) return null;

    try {
        const media = await message.downloadMedia(); // base64 media from whatsapp-web.js

        return {
            type: message.type,
            mimeType: media.mimetype,
            size: media.data.length,
            fileExtension: media.mimetype.split("/")[1],
            base64: media.data,                    // send to flask for saving
            caption: message.caption || null
        };

    } catch (err) {
        console.error("Media Parsing Error:", err);
        return null;
    }
}



client.initialize();