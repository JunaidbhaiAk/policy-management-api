import "dotenv/config";

if (!process.env.MONGO_URI) {
  console.error("MONGO_URI is missing. Set it in .env or in docker-compose.yml.");
  process.exit(1);
}

require("./app");
