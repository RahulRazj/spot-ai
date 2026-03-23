import { processQuery } from '../services/queryService.js';

export const handleQuery = async (req, res) => {
	try {
		const { query } = req.body || {};

		if (!query) {
			return res.status(400).json({ error: 'Query is required' });
		}

		const result = await processQuery(query);
		console.log('Query Result:', result); // Debug log
		res.json(result);
	} catch (error) {
		res.status(500).json({ error: error.message });
	}
};
