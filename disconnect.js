const admin = require("firebase-admin");
const axios = require("axios");

// 🔑 Load Firebase key (Render will use ENV later)
const serviceAccount = JSON.parse(process.env.FIREBASE_KEY);

admin.initializeApp({
  credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

// 🔑 Replace these
const MERAKI_API_KEY = process.env.MERAKI_API_KEY;
const NETWORK_ID = process.env.NETWORK_ID;

async function disconnectUsers() {

  console.log("Checking users...");

  const now = Date.now();

  const snapshot = await db.collection("guest_users")
    .where("status", "==", "active")
    .get();

  for (const doc of snapshot.docs) {

    const user = doc.data();

    console.log("User:", user.mac);

    if (!user.mac || user.mac === "unknown") continue;

    const expireTime = user.startTime + (user.duration * 60 * 1000);

    if (now >= expireTime) {

      console.log("Disconnecting:", user.mac);

      try {

        await axios.put(
  `https://api.meraki.com/api/v1/networks/${NETWORK_ID}/clients/provision`,
  {
    mac: user.mac,
    devicePolicy: "Blocked"
  },
  {
    headers: {
      "X-Cisco-Meraki-API-Key": MERAKI_API_KEY,
      "Content-Type": "application/json"
    }
  }
);

        await doc.ref.update({
          status: "expired"
        });

        console.log("Disconnected:", user.mac);

      } catch (err) {
        console.error(err.response?.data || err.message);
      }
    }
  }
}

// Run every 1 min
setInterval(disconnectUsers, 60000);

// Run immediately
disconnectUsers();
