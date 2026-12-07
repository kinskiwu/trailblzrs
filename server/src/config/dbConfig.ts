import mongoose from 'mongoose';

export const connectDB = async (uri: string) => {
  await mongoose.connect(uri);
  console.log('MongoDB connected successfully...');
  return mongoose.connection;
};
