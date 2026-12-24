import {useLayoutEffect, useRef, useState} from 'react';
import {LuClock, LuHeart, LuStar} from 'react-icons/lu';
import {MdClose, MdLocalMovies, MdLiveTv, MdPerson, MdVideogameAsset} from 'react-icons/md';
import {Link} from 'react-router';

import {useBem, useSelector} from 'application/hooks';
import {getUser} from 'reducers/auth';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_PERSON, ROUTE_USER} from 'routing/paths';
import {getDefaultAvatarUrl} from 'shared/avatar';
import formatHours from 'shared/formatHours';

import LogReactions from '../LogReactions/LogReactions';
import './activity-card.scss';
import {describeActivity, episodeNumbers, targetHref} from './formatActivity';

import type {IActivityEvent, IActivityItem, IActivityTarget} from '../../../profileApi';

interface ICardProps {
	event: IActivityEvent,
	showAuthor: boolean,
	compact: boolean,
	mobile: boolean,
	onDelete?: (type: string, id: number) => void,
}

function Review({text}: {text: string}) {
	const bem = useBem('activity-card');
	const ref = useRef<HTMLParagraphElement>(null);
	const [expanded, setExpanded] = useState(false);
	const [overflows, setOverflows] = useState(false);
	useLayoutEffect(() => {
		const node = ref.current;
		if (expanded || !node) {
			return;
		}
		const measure = () => setOverflows(node.scrollHeight > node.clientHeight + 1);
		measure();
		const observer = new ResizeObserver(measure);
		observer.observe(node);
		return () => observer.disconnect();
	}, [text, expanded]);

	return (
		<div className={bem.element('review')}>
			<p ref={ref}
				className={bem.element('text', {collapsed: !expanded})}>
				{text}
			</p>
			{overflows && (
				<button
					type='button'
					className={bem.element('toggle')}
					aria-expanded={expanded}
					onClick={() => setExpanded(!expanded)}
				>
					{expanded ? 'Свернуть' : 'Читать полностью'}
				</button>
			)}
		</div>
	);
}

function Poster({kind, target}: {kind: IActivityEvent['target_type'], target: IActivityTarget}) {
	const bem = useBem('activity-card');
	const [failedUrl, setFailedUrl] = useState('');
	const href = targetHref(kind, target);
	const Icon = {
		game: MdVideogameAsset,
		movie: MdLocalMovies,
		show: MdLiveTv,
		season: MdLiveTv,
		episode: MdLiveTv,
		person: MdPerson,
		user: MdPerson,
	}[kind];
	let content = <Icon aria-hidden />;
	if (target.cover_url && target.cover_url !== failedUrl) {
		content = (
			<img
				loading='lazy'
				src={target.cover_url}
				alt=''
				onError={() => setFailedUrl(target.cover_url)}
			/>
		);
	}
	if (!href) {
		return <span className={bem.element('poster')}>{content}</span>;
	}
	return (
		<Link className={bem.element('poster')}
			to={href}
			aria-label={target.name}>
			{content}
		</Link>
	);
}

function episodeDetails(item: IActivityItem, group: IActivityItem[]) {
	const {target, changes} = item;
	if (target.season_number != null) {
		const numbers = group.map(row => row.target.episode_number)
			.filter(n => n != null);
		const label = numbers.length === 1 ? 'Серия ' : 'Серии ';
		return (
			'Сезон ' + target.season_number + (numbers.length ? ' · ' + label + episodeNumbers(numbers) : '')
		);
	}
	const seasons = new Map<number, number[]>();
	for (const [season, episode] of changes.episodes?.numbers || []) {
		if (!seasons.has(season)) {
			seasons.set(season, []);
		}
		seasons.get(season)
			.push(episode);
	}
	return Array.from(
		seasons,
		([season, numbers]) => 'Сезон ' + season + ' · ' + episodeNumbers(numbers),
	)
		.join(' / ');
}

function CreditLikes({people, label}: {people?: Record<string, string>, label: string}) {
	const bem = useBem('activity-card');
	if (!people) {
		return null;
	}
	return (
		<span className={bem.element('credits')}>
			<LuHeart aria-hidden
				fill='currentColor' />
			{label} ·{' '}
			{Object.entries(people).map(([personId, name], index) => (
				<span key={personId}>
					{index > 0 && ', '}
					<Link to={getRouteHref(ROUTE_PERSON, {personId})}>{name}</Link>
				</span>
			))}
		</span>
	);
}

function ActivityMedia({
	event,
	group,
	compact,
}: Pick<ICardProps, 'event' | 'compact'> & {group: IActivityItem[]}) {
	const bem = useBem('activity-card');
	const {target, changes} = group[0];
	const kind = event.target_type;
	const href = targetHref(kind, target);
	const score = changes.score;
	const progress = changes.episodes?.progress ?? group[group.length - 1].changes.score?.progress;
	const original = target.original_name !== target.name ? target.original_name : '';
	const details = episodeDetails(group[0], group);
	const info = [!compact && !details && original, !compact && !details && target.year, details]
		.filter(Boolean)
		.join(' · ');
	const review = changes.review?.to.trim();
	const description = describeActivity(event, changes, group.length);
	return (
		<div className={bem.element('media', {review: Boolean(review)})}>
			{!compact && <Poster kind={kind}
				target={target} />}
			<div className={bem.element('body')}>
				<div className={bem.element('heading')}>
					{href
						? <Link to={href}
							className={bem.element('title')}>{target.name}</Link>
						: <span className={bem.element('title')}>{target.name}</span>}
					{score?.to > 0 && (
						<span className={bem.element('score')}>
							{score.from > 0 && score.from !== score.to && <del>{score.from}</del>}
							<LuStar aria-hidden /> {score.to}
							<small>/10</small>
						</span>
					)}
				</div>
				{info && <div className={bem.element('info')}>{info}</div>}
				<div className={bem.element('facts')}>
					{description && <span>{description}</span>}
					<CreditLikes people={changes.director_likes}
						label='За режиссуру' />
					<CreditLikes people={changes.actor_likes}
						label='За актёрскую игру' />
					{changes.spent_time && (
						<span className={bem.element('hours')}>
							<LuClock aria-hidden />
							{formatHours(changes.spent_time.to)}
						</span>
					)}
				</div>
				{progress && !compact && (
					<div className={bem.element('progress')}>
						<progress
							aria-label={'Просмотрено серий за сезон ' + progress.season}
							value={progress.watched}
							max={progress.total}
						/>
						{progress.watched} из {progress.total}
					</div>
				)}
			</div>
			{review && <Review text={review} />}
		</div>
	);
}

