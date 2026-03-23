/**
 * Spotify SQL Template Registry
 * Optimized for PostgreSQL 14+
 * * Note: Ensure you have indexes on "playedAt", "artist", and "trackName"
 * to keep memory usage low on 1GB RAM.
 */

export const SQL_TEMPLATES = {
	// 1. LEADERBOARD (LB): Top tracks, artists, or albums
	LB: params => {
		const target = params.target_column || 'trackName';
		return {
			text: `
      SELECT "${target}", artist, COUNT(*) as plays
      FROM playback_history
      WHERE "playedAt" BETWEEN $1 AND $2
        AND "playedAt"::time BETWEEN ($3 || ':00')::time AND ($4 || ':59')::time
        ${
			params.artist_filter
				? `AND EXISTS (
              SELECT 1 FROM unnest(string_to_array(artist, ',')) AS a
              WHERE TRIM(a) ILIKE '%' || $6 || '%'
            )`
				: ''
		}
      GROUP BY "${target}", artist
      ORDER BY plays DESC
      LIMIT $5;
    `,
			values: [params.d1, params.d2, params.hour_start || 0, params.hour_end || 23, params.limit || 10, ...(params.artist_filter ? [params.artist_filter] : [])]
		};
	},

	// 2. TREND SHIFT (TS): Comparative Growth (Now vs Past)
	TS: params => {
		return {
			text: `
      WITH current_period AS (
        SELECT artist, COUNT(*) as counts 
        FROM playback_history 
        WHERE "playedAt" BETWEEN $1 AND $2
        ${
			params.artist_filter
				? `AND EXISTS (
              SELECT 1 FROM unnest(string_to_array(artist, ',')) AS a
              WHERE TRIM(a) ILIKE '%' || $5 || '%'
            )`
				: ''
		}
        GROUP BY artist
      ),
      past_period AS (
        SELECT artist, COUNT(*) as counts 
        FROM playback_history 
        WHERE "playedAt" BETWEEN $3 AND $4
        ${
			params.artist_filter
				? `AND EXISTS (
              SELECT 1 FROM unnest(string_to_array(artist, ',')) AS a
              WHERE TRIM(a) ILIKE '%' || $5 || '%'
            )`
				: ''
		}
        GROUP BY artist
      )
      SELECT 
        curr.artist, 
        curr.counts as current_plays, 
        COALESCE(past.counts, 0) as past_plays,
        (curr.counts - COALESCE(past.counts, 0)) as delta
      FROM current_period curr
      LEFT JOIN past_period past ON curr.artist = past.artist
      ORDER BY delta DESC
      LIMIT $6;
    `,
			values: [params.d1, params.d2, params.comp_d1, params.comp_d2, ...(params.artist_filter ? [params.artist_filter] : []), params.limit || 5]
		};
	},

	// 3. STREAKS (ST): Gaps and Islands for Daily Consistency
	ST: params => {
		return {
			text: `
      WITH daily_plays AS (
        SELECT DISTINCT artist, DATE_TRUNC('day', "playedAt") as play_date
        FROM playback_history
        ${
			params.artist_filter
				? `WHERE EXISTS (
              SELECT 1 FROM unnest(string_to_array(artist, ',')) AS a
              WHERE TRIM(a) ILIKE '%' || $1::text || '%'
            )`
				: ''
		}
      ),
      grouped_streaks AS (
        SELECT artist, play_date,
               play_date - (ROW_NUMBER() OVER (PARTITION BY artist ORDER BY play_date) * INTERVAL '1 day') as streak_group
        FROM daily_plays
      ),
      streak_counts AS (
        SELECT artist, COUNT(*) as streak_length, MIN(play_date) as start_date, MAX(play_date) as end_date
        FROM grouped_streaks
        GROUP BY artist, streak_group
      )
      SELECT artist, streak_length, start_date, end_date
      FROM streak_counts
      ORDER BY streak_length DESC
      LIMIT $${params.artist_filter ? 2 : 1};
    `,
			values: [...(params.artist_filter ? [params.artist_filter] : []), params.limit || 10]
		};
	},

	// 4. PEAK FINDER (PF): Identifying spikes in activity
	PF: params => {
		return {
			text: `
        SELECT DATE_TRUNC('day', "playedAt") as peak_day, COUNT(*) as daily_plays
        FROM playback_history
        WHERE "playedAt" BETWEEN $1 AND $2
        GROUP BY peak_day
        ORDER BY daily_plays DESC
        LIMIT 1;
      `,
			values: [params.d1, params.d2]
		};
	},

	// 5. DISCOVERY (DC): Finding first-time entries
	DC: params => {
		return {
			text: `
      SELECT artist, MIN("playedAt") as first_heard
      FROM playback_history
      ${
			params.artist_filter
				? `WHERE EXISTS (
              SELECT 1 FROM unnest(string_to_array(artist, ',')) AS a
              WHERE TRIM(a) ILIKE '%' || $3 || '%'
            )`
				: ''
		}
      GROUP BY artist
      HAVING MIN("playedAt") BETWEEN $1 AND $2
      ORDER BY first_heard DESC
      LIMIT $4;
    `,
			values: [params.d1, params.d2, ...(params.artist_filter ? [params.artist_filter] : []), params.limit || 10]
		};
	},
	SDP_EXT: params => {
		return {
			text: `
      WITH expanded AS (
        SELECT 
          TRIM(a) AS artist,
          DATE_TRUNC('day', "playedAt") AS play_date,
          duration_ms
        FROM playback_history,
             unnest(string_to_array(artist, ',')) AS a
        WHERE "playedAt" BETWEEN $1 AND $2
          AND "playedAt"::time BETWEEN ($3 || ':00')::time AND ($4 || ':59')::time
          ${params.artist_filter ? `AND TRIM(a) ILIKE '%' || $6::text || '%'` : ''}
      ),
      daily_counts AS (
        SELECT 
          artist,
          play_date,
          COUNT(*) AS total_tracks,
          SUM(duration_ms) AS total_duration_ms
        FROM expanded
        GROUP BY artist, play_date
      ),
      ranked_days AS (
        SELECT *,
               ROW_NUMBER() OVER (PARTITION BY artist ORDER BY total_tracks DESC) AS rn
        FROM daily_counts
      )
      SELECT 
        artist,
        play_date AS peak_day,
        total_tracks,
        total_duration_ms,
        ROUND(total_duration_ms / 60000.0, 2) AS total_minutes
      FROM ranked_days
      WHERE rn = 1
      ORDER BY total_tracks DESC
      LIMIT $5;
    `,
			values: [params.d1, params.d2, params.hour_start || 0, params.hour_end || 23, params.limit || 10, ...(params.artist_filter ? [params.artist_filter] : [])]
		};
	}
};
