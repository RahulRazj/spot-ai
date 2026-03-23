import { GoogleGenAI } from '@google/genai';
import { SYSTEM_INSTRUCTION, OUTPUT_JSON_SCHEMA } from '../common/systemInstruction.js';
import dotenv from 'dotenv';
dotenv.config();


const ai = new GoogleGenAI({
	apiKey: process.env.GEMINI_API_KEY
});

export async function getIntentFromQuery(userText) {
	try {
		const result = await ai.models.generateContent({
			model: 'gemini-3-flash-preview',
			contents: [
				{
					role: 'user',
					parts: [{ text: userText }]
				}
			],
			// Note: systemInstruction and generationConfig go inside this object
			systemInstruction: SYSTEM_INSTRUCTION,
			config: {
                systemInstruction: SYSTEM_INSTRUCTION,
				responseMimeType: 'application/json',
				responseSchema: OUTPUT_JSON_SCHEMA,
				temperature: 0.1 // Low temp for consistent JSON
			}
		});

		// Safety check: ensure we actually got a response
		if (!result || !result.text) {
			throw new Error('Empty response from Gemini API');
		}

        console.log('Raw Gemini Response:', result.text); // Debug log

		return JSON.parse(result.text);
	} catch (error) {
		// --- PROPER ERROR HANDLING ---

		// 1. Handle Rate Limits (429)
		if (error.status === 429) {
			console.error('AI Rate Limit Hit. Consider a short delay.');
			return { error: 'RATE_LIMIT', template_id: 'LB', params: {} }; // Fallback to a default
		}

		// 2. Handle JSON Parsing errors (if AI outputs bad formatting)
		if (error instanceof SyntaxError) {
			console.error('AI returned invalid JSON:', error.message);
			return { error: 'INVALID_JSON', template_id: 'LB', params: {} };
		}

		// 3. Handle Network/API Errors
		console.error('Gemini API Error:', error.message || error);

		// Return a safe fallback object so your Node app doesn't crash
		return {
			template_id: 'LB', // Default to Leaderboard
			params: {
				d1: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
				d2: new Date().toISOString().split('T')[0]
			},
			error: true
		};
	}
}
