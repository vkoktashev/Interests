import {Link} from 'react-router';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_PERSON} from 'routing/paths';

import {getDefaultAvatarUrl} from '../avatar';
import {PersonCardLikeButton} from './CreditLikeButton';
import './person-card.scss';

import type {ICreditTarget, TCreditRole} from 'api/mediaApi';

export interface IPersonCardItem {
	id: number;
	tmdb_id: number;
	name: string;
	profile_path?: string;
	character?: string;
	episode_count?: number;
}

interface IPersonCardProps {
	person: IPersonCardItem;
	creditTarget?: ICreditTarget;
	creditRole?: TCreditRole;
	subtitle?: string;
	compact?: boolean;
	className?: string;
	onClick?: () => void;
}

export default function PersonCard(props: IPersonCardProps) {
	const bem = useBem('person-card');
	const subtitle = getPersonSubtitle(props.person, props.subtitle);
	const avatarUrl = props.person.profile_path || getDefaultAvatarUrl(props.person.name || props.person.id);

	const card = (
		<Link
			className={bem(bem.block({compact: props.compact}), !props.creditTarget && props.className)}
			to={getRouteHref(ROUTE_PERSON, {personId: props.person.id})}
			onClick={props.onClick}
		>
			<span className={bem.element('portrait')}>
				<img
					className={bem.element('avatar')}
					src={avatarUrl}
					alt={props.person.name}
					loading='lazy'
				/>
			</span>
			<span className={bem.element('info')}>
				<span className={bem.element('name')}>{props.person.name}</span>
				{subtitle && <span className={bem.element('subtitle')}>{subtitle}</span>}
			</span>
		</Link>
	);
	if (!props.creditTarget) {
		return card;
	}
	return (
		<div className={bem(bem.element('credit', {compact: props.compact}), props.className)}>
			{card}
			<PersonCardLikeButton target={props.creditTarget}
				role={props.creditRole || 'actor'}
				person={props.person} />
		</div>
	);
}

function getPersonSubtitle(person: IPersonCardItem, subtitle?: string) {
	const parts = [subtitle || person.character || ''];
	if (person.episode_count) {
		parts.push(getEpisodesCountLabel(person.episode_count));
	}
	return parts.filter(Boolean).join(' · ');
}

function getEpisodesCountLabel(count: number) {
	const lastTwoDigits = count % 100;
	const lastDigit = count % 10;

	if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
		return `${count} эпизодов`;
	}
	if (lastDigit === 1) {
		return `${count} эпизод`;
	}
	if (lastDigit >= 2 && lastDigit <= 4) {
		return `${count} эпизода`;
	}
	return `${count} эпизодов`;
}
