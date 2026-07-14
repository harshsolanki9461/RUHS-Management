require('dotenv').config();
const express = require('express');
const http = require('http');
const cors = require('cors');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const { initSocket } = require('./sockets/socketHandler');

const departmentRoutes = require('./routes/departmentRoutes');
const queueRoutes = require('./routes/queueRoutes');
const inventoryRoutes = require('./routes/inventoryRoutes');
const doctorRoutes = require('./routes/doctorRoutes');

const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: process.env.CLIENT_URL || 'http://localhost:5173' }
});
initSocket(io);

app.use(cors());
app.use(express.json());

app.use('/api/departments', departmentRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/doctors', doctorRoutes);

app.get('/', (req, res) => res.send('Hospital Management System API is running'));

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    const connected = await connectDB();
    if (!connected) {
      console.warn('Starting in demo mode so the UI can load seeded data without MongoDB.');
    }
    server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}

startServer();
