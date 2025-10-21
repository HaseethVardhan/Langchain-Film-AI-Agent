import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiReponse.js";
import { User } from "../models/user.models.js";
import { Message } from "../models/message.models.js";
import { Conversation } from "../models/conversation.models.js";
import { reply } from "../services/agent.services.js";
import { getEmbeddings, search } from "../services/vector.services.js";
import {upsert} from "../services/vector.services.js";
import mongoose from "mongoose";

const newPrompt = asyncHandler(async (req, res) => {

  const {conversationId, userId, prompt} = req.body;
  const msg = await Message.create({
    user: new mongoose.Types.ObjectId(userId),
    conversation: new mongoose.Types.ObjectId(conversationId),
    role : "user",
    text: prompt,
  });

  const embeddedInput = await getEmbeddings(prompt);
  const vectorResInput = await upsert({
    id: msg._id,
    values: embeddedInput,
    metadata: {
      conversationId,
      userId,
      role: "user",
      createdAt: new Date().toISOString(),
    }
  })

  const matches = await search({embeddedInput, conversationId});
  const matchedIds = matches.map(m => m.id);
  const objectIds = matchedIds.map(id => {
    try { return new mongoose.Types.ObjectId(id); } catch (e) { return id; }
  });

  const docs = await Message.find({ _id: { $in: objectIds } }).lean();
  const docById = docs.reduce((acc, d) => { acc[d._id.toString()] = d; return acc; }, {});

  const contextPieces = matches
    .map(m => {
      const doc = docById[m.id];
      const content = doc ? doc.text : "";
      const role = (m.metadata && m.metadata.role) || (doc && doc.role) || "user";
      return { id: m.id, score: m.score, role, text: content };
    })
    .filter(p => p.text && p.text.trim().length > 0);

    const contextText = contextPieces
    .map(p => `${p.role.toUpperCase()}: ${p.text}`)
    .join("\n---\n");

  const finalPrompt = contextText
    ? `CONTEXT:\n${contextText}\n\nUSER:\n${prompt}`
    : `${prompt}`;

  // console.log(finalPrompt);
  const response = await reply(finalPrompt);

  const msgOutput = await Message.create({
    user: new mongoose.Types.ObjectId(userId),
    conversation: new mongoose.Types.ObjectId(conversationId),
    role : "assistant",
    text: response,
  });
  
  const embeddedOutput = await getEmbeddings(response);

  const vectorResOutput = await upsert({
    id: msgOutput._id,
    values: embeddedOutput,
    metadata: {
      conversationId,
      userId,
      role: "assistant",
      createdAt: new Date().toISOString(),
    }
  })


  return res.status(200).json(new ApiResponse(200, {response}, "Success"));
});

export { newPrompt };
