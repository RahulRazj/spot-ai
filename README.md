# Spot AI

A natural language query interface for Spotify data analysis powered by Google Gemini AI. Ask questions about your listening habits in plain English, and the system translates them into SQL queries.

## Features

- **Natural Language Processing**: Convert user queries to structured data requests using Google Gemini
- **SQL Template System**: Pre-defined SQL templates for common analysis patterns:
    - **LB** (Leaderboard): Top songs, artists, albums
    - **TS** (Trend Shift): Compare listening patterns over time
    - **ST** (Streaks): Consecutive daily listening counts
    - **PF** (Peak Finder): Find highest activity points
    - **DC** (Discovery): Track first appearances in database
- **PostgreSQL Integration**: Query Spotify data from a PostgreSQL database
- **Express REST API**: Simple HTTP endpoints for querying
- **Error Handling**: Graceful fallbacks and detailed error messages
- **Hot Reload**: Nodemon support for development

## Tech Stack

- **Runtime**: Node.js (ES Modules)
- **Framework**: Express.js
- **Database**: PostgreSQL
- **AI**: Google Generative AI (Gemini 3 Flash)
- **Configuration**: dotenv
- **Development**: Nodemon

## Installation

1. Clone the repository:

```bash
git clone <repository-url>
cd spot-ai
```

2. Install dependencies:

```bash
npm install
```

3. Configure environment variables (see Configuration section below)

## Configuration

Create a `.env` file in the project root with the following variables:

```env
# Google Gemini API Key
GEMINI_API_KEY=your_gemini_api_key_here

# PostgreSQL Database Connection
DB_USER=postgres
DB_HOST=localhost
DB_DATABASE=spotify_data
DB_PASSWORD=your_password
DB_PORT=5432

# Server Port
PORT=3000
```

See `.env.example` for a template.

## Running the Project

### Production

```bash
npm start
```

### Development (with auto-reload)

```bash
npm run dev
```

The server will start on the configured PORT (default: 3000).

## API Endpoints

### POST `/query`

Submit a natural language query about Spotify data.

**Request:**

```json
{
	"query": "What are my top 10 artists this month?"
}
```

**Response:**

```json
[
	{
		"artist": "The Weeknd",
		"play_count": 145
	}
	// ... additional results
]
```

## Project Structure

```
spot-ai/
├── src/
│   ├── index.js                 # Entry point, Express server
│   ├── common/
│   │   ├── systemInstruction.js # Gemini API system prompt
│   │   └── sqlTemplates.js      # SQL template definitions
│   ├── controllers/
│   │   └── queryController.js   # Request handlers
│   ├── routes/
│   │   └── queryRoutes.js       # Route definitions
│   └── services/
│       ├── db.js                # PostgreSQL connection pool
│       ├── genAIService.js      # Gemini AI integration
│       └── queryService.js      # Query processing logic
├── .env                         # Environment variables (git ignored)
├── .env.example                 # Environment template
├── package.json                 # Dependencies and scripts
└── README.md                    # This file
```

## How It Works

1. **User submits a query** via POST `/query` endpoint
2. **Gemini AI processes the query** to extract intent and parameters
3. **System maps to SQL template** (LB, TS, ST, PF, or DC)
4. **SQL query executes** against PostgreSQL
5. **Results return** to the user as JSON

## Development Notes

- The `systemInstruction.js` defines how Gemini interprets queries
- SQL templates use parameterized queries to prevent SQL injection
- Error handling includes fallbacks for API rate limits and malformed responses
- Use dotenv.config() early in index.js to ensure environment variables load before service imports

## Error Handling

The application gracefully handles:

- **Rate limits (429)**: Returns fallback response
- **Invalid JSON responses**: Logs and returns default template
- **Network errors**: Returns safe default with error flag
- **Database connection errors**: Logs detailed error info

## License

ISC
