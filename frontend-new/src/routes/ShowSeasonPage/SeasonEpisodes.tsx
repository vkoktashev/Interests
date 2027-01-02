import {type CSSProperties, memo, useId, useMemo, useRef, useState} from 'react';
import EpisodeListPanel from 'shared/ShowDetails/EpisodeListPanel';
import {ResponsiveLine} from '@nivo/line';
import {LuChartLine, LuChevronDown} from 'react-icons/lu';
import {useBem} from 'application/hooks';
import RatingStar from 'shared/Rating/RatingStar';
import {Link} from 'ui/Link';
import {DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger} from 'ui/DropdownMenu/DropdownMenu';
import {ROUTE_SHOW_EPISODE} from 'routing/paths';
import ShowReviewButton from '../../shared/ShowDetails/ShowReviewButton';
import Rating from '../../shared/Rating';
import {nivoTheme} from '../UserPage/views/StatisticsBlock/chartConfig';

export interface SeasonEpisode {
	id: number;
	episode_number: number;
	season_number: number;
	name: string;
	score?: number;
	air_date?: string;
	runtime: number;
	still_path?: string;
}

interface Props {
	showId: string;
	episodes: SeasonEpisode[];
	canTrack: boolean;
	disabled: boolean;
	userInfo: Map<string, {score: number; review?: string}>;
	overrides: Record<string, boolean>;
	onCheck: (changes: Record<string, boolean>) => void;
	onUpdate: (id: number, change: {score: number} | {review: string}) => Promise<void>;
}

const chartMargin = {top: 12, right: 16, bottom: 30, left: 28};

function scoreLabel(value: number) {
	return (value / 10).toFixed(1).replace('.', ',');
}

