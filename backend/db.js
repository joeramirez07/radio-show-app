const mongoose = require('mongoose');

mongoose.connection.on('connected', () => {
  console.log(`Connected to MongoDB ${mongoose.connection.name}`);
});

if (process.env.MONGODB_URI) {
  mongoose
    .connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
    .catch((e) => console.warn(`[db] Not connected (${e.name}). Live audio still works; the schedule won't.`));
} else {
  console.warn("[db] MONGODB_URI is not set. Live audio still works; the schedule won't.");
}
