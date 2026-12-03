import 'dotenv/config';
import { ChatMistralAI } from "@langchain/mistralai";

const model = new ChatMistralAI({
  apiKey: process.env.MISTRAL_API_KEY,
  model: "mistral-medium-latest",
  temperature: 0,
  maxTokens: 512,
  // configuration: {
  //   baseURL: "https://api.inceptionlabs.ai/v1",
  // },
});

const response = await model.invoke(
  "Reply with exactly: model is connected."
);

console.log(response.content);
