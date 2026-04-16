require("dotenv").config();
const app = require("./app");
const { init: initSocket } = require("./config/socket");

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

initSocket(server);

console.log("Socket.IO initialized for real-time features");

module.exports = server;