import React from "react";
import {formatEpisodeProgress} from 'shared/mediaProgress';
import ItemBlock from "./ItemBlock";

function ShowBlock({ shows }) {
	return (
		<ItemBlock
			items={shows?.map((show) => {
				const watchedEpisodes = Number(show.watched_episodes_count || 0);
				const totalEpisodes = Number(show.episodes_count || 0);

				return {
					key: String(show.tmdb_id),
					link: window.location.origin + "/show/" + show.tmdb_id,
					name: show.name,
					status: show.status,
					score: show.score,
					review: show.review,
					poster: show.poster,
					release_date: show.release_date,
					spent_time: show.spent_time,
					progress: formatEpisodeProgress(watchedEpisodes, totalEpisodes),
				};
			})}
			statuses={[
				{ id: "planned", label: "Буду смотреть" },
				{ id: "in_progress", label: "Смотрю" },
				{ id: "dropped", label: "Дропнул" },
				{ id: "completed", label: "Посмотрел" },
			]}
			fields={[
				{ label: "Ссылка", key: "link" },
				{ label: "Название", key: "name" },
				{ label: "Статус", key: "status" },
				{ label: "Оценка", key: "score" },
				{ label: "Прогресс", key: "progress" },
				{ label: "Отзыв", key: "review" },
				{ label: "Время просмотра", key: "spent_time" },
				{ label: "Картинка", key: "poster" },
			]}
			name={"Сериалы"}
		/>
	);
}

export default ShowBlock;