function SeasonEpisodes({showId, episodes, canTrack, disabled, userInfo, overrides, onCheck, onUpdate}: Props) {
	const bem = useBem('season-episodes');
	const anchor = useRef<number | null>(null);
	const panelId = useId();
	const [expanded, setExpanded] = useState(true);
	const [showChart, setShowChart] = useState(false);
	const chart = useMemo(() => episodes.filter(item => item.score > 0).map(item => ({
		x: String(item.episode_number),
		y: item.score / 10,
	})), [episodes]);
	const isChecked = (episode: SeasonEpisode) => overrides[episode.id] ?? (userInfo.get(String(episode.id))?.score > -1);
	const watched = episodes.filter(isChecked).length;

	function selectRange(index: number, checked: boolean, shift: boolean) {
		const start = shift && anchor.current !== null ? anchor.current : index;
		anchor.current = index;
		const range = episodes.slice(Math.min(start, index), Math.max(start, index) + 1);
		onCheck(Object.fromEntries(range.map(item => [item.id, checked])));
	}

	if (!episodes.length) return <p className={bem.element('empty')}>Информации о сериях пока нет.</p>;

	return (
		<section className={bem.block()} aria-label='Серии сезона'>
			<div className={bem.element('head')}>
				<h2>
					<button type='button' className={bem.element('summary')} aria-expanded={expanded}
						aria-controls={panelId} onClick={() => setExpanded(current => !current)}>
						Серии <LuChevronDown aria-hidden />
					</button>
				</h2>
				{canTrack && (
					<div className={bem.element('progress')}>
						<span>Просмотрено {watched} из {episodes.length}</span>
						<div className={bem.element('track')}>
							<div style={{transform: `scaleX(${watched / episodes.length})`}} />
						</div>
					</div>
				)}
				{chart.length > 0 && (
					<button type='button' className={bem.element('toggle')} aria-expanded={showChart} onClick={() => setShowChart(prev => !prev)}>
						<LuChartLine aria-hidden />{showChart ? 'Скрыть график' : 'График оценок TMDB'}
					</button>
				)}
			</div>
			{showChart && (
				<div className={bem.element('chart')}>
					<ResponsiveLine
						data={[{id: 'TMDB', data: chart}]}
						theme={nivoTheme}
						margin={chartMargin}
						colors={['var(--color-accent-text)']}
						curve='monotoneX'
						lineWidth={2}
						pointSize={chart.length > 40 ? 3 : 7}
						pointBorderWidth={1}
						pointBorderColor='var(--color-surface)'
						enableGridX={false}
						yScale={{type: 'linear', min: 0, max: 10}}
						axisBottom={{
							tickSize: 0, tickPadding: 8,
							tickValues: chart.filter((_, i) => i % Math.ceil(chart.length / 10) === 0).map(item => item.x),
						}}
						axisLeft={{tickSize: 0, tickPadding: 8, tickValues: 5}}
						useMesh
						tooltip={({point}) => (
							<div
								className={bem.element('tooltip')}
								style={{'--point-x': `${point.x + chartMargin.left}px`} as CSSProperties}
							>
								Серия {point.data.x} · {Number(point.data.y).toFixed(1).replace('.', ',')} / 10
							</div>
						)}
					/>
				</div>
			)}
			<EpisodeListPanel id={panelId} expanded={expanded}>
				{canTrack && (
					<label className={bem.element('all')}>
						<input
							type='checkbox'
							disabled={disabled}
							checked={watched === episodes.length}
							ref={el => { if (el) el.indeterminate = watched > 0 && watched < episodes.length; }}
							onChange={event => {
								anchor.current = null;
								onCheck(Object.fromEntries(episodes.map(item => [item.id, event.target.checked])));
							}}
						/>
						Выбрать все
					</label>
				)}
				<ul>
					{episodes.map((episode, index) => {
						const info = userInfo.get(String(episode.id));
						const score = info?.score ?? -1;
						const checked = isChecked(episode);
						const label = `Серия ${episode.episode_number}`;
						const rate = (value: number) => onUpdate(episode.id, {score: value});
						return (
							<li key={episode.id} className={bem.element('row', {changed: checked !== (score > -1)})}>
								{canTrack && (
									<label className={bem.element('select')}>
										<input
											type='checkbox'
											aria-label={label}
											onMouseDown={event => {
												if (event.shiftKey) {event.preventDefault();}
											}}
											title='Shift + клик — выбрать диапазон серий'
											checked={checked}
											disabled={disabled}
											onChange={event => selectRange(index, event.target.checked,
												event.nativeEvent instanceof MouseEvent && event.nativeEvent.shiftKey)}
										/>
									</label>
								)}
								<Link
									className={bem.element('link')}
									toRoute={ROUTE_SHOW_EPISODE}
									toRouteParams={{showId, showSeasonId: episode.season_number, showEpisodeId: episode.episode_number}}
								>
									{episode.still_path && (
										<img loading='lazy' src={episode.still_path} alt='' onError={event => { event.currentTarget.hidden = true; }} />
									)}
									<span className={bem.element('info')}>
										<strong>{episode.name ? `${episode.episode_number}. ${episode.name}` : label}</strong>
										<span className={bem.element('meta')}>
											<span>{episode.air_date || 'Дата неизвестна'}</span>
											{episode.runtime > 0 && <span>{episode.runtime} мин</span>}
											{episode.score > 0 && <span title='Оценка TMDB'><RatingStar />{scoreLabel(episode.score)}</span>}
										</span>
									</span>
								</Link>
								{canTrack && (
									<>
										<div className={bem.element('stars', {rated: score > 0})}>
											<Rating withEye initialRating={score} readonly={disabled} onChange={rate} />
										</div>
										<DropdownMenu>
											<DropdownMenuTrigger
												className={bem.element('rate')}
												aria-label={`Оценить — ${label}`}
												disabled={disabled}
											>
												<RatingStar filled={score > 0} />{score > 0 && score}
											</DropdownMenuTrigger>
											<DropdownMenuContent align='end' className={bem.element('scores')}>
												<DropdownMenuItem onSelect={() => rate(0)}>Просмотрено без оценки</DropdownMenuItem>
												{Array.from({length: 10}, (_, i) => (
													<DropdownMenuItem key={i} onSelect={() => rate(i + 1)}>{i + 1}</DropdownMenuItem>
												))}
											</DropdownMenuContent>
										</DropdownMenu>
											<ShowReviewButton
												episode
												name={episode.name ? `${label} · ${episode.name}` : label}
												review={info?.review || ''}
												userWatchedShow={canTrack}
												disabled={disabled}
												onSave={review => onUpdate(episode.id, {review})}
											/>
									</>
								)}
							</li>
						);
					})}
				</ul>
			</EpisodeListPanel>
		</section>
	);
}

export default memo(SeasonEpisodes);
