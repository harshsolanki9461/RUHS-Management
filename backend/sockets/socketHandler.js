// Thin wrapper so any controller can grab the live `io` instance
// without passing it through every function call.
let ioInstance = null;

function initSocket(io) {
  ioInstance = io;
  io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);
    socket.on('disconnect', () => {
      console.log('Client disconnected:', socket.id);
    });
  });
}

function getIO() {
  if (!ioInstance) throw new Error('Socket.io not initialized yet');
  return ioInstance;
}

module.exports = { initSocket, getIO };
