import mongoose from "mongoose";
const userSchema = new mongoose.Schema({
  name: { type: String },
  email: { type: String, index: true, sparse: true }
}, {
  timestamps: true
});

export const User = mongoose.model("User", userSchema);