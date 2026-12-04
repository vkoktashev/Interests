import {useCallback, useEffect, useState} from 'react';
import {useForm, useWatch} from 'react-hook-form';

import {useBem, useComponents} from 'application/hooks';
import {Button, CheckboxField, DropDownField, Form} from 'ui/form';
import type {IOption} from 'ui/form/DropDownField/DropDownField';

import {IRandomizerValues, RANDOM_CATEGORIES, TRandomCategory} from './randomizer';

interface IRandomizerFormProps {
    userId?: number,
    isBusy: boolean,
    onSubmit: (values: IRandomizerValues) => Promise<void>,
}

type TGenreCatalog = Record<TRandomCategory, IOption<number>[]>;

export default function RandomizerForm({userId, isBusy, onSubmit}: IRandomizerFormProps) {
    const bem = useBem('RandomPage');
    const {http} = useComponents();
    const form = useForm<IRandomizerValues>({
        defaultValues: {
            games: false,
            shows: false,
            movies: false,
            gameGenreIds: [],
            showGenreIds: [],
            movieGenreIds: [],
            endedOnly: false,
            allFromDb: false,
            skipAnimation: false,
            otherUserId: null,
        },
    });
    const {control, resetField} = form;
    const values = useWatch({control});
    const selectedCategories = RANDOM_CATEGORIES.filter(category => values[category.id]);
    const [genres, setGenres] = useState<TGenreCatalog | null>(null);
    const [genresFailed, setGenresFailed] = useState(false);
    const [genreRequest, setGenreRequest] = useState(0);

    const loadPartners = useCallback(
        (query: string): Promise<IOption<number>[]> => http.get('/users/user/random_partners/', {query}),
        [http],
    );

    useEffect(() => {
        resetField('otherUserId');
    }, [resetField, userId]);

    useEffect(() => {
        let active = true;
        http.get('/users/user/random_genres/').then((catalog: TGenreCatalog) => {
            if (active && RANDOM_CATEGORIES.every(({id}) => Array.isArray(catalog?.[id]))) {
                setGenres(catalog);
            } else if (active) {
                setGenresFailed(true);
            }
        }).catch(() => {
            if (active) {
                setGenresFailed(true);
            }
        });
        return () => {
            active = false;
        };
    }, [http, genreRequest]);

    return (
        <Form methods={form} onSubmit={onSubmit} className={bem.element('form')}>
            <header>
                <h1 className={bem.element('header')}>Рандомайзер</h1>
                <p className={bem.element('subtitle')}>Выберите, во что сыграть или что посмотреть.</p>
            </header>
            <div className={bem.element('panel')}>
                <fieldset className={bem.element('group')} disabled={isBusy}>
                    <legend className={bem.element('label')}>Категории</legend>
                    <div className={bem.element('checkbox-grid')}>
                        {RANDOM_CATEGORIES.map(category => (
                            <CheckboxField
                                key={category.id}
                                name={category.id}
                                label={category.label}
                                className={bem.element('checkbox', {category: true})}
                                disabled={isBusy}
                            />
                        ))}
                    </div>
                </fieldset>
                {selectedCategories.length > 0 && (
                    <fieldset className={bem.element('group')} disabled={isBusy}>
                        <legend className={bem.element('label')}>Жанры</legend>
                        {genres ? (
                            <>
                                {selectedCategories.map(category => (
                                    <DropDownField
                                        key={category.id}
                                        name={category.genreField}
                                        label={category.genreLabel}
                                        items={genres[category.id]}
                                        placeholder={genres[category.id].length ? 'Все жанры' : 'Жанров пока нет'}
                                        searchPlaceholder='Найти жанр'
                                        fieldLayoutClassName={bem.element('select-field')}
                                        maxHeight={280}
                                        disabled={isBusy || !genres[category.id].length}
                                        multiple
                                        searchable
                                        showReset
                                    />
                                ))}
                                <p className={bem.element('hint')}>
                                    Достаточно совпадения с одним выбранным жанром. Пустое поле оставляет все жанры этой категории.
                                </p>
                            </>
                        ) : genresFailed ? (
                            <div className={bem.element('genre-status')}>
                                <span className={bem.element('hint')} role='status'>Не удалось загрузить жанры.</span>
                                <Button type='button' color='secondary' size='sm' onClick={() => {
                                    setGenresFailed(false);
                                    setGenreRequest(current => current + 1);
                                }}>Повторить</Button>
                            </div>
                        ) : <p className={bem.element('hint')} role='status'>Загрузка жанров…</p>}
                    </fieldset>
                )}
                <fieldset className={bem.element('group')} disabled={isBusy}>
                    <legend className={bem.element('label')}>Источник</legend>
                    <DropDownField
                        key={userId ?? 'guest'}
                        name='otherUserId'
                        label='Второй пользователь'
                        placeholder='Выберите из подписок'
                        searchPlaceholder='Найти в подписках'
                        loadOptions={loadPartners}
                        disabled={!userId || isBusy}
                        showReset
                        maxHeight={260}
                        fieldLayoutClassName={bem.element('select-field')}
                    />
                    {values.otherUserId ? (
                        <p className={bem.element('hint')}>Выберем из тайтлов, которые вы оба добавили в планы.</p>
                    ) : (
                        <CheckboxField
                            name='allFromDb'
                            label='Искать по всей базе (неигранные и непросмотренные)'
                            disabled={isBusy}
                        />
                    )}
                </fieldset>
                <fieldset className={bem.element('group')} disabled={isBusy}>
                    <legend className={bem.element('label')}>Параметры</legend>
                    {values.shows && (
                        <CheckboxField name='endedOnly' label='Только завершённые сериалы' disabled={isBusy} />
                    )}
                    <CheckboxField name='skipAnimation' label='Пропустить анимацию' disabled={isBusy} />
                </fieldset>
                <Button
                    type='submit'
                    label={isBusy ? 'Крутим…' : 'Крутануть'}
                    disabled={isBusy || !userId || !selectedCategories.length}
                    className={bem.element('spin')}
                />
                {!userId && (
                    <p className={bem.element('hint')}>Войдите, чтобы получить персональный результат.</p>
                )}
            </div>
        </Form>
    );
}
