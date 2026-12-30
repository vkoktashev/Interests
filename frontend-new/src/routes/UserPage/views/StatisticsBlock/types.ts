export interface IGenreStat {
	name: string | null;
	spent_time_percent: number;
}

export interface IGenreScore {
	name: string;
	count: number;
	average: number;
}

export interface IMediaRecord {
	kind: 'game_hours' | 'movie_minutes' | 'show_minutes' | 'oldest' | 'movie_views';
	type: 'game' | 'movie' | 'show';
	id: string | number;
	title: string;
	poster: string;
	value: number;
}

export interface IYearStat {
	year: number | null;
	count: number;
}

export interface ICategoryStats {
	count: number;
	total_spent_time: number;
	genres: IGenreStat[];
	genre_scores?: IGenreScore[];
	years: IYearStat[];
	season_years?: IYearStat[];
}

export type IPersonalityScoreStat =
	| {id: number, name: string, likes: number}
	| {id: number, name: string, points: number};

export interface IStatusFunnelCategory {
	planned: number;
	in_progress: number;
	completed: number;
	dropped: number;
}

export interface IStatusFunnel {
	games: IStatusFunnelCategory;
	movies: IStatusFunnelCategory;
	shows: IStatusFunnelCategory;
}

export interface IScoreComparison {
	type: 'game' | 'movie' | 'show';
	id: string | number;
	title: string;
	score: number;
	public_score: number;
}

export interface IScoreDistributionItem {
	score: number;
	count: number;
}

export interface IScoreCategoryStats {
	average: number;
	distribution: IScoreDistributionItem[];
}

export interface IScoresStats {
	overall_average: number;
	games: IScoreCategoryStats;
	movies: IScoreCategoryStats;
	shows: IScoreCategoryStats;
}

export interface IActivityDay {
	date: string;
	count: number;
}

export interface IActivityStats {
	days: IActivityDay[];
	period: {
		start: string;
		end: string;
	};
	total_events: number;
	active_days: number;
	streak: {
		current: number;
		longest: number;
	};
}

export interface IBacklogCounts {
	games: number;
	movies: number;
	shows: number;
	total: number;
}

export interface IBacklogAverageAge {
	games: number;
	movies: number;
	shows: number;
	overall: number;
}

export interface IBacklogEstimatedHours {
	games: number;
	movies: number;
	shows: number;
	total: number;
}

export interface IBacklogStats {
	counts: IBacklogCounts;
	average_age_days: IBacklogAverageAge;
	estimated_hours_to_close: IBacklogEstimatedHours;
}

export interface IUserStats {
	genre_minimum?: number;
	records?: IMediaRecord[];
	games?: ICategoryStats;
	movies?: ICategoryStats;
	episodes?: ICategoryStats;
	top_actors?: IPersonalityScoreStat[];
	top_directors?: IPersonalityScoreStat[];
	top_developers?: IPersonalityScoreStat[];
	status_funnel?: IStatusFunnel;
	scores?: IScoresStats;
	backlog?: IBacklogStats;
	activity?: IActivityStats;
}
