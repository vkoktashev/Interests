import {useMemo, useState} from 'react';
import {LuChevronDown, LuFilm, LuTvMinimal} from 'react-icons/lu';
import {Link} from 'react-router';
import {useQueryParams} from 'use-query-params';

import {useBem} from 'application/hooks';
import {getRouteHref} from 'routing/navigation';
import {ROUTE_MOVIE, ROUTE_PERSON, ROUTE_SHOW} from 'routing/paths';
import {InputField} from 'ui/form';
import {Select, SelectContent, SelectItem, SelectTrigger, SelectValue} from 'ui/Select/Select';

import {LIST_QUERY_PARAMS} from '../ItemsBlock/listQuery';
import './people-block.scss';

interface ITrackedProject {
	type: typeof ROUTE_MOVIE | typeof ROUTE_SHOW;
	id: number;
	name: string;
	year?: number | null;
}

interface ITrackedPerson {
	id: number;
	name: string;
	profile_path?: string;
	birthday?: string | null;
	projects?: ITrackedProject[];
}

interface IPeopleBlockProps {
	people: ITrackedPerson[];
	showKnownFor: boolean;
}

const DEFAULT_SORT = 'default';

function compareBirthdays(left: ITrackedPerson, right: ITrackedPerson) {
	if (!left.birthday || !right.birthday) {
		return Number(!left.birthday) - Number(!right.birthday);
	}
	return left.birthday.localeCompare(right.birthday);
}

function getProjectRouteParams(project: ITrackedProject) {
	return project.type === ROUTE_MOVIE
		? {movieId: project.id}
		: {showId: project.id};
}

function getProjectsCountLabel(count: number): string {
	const lastTwoDigits = count % 100;
	const lastDigit = count % 10;

	if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
		return `${count} проектов`;
	}
	if (lastDigit === 1) {
		return `${count} проект`;
	}
	if (lastDigit >= 2 && lastDigit <= 4) {
		return `${count} проекта`;
	}
	return `${count} проектов`;
}

function PeopleBlock({people, showKnownFor}: IPeopleBlockProps) {
	const bem = useBem('profile-people');
	const [expandedPeople, setExpandedPeople] = useState<Set<number>>(new Set());
	const [urlQuery, setUrlQuery] = useQueryParams(LIST_QUERY_PARAMS);
	const query = urlQuery.q || '';
	const sort = urlQuery.sort === 'birthday' || (showKnownFor && urlQuery.sort === 'projects')
		? urlQuery.sort
		: DEFAULT_SORT;
	const visiblePeople = useMemo(() => {
		const normalizedQuery = query.trim().toLocaleLowerCase('ru-RU');
		const filtered = people.filter(person =>
			(person.name || 'Без имени').toLocaleLowerCase('ru-RU').includes(normalizedQuery));

		if (sort === 'birthday') {
			return filtered.sort(compareBirthdays);
		}
		if (sort === 'projects') {
			return filtered.sort((left, right) => (right.projects?.length ?? 0) - (left.projects?.length ?? 0));
		}
		return filtered;
	}, [people, query, sort]);

	if (!people.length) {
		return (
			<div className={bem.element('empty')}>
				Отслеживаемых людей пока нет
			</div>
		);
	}

	return (
		<div className={bem.block()}>
			<div className={bem.element('toolbar')}>
				<InputField
					value={query}
					onChange={value => setUrlQuery({q: value || undefined}, 'replaceIn')}
					inputProps={{'aria-label': 'Поиск по людям'}}
					placeholder='Поиск'
					fieldLayoutClassName={bem.element('search-field')}
				/>
				<Select
					value={sort}
					onValueChange={value => setUrlQuery({sort: value === DEFAULT_SORT ? undefined : value}, 'replaceIn')}
				>
					<SelectTrigger className={bem.element('sort-field')} aria-label='Сортировка'>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value={DEFAULT_SORT}>По умолчанию</SelectItem>
						<SelectItem value='birthday'>По дате рождения</SelectItem>
						<SelectItem value='projects' disabled={!showKnownFor}>
							{showKnownFor ? 'По количеству проектов' : 'По количеству проектов (после входа)'}
						</SelectItem>
					</SelectContent>
				</Select>
			</div>
			{visiblePeople.length === 0 && (
				<div className={bem.element('empty')}>По вашему запросу ничего не найдено</div>
			)}
			{visiblePeople.map(person => {
				const personHref = getRouteHref(ROUTE_PERSON, {personId: person.id});
				const projects = person.projects || [];
				const isExpanded = expandedPeople.has(person.id);
				const name = person.name || 'Без имени';
				const projectsId = `person-projects-${person.id}`;
				const toggleProjects = () => setExpandedPeople(currentPeople => {
					const nextPeople = new Set(currentPeople);
					if (nextPeople.has(person.id)) {
						nextPeople.delete(person.id);
					} else {
						nextPeople.add(person.id);
					}
					return nextPeople;
				});

				return (
					<article className={bem.element('card')} key={person.id}>
						<Link to={personHref} className={bem.element('portrait-link')}>
							<span className={bem.element('frame')}>
								<span className={bem.element('initials')} aria-hidden='true'>
									{person.name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase() || '?'}
								</span>
								{person.profile_path && (
									<img
										className={bem.element('portrait')}
										src={person.profile_path}
										alt=''
										loading='lazy'
										onError={event => {event.currentTarget.hidden = true;}}
									/>
								)}
							</span>
							<span className={bem.element('name')}>{name}</span>
						</Link>
						{showKnownFor && (projects.length ? (
							<>
								<button
									type='button'
									className={bem.element('toggle')}
									onClick={toggleProjects}
									aria-expanded={isExpanded}
									aria-controls={projectsId}
									aria-label={`${name}. В вашем списке — ${getProjectsCountLabel(projects.length)}`}
								>
									{getProjectsCountLabel(projects.length)}
									<LuChevronDown aria-hidden='true' />
								</button>
								<div className={bem.element('panel')} id={projectsId} inert={!isExpanded}>
									<div className={bem.element('projects', {expanded: isExpanded})}>
										{projects.map(project => {
											const Icon = project.type === ROUTE_MOVIE ? LuFilm : LuTvMinimal;
											return (
												<Link
													key={`${project.type}-${project.id}`}
													to={getRouteHref(project.type, getProjectRouteParams(project))}
													className={bem.element('project')}
												>
													<Icon aria-label={project.type === ROUTE_MOVIE ? 'Фильм' : 'Сериал'} />
													<span>{project.name}</span>
													{project.year && <span className={bem.element('year')}>{project.year}</span>}
												</Link>
											);
										})}
									</div>
								</div>
							</>
						) : (
							<div className={bem.element('no-projects')}>Нет отмеченных проектов</div>
						))}
					</article>
				);
			})}
		</div>
	);
}

export default PeopleBlock;