function Plans({event, compact}: Pick<ICardProps, 'event' | 'compact'>) {
	const bem = useBem('activity-card');
	const [expanded, setExpanded] = useState(false);
	const limit = compact ? 3 : 5;
	const visible = expanded ? event.items : event.items.slice(0, limit);
	return (
		<div>
			<div className={bem.element('facts')}>
				{describeActivity(event, event.items[0].changes)} · {event.items.length}
			</div>
			<div className={bem.element('plans')}>
				{visible.map(({target}) => {
					const href = targetHref(event.target_type, target);
					return (
						<div key={target.id || target.name}
							className={bem.element('plan')}>
							{!compact && <Poster target={target}
								kind={event.target_type} />}
							{href ? <Link to={href}>{target.name}</Link> : target.name}
						</div>
					);
				})}
				{event.items.length > limit && (
					<button
						type='button'
						className={bem.element('toggle')}
						aria-expanded={expanded}
						onClick={() => setExpanded(!expanded)}
					>
						{expanded ? 'Свернуть' : '+' + (event.items.length - limit)}
					</button>
				)}
			</div>
		</div>
	);
}

const TINTS = ['accent', 'warm', 'cool', 'green', 'violet'];

function ActivityBackdrop({target}: {target: IActivityTarget}) {
	const bem = useBem('activity-card');
	const [failed, setFailed] = useState<string[]>([]);
	const url = [target.backdrop_url, target.cover_url].find(src => src && !failed.includes(src));
	if (!url) {
		const hash = Array.from(target.name || String(target.id))
			.reduce((value, char) => (value * 31 + char.charCodeAt(0)) >>> 0, 0);
		return <span aria-hidden='true'
			className={bem.element('backdrop', TINTS[hash % TINTS.length])} />;
	}
	return (
		<img
			className={bem.element('backdrop')}
			src={url}
			alt=''
			loading='lazy'
			decoding='async'
			onError={() => setFailed(previous => [...previous, url])}
		/>
	);
}

export default function ActivityCard({event, showAuthor, compact, mobile, onDelete}: ICardProps) {
	const bem = useBem('activity-card');
	const viewerId = useSelector(state => getUser(state)?.id);
	const {user, items} = event;
	const plans =
		items.length > 1 &&
		event.kind === 'plans' &&
		items.every(item => Object.keys(item.changes).length === 1);
	const groups: IActivityItem[][] = [];
	for (const item of items) {
		const last = groups[groups.length - 1];
		if (event.kind === 'episode_progress' && last && Object.keys(last[0].changes).length === 1
			&& Object.keys(item.changes).length === 1 && item.changes.score?.to === last[0].changes.score?.to) {
			last.push(item);
		} else {
			groups.push([item]);
		}
	}
	const time = new Date(event.updated_at);
	const actions = (
		<>
			<LogReactions log={event} />
			<div className={bem.element('meta')}>
				<time dateTime={event.updated_at}
					className={bem.element('time')}>
					{time.toLocaleTimeString('ru-RU', {
						hour: '2-digit',
						minute: '2-digit',
					})}
				</time>
				{onDelete && viewerId === user.id && (
					<button
						type='button'
						className={bem.element('hide')}
						aria-label='Скрыть из ленты'
						title='Скрыть из ленты'
						onClick={() => onDelete(event.type, event.id)}
					>
						<MdClose aria-hidden />
					</button>
				)}
			</div>
		</>
	);
	const showBackdrop = !compact && event.kind !== 'follow' && (items.length === 1 || event.target_type === 'episode');
	return (
		<article
			className={bem.block({
				compact,
				social: event.kind === 'follow',
				inline: !showAuthor && !plans && groups.length === 1,
			})}
		>
			{showBackdrop && <ActivityBackdrop target={items[0].target} />}
			{(showAuthor || !mobile) && (
				<header className={bem.element('header')}>
					{showAuthor && (
						<Link className={bem.element('author')}
							to={getRouteHref(ROUTE_USER, {userId: user.id})}>
							{!compact && (
								<img
									alt=''
									src={getDefaultAvatarUrl(user.username, user.gender)}
									loading='lazy'
								/>
							)}
							{user.username}
						</Link>
					)}
					{!mobile && actions}
				</header>
			)}
			{plans && <Plans event={event}
				compact={compact} />}
			{!plans && groups.map(group => (
				<ActivityMedia
					key={group[0].target.episode_number ?? group[0].target.id}
					event={event}
					group={group}
					compact={compact}
				/>
			))}
			{mobile && <footer className={bem.element('actions')}>{actions}</footer>}
		</article>
	);
}
