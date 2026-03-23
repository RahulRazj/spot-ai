import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import queryRoutes from './routes/queryRoutes.js';

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.use('/query', queryRoutes);

app.get('/', (req, res) => {
	res.send('Server is running');
});

app.listen(port, () => {
	console.log(`Server is running on port ${port}`);
});
