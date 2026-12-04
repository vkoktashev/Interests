import {useEffect, useState} from 'react';

import {useBem, useComponents} from 'application/hooks';
import {Button, DropDownField} from 'ui/form';
import type {IOption} from 'ui/form/DropDownField/DropDownField';
import Field from 'ui/form/Field';
import InputFieldView from 'ui/form/InputField/InputFieldView';

import SearchFiltersPanel from './SearchFiltersPanel';
import {
	EMPTY_MEDIA_FILTERS,
	getMediaFilterEntries,
	IMediaSearchFilters,
	MEDIA_SEARCH_PATHS,
	MEDIA_SORT_OPTIONS,
	MIN_RATINGS,
	ORIGINAL_LANGUAGES,
	TMediaSearchCategory,
} from './views/mediaSearchFilters';

interface IGenre {
	id: number;
	name: string;
}

interface IMediaFiltersProps {
	category: TMediaSearchCategory;
	hasTitleQuery: boolean;
	filters: IMediaSearchFilters;
	onChange: (filters: IMediaSearchFilters) => void;
	onBrowse: () => void;
}

const MEDIA_SELECTS = [
	{
		field: 'original_language',
		label: 'Язык оригинала',
		items: [{id: '', label: 'Любой язык'}, ...ORIGINAL_LANGUAGES.map(([id, label]) => ({id, label}))],
	},
	{
		field: 'min_rating',
		label: 'Оценка TMDB от',
		items: [{id: '', label: 'Любая оценка'}, ...MIN_RATINGS.map(id => ({id, label: id.replace('.', ',')}))],
	},
	{
		field: 'sort',
		label: 'Сортировка',
		items: MEDIA_SORT_OPTIONS.map(([id, label]) => ({id, label})),
	},
] satisfies {field: keyof IMediaSearchFilters, label: string, items: IOption<string>[]}[];

function MediaFilters({category, hasTitleQuery, filters, onChange, onBrowse}: IMediaFiltersProps) {
	const bem = useBem('search-filters');
	const {http} = useComponents();
	const [isOpen, setOpen] = useState(false);
	const [yearDraft, setYearDraft] = useState(filters.year);
	const [yearInvalid, setYearInvalid] = useState(false);
	const [genres, setGenres] = useState<IGenre[] | null>(null);
	const [genresUnavailable, setGenresUnavailable] = useState(false);
	const activeCount = getMediaFilterEntries(filters, hasTitleQuery).length;

	useEffect(() => {
		setYearDraft(filters.year);
		setYearInvalid(false);
	}, [filters.year]);

	useEffect(() => {
		if (!isOpen || hasTitleQuery || genres !== null) {
			return;
		}

		let active = true;
		setGenresUnavailable(false);
		http.get(`${MEDIA_SEARCH_PATHS[category]}/genres/`).then(response => {
			if (active && Array.isArray(response)) {
				setGenres((response as IGenre[]).slice().sort((a, b) => a.name.localeCompare(b.name, 'ru')));
			} else if (active) {
				setGenresUnavailable(true);
			}
		}).catch(() => {
			if (active) {
				setGenresUnavailable(true);
			}
		});
		return () => {
			active = false;
		};
	}, [category, hasTitleQuery, http, isOpen, genres]);

	const genrePlaceholder = genresUnavailable ? 'Жанры недоступны' : 'Загрузка жанров…';
	const genreItems = [
		{id: '', label: genres === null ? genrePlaceholder : 'Любой жанр'},
		...(genres || []).map(genre => ({id: String(genre.id), label: genre.name})),
	];
	if (filters.genre && !genreItems.some(genre => genre.id === filters.genre)) {
		genreItems.push({id: filters.genre, label: `Жанр ${filters.genre}`});
	}

	const change = (field: keyof IMediaSearchFilters, value: string) => {
		if (value !== filters[field]) {
			onChange({...filters, [field]: value});
		}
	};

	const commitYear = (input: HTMLInputElement) => {
		const isValid = input.validity.valid;
		setYearInvalid(!isValid);
		if (isValid) {
			change('year', input.value);
		}
	};

	const reset = () => {
		setYearDraft('');
		setYearInvalid(false);
		onChange(EMPTY_MEDIA_FILTERS);
	};

	return (
		<SearchFiltersPanel count={`Активных: ${activeCount}`} onToggle={setOpen}>
			{isOpen && (
				<>
					<div className={bem.element('options')}>
						<Field
							label={category === 'Фильмы' ? 'Год выхода' : 'Год премьеры'}
							fieldLayoutClassName={bem.element('field')}
							emptyValue=''
							value={yearDraft}
							size='sm'
							errors={yearInvalid ? ['Укажите год от 1000 до 9999'] : undefined}
						>
							{field => (
								<InputFieldView
									id={field.id}
									placeholder='Любой год'
									size='sm'
									errors={field.errors}
									inputProps={{
										value: field.value,
										inputMode: 'numeric',
										enterKeyHint: 'done',
										maxLength: 4,
										pattern: '[1-9][0-9]{3}',
										'aria-invalid': yearInvalid,
										onChange: event => {
											setYearDraft(event.currentTarget.value);
											setYearInvalid(false);
										},
										onBlur: event => commitYear(event.currentTarget),
										onKeyDown: event => {
											if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
												event.preventDefault();
												commitYear(event.currentTarget);
											}
										},
									}}
								/>
							)}
						</Field>
						{!hasTitleQuery && (
							<>
								<DropDownField
									label='Жанр'
									fieldLayoutClassName={bem.element('field')}
									items={genreItems}
									value={filters.genre}
									onChange={value => change('genre', value ?? '')}
									searchable
									searchPlaceholder='Найти жанр'
									size='sm'
								/>
								{MEDIA_SELECTS.map(({field, label, items}) => (
									<DropDownField
										key={field}
										label={label}
										fieldLayoutClassName={bem.element('field')}
										items={items}
										value={filters[field]}
										onChange={value => change(field, value ?? EMPTY_MEDIA_FILTERS[field])}
										size='sm'
									/>
								))}
							</>
						)}
					</div>
					{(activeCount > 0 || yearDraft || hasTitleQuery) && (
						<div className={bem.element('actions')}>
							{(activeCount > 0 || yearDraft) && (
								<Button type='button' color='secondary' size='sm' onClick={reset}>Сбросить</Button>
							)}
							{hasTitleQuery && (
								<Button type='button' color='secondary' size='sm' onClick={onBrowse}>Подбор без названия</Button>
							)}
						</div>
					)}
					{hasTitleQuery && (
						<p className={bem.element('hint')}>Жанр, язык, оценка и сортировка доступны при подборе без названия.</p>
					)}
				</>
			)}
		</SearchFiltersPanel>
	);
}

export default MediaFilters;
