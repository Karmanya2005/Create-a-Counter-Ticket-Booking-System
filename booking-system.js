const express = require("express");
const { createClient } = require("redis");

const app = express();
app.use(express.json());

const client = createClient();

client.connect();

const TOTAL_SEATS = 100;

// initialize seats in redis
async function initializeSeats() {
  const exists = await client.exists("remaining_seats");
  if (!exists) {
    await client.set("remaining_seats", TOTAL_SEATS);
  }
}

initializeSeats();

// booking endpoint
app.post("/api/book", async (req, res) => {
  try {

    // seat locking
    const lock = await client.set("lock", "true", {
      NX: true,
      PX: 3000
    });

    if (!lock) {
      return res.status(429).json({
        success: false,
        message: "Another booking in progress"
      });
    }

    let remaining = await client.get("remaining_seats");

    if (remaining <= 0) {
      await client.del("lock");
      return res.json({
        success: false,
        message: "Sold out"
      });
    }

    remaining = remaining - 1;

    await client.set("remaining_seats", remaining);

    await client.del("lock");

    res.json({
      success: true,
      bookingId: Date.now(),
      remaining: remaining
    });

  } catch (error) {
    res.status(500).json({ error: "Server error" });
  }
});

app.listen(3000, () => {
  console.log("Booking system running on port 3000");
});