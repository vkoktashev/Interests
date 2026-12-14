export interface IUnwatchedEpisode {
	tmdb_id: number;
	tmdb_episode_number: number;
	tmdb_name: string;
	tmdb_release_date?: string;
	tmdb_runtime: number;
}

export interface IUnwatchedSeason {
	tmdb_id: number;
	tmdb_name: string;
	tmdb_season_number: number;
	total_episodes_count?: number;
	episodes: IUnwatchedEpisode[];
}

export interface IUnwatchedShow {
	tmdb_id: number;
	tmdb_name: string;
	tmdb_poster_path?: string;
	tmdb_status?: string;
	tmdb_episode_runtime: number;
	total_episodes_count: number;
	watched_episodes_count: number;
	seasons: IUnwatchedSeason[];
}

export interface ISetEpisodesPayload {
	episodes: Array<{
		tmdb_id: number;
		score: number;
	}>;
}
