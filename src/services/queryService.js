import { getIntentFromQuery } from './genAIService.js';
import { SQL_TEMPLATES } from '../common/sqlTemplates.js';
import { pool } from './db.js';

export const processQuery = async userText => {
	try {
		// 1. GET INTENT FROM GEMINI
		// This already has its own catch block, so we check for the error property it returns
		const intent = await getIntentFromQuery(userText);

		if (!intent || intent.error) {
			throw new Error(`AI Extraction failed: ${intent.message || 'Unknown AI error'}`);
		}

		// 2. MAP TO SQL TEMPLATE
		const templateGenerator = SQL_TEMPLATES[intent.template_id];
		if (!templateGenerator) {
			console.error(`[Router Error] Invalid template_id: ${intent.template_id}`);
			throw new Error(`I'm not sure how to process that specific request yet.`);
		}

		// --- SECURITY & VALIDATION GATE ---
		const allowedColumns = ['artist', 'trackName', 'album'];
		const targetColumn = allowedColumns.includes(intent.target_column) ? intent.target_column : 'trackName'; // Fallback to safe default

		const { text: sql, values: queryParams } = templateGenerator({
			...intent.params,
			target_column: targetColumn,
			limit: Math.min(intent.limit || 10, 50) // Cap limit to 50 for RAM safety
		});

		// 3. EXECUTE WITH TIMEOUT
		// On a 1GB server, long-running queries can hang the event loop.
		const client = await pool.connect();
		try {
			// Set a local statement timeout for this specific query (e.g., 5 seconds)
			await client.query('SET statement_timeout = 5000');

			const dbResult = await client.query(sql, queryParams);

			if (dbResult.rows.length === 0) {
				return {
					success: true,
					message: "I found your history, but there's no data for that specific time or artist.",
					data: []
				};
			}

			return {
				success: true,
				queryType: intent.template_id,
				data: dbResult.rows,
				count: dbResult.rowCount
			};
		} finally {
			client.release(); // ALWAYS release the client back to the pool
		}
	} catch (error) {
		// --- CENTRALIZED ERROR LOGGING ---
		console.error(`[ProcessQuery Error]: ${error.message}`);

		// Return a structured error object instead of throwing
		// This allows your frontend/route to show a friendly message
		return {
			success: false,
			error: error.message,
			friendlyMessage: 'Something went wrong while checking your Spotify stats. Mind trying again in a moment?'
		};
	}
};
