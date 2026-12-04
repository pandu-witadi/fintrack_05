import mongoose from 'mongoose';
import { config } from './config.js';

const connectDb = async () => {
    try {
        await mongoose.connect(config.MONGODB_URI);
        console.log('MongoDB connected');
    } catch (err) {
        console.error('MongoDB connection error:', err);
        process.exit(1);
    }
};

const disconnectDb = async () => {
    try {
        await mongoose.disconnect();
        console.log('MongoDB disconnected');
    } catch (err) {
        console.error('MongoDB disconnect error:', err);
    }
};

export default {
    connectDb,
    disconnectDb,
};