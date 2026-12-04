import {useCallback, useEffect} from 'react';
import {useForm, useWatch} from 'react-hook-form';

import {useBem} from 'application/hooks';
import {Button, CheckboxField, DropDownField, Form} from 'ui/form';
import {useLazyRandomPartnersQuery, useRandomGenresQuery} from './randomizerApi';

import {IRandomizerValues, RANDOM_CATEGORIES} from './randomizer';

interface IRandomizerFormProps {
    userId?: number,
    isBusy: boolean,
    onSubmit: (values: IRandomizerValues) => Promise<void>,
}

export default function RandomizerForm({userId, isBusy, onSubmit}: IRandomizerFormProps) {
    const bem = useBem('RandomPage');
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
    const {currentData: genres, isError, isFetching, refetch} = useRandomGenresQuery();
    const [getPartners] = useLazyRandomPartnersQuery();
    const loadPartners = useCallback((query: string) => getPartners(query, true).unwrap(), [getPartners]);

    useEffect(() => {
        resetField('otherUserId');
    }, [resetField, userId]);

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
                        ) : !isFetching && (isError || genres === null) ? (
                            <div className={bem.element('genre-status')}>
                                <span className={bem.element('hint')} role='status'>Не удалось загрузить жанры.</span>
                                <Button type='button' color='secondary' size='sm' onClick={() => void refetch()}>Повторить</Button>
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
